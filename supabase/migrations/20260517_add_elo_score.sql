-- Add Elo rating column to profiles.
-- Default 1200 is the standard Elo starting value (used in chess ratings).
-- All existing users start equal; scores diverge as likes accumulate.

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS elo_score integer NOT NULL DEFAULT 1200;

-- Backfill any existing rows (NOT NULL DEFAULT covers new rows automatically)
UPDATE profiles SET elo_score = 1200 WHERE elo_score IS NULL;
