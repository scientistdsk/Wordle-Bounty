# Prize Distribution Refactor Plan

## Problem Analysis

Currently, the system has a conceptual mismatch:

### Current Structure (Incorrect):
- **Prize Distribution**: winner-take-all, split-winners, **first-to-solve** ❌
- **Winner Criteria**: time, attempts, words-correct

### Issue:
"First to Solve" describes **HOW to determine the winner** (by timestamp), not **HOW to distribute the prize**. It should be a winner criteria alongside time, attempts, and words-correct.

---

## Corrected Structure

### Prize Distribution (2 options):
How to divide the prize among winners:

1. **Winner Take All**
   - Only one winner receives entire prize (after 2.5% platform fee)
   - Even if multiple players tie on criteria, only the first (by timestamp) wins
   - Use case: Competitive bounties where you want a single winner

2. **Split Among Winners**
   - If multiple players achieve the same best score, they share prize equally
   - Prize split calculation: `Net Prize ÷ Number of Tied Winners`
   - Use case: Fair bounties where ties should be rewarded

### Winner Criteria (4 options):
How to determine who has the best performance:

1. **Fewest Attempts**
   - Winner = Player with lowest number of guesses
   - Example: Player A (3 attempts) beats Player B (5 attempts)

2. **Fastest Time**
   - Winner = Player with shortest completion time
   - Example: Player A (120 seconds) beats Player B (180 seconds)

3. **Most Words Correct**
   - Winner = Player who solved the most words (multistage bounties)
   - Example: Player A (5/5 words) beats Player B (3/5 words)

4. **First to Solve** ⭐ (NEW)
   - Winner = First player to submit correct solution (by timestamp)
   - Ignores attempts, time, or score - purely chronological
   - Example: Player A solves at 10:00:00, Player B solves at 10:00:05 → Player A wins

---

## Logical Combinations

### Valid Combinations:

| Prize Distribution | Winner Criteria | Result |
|-------------------|-----------------|--------|
| Winner Take All | Fewest Attempts | Single winner with fewest attempts |
| Winner Take All | Fastest Time | Single winner with fastest time |
| Winner Take All | Most Words | Single winner with most words |
| Winner Take All | First to Solve | First person to solve (always single winner) |
| Split Among Winners | Fewest Attempts | All players tied for fewest attempts split prize |
| Split Among Winners | Fastest Time | All players tied for fastest time split prize |
| Split Among Winners | Most Words | All players tied for most words split prize |
| Split Among Winners | First to Solve | ❌ **DISABLED** - First to Solve always produces single winner |

### UI Rule:
**When "First to Solve" is selected as Winner Criteria:**
- Automatically set Prize Distribution to "Winner Take All"
- Disable "Split Among Winners" option
- Show info tooltip: "First to Solve always produces a single winner"

---

## Examples by Scenario

### Scenario 1: Winner Take All + Fewest Attempts
```
Bounty: 100 HBAR
Players:
- Player A: 4 attempts, completed at 10:00:00
- Player B: 4 attempts, completed at 10:00:05
- Player C: 5 attempts

Result: Player A wins 97.5 HBAR (first with fewest attempts)
```

### Scenario 2: Split Among Winners + Fewest Attempts
```
Bounty: 100 HBAR
Players:
- Player A: 4 attempts
- Player B: 4 attempts
- Player C: 5 attempts

Result: Player A & B each win 48.75 HBAR (tied for fewest)
```

### Scenario 3: Winner Take All + First to Solve
```
Bounty: 100 HBAR
Players:
- Player A: 6 attempts, 240 seconds, completed at 10:00:00
- Player B: 3 attempts, 120 seconds, completed at 10:00:10

Result: Player A wins 97.5 HBAR (first to solve, even with worse score)
```

### Scenario 4: Split Among Winners + Fastest Time
```
Bounty: 150 HBAR
Players:
- Player A: 120 seconds
- Player B: 120 seconds
- Player C: 180 seconds

Result: Player A & B each win 73.125 HBAR (tied for fastest)
```

---

## Implementation Changes Required

### 1. Database Schema Updates

**File**: `supabase/migrations/015_refactor_prize_distribution.sql`

```sql
-- Update winner_criteria enum to add 'first-to-solve'
ALTER TYPE winner_criteria ADD VALUE IF NOT EXISTS 'first-to-solve';

-- Update prize_distribution enum to remove 'first-to-solve'
-- Note: Cannot directly remove enum value in PostgreSQL, need to recreate

-- Create new enum without 'first-to-solve'
CREATE TYPE prize_distribution_new AS ENUM (
    'winner-take-all',
    'split-winners'
);

-- Migrate existing 'first-to-solve' to 'winner-take-all'
UPDATE bounties
SET prize_distribution = 'winner-take-all'::text::prize_distribution
WHERE prize_distribution = 'first-to-solve'::text::prize_distribution;

-- Add winner_criteria = 'first-to-solve' for those bounties
UPDATE bounties
SET winner_criteria = 'first-to-solve'::text::winner_criteria
WHERE prize_distribution = 'winner-take-all'::text::prize_distribution
  AND winner_criteria = 'time'; -- Assume old first-to-solve used time

-- Replace old enum with new one
ALTER TABLE bounties
  ALTER COLUMN prize_distribution TYPE prize_distribution_new
  USING prize_distribution::text::prize_distribution_new;

DROP TYPE prize_distribution;
ALTER TYPE prize_distribution_new RENAME TO prize_distribution;
```

### 2. TypeScript Type Updates

**Files to Update**:
- `src/components/CreateBountyPage.tsx`
- `src/components/BountyCard.tsx`
- `src/utils/supabase/api.ts`
- `src/utils/bounty/winner-determination.ts`

**Changes**:
```typescript
// OLD
type PrizeDistribution = 'winner-take-all' | 'split-winners' | 'first-to-solve';
type WinnerCriteria = 'time' | 'attempts' | 'words-correct';

// NEW
type PrizeDistribution = 'winner-take-all' | 'split-winners';
type WinnerCriteria = 'time' | 'attempts' | 'words-correct' | 'first-to-solve';
```

### 3. CreateBountyPage UI Updates

**Add Tooltips**:
```tsx
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';
import { Info } from 'lucide-react';

// Winner Criteria tooltips
const criteriaTooltips = {
  'attempts': 'Winner is the player who solves using the least number of guesses.',
  'time': 'Winner is the player who completes the puzzle in the shortest time.',
  'words-correct': 'Winner is the player who solves the most words in a multistage bounty.',
  'first-to-solve': 'Winner is the first player to submit a correct solution. Always produces a single winner.'
};

// Prize Distribution tooltips
const distributionTooltips = {
  'winner-take-all': 'Only one winner receives the entire prize (after platform fee).',
  'split-winners': 'If multiple players tie on the winning criteria, they equally share the prize (after platform fee).'
};
```

**Conditional Logic**:
```tsx
// Disable Split Among Winners when First to Solve is selected
const isSplitDisabled = form.winnerCriteria === 'first-to-solve';

useEffect(() => {
  if (form.winnerCriteria === 'first-to-solve' && form.prizeDistribution === 'split-winners') {
    updateForm('prizeDistribution', 'winner-take-all');
  }
}, [form.winnerCriteria]);
```

### 4. Winner Determination Logic Updates

**File**: `src/utils/bounty/winner-determination.ts`

Update the `determineWinners()` function to handle the new structure:

```typescript
export function determineWinners(
  bounty: Bounty,
  participants: Participation[]
): WinnerResult {
  let winners: string[] = [];
  let reason: string = '';

  // Step 1: Determine best performer(s) based on winner criteria
  let topPerformers: string[] = [];

  switch (bounty.winner_criteria) {
    case 'attempts':
      topPerformers = findBestByAttempts(participants);
      reason = 'Fewest attempts';
      break;
    case 'time':
      topPerformers = findBestByTime(participants);
      reason = 'Fastest time';
      break;
    case 'words-correct':
      topPerformers = findBestByWordsCorrect(participants);
      reason = 'Most words correct';
      break;
    case 'first-to-solve':
      topPerformers = [findFirstToSolve(participants)];
      reason = 'First to solve';
      break;
  }

  // Step 2: Apply prize distribution logic
  if (bounty.prize_distribution === 'winner-take-all') {
    // Take only the first of top performers (or first by timestamp if multiple)
    winners = [topPerformers[0]];
  } else if (bounty.prize_distribution === 'split-winners') {
    // Award all top performers
    winners = topPerformers;
  }

  // Calculate prize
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
```

### 5. BountyCard Display Updates

Update labels and logic:

```tsx
const criteriaLabels = {
  'time': 'Fastest Time',
  'attempts': 'Fewest Attempts',
  'words-correct': 'Most Words',
  'first-to-solve': 'First to Solve'
};

const distributionLabels = {
  'winner-take-all': 'Winner Take All',
  'split-winners': 'Split Winners'
};

const distributionIcons = {
  'winner-take-all': Award,
  'split-winners': Share2
};
```

### 6. Database Function Updates

**File**: `supabase/migrations/016_update_winner_functions.sql`

Update `determine_bounty_winners()` to handle the new criteria:

```sql
CREATE OR REPLACE FUNCTION determine_bounty_winners(p_bounty_id UUID)
RETURNS TABLE (...) AS $$
DECLARE
    v_bounty RECORD;
    v_best_score INTEGER;
BEGIN
    SELECT * INTO v_bounty FROM bounties WHERE id = p_bounty_id;

    -- Determine best performers based on winner_criteria
    CASE v_bounty.winner_criteria
        WHEN 'first-to-solve' THEN
            -- Return earliest completer
            RETURN QUERY
            SELECT ...
            ORDER BY bp.completed_at ASC
            LIMIT 1;

        WHEN 'attempts' THEN
            -- Find all with minimum attempts
            ...

        WHEN 'time' THEN
            -- Find all with minimum time
            ...

        WHEN 'words-correct' THEN
            -- Find all with maximum words
            ...
    END CASE;

    -- Note: prize_distribution logic now handled in application layer
END;
$$ LANGUAGE plpgsql;
```

### 7. Documentation Updates

Update the following files:
- `PRIZE_DISTRIBUTION_GUIDE.md` - Complete rewrite with new structure
- `README.md` - Update prize distribution explanation
- `CLAUDE.md` - Update architecture notes

---

## Migration Strategy

### Phase 1: Database Migration
1. Run migration to update enums
2. Migrate existing bounties from old structure to new
3. Test database functions

### Phase 2: Backend Updates
1. Update TypeScript types
2. Update winner determination logic
3. Update EscrowService (no changes needed)
4. Test with mock data

### Phase 3: Frontend Updates
1. Update CreateBountyPage with new UI
2. Add tooltips with Info icons
3. Add conditional logic for First to Solve
4. Update BountyCard display
5. Test all combinations

### Phase 4: Testing
1. Create test bounties for each combination
2. Verify winner selection works correctly
3. Test edge cases (ties, single player, etc.)
4. Verify smart contract integration

### Phase 5: Documentation
1. Update all markdown files
2. Create user-facing guide
3. Update API documentation

---

## Testing Checklist

### Unit Tests Required:

**Winner Determination**:
- ✅ Winner Take All + Fewest Attempts (single winner)
- ✅ Winner Take All + Fastest Time (single winner)
- ✅ Winner Take All + Most Words (single winner)
- ✅ Winner Take All + First to Solve (single winner)
- ✅ Split Winners + Fewest Attempts (multiple tied winners)
- ✅ Split Winners + Fastest Time (multiple tied winners)
- ✅ Split Winners + Most Words (multiple tied winners)
- ❌ Split Winners + First to Solve (should be prevented by UI)

**Edge Cases**:
- ✅ Tie with Winner Take All → First by timestamp wins
- ✅ Tie with Split Winners → All tied winners share
- ✅ First to Solve with bad score → Still wins
- ✅ Single participant → Always wins
- ✅ No completed participants → No winners

---

## UI Mockup

### Winner Criteria Section:
```
┌────────────────────────────────────────────┐
│ Winner Criteria                     [ℹ️]   │
│                                             │
│ ○ Fewest Attempts                          │
│ ○ Fastest Time                             │
│ ○ Most Words Correct                       │
│ ● First to Solve                           │
│                                             │
│ ℹ️ Winner is the first player to submit   │
│   a correct solution. Always produces      │
│   a single winner.                         │
└────────────────────────────────────────────┘
```

### Prize Distribution Section:
```
┌────────────────────────────────────────────┐
│ Prize Distribution               [ℹ️]      │
│                                             │
│ ● Winner Take All                          │
│ ○ Split Among Winners          [DISABLED]  │
│                                             │
│ ℹ️ Only one winner receives the entire    │
│   prize (after platform fee).              │
│                                             │
│ ⚠️ Split Among Winners is disabled        │
│   because First to Solve always           │
│   produces a single winner.                │
└────────────────────────────────────────────┘
```

---

## Benefits of This Refactor

1. **Conceptual Clarity**: Prize distribution and winner criteria are now properly separated
2. **More Flexibility**: 4 criteria × 2 distributions = 8 possible combinations (was 3 × 3 = 9 with invalid combos)
3. **Better UX**: UI prevents invalid configurations automatically
4. **Clearer Code**: Logic is easier to understand and maintain
5. **Accurate Documentation**: No more confusion about what "first-to-solve" means

---

## Timeline Estimate

- **Database Migration**: 2 hours
- **Backend Updates**: 3 hours
- **Frontend Updates**: 4 hours
- **Testing**: 3 hours
- **Documentation**: 2 hours

**Total**: ~14 hours (2 work days)

---

## Rollback Plan

If issues arise:
1. Keep old database enum types temporarily
2. Add backward compatibility layer in code
3. Gradually migrate bounties
4. Remove old code once all bounties migrated

---

## Questions to Resolve

1. **Existing Bounties**: How to handle bounties created with old structure?
   - Suggested: Auto-migrate "first-to-solve" distribution → "winner-take-all" + "first-to-solve" criteria

2. **Default Values**: What should be the defaults?
   - Suggested: Winner Take All + Fewest Attempts

3. **Smart Contract**: Does contract need updates?
   - Answer: No, contract already handles multi-winner. Just need to call correct function.

---

## Success Criteria

Refactor is complete when:
- ✅ All database migrations run successfully
- ✅ All TypeScript types updated
- ✅ UI prevents invalid combinations
- ✅ Tooltips display correctly
- ✅ Winner determination logic works for all 8 combinations
- ✅ Test bounties complete successfully
- ✅ Documentation fully updated
- ✅ No breaking changes for existing functionality
