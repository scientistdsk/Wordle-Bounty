import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Avatar, AvatarFallback } from './ui/avatar';
import { useWallet } from './WalletContext';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import {
  Plus,
  Target,
  Trophy,
  TrendingUp,
  Wallet,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Edit,
  Check,
  X,
  RefreshCw,
  DollarSign,
  Loader2
} from 'lucide-react';
import { useRefundBounty } from '../utils/payment/payment-hooks';
import {
  getBounties,
  getUserParticipations,
  BountyWithCreator,
  Participation
} from '../utils/supabase/api';
import { supabase } from '../utils/supabase/client';

interface ProfilePageProps {
  onCreateBounty: () => void;
}

interface UserStats {
  totalBountyCreated: number;
  totalBountyEntered: number;
  totalTries: number;
  totalWins: number;
  totalLosses: number;
  successRate: number;
}

interface TransactionHistoryItem {
  id: string;
  transaction_type: string;
  amount: number;
  currency: string;
  created_at: string;
  bounty_id: string;
  bounty_name?: string;
  status: string;
}

export function ProfilePage({ onCreateBounty }: ProfilePageProps) {
  const { isConnected, walletAddress, balance } = useWallet();
  const [userName, setUserName] = useState('User');
  const [isEditingName, setIsEditingName] = useState(false);
  const [newUserName, setNewUserName] = useState(userName);

  // Stats and data states
  const [userStats, setUserStats] = useState<UserStats>({
    totalBountyCreated: 0,
    totalBountyEntered: 0,
    totalTries: 0,
    totalWins: 0,
    totalLosses: 0,
    successRate: 0
  });

  // Bounty lists
  const [createdBounties, setCreatedBounties] = useState<BountyWithCreator[]>([]);
  const [participatedBounties, setParticipatedBounties] = useState<(Participation & { bounty: BountyWithCreator })[]>([]);
  const [expiredBounties, setExpiredBounties] = useState<BountyWithCreator[]>([]);
  const [transactions, setTransactions] = useState<TransactionHistoryItem[]>([]);

  // Loading states
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [isLoadingCreated, setIsLoadingCreated] = useState(false);
  const [isLoadingParticipated, setIsLoadingParticipated] = useState(false);
  const [isLoadingExpired, setIsLoadingExpired] = useState(false);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);

  // Refund state
  const [refundingBountyId, setRefundingBountyId] = useState<string | null>(null);
  const { claimRefund, loading: refundLoading, error: refundError } = useRefundBounty();

  // Initial data fetch
  useEffect(() => {
    if (isConnected && walletAddress) {
      fetchAllData();
    }
  }, [isConnected, walletAddress]);

  const fetchAllData = async () => {
    if (!walletAddress) return;

    await Promise.all([
      fetchUserStats(),
      fetchCreatedBounties(),
      fetchParticipatedBounties(),
      fetchExpiredBounties(),
      fetchTransactions()
    ]);
  };

  const fetchUserStats = async () => {
    if (!walletAddress) return;

    setIsLoadingStats(true);
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-d72b2276/users/${walletAddress}`, {
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
        },
      });
      const data = await response.json();

      if (data.user) {
        if (data.user.username || data.user.display_name) {
          setUserName(data.user.display_name || data.user.username);
          setNewUserName(data.user.display_name || data.user.username);
        }

        if (data.user.stats) {
          setUserStats(data.user.stats);
        }
      }
    } catch (error) {
      console.error('Error fetching user stats:', error);
    } finally {
      setIsLoadingStats(false);
    }
  };

  const fetchCreatedBounties = async () => {
    if (!walletAddress) return;

    setIsLoadingCreated(true);
    try {
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', walletAddress)
        .single();

      if (user) {
        const bounties = await getBounties({
          creator_id: user.id
        });
        setCreatedBounties(bounties);
      }
    } catch (error) {
      console.error('Error fetching created bounties:', error);
    } finally {
      setIsLoadingCreated(false);
    }
  };

  const fetchParticipatedBounties = async () => {
    if (!walletAddress) return;

    setIsLoadingParticipated(true);
    try {
      const participations = await getUserParticipations(walletAddress);
      setParticipatedBounties(participations);
    } catch (error) {
      console.error('Error fetching participated bounties:', error);
    } finally {
      setIsLoadingParticipated(false);
    }
  };

  const fetchExpiredBounties = async () => {
    if (!walletAddress) return;

    setIsLoadingExpired(true);
    try {
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', walletAddress)
        .single();

      if (user) {
        const bounties = await getBounties({
          status: 'expired',
          creator_id: user.id
        });

        // Filter for bounties with prizes > 0 and no winner
        const refundableBounties = bounties.filter((bounty) =>
          parseFloat(bounty.prize_amount.toString()) > 0 &&
          bounty.completion_count === 0
        );

        setExpiredBounties(refundableBounties);
      }
    } catch (error) {
      console.error('Error fetching expired bounties:', error);
    } finally {
      setIsLoadingExpired(false);
    }
  };

  const fetchTransactions = async () => {
    if (!walletAddress) return;

    setIsLoadingTransactions(true);
    try {
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', walletAddress)
        .single();

      if (user) {
        const { data, error } = await supabase
          .from('payment_transactions')
          .select(`
            id,
            transaction_type,
            amount,
            currency,
            created_at,
            status,
            bounty_id,
            bounties:bounty_id (
              name
            )
          `)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10);

        if (error) throw error;

        const formattedTransactions = (data || []).map((tx: any) => ({
          ...tx,
          bounty_name: tx.bounties?.name || 'Unknown Bounty'
        }));

        setTransactions(formattedTransactions);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setIsLoadingTransactions(false);
    }
  };

  const handleClaimRefund = async (bountyId: string) => {
    if (!walletAddress) return;

    setRefundingBountyId(bountyId);
    try {
      const result = await claimRefund(bountyId);

      if (result.success) {
        alert(`Refund successful! Transaction: ${result.transactionHash}`);
        // Refresh data
        await fetchExpiredBounties();
        await fetchTransactions();
      }
    } catch (error) {
      console.error('Refund failed:', error);
      alert(`Refund failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setRefundingBountyId(null);
    }
  };

  const handleSaveName = async () => {
    if (!isConnected || !walletAddress) return;

    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-d72b2276/users/${walletAddress}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${publicAnonKey}`,
        },
        body: JSON.stringify({
          address: walletAddress,
          name: newUserName,
          stats: userStats
        }),
      });

      if (response.ok) {
        setUserName(newUserName);
        setIsEditingName(false);
      }
    } catch (error) {
      console.error('Error updating user name:', error);
    }
  };

  const handleCancelEdit = () => {
    setNewUserName(userName);
    setIsEditingName(false);
  };

  const getStatusBadge = (status: string) => {
    const statusMap: { [key: string]: { variant: 'default' | 'secondary' | 'destructive' | 'outline', label: string } } = {
      active: { variant: 'default', label: 'Active' },
      completed: { variant: 'secondary', label: 'Completed' },
      expired: { variant: 'secondary', label: 'Expired' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
    };
    return statusMap[status] || { variant: 'outline', label: status };
  };

  const getParticipationStatus = (participation: Participation & { bounty: BountyWithCreator }) => {
    if (participation.is_winner) {
      return { variant: 'default' as const, label: 'Won', icon: CheckCircle };
    }
    if (participation.bounty.status === 'completed') {
      return { variant: 'destructive' as const, label: 'Lost', icon: XCircle };
    }
    if (participation.bounty.status === 'active') {
      return { variant: 'default' as const, label: 'Ongoing', icon: Clock };
    }
    return { variant: 'secondary' as const, label: 'Ended', icon: Clock };
  };

  const formatTransactionType = (type: string) => {
    const typeMap: { [key: string]: string } = {
      deposit: 'Bounty Created',
      prize_payment: 'Prize Won',
      prize_payout: 'Prize Won',
      refund: 'Refund',
    };
    return typeMap[type] || type;
  };

  const getTransactionSign = (type: string) => {
    return type === 'deposit' ? '-' : '+';
  };

  if (!isConnected) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="p-6 text-center">
            <Wallet className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">Connect Your Wallet</h3>
            <p className="text-muted-foreground mb-4">
              Connect your wallet to view your profile and track your bounty performance.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar className="h-16 w-16">
          <AvatarFallback className="bg-primary text-primary-foreground text-xl">
            {userName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            {isEditingName ? (
              <>
                <Input
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="max-w-xs"
                  placeholder="Enter your name"
                />
                <Button size="sm" onClick={handleSaveName}>
                  <Check className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={handleCancelEdit}>
                  <X className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <h1>{userName}</h1>
                <Button size="sm" variant="ghost" onClick={() => setIsEditingName(true)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{walletAddress}</p>
          <Badge variant="secondary" className="mt-1">
            <Trophy className="h-3 w-3 mr-1" />
            Bounty Hunter
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="created" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="created">Created Bounty</TabsTrigger>
          <TabsTrigger value="hunts">My Hunts</TabsTrigger>
          <TabsTrigger value="refunds" className="inline-flex items-center justify-center">
            <span>Refunds</span>
            {expiredBounties.length > 0 && (
              <span className="ml-1 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-600 rounded-full">
                {expiredBounties.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="stats">Stats</TabsTrigger>
          <TabsTrigger value="wallet">Wallet Balance</TabsTrigger>
        </TabsList>

        <TabsContent value="created" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3>Bounties You've Created</h3>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchCreatedBounties}
                disabled={isLoadingCreated}
                className="gap-2"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingCreated ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button onClick={onCreateBounty} className="gap-2">
                <Plus className="h-4 w-4" />
                Create New Bounty
              </Button>
            </div>
          </div>

          {isLoadingCreated ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Loader2 className="h-8 w-8 mx-auto animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : createdBounties.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Target className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">You haven't created any bounties yet</p>
                <Button onClick={onCreateBounty} className="mt-4 gap-2">
                  <Plus className="h-4 w-4" />
                  Create Your First Bounty
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {createdBounties.map((bounty) => {
                const statusInfo = getStatusBadge(bounty.status);
                return (
                  <Card key={bounty.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1 flex-1">
                          <h4 className="font-medium">{bounty.name}</h4>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{bounty.bounty_type}</Badge>
                            <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                            <span className="text-sm text-muted-foreground flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {bounty.participant_count} participants
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold">{parseFloat(bounty.prize_amount.toString()).toFixed(2)} HBAR</div>
                          {bounty.completion_count > 0 && (
                            <span className="text-xs text-green-600">Winner found</span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="hunts" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3>Bounties You've Joined</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchParticipatedBounties}
              disabled={isLoadingParticipated}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isLoadingParticipated ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {isLoadingParticipated ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Loader2 className="h-8 w-8 mx-auto animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : participatedBounties.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Target className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">You haven't joined any bounties yet</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {participatedBounties.map((participation) => {
                const statusInfo = getParticipationStatus(participation);
                const StatusIcon = statusInfo.icon;
                return (
                  <Card key={participation.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1 flex-1">
                          <h4 className="font-medium">{participation.bounty.name}</h4>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{participation.bounty.bounty_type}</Badge>
                            <Badge variant={statusInfo.variant}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {statusInfo.label}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {participation.total_attempts} attempts
                            </span>
                          </div>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="font-semibold">
                            {parseFloat(participation.bounty.prize_amount.toString()).toFixed(2)} HBAR
                          </div>
                          {participation.is_winner && participation.prize_amount_won > 0 && (
                            <div className="text-xs text-green-600 font-semibold">
                              Won {parseFloat(participation.prize_amount_won.toString()).toFixed(2)} HBAR
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="refunds" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3>Claimable Refunds</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchExpiredBounties}
              className="gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          </div>

          {expiredBounties.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <DollarSign className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  No expired bounties with claimable refunds
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {expiredBounties.map((bounty: any) => (
                <Card key={bounty.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1 flex-1">
                        <h4 className="font-medium">{bounty.name}</h4>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{bounty.bounty_type}</Badge>
                          <Badge variant="secondary">
                            <Clock className="h-3 w-3 mr-1" />
                            Expired
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            No winner
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="font-semibold text-green-600">
                            {parseFloat(bounty.prize_amount).toFixed(2)} HBAR
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Refund Available
                          </div>
                        </div>
                        <Button
                          onClick={() => handleClaimRefund(bounty.id)}
                          disabled={refundingBountyId === bounty.id}
                          className="gap-2"
                        >
                          {refundingBountyId === bounty.id ? (
                            <>
                              <RefreshCw className="h-4 w-4 animate-spin" />
                              Processing...
                            </>
                          ) : (
                            <>
                              <DollarSign className="h-4 w-4" />
                              Claim Refund
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {refundError && (
            <Card className="border-destructive">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-destructive">
                  <XCircle className="h-4 w-4" />
                  <span className="text-sm">{refundError}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="stats" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3>Performance Statistics</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchUserStats}
              disabled={isLoadingStats}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isLoadingStats ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {isLoadingStats ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Loader2 className="h-8 w-8 mx-auto animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Bounty Created
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{userStats.totalBountyCreated}</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Bounty Entered
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{userStats.totalBountyEntered}</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Tries
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{userStats.totalTries}</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Wins
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">{userStats.totalWins}</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Losses
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-red-600">{userStats.totalLosses}</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Success Rate
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold flex items-center gap-1">
                      {userStats.successRate.toFixed(1)}%
                      <TrendingUp className="h-5 w-5 text-green-500" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
                <CardContent className="p-6 text-center">
                  <Trophy className="h-12 w-12 mx-auto mb-2 text-primary" />
                  <h4 className="font-medium mb-1">Current Rank</h4>
                  <Badge variant="secondary" className="text-lg px-4 py-2">
                    Bounty Hunter
                  </Badge>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="wallet" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3>Wallet Balance</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchTransactions}
              disabled={isLoadingTransactions}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isLoadingTransactions ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-center">
                <div className="text-center space-y-2">
                  <Wallet className="h-16 w-16 mx-auto text-primary" />
                  <div className="text-3xl font-bold">{balance || '0.0000'} HBAR</div>
                  <p className="text-muted-foreground">Available Balance</p>
                  <p className="text-xs text-muted-foreground">{walletAddress}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle className="text-sm">Recent Transactions</CardTitle>
                {isLoadingTransactions && (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                )}
              </div>
            </CardHeader>
            <CardContent>
              {transactions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <DollarSign className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No transactions yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="flex justify-between items-center border-b pb-2 last:border-0">
                      <div className="flex-1">
                        <div className="text-sm font-medium">{formatTransactionType(tx.transaction_type)}</div>
                        <div className="text-xs text-muted-foreground">{tx.bounty_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(tx.created_at).toLocaleDateString()} {new Date(tx.created_at).toLocaleTimeString()}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-sm font-medium ${
                          getTransactionSign(tx.transaction_type) === '+' ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {getTransactionSign(tx.transaction_type)}{parseFloat(tx.amount.toString()).toFixed(2)} {tx.currency}
                        </div>
                        <Badge variant={tx.status === 'completed' ? 'default' : 'secondary'} className="text-xs">
                          {tx.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}