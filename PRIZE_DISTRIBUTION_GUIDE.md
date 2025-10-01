# Prize Distribution Guide

## Overview

This document explains how prize distribution works in the Web3 Wordle Bounty Game across different bounty types, winner criteria, and distribution methods.

---

## Prize Distribution Types

### 1. Winner Take All ✅ (Implemented)

**Description:** The best-performing player receives 100% of the prize pool (minus platform fee).

**How It Works:**
- Single winner determined by winner criteria
- Winner receives: `Prize Amount - Platform Fee (2.5%)`
- All other participants receive nothing

**Example:**
```
Bounty Prize: 100 HBAR
Platform Fee: 2.5 HBAR (2.5%)
Winner Receives: 97.5 HBAR
```

**Applicable To:**
- All bounty types
- All winner criteria

---

### 2. Split Among Winners ❌ (Not Implemented)

**Description:** Multiple players who achieve the same best performance share the prize equally.

**How It Works:**
- Platform fee deducted first: `Net Prize = Total Prize - (Total Prize × 2.5%)`
- Identify all players with best score (based on winner criteria)
- Split net prize equally: `Each Winner = Net Prize ÷ Number of Winners`

**Example 1: Two-Way Split**
```
Bounty Prize: 100 HBAR
Platform Fee: 2.5 HBAR
Net Prize: 97.5 HBAR
Winners: 2 players (both solved in 4 attempts)
Each Receives: 48.75 HBAR
```

**Example 2: Three-Way Split**
```
Bounty Prize: 150 HBAR
Platform Fee: 3.75 HBAR
Net Prize: 146.25 HBAR
Winners: 3 players (all solved in 180 seconds)
Each Receives: 48.75 HBAR
```

**Applicable To:**
- All bounty types
- Requires exact tie in winner criteria

---

### 3. First to Solve Wins ⚠️ (Partially Implemented)

**Description:** The first player to successfully solve the challenge wins the entire prize, regardless of performance metrics.

**How It Works:**
- Race condition: First completion triggers prize distribution
- No comparison of attempts, time, or other metrics
- Winner receives full prize (minus platform fee)
- Bounty auto-completes after first win

**Example:**
```
Player A: Solves in 5 attempts at 10:00:00
Player B: Solves in 3 attempts at 10:00:05
Winner: Player A (first to complete)
Player A Receives: 97.5 HBAR (from 100 HBAR bounty)
```

**Applicable To:**
- All bounty types
- Particularly relevant for competitive scenarios

---

## Bounty Types

### Simple Bounty

**Description:** Single 5-letter word to guess.

**Prize Distribution:**
- **Winner Take All:** Player with best score (fewest attempts OR fastest time)
- **Split Winners:** All players who achieve same best score
- **First to Solve:** First player to guess correctly

**Winner Criteria Options:**
- `attempts`: Fewest guesses to solve
- `time`: Fastest completion time

---

### Multistage Bounty

**Description:** Multiple words to solve in sequence.

**Prize Distribution:**
- **Winner Take All:** Player who completes most words with best performance
- **Split Winners:** All players who complete same number of words with same performance
- **First to Solve:** First player to complete all stages

**Winner Criteria Options:**
- `attempts`: Fewest total attempts across all words
- `time`: Fastest total completion time
- `words-correct`: Most words solved (useful for partial completion)

**Example Scenario:**
```
Bounty: 3 words (HOUSE, PLANT, TIGER)
Prize: 200 HBAR

Scenario A - Winner Take All (attempts):
- Player A: Completes all 3 words in 10 total attempts
- Player B: Completes all 3 words in 12 total attempts
- Player C: Completes 2 words
Winner: Player A (97.5% of 200 HBAR = 195 HBAR)

Scenario B - Split Winners (attempts):
- Player A: Completes all 3 words in 10 total attempts
- Player B: Completes all 3 words in 10 total attempts
- Player C: Completes all 3 words in 12 total attempts
Winners: Player A & B split (each gets 97.5 HBAR)

Scenario C - First to Solve:
- Player A: Completes all 3 words at 10:00:15
- Player B: Completes all 3 words at 10:00:10
Winner: Player B (first to complete all stages)
```

---

### Time-based Bounty

**Description:** Players must solve within a specific time limit.

**Prize Distribution:**
- **Winner Take All:** Player with best performance within time limit
- **Split Winners:** All players with same best performance
- **First to Solve:** First to solve within time limit

**Winner Criteria Options:**
- `attempts`: Fewest attempts within time limit
- `time`: Fastest completion (redundant for this type, but available)

**Example:**
```
Bounty: Solve within 5 minutes (300 seconds)
Prize: 50 HBAR

Results:
- Player A: Solved in 4 attempts, 180 seconds
- Player B: Solved in 4 attempts, 190 seconds
- Player C: Solved in 5 attempts, 240 seconds
- Player D: Failed (exceeded 300 seconds)

Winner Take All (attempts): Split between Player A & B (24.375 HBAR each)
Winner Take All (time): Player A wins (48.75 HBAR)
First to Solve: Player A wins (48.75 HBAR)
```

---

### Random Words Bounty

**Description:** System randomly selects word(s) from dictionary at bounty start.

**Prize Distribution:**
- **Winner Take All:** Player with best performance
- **Split Winners:** All players with same best performance
- **First to Solve:** First to solve the random word

**Winner Criteria Options:**
- `attempts`: Fewest guesses
- `time`: Fastest completion

**Special Characteristics:**
- Word unknown until bounty activates
- Prevents pre-solving or advantage from word choice
- Equal challenge for all participants

---

### Limited Trials Bounty

**Description:** Players have a maximum number of attempts (e.g., 6 guesses).

**Prize Distribution:**
- **Winner Take All:** Player who solves with best performance
- **Split Winners:** All players with same best performance
- **First to Solve:** First to solve within attempt limit

**Winner Criteria Options:**
- `attempts`: Fewest attempts used (e.g., solved in 3 out of 6 max)
- `time`: Fastest completion among successful solvers

**Example:**
```
Bounty: Max 6 attempts allowed
Prize: 75 HBAR

Results:
- Player A: Solved in 3 attempts
- Player B: Solved in 3 attempts
- Player C: Solved in 5 attempts
- Player D: Failed (used all 6 attempts)

Winner Take All (attempts): Split between Player A & B (36.5625 HBAR each)
First to Solve: Whoever completed first (73.125 HBAR)
```

---

## Winner Criteria Explained

### 1. Fewest Attempts (`attempts`)

**Measurement:** Total number of guesses made to solve the word(s).

**Tracked In:** `bounty_participants.total_attempts`

**Best Score:** Lowest number

**Use Cases:**
- Rewards strategic thinking and word knowledge
- Ideal for skill-based competitions
- Works with all bounty types

**Example:**
```
Word: CRANE
- Player A: STARE, BRAND, CRANE (3 attempts) ← Winner
- Player B: AUDIO, STERN, PRANK, CRANE (4 attempts)
- Player C: HOUSE, PLANT, SLATE, BRAND, CRANE (5 attempts)
```

---

### 2. Fastest Time (`time`)

**Measurement:** Total elapsed time from bounty join to completion (in seconds).

**Tracked In:** `bounty_participants.total_time_seconds`

**Best Score:** Lowest time

**Use Cases:**
- Rewards quick thinking and reaction speed
- Creates competitive pressure
- Good for time-based and first-to-solve modes

**Example:**
```
Word: TIGER
- Player A: 120 seconds ← Winner
- Player B: 145 seconds
- Player C: 180 seconds
```

---

### 3. Most Words Correct (`words-correct`)

**Measurement:** Number of words successfully solved in a multistage bounty.

**Tracked In:** `bounty_participants.words_completed`

**Best Score:** Highest number

**Use Cases:**
- Multistage bounties primarily
- Allows partial completion winners
- Useful when not all players complete all stages

**Example:**
```
Bounty: 5 words (HOUSE, PLANT, TIGER, CRANE, STORM)
- Player A: Completed 5/5 words ← Winner
- Player B: Completed 4/5 words
- Player C: Completed 3/5 words
- Player D: Completed 2/5 words
```

**With Split Winners:**
```
- Player A: Completed 5/5 words
- Player B: Completed 5/5 words
- Player C: Completed 4/5 words
Winners: Player A & B split the prize
```

---

## Platform Fee Structure

**Fee Percentage:** 2.5% (250 basis points)

**Calculation:**
```
Platform Fee = Prize Amount × 0.025
Net Prize = Prize Amount - Platform Fee
```

**Examples:**
- 10 HBAR bounty → 0.25 HBAR fee → 9.75 HBAR to winner(s)
- 100 HBAR bounty → 2.5 HBAR fee → 97.5 HBAR to winner(s)
- 1000 HBAR bounty → 25 HBAR fee → 975 HBAR to winner(s)

**Fee Distribution:**
- Accumulated in smart contract
- Withdrawable by contract owner
- Used for platform maintenance and development

---

## Smart Contract Prize Flow

### Current Implementation (Winner Take All)

1. **Bounty Creation:**
   ```solidity
   createBounty(bountyId, solutionHash, deadline, metadata) payable
   // Prize deposited in contract
   ```

2. **Completion:**
   ```solidity
   completeBounty(bountyId, winnerAddress, solution)
   // Verify solution matches hash
   // Verify winner is participant
   // Calculate: netPrize = prize - (prize × 2.5%)
   // Transfer netPrize to winner
   // Accumulate platform fee
   ```

3. **Event Emitted:**
   ```solidity
   event BountyCompleted(
     bytes32 indexed bountyId,
     address indexed winner,
     uint256 netPrize,
     uint256 platformFee
   )
   ```

### Planned Implementation (Multi-Winner Support)

```solidity
completeBountyMultiWinner(
  bytes32 bountyId,
  address[] memory winners,
  string calldata solution
)
// Verify solution
// Calculate net prize after platform fee
// Split net prize equally: splitAmount = netPrize / winners.length
// Transfer splitAmount to each winner
// Emit event with all winners and amounts
```

---

## Database Tracking

### Tables Involved

**bounties:**
- `prize_amount`: Total prize pool in HBAR
- `prize_distribution`: Distribution type (winner-take-all, split-winners, first-to-solve)
- `winner_criteria`: How to determine winner (time, attempts, words-correct)

**bounty_participants:**
- `total_attempts`: Number of guesses made
- `total_time_seconds`: Time taken to complete
- `words_completed`: Number of words solved
- `is_winner`: Boolean flag for winners
- `prize_amount_won`: HBAR amount received
- `prize_transaction_hash`: Blockchain transaction hash

**payment_transactions:**
- Records all HBAR movements
- Types: 'deposit', 'prize_payout', 'refund'
- Links to bounty and user

---

## Edge Cases & Special Scenarios

### Scenario 1: No Winners (Bounty Expires)

**What Happens:**
- Bounty reaches deadline with no successful solvers
- Creator can claim refund via `claimExpiredBountyRefund()`
- Full prize amount returned (no platform fee)
- Bounty status: `expired`

### Scenario 2: All Participants Fail

**What Happens:**
- All players used max attempts or exceeded time limit
- Treated same as expired bounty
- Creator receives full refund
- No winners declared

### Scenario 3: Partial Completion (Multistage)

**With `words-correct` Criteria:**
- Winner(s) = Players who completed most words
- Example: If best is 3/5 words, those players win

**With `attempts` or `time` Criteria:**
- Only players who completed ALL words are eligible
- Partial completions don't qualify for prize

### Scenario 4: Exact Ties

**Winner Take All Mode:**
- Should trigger split-winner logic (if implemented)
- Currently: First participant in database order wins (unintended behavior)

**Split Winners Mode:**
- Intended behavior: All tied players share equally
- Example: 3 players tie with 4 attempts → each gets 33.33% of net prize

**First to Solve Mode:**
- No ties possible (timestamp resolution)
- First timestamp wins

### Scenario 5: Race Condition (First to Solve)

**Problem:**
- Two players solve simultaneously
- Backend receives both completion requests

**Solution:**
- Database transaction lock on bounty completion
- First transaction to commit wins
- Second transaction fails with "Bounty already completed" error
- Loser's submission recorded but no prize awarded

### Scenario 6: Bounty Cancellation

**Before Participants Join:**
- Creator can cancel with `cancelBounty()`
- Full refund issued
- No platform fee

**After Participants Join:**
- Cancellation not allowed (prevents creator from backing out)
- Bounty must run to completion or expiration

---

## Implementation Status

### ✅ Implemented Features

1. **Winner Take All Distribution**
   - Smart contract function: `completeBounty()`
   - Platform fee calculation (2.5%)
   - Single winner payment
   - Transaction tracking

2. **Bounty Types**
   - Simple, Multistage, Time-based, Random words, Limited trials
   - Database schema defined
   - Frontend UI for type selection

3. **Winner Criteria**
   - Database tracking for attempts, time, words completed
   - Frontend configuration options

4. **Refund System**
   - Expired bounty refunds
   - Early cancellation (no participants)

### ❌ Not Yet Implemented

1. **Split Among Winners**
   - Smart contract multi-winner function
   - Backend winner determination logic
   - Prize split calculations
   - Multiple payment distributions

2. **First to Solve (Full)**
   - Auto-completion on first win
   - Race condition handling
   - Immediate prize distribution

3. **Advanced Winner Logic**
   - Tie detection algorithms
   - Partial completion handling (multistage)
   - Criteria-based winner selection automation

4. **Prize Distribution Automation**
   - Automatic winner determination when bounty ends
   - Scheduled job to complete bounties
   - Off-chain oracle for solution verification

---

## Developer Implementation Guide

### Adding Multi-Winner Support

**Step 1: Update Smart Contract**

```solidity
// Add to WordleBountyEscrow.sol
function completeBountyMultiWinner(
    bytes32 bountyId,
    address[] memory winners,
    string calldata solution
) external onlyOwner bountyExists(bountyId) bountyActive(bountyId) {
    require(winners.length > 0, "At least one winner required");
    require(winners.length <= bounties[bountyId].participantCount, "Too many winners");

    // Verify solution
    bytes32 providedHash = keccak256(abi.encodePacked(solution));
    require(providedHash == bounties[bountyId].solutionHash, "Invalid solution");

    Bounty storage bounty = bounties[bountyId];

    // Calculate prize distribution
    (uint256 netPrize, uint256 platformFee) = calculateNetPrize(bounty.prizeAmount);
    uint256 prizePerWinner = netPrize / winners.length;

    // Update bounty state
    bounty.isCompleted = true;
    bounty.isActive = false;
    bounty.status = BountyStatus.Completed;

    // Accumulate platform fee
    accumulatedFees += platformFee;

    // Distribute to each winner
    for (uint256 i = 0; i < winners.length; i++) {
        require(participants[bountyId][winners[i]], "Non-participant in winner list");
        (bool success, ) = winners[i].call{value: prizePerWinner}("");
        require(success, "Prize transfer failed");

        emit WinnerPaid(bountyId, winners[i], prizePerWinner);
    }

    emit BountyCompletedMultiWinner(bountyId, winners, prizePerWinner, platformFee);
}
```

**Step 2: Create Backend Winner Logic**

```typescript
// src/utils/bounty/winner-determination.ts
export async function determineWinners(bountyId: string): Promise<string[]> {
  const bounty = await getBounty(bountyId);
  const participants = await getCompletedParticipants(bountyId);

  if (participants.length === 0) return [];

  // Sort by winner criteria
  let sorted: Participation[];
  switch (bounty.winner_criteria) {
    case 'attempts':
      sorted = participants.sort((a, b) => a.total_attempts - b.total_attempts);
      break;
    case 'time':
      sorted = participants.sort((a, b) => a.total_time_seconds - b.total_time_seconds);
      break;
    case 'words-correct':
      sorted = participants.sort((a, b) => b.words_completed - a.words_completed);
      break;
  }

  // Handle distribution type
  if (bounty.prize_distribution === 'winner-take-all') {
    return [sorted[0].user_id]; // Single winner
  } else if (bounty.prize_distribution === 'split-winners') {
    // Find all with same best score
    const bestScore = getBestScore(sorted[0], bounty.winner_criteria);
    return sorted
      .filter(p => getBestScore(p, bounty.winner_criteria) === bestScore)
      .map(p => p.user_id);
  } else if (bounty.prize_distribution === 'first-to-solve') {
    // Already handled in real-time completion
    return [sorted[0].user_id];
  }

  return [];
}
```

**Step 3: Update EscrowService**

```typescript
// src/contracts/EscrowService.ts
async completeBountyMultiWinner(
  bountyId: string,
  winners: string[],
  solution: string
): Promise<ContractTransactionResponse> {
  const contract = await this.getContract();
  const tx = await contract.completeBountyMultiWinner(
    ethers.id(bountyId),
    winners,
    solution
  );
  return tx;
}
```

---

## Testing Scenarios

### Test Case 1: Single Winner (Winner Take All)
- Create 100 HBAR bounty
- 3 players participate
- Player A: 4 attempts
- Player B: 5 attempts
- Player C: 6 attempts
- **Expected:** Player A receives 97.5 HBAR

### Test Case 2: Two-Way Split
- Create 100 HBAR bounty with split-winners
- 4 players participate
- Player A: 4 attempts
- Player B: 4 attempts
- Player C: 5 attempts
- Player D: 6 attempts
- **Expected:** Player A & B each receive 48.75 HBAR

### Test Case 3: First to Solve
- Create 50 HBAR bounty with first-to-solve
- Player A solves at 10:00:00
- Player B solves at 10:00:01 (faster time, fewer attempts)
- **Expected:** Player A receives 48.75 HBAR (first completion)

### Test Case 4: Multistage Partial
- Create 200 HBAR bounty, 5 words, winner criteria: words-correct
- Player A: Completes 3 words
- Player B: Completes 3 words
- Player C: Completes 2 words
- **Expected:** Player A & B split 195 HBAR (97.5 HBAR each)

### Test Case 5: No Winners
- Create 75 HBAR bounty, 6 max attempts
- All 3 players fail to solve
- **Expected:** Creator receives full 75 HBAR refund

---

## Future Enhancements

1. **Tiered Prizes**
   - 1st place: 50%, 2nd place: 30%, 3rd place: 20%
   - Configurable prize structure

2. **Bonus Prizes**
   - Extra rewards for special achievements
   - Fastest solve bonus
   - Perfect solve bonus (1 attempt)

3. **Progressive Jackpot**
   - Unclaimed prizes roll over to next bounty
   - Accumulating prize pool

4. **Tournament Mode**
   - Multiple rounds
   - Elimination brackets
   - Grand prize for final winner

5. **NFT Rewards**
   - Achievement NFTs for winners
   - Collectible badges
   - Proof of participation

---

## Support & Questions

For questions about prize distribution:
- Check this guide first
- Review smart contract code: `contracts/WordleBountyEscrow.sol`
- Examine database schema: `supabase/migrations/001_initial_schema.sql`
- Test on Hedera Testnet before mainnet deployment

**Key Resources:**
- [Smart Contract README](SMART_CONTRACT_README.md)
- [Database Setup Guide](setup-database.md)
- [Hedera Key Types Guide](HEDERA_KEY_TYPES_GUIDE.md)
