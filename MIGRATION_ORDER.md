# Database Migration Order

## Prize Distribution Refactor Migrations

The prize distribution refactor requires **TWO separate migrations** that must be run in order. This is due to PostgreSQL's requirement that new enum values be committed before they can be used.

---

## Migration Files

### 1. `015a_add_first_to_solve_enum.sql` (Run First)
**Purpose:** Adds `'first-to-solve'` to the `winner_criteria` enum

**What it does:**
- Adds new enum value to `winner_criteria` type
- Makes the migration idempotent (safe to run multiple times)

**Why separate:** PostgreSQL requires enum additions to be committed in a separate transaction before the new value can be used in queries.

---

### 2. `015b_refactor_prize_distribution.sql` (Run Second)
**Purpose:** Refactors prize distribution structure

**What it does:**
- Creates new `prize_distribution` enum without `'first-to-solve'`
- Migrates existing bounties from old structure to new
- Removes `'first-to-solve'` from `prize_distribution` enum
- Adds database constraint to enforce business rules
- Adds performance indexes

**Dependencies:** Requires `015a` to be committed first

---

### 3. `016_update_winner_functions.sql` (Run Third)
**Purpose:** Updates database functions for new structure

**What it does:**
- Updates `determine_bounty_winners()` function
- Updates `is_bounty_ready_for_completion()` function
- Re-grants permissions

**Dependencies:** Requires `015b` to be completed

---

## How to Run

### Option 1: Using Supabase CLI (Recommended)

```bash
# Apply all pending migrations in order
supabase db push

# Or reset database (will run all migrations in order)
supabase db reset
```

The Supabase CLI automatically runs migrations in alphanumeric order, so the sequence will be correct.

---

### Option 2: Manual Execution in Supabase Dashboard

If running manually in the Supabase SQL editor:

1. **Run `015a_add_first_to_solve_enum.sql`**
   - Copy entire contents
   - Paste into SQL editor
   - Click "Run"
   - ✅ Verify: Should complete successfully

2. **IMPORTANT: Refresh the page or reconnect**
   - This ensures the new enum value is committed
   - PostgreSQL requires this before using the new value

3. **Run `015b_refactor_prize_distribution.sql`**
   - Copy entire contents
   - Paste into SQL editor
   - Click "Run"
   - ✅ Verify: Should complete successfully

4. **Run `016_update_winner_functions.sql`**
   - Copy entire contents
   - Paste into SQL editor
   - Click "Run"
   - ✅ Verify: Should complete successfully

---

## Verification

After running all migrations, verify the changes:

```sql
-- Check enum values
SELECT enumlabel
FROM pg_enum
WHERE enumtypid = 'winner_criteria'::regtype
ORDER BY enumlabel;
-- Should show: attempts, first-to-solve, time, words-correct

SELECT enumlabel
FROM pg_enum
WHERE enumtypid = 'prize_distribution'::regtype
ORDER BY enumlabel;
-- Should show: split-winners, winner-take-all

-- Check existing bounties
SELECT
    id,
    name,
    winner_criteria,
    prize_distribution,
    status
FROM bounties
ORDER BY created_at DESC
LIMIT 10;

-- Verify constraint exists
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conname = 'check_first_to_solve_distribution';
-- Should show the constraint definition
```

---

## Rollback (If Needed)

If you need to rollback the changes:

### Rollback Step 1: Remove constraint
```sql
ALTER TABLE bounties DROP CONSTRAINT IF EXISTS check_first_to_solve_distribution;
```

### Rollback Step 2: Restore old prize_distribution enum
```sql
-- Create old enum with first-to-solve
CREATE TYPE prize_distribution_old AS ENUM (
    'winner-take-all',
    'split-winners',
    'first-to-solve'
);

-- Convert column to old enum
ALTER TABLE bounties
    ALTER COLUMN prize_distribution TYPE TEXT;

ALTER TABLE bounties
    ALTER COLUMN prize_distribution TYPE prize_distribution_old
    USING prize_distribution::text::prize_distribution_old;

-- Drop new enum and rename old
DROP TYPE prize_distribution;
ALTER TYPE prize_distribution_old RENAME TO prize_distribution;
```

### Rollback Step 3: Migrate data back
```sql
UPDATE bounties
SET prize_distribution = 'first-to-solve'
WHERE winner_criteria = 'first-to-solve';
```

---

## Common Errors & Solutions

### Error: "unsafe use of new value"
**Cause:** Trying to use `'first-to-solve'` before it's committed

**Solution:**
- Make sure `015a` completed successfully
- Refresh your database connection
- Run `015b` in a new transaction

### Error: "type prize_distribution_new already exists"
**Cause:** Previous failed migration attempt

**Solution:**
```sql
DROP TYPE IF EXISTS prize_distribution_new CASCADE;
-- Then re-run 015b
```

### Error: "constraint already exists"
**Cause:** Constraint already added from previous attempt

**Solution:** Migration is idempotent, just re-run it. The DO block will skip adding the constraint.

---

## Migration Timeline

- `001` - `014`: Previous migrations (already applied)
- **`015a`**: Add enum value (NEW - Run First)
- **`015b`**: Refactor structure (NEW - Run Second)
- **`016`**: Update functions (NEW - Run Third)

---

## Support

If you encounter issues:

1. Check PostgreSQL logs for detailed error messages
2. Verify you're running migrations in the correct order
3. Ensure no active transactions are blocking enum changes
4. Try running migrations through Supabase CLI instead of manual execution

---

## Notes

- All migrations are **idempotent** (safe to run multiple times)
- Existing bounty data is automatically migrated
- No manual data intervention required
- Indexes are added to improve query performance
- Constraints enforce business logic at database level
