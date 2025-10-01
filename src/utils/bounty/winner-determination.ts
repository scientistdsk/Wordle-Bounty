/**
 * Winner Determination Logic
 * Determines winner(s) based on bounty type, distribution method, and winner criteria
 */

import { Bounty, Participation } from '../supabase/api';

export interface WinnerResult {
  winners: string[]; // Array of user wallet addresses
  prizePerWinner: number;
  totalPrize: number;
  platformFee: number;
  netPrize: number;
  reason: string; // Explanation of why these winners were selected
}

/**
 * Platform fee in basis points (2.5%)
 */
const PLATFORM_FEE_BPS = 250;

/**
 * Calculate platform fee and net prize
 */
export function calculatePrizeSplit(totalPrize: number, winnerCount: number): {
  platformFee: number;
  netPrize: number;
  prizePerWinner: number;
} {
  const platformFee = (totalPrize * PLATFORM_FEE_BPS) / 10000;
  const netPrize = totalPrize - platformFee;
  const prizePerWinner = winnerCount > 0 ? netPrize / winnerCount : 0;

  return {
    platformFee,
    netPrize,
    prizePerWinner
  };
}

/**
 * Get the score for a participant based on winner criteria
 */
function getParticipantScore(
  participant: Participation,
  criteria: 'time' | 'attempts' | 'words-correct'
): number {
  switch (criteria) {
    case 'time':
      return participant.total_time_seconds;
    case 'attempts':
      return participant.total_attempts;
    case 'words-correct':
      return participant.words_completed;
    default:
      return 0;
  }
}

/**
 * Check if participant is better than current best (lower is better for time/attempts, higher for words-correct)
 */
function isBetterScore(
  score: number,
  bestScore: number,
  criteria: 'time' | 'attempts' | 'words-correct'
): boolean {
  if (criteria === 'words-correct') {
    return score > bestScore; // Higher is better
  }
  return score < bestScore; // Lower is better for time and attempts
}

/**
 * Filter only participants who completed the bounty successfully
 */
function getCompletedParticipants(participants: Participation[]): Participation[] {
  return participants.filter(p => p.status === 'completed' && p.words_completed > 0);
}

/**
 * Determine winners for Winner Take All distribution
 * Returns the single best performer(s) based on criteria
 */
function determineWinnerTakeAll(
  participants: Participation[],
  criteria: 'time' | 'attempts' | 'words-correct' | 'first-to-solve',
  bountyType: string
): string[] {
  // Handle first-to-solve separately
  if (criteria === 'first-to-solve') {
    return determineFirstToSolve(participants);
  }
  const completed = getCompletedParticipants(participants);

  if (completed.length === 0) {
    return [];
  }

  // For multistage bounties with words-correct criteria, only consider those who completed all words
  // (assuming the first participant's words_completed represents the total if they completed all)
  const maxPossibleWords = Math.max(...completed.map(p => p.words_completed));

  let eligible = completed;
  if (bountyType === 'Multistage' && criteria !== 'words-correct') {
    // For multistage with time/attempts criteria, only fully completed participants qualify
    eligible = completed.filter(p => p.words_completed === maxPossibleWords);

    if (eligible.length === 0) {
      return [];
    }
  }

  // Find the best score
  const scores = eligible.map(p => getParticipantScore(p, criteria));
  let bestScore = scores[0];

  for (const score of scores) {
    if (isBetterScore(score, bestScore, criteria)) {
      bestScore = score;
    }
  }

  // Return all participants with the best score
  return eligible
    .filter(p => getParticipantScore(p, criteria) === bestScore)
    .map(p => p.user_id);
}

/**
 * Determine winners for Split Winners distribution
 * Returns all participants with the best score (automatically splits prize)
 */
function determineSplitWinners(
  participants: Participation[],
  criteria: 'time' | 'attempts' | 'words-correct' | 'first-to-solve',
  bountyType: string
): string[] {
  // First-to-solve should never use split-winners, but handle it gracefully
  if (criteria === 'first-to-solve') {
    return determineFirstToSolve(participants); // Returns single winner
  }
  // Same logic as Winner Take All, but designed to return multiple winners on ties
  return determineWinnerTakeAll(participants, criteria, bountyType);
}

/**
 * Determine winner for First to Solve distribution
 * Returns the participant who completed first (by timestamp)
 */
function determineFirstToSolve(participants: Participation[]): string[] {
  const completed = getCompletedParticipants(participants);

  if (completed.length === 0) {
    return [];
  }

  // Sort by completion timestamp (earliest first)
  const sorted = completed.sort((a, b) => {
    const timeA = a.completed_at ? new Date(a.completed_at).getTime() : Infinity;
    const timeB = b.completed_at ? new Date(b.completed_at).getTime() : Infinity;
    return timeA - timeB;
  });

  // Return only the first to complete
  return [sorted[0].user_id];
}

/**
 * Main function to determine winners based on bounty configuration
 *
 * NEW STRUCTURE (after refactor):
 * - Winner Criteria (how to find best performer): time, attempts, words-correct, first-to-solve
 * - Prize Distribution (how to split prize): winner-take-all, split-winners
 */
export function determineWinners(
  bounty: Bounty,
  participants: Participation[]
): WinnerResult {
  let winners: string[] = [];
  let reason: string = '';

  // Step 1: Determine winner(s) based on criteria
  // Step 2: Apply prize distribution logic

  if (bounty.prize_distribution === 'winner-take-all') {
    // Winner Take All: Only one winner (or first of tied winners)
    const topPerformers = determineWinnerTakeAll(participants, bounty.winner_criteria, bounty.bounty_type);
    winners = topPerformers.length > 0 ? [topPerformers[0]] : [];
    reason = `Winner Take All - Best by ${bounty.winner_criteria}`;
  } else if (bounty.prize_distribution === 'split-winners') {
    // Split Winners: All tied top performers share prize
    winners = determineSplitWinners(participants, bounty.winner_criteria, bounty.bounty_type);
    reason = `Split Winners - All tied for best ${bounty.winner_criteria}`;
  } else {
    reason = 'Unknown distribution type';
  }

  // Calculate prize distribution
  const { platformFee, netPrize, prizePerWinner } = calculatePrizeSplit(
    bounty.prize_amount,
    winners.length
  );

  return {
    winners,
    prizePerWinner,
    totalPrize: bounty.prize_amount,
    platformFee,
    netPrize,
    reason
  };
}

/**
 * Validate that all winners are actual participants in the bounty
 */
export function validateWinners(
  winners: string[],
  participants: Participation[]
): boolean {
  const participantIds = new Set(participants.map(p => p.user_id));
  return winners.every(winnerId => participantIds.has(winnerId));
}

/**
 * Generate explanation text for why specific winners were selected
 */
export function explainWinnerSelection(
  bounty: Bounty,
  participants: Participation[],
  winners: string[]
): string {
  if (winners.length === 0) {
    return 'No participants completed the bounty successfully.';
  }

  const winnerParticipations = participants.filter(p => winners.includes(p.user_id));

  let explanation = `${winners.length} winner(s) selected for ${bounty.name}:\n\n`;

  explanation += `Distribution Type: ${bounty.prize_distribution}\n`;
  explanation += `Winner Criteria: ${bounty.winner_criteria}\n`;
  explanation += `Bounty Type: ${bounty.bounty_type}\n\n`;

  winnerParticipations.forEach((p, index) => {
    explanation += `Winner ${index + 1}:\n`;
    explanation += `  - User ID: ${p.user_id}\n`;
    explanation += `  - Attempts: ${p.total_attempts}\n`;
    explanation += `  - Time: ${p.total_time_seconds}s\n`;
    explanation += `  - Words Completed: ${p.words_completed}\n`;
    explanation += `  - Completed At: ${p.completed_at}\n\n`;
  });

  const { prizePerWinner } = calculatePrizeSplit(bounty.prize_amount, winners.length);
  explanation += `Prize per winner: ${prizePerWinner.toFixed(8)} HBAR\n`;

  return explanation;
}

/**
 * Check if a bounty is ready for completion (has participants who finished)
 */
export function isBountyReadyForCompletion(
  bounty: Bounty,
  participants: Participation[]
): boolean {
  // Check if bounty is expired
  const now = new Date();
  const endTime = bounty.end_time ? new Date(bounty.end_time) : null;

  if (endTime && now > endTime) {
    // Bounty expired - complete if there are any completed participants
    return getCompletedParticipants(participants).length > 0;
  }

  // For "first-to-solve" criteria, complete immediately when someone wins
  if (bounty.winner_criteria === 'first-to-solve') {
    return getCompletedParticipants(participants).length > 0;
  }

  // For other types, wait until deadline or max participants reached
  if (bounty.max_participants && participants.length >= bounty.max_participants) {
    return getCompletedParticipants(participants).length > 0;
  }

  return false;
}
