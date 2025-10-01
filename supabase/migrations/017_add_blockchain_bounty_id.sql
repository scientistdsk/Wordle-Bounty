-- Add blockchain_bounty_id column to store the bountyId used on the smart contract
-- This is needed because the smart contract uses a different ID format than our Supabase UUID

ALTER TABLE bounties
ADD COLUMN blockchain_bounty_id VARCHAR(66); -- Allows for both short IDs and full bytes32 hashes

-- Add index for lookups
CREATE INDEX idx_bounties_blockchain_bounty_id ON bounties(blockchain_bounty_id);

-- Add comment
COMMENT ON COLUMN bounties.blockchain_bounty_id IS 'The bountyId used on the smart contract (may differ from Supabase UUID)';
