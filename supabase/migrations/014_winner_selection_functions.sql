-- Winner Selection Functions
-- Functions to determine winners based on bounty criteria and distribution type

-- Function to get completed participants for a bounty
CREATE OR REPLACE FUNCTION get_completed_participants(p_bounty_id UUID)
RETURNS TABLE (
    participant_id UUID,
    user_id UUID,
    wallet_address VARCHAR,
    total_attempts INTEGER,
    total_time_seconds INTEGER,
    words_completed INTEGER,
    completed_at TIMESTAMP WITH TIME ZONE,
    final_score INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        bp.id as participant_id,
        bp.user_id,
        u.wallet_address,
        bp.total_attempts,
        bp.total_time_seconds,
        bp.words_completed,
        bp.completed_at,
        bp.final_score
    FROM bounty_participants bp
    JOIN users u ON bp.user_id = u.id
    WHERE bp.bounty_id = p_bounty_id
      AND bp.status = 'completed'
      AND bp.words_completed > 0
    ORDER BY bp.completed_at ASC;
END;
$$ LANGUAGE plpgsql;

-- Function to determine winners based on bounty criteria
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

    -- Determine winners based on distribution type
    CASE v_bounty.prize_distribution
        WHEN 'first-to-solve' THEN
            -- Return the first participant to complete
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

        WHEN 'winner-take-all', 'split-winners' THEN
            -- Determine based on winner_criteria
            CASE v_bounty.winner_criteria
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

        ELSE
            RAISE EXCEPTION 'Unknown prize distribution: %', v_bounty.prize_distribution;
    END CASE;
END;
$$ LANGUAGE plpgsql;

-- Function to mark bounty winners and update prize amounts
CREATE OR REPLACE FUNCTION mark_bounty_winners(
    p_bounty_id UUID,
    p_prize_per_winner DECIMAL(20, 8)
)
RETURNS INTEGER AS $$
DECLARE
    v_winner_count INTEGER := 0;
    v_winner RECORD;
BEGIN
    -- Get winners
    FOR v_winner IN
        SELECT winner_wallet_address, winner_user_id
        FROM determine_bounty_winners(p_bounty_id)
    LOOP
        -- Update participant record
        UPDATE bounty_participants
        SET
            is_winner = TRUE,
            prize_amount_won = p_prize_per_winner
        WHERE bounty_id = p_bounty_id
          AND user_id = v_winner.winner_user_id;

        v_winner_count := v_winner_count + 1;
    END LOOP;

    -- Update bounty status
    UPDATE bounties
    SET
        status = 'completed',
        completion_count = v_winner_count,
        updated_at = NOW()
    WHERE id = p_bounty_id;

    RETURN v_winner_count;
END;
$$ LANGUAGE plpgsql;

-- Function to get bounty winner summary
CREATE OR REPLACE FUNCTION get_bounty_winner_summary(p_bounty_id UUID)
RETURNS TABLE (
    bounty_name VARCHAR,
    bounty_type bounty_type,
    prize_distribution prize_distribution,
    winner_criteria winner_criteria,
    total_prize DECIMAL(20, 8),
    winner_count BIGINT,
    prize_per_winner DECIMAL(20, 8),
    winners JSONB
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        b.name as bounty_name,
        b.bounty_type,
        b.prize_distribution,
        b.winner_criteria,
        b.prize_amount as total_prize,
        COUNT(bp.id) as winner_count,
        CASE
            WHEN COUNT(bp.id) > 0 THEN
                (b.prize_amount * 0.975) / COUNT(bp.id)  -- After 2.5% platform fee
            ELSE 0
        END as prize_per_winner,
        COALESCE(
            jsonb_agg(
                jsonb_build_object(
                    'user_id', bp.user_id,
                    'wallet_address', u.wallet_address,
                    'username', u.username,
                    'display_name', u.display_name,
                    'total_attempts', bp.total_attempts,
                    'total_time_seconds', bp.total_time_seconds,
                    'words_completed', bp.words_completed,
                    'completed_at', bp.completed_at,
                    'prize_won', bp.prize_amount_won
                )
            ) FILTER (WHERE bp.id IS NOT NULL),
            '[]'::jsonb
        ) as winners
    FROM bounties b
    LEFT JOIN bounty_participants bp ON b.id = bp.bounty_id AND bp.is_winner = TRUE
    LEFT JOIN users u ON bp.user_id = u.id
    WHERE b.id = p_bounty_id
    GROUP BY b.id, b.name, b.bounty_type, b.prize_distribution, b.winner_criteria, b.prize_amount;
END;
$$ LANGUAGE plpgsql;

-- Function to check if bounty is ready for completion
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

    -- Check based on distribution type
    CASE v_bounty.prize_distribution
        WHEN 'first-to-solve' THEN
            -- Ready immediately when someone completes
            RETURN TRUE;

        WHEN 'winner-take-all', 'split-winners' THEN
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

-- Create index for faster winner queries
CREATE INDEX IF NOT EXISTS idx_bounty_participants_completed
ON bounty_participants(bounty_id, status, words_completed)
WHERE status = 'completed' AND words_completed > 0;

CREATE INDEX IF NOT EXISTS idx_bounty_participants_winner
ON bounty_participants(bounty_id, is_winner)
WHERE is_winner = TRUE;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_completed_participants(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION determine_bounty_winners(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION mark_bounty_winners(UUID, DECIMAL) TO authenticated;
GRANT EXECUTE ON FUNCTION get_bounty_winner_summary(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION is_bounty_ready_for_completion(UUID) TO anon, authenticated;
