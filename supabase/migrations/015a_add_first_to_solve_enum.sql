-- Part 1: Add 'first-to-solve' to winner_criteria enum
-- This must be in a separate migration because PostgreSQL requires
-- enum values to be committed before they can be used

-- Add 'first-to-solve' to winner_criteria enum
DO $$
BEGIN
    -- Check if the value already exists to make migration idempotent
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum
        WHERE enumlabel = 'first-to-solve'
        AND enumtypid = 'winner_criteria'::regtype
    ) THEN
        ALTER TYPE winner_criteria ADD VALUE 'first-to-solve';
    END IF;
END $$;

-- Add comment explaining the enum value
COMMENT ON TYPE winner_criteria IS
'Defines how to determine the winner: time (fastest), attempts (fewest), words-correct (most), first-to-solve (chronological)';
