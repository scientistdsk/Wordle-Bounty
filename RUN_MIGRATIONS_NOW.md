# ⚡ Quick Migration Guide

## Fixed the Enum Error!

The migration has been split into two files to fix the PostgreSQL enum error.

---

## 🚀 How to Run (Choose One Method)

### Method 1: Supabase SQL Editor (Manual)

#### Step 1: Run First Migration
1. Open Supabase Dashboard → SQL Editor
2. Copy **ALL** content from: `supabase/migrations/015a_add_first_to_solve_enum.sql`
3. Paste into SQL editor
4. Click **"Run"**
5. ✅ Should complete successfully

#### Step 2: Refresh Connection (IMPORTANT!)
- Close the SQL editor tab and open a new one
- OR refresh the page
- This commits the enum change

#### Step 3: Run Second Migration
1. Copy **ALL** content from: `supabase/migrations/015b_refactor_prize_distribution.sql`
2. Paste into SQL editor
3. Click **"Run"**
4. ✅ Should complete successfully

#### Step 4: Run Third Migration
1. Copy **ALL** content from: `supabase/migrations/016_update_winner_functions.sql`
2. Paste into SQL editor
3. Click **"Run"**
4. ✅ Should complete successfully

---

### Method 2: Supabase CLI (Easiest)

If you have Supabase CLI installed:

```bash
# This will run all migrations in order automatically
supabase db push
```

The CLI handles the transaction commits automatically, so the enum error won't occur.

---

## ✅ Verification

After running all migrations, verify it worked:

```sql
-- Check winner_criteria enum (should include 'first-to-solve')
SELECT enumlabel FROM pg_enum
WHERE enumtypid = 'winner_criteria'::regtype
ORDER BY enumlabel;

-- Check prize_distribution enum (should NOT include 'first-to-solve')
SELECT enumlabel FROM pg_enum
WHERE enumtypid = 'prize_distribution'::regtype
ORDER BY enumlabel;
```

**Expected Results:**
- `winner_criteria`: attempts, **first-to-solve**, time, words-correct
- `prize_distribution`: split-winners, winner-take-all

---

## 📁 Migration Files Created

- ✅ `015a_add_first_to_solve_enum.sql` (run first)
- ✅ `015b_refactor_prize_distribution.sql` (run second)
- ✅ `016_update_winner_functions.sql` (run third)
- ❌ `015_refactor_prize_distribution.sql` (deleted - was causing error)

---

## 🎯 What Changed

**Before:**
- Prize Distribution: winner-take-all, split-winners, **first-to-solve** ❌
- Winner Criteria: time, attempts, words-correct

**After:**
- Prize Distribution: winner-take-all, split-winners ✅
- Winner Criteria: time, attempts, words-correct, **first-to-solve** ✅

---

## 🆘 If You Still Get Errors

Try this manual sequence in SQL editor:

```sql
-- Step 1: Add enum value
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum
        WHERE enumlabel = 'first-to-solve'
        AND enumtypid = 'winner_criteria'::regtype
    ) THEN
        ALTER TYPE winner_criteria ADD VALUE 'first-to-solve';
    END IF;
END $$;
```

**Then refresh page or close/reopen SQL editor!**

```sql
-- Step 2: Verify it's there
SELECT enumlabel FROM pg_enum
WHERE enumtypid = 'winner_criteria'::regtype;
```

You should see 'first-to-solve' in the list. If so, proceed with running `015b` and `016`.

---

## 🎉 After Migrations

Once complete, you can test the UI:

```bash
pnpm run dev
```

Navigate to Create Bounty page and verify:
- Winner Criteria dropdown has 4 options (including "First to Solve")
- Prize Distribution dropdown has 2 options (no "First to Solve Wins")
- When you select "First to Solve" criteria, "Split Among Winners" is disabled
- Info icons (ℹ️) show tooltips on hover
