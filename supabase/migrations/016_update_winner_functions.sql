-- Update Winner Selection Functions for New Structure
-- Now first-to-solve is a winner_criteria, not a prize_distribution

-- Drop and recreate determine_bounty_winners function with updated logic
DROP FUNCTION IF EXISTS determine_bounty_winners(UUID);

CREATE OR REPLACE FUNCTION determine_bounty_winners(p_bounty_id UUID)
RETURNS TABLE (
    winner_wallet_address VARCHAR,
    winner_user_id UUID,
    score_value INTEGER,
    score_type VARCHAR
) AS $$
DECLARE
    v_bounty RECORD;
    v_best_score INTEGER;
BEGIN
    -- Get bounty details
    SELECT * INTO v_bounty
    FROM bounties
    WHERE id = p_bounty_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bounty not found: %', p_bounty_id;
    END IF;

    -- Determine winners based on winner_criteria (not prize_distribution anymore)
    CASE v_bounty.winner_criteria
        WHEN 'first-to-solve' THEN
            -- Return the first participant to complete (by timestamp)
            RETURN QUERY
            SELECT
                u.wallet_address,
                bp.user_id,
                bp.total_attempts as score_value,
                'first-to-solve' as score_type
            FROM bounty_participants bp
            JOIN users u ON bp.user_id = u.id
            WHERE bp.bounty_id = p_bounty_id
              AND bp.status = 'completed'
              AND bp.words_completed > 0
            ORDER BY bp.completed_at ASC
            LIMIT 1;

        WHEN 'attempts' THEN
            -- Find minimum attempts among completed participants
            SELECT MIN(bp.total_attempts) INTO v_best_score
            FROM bounty_participants bp
            WHERE bp.bounty_id = p_bounty_id
              AND bp.status = 'completed'
              AND bp.words_completed > 0;

            -- Return all participants with minimum attempts
            RETURN QUERY
            SELECT
                u.wallet_address,
                bp.user_id,
                bp.total_attempts as score_value,
                'attempts' as score_type
            FROM bounty_participants bp
            JOIN users u ON bp.user_id = u.id
            WHERE bp.bounty_id = p_bounty_id
              AND bp.status = 'completed'
              AND bp.words_completed > 0
              AND bp.total_attempts = v_best_score
            ORDER BY bp.completed_at ASC;

        WHEN 'time' THEN
            -- Find minimum time among completed participants
            SELECT MIN(bp.total_time_seconds) INTO v_best_score
            FROM bounty_participants bp
            WHERE bp.bounty_id = p_bounty_id
              AND bp.status = 'completed'
              AND bp.words_completed > 0;

            -- Return all participants with minimum time
            RETURN QUERY
            SELECT
                u.wallet_address,
                bp.user_id,
                bp.total_time_seconds as score_value,
                'time' as score_type
            FROM bounty_participants bp
            JOIN users u ON bp.user_id = u.id
            WHERE bp.bounty_id = p_bounty_id
              AND bp.status = 'completed'
              AND bp.words_completed > 0
              AND bp.total_time_seconds = v_best_score
            ORDER BY bp.completed_at ASC;

        WHEN 'words-correct' THEN
            -- Find maximum words completed
            SELECT MAX(bp.words_completed) INTO v_best_score
            FROM bounty_participants bp
            WHERE bp.bounty_id = p_bounty_id
              AND bp.status = 'completed'
              AND bp.words_completed > 0;

            -- Return all participants with maximum words completed
            RETURN QUERY
            SELECT
                u.wallet_address,
                bp.user_id,
                bp.words_completed as score_value,
                'words-correct' as score_type
            FROM bounty_participants bp
            JOIN users u ON bp.user_id = u.id
            WHERE bp.bounty_id = p_bounty_id
              AND bp.status = 'completed'
              AND bp.words_completed > 0
              AND bp.words_completed = v_best_score
            ORDER BY bp.completed_at ASC;

        ELSE
            RAISE EXCEPTION 'Unknown winner criteria: %', v_bounty.winner_criteria;
    END CASE;
END;
$$ LANGUAGE plpgsql;

-- Update is_bounty_ready_for_completion function
DROP FUNCTION IF EXISTS is_bounty_ready_for_completion(UUID);

CREATE OR REPLACE FUNCTION is_bounty_ready_for_completion(p_bounty_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_bounty RECORD;
    v_completed_count INTEGER;
    v_now TIMESTAMP WITH TIME ZONE := NOW();
BEGIN
    -- Get bounty details
    SELECT * INTO v_bounty
    FROM bounties
    WHERE id = p_bounty_id;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    -- Check if bounty is already completed or not active
    IF v_bounty.status != 'active' THEN
        RETURN FALSE;
    END IF;

    -- Count completed participants
    SELECT COUNT(*) INTO v_completed_count
    FROM bounty_participants
    WHERE bounty_id = p_bounty_id
      AND status = 'completed'
      AND words_completed > 0;

    -- No completed participants = not ready
    IF v_completed_count = 0 THEN
        RETURN FALSE;
    END IF;

    -- Check based on winner_criteria (not prize_distribution)
    CASE v_bounty.winner_criteria
        WHEN 'first-to-solve' THEN
            -- Ready immediately when someone completes
            RETURN TRUE;

        WHEN 'attempts', 'time', 'words-correct' THEN
            -- Check if bounty expired
            IF v_bounty.end_time IS NOT NULL AND v_now >= v_bounty.end_time THEN
                RETURN TRUE;
            END IF;

            -- Check if max participants reached
            IF v_bounty.max_participants IS NOT NULL AND
               v_bounty.participant_count >= v_bounty.max_participants THEN
                RETURN TRUE;
            END IF;

            RETURN FALSE;

        ELSE
            RETURN FALSE;
    END CASE;
END;
$$ LANGUAGE plpgsql;

-- Add comment explaining the refactor
COMMENT ON FUNCTION determine_bounty_winners(UUID) IS
'Determines winners based on winner_criteria (time, attempts, words-correct, first-to-solve).
The prize_distribution setting (winner-take-all vs split-winners) is applied at the application layer.';

COMMENT ON FUNCTION is_bounty_ready_for_completion(UUID) IS
'Checks if bounty is ready for completion. First-to-solve completes immediately, others wait for expiration or max participants.';

-- Re-grant permissions
GRANT EXECUTE ON FUNCTION determine_bounty_winners(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION is_bounty_ready_for_completion(UUID) TO anon, authenticated;
