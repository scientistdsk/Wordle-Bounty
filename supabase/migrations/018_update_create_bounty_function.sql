-- Update create_bounty_with_wallet function to support blockchain_bounty_id

CREATE OR REPLACE FUNCTION public.create_bounty_with_wallet(
  wallet_addr VARCHAR(255),
  bounty_data JSONB
) RETURNS UUID AS $$
DECLARE
  user_uuid UUID;
  bounty_uuid UUID;
BEGIN
  -- Get or create user
  user_uuid := public.get_or_create_user(wallet_addr);

  -- Create bounty
  INSERT INTO bounties (
    name,
    description,
    creator_id,
    bounty_type,
    prize_amount,
    prize_currency,
    words,
    hints,
    max_participants,
    max_attempts_per_user,
    time_limit_seconds,
    winner_criteria,
    duration_hours,
    status,
    is_public,
    requires_registration,
    start_time,
    end_time,
    blockchain_bounty_id  -- NEW: Add blockchain_bounty_id
  ) VALUES (
    bounty_data->>'name',
    bounty_data->>'description',
    user_uuid,
    COALESCE((bounty_data->>'bounty_type')::bounty_type, 'Simple'::bounty_type),
    COALESCE((bounty_data->>'prize_amount')::DECIMAL, 0),
    COALESCE(bounty_data->>'prize_currency', 'HBAR'),
    COALESCE(
      ARRAY(SELECT jsonb_array_elements_text(bounty_data->'words')),
      ARRAY['WORDLE']
    ),
    COALESCE(
      ARRAY(SELECT jsonb_array_elements_text(bounty_data->'hints')),
      ARRAY[]::TEXT[]
    ),
    (bounty_data->>'max_participants')::INTEGER,
    (bounty_data->>'max_attempts_per_user')::INTEGER,
    (bounty_data->>'time_limit_seconds')::INTEGER,
    COALESCE((bounty_data->>'winner_criteria')::winner_criteria, 'attempts'::winner_criteria),
    (bounty_data->>'duration_hours')::INTEGER,
    COALESCE((bounty_data->>'status')::bounty_status, 'active'::bounty_status),
    COALESCE((bounty_data->>'is_public')::BOOLEAN, true),
    COALESCE((bounty_data->>'requires_registration')::BOOLEAN, false),
    NOW(),
    CASE
      WHEN bounty_data->>'duration_hours' IS NOT NULL
      THEN NOW() + ((bounty_data->>'duration_hours')::INTEGER || ' hours')::INTERVAL
      ELSE NULL
    END,
    bounty_data->>'blockchain_bounty_id'  -- NEW: Extract from bounty_data
  ) RETURNING id INTO bounty_uuid;

  RETURN bounty_uuid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.create_bounty_with_wallet(VARCHAR, JSONB) TO anon;
GRANT EXECUTE ON FUNCTION public.create_bounty_with_wallet(VARCHAR, JSONB) TO authenticated;
