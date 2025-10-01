-- Part 2: Refactor Prize Distribution Structure
-- Move 'first-to-solve' from prize_distribution to winner_criteria
-- This migration assumes 015a has already been run and committed

-- This makes the system more logically consistent:
-- - Prize Distribution = HOW to divide the prize (winner-take-all vs split)
-- - Winner Criteria = HOW to determine who wins (time, attempts, words, first-to-solve)

-- Step 1: Create new prize_distribution enum without 'first-to-solve'
DO $$
BEGIN
    -- Only create if it doesn't exist (for idempotency)
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'prize_distribution_new') THEN
        CREATE TYPE prize_distribution_new AS ENUM (
            'winner-take-all',
            'split-winners'
        );
    END IF;
END $$;

-- Step 2: Migrate existing bounties that used 'first-to-solve' distribution
-- Update winner_criteria for bounties that have first-to-solve distribution
UPDATE bounties
SET winner_criteria = 'first-to-solve'::winner_criteria
WHERE prize_distribution::text = 'first-to-solve';

-- Update prize_distribution for those bounties to winner-take-all
UPDATE bounties
SET prize_distribution = 'winner-take-all'::prize_distribution
WHERE prize_distribution::text = 'first-to-solve';

-- Step 3: Migrate the column to use the new enum type
-- First, drop the default value (required for enum type change)
ALTER TABLE bounties
    ALTER COLUMN prize_distribution DROP DEFAULT;

-- Convert to text to allow the type change
ALTER TABLE bounties
    ALTER COLUMN prize_distribution TYPE TEXT;

-- Then convert back to the new enum
ALTER TABLE bounties
    ALTER COLUMN prize_distribution TYPE prize_distribution_new
    USING prize_distribution::text::prize_distribution_new;

-- Step 4: Drop the old enum and rename the new one
DROP TYPE IF EXISTS prize_distribution CASCADE;
ALTER TYPE prize_distribution_new RENAME TO prize_distribution;

-- Restore the default value with the new enum
ALTER TABLE bounties
    ALTER COLUMN prize_distribution SET DEFAULT 'winner-take-all'::prize_distribution;

-- Ensure column is NOT NULL
ALTER TABLE bounties
    ALTER COLUMN prize_distribution SET NOT NULL;

-- Step 5: Add constraint to ensure logical consistency
-- If winner_criteria is 'first-to-solve', prize_distribution must be 'winner-take-all'
DO $$
BEGIN
    -- Only add constraint if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'check_first_to_solve_distribution'
    ) THEN
        ALTER TABLE bounties
        ADD CONSTRAINT check_first_to_solve_distribution
        CHECK (
            (winner_criteria != 'first-to-solve') OR
            (winner_criteria = 'first-to-solve' AND prize_distribution = 'winner-take-all')
        );
    END IF;
END $$;

-- Step 6: Add comment to document the constraint
COMMENT ON CONSTRAINT check_first_to_solve_distribution ON bounties IS
'Ensures that when winner_criteria is first-to-solve, prize_distribution must be winner-take-all since first-to-solve always produces a single winner';

-- Step 7: Update any existing bounties to ensure they meet the constraint
UPDATE bounties
SET prize_distribution = 'winner-take-all'
WHERE winner_criteria = 'first-to-solve'
  AND prize_distribution::text != 'winner-take-all';

-- Step 8: Add indexes for common queries
CREATE INDEX IF NOT EXISTS idx_bounties_winner_criteria
ON bounties(winner_criteria)
WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_bounties_prize_distribution
ON bounties(prize_distribution)
WHERE status = 'active';

-- Add comments
COMMENT ON TYPE prize_distribution IS
'Defines how to divide the prize: winner-take-all (single winner) or split-winners (share among tied winners)';

COMMENT ON COLUMN bounties.prize_distribution IS
'How to distribute the prize: winner-take-all or split-winners';

COMMENT ON COLUMN bounties.winner_criteria IS
'How to determine the winner: time, attempts, words-correct, or first-to-solve';
