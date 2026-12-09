-- Migration: general assignments and submissions tables (2026-12-09)
--
-- Replaces the Canvas-specific tables with one general pair that stores only
-- the columns ASCI reads:
--
--   assignments   one row per assignment in a course. canvas_assignment_id
--                 is the Canvas sync key (NULL for a non-Canvas assignment);
--                 missing_from_canvas_at is the sync's soft-delete flag.
--   submissions   one row per (assignment, student). source is 'canvas' or
--                 'gradescope', whichever last wrote the row.
--
-- Steps:
--   1. The legacy assignments/submissions tables (manual data with the
--      assignment_type / submission_status enums, read by no live feature)
--      are renamed to legacy_assignments / legacy_submissions, along with
--      their primary key indexes and id sequences, whose names would
--      otherwise collide with the new tables'. The enums stay with them.
--      Drop the legacy tables and enums by hand once they are not needed.
--   2. The new tables are created.
--   3. canvas_lms_assignments rows are copied into assignments keeping their
--      ids, so submissions keep pointing at the same assignment.
--   4. canvas_lms_submissions rows are copied into submissions. Sources map
--      csv_upload (and NULL) -> gradescope, canvas_sync -> canvas. Rows with
--      no ASCI user are skipped with a NOTICE; only the never-called Canvas
--      submission sync could have written those.
--   5. canvas_lms_submissions and canvas_lms_assignments are dropped.
--
-- Columns not carried over:
--   assignments  canvas_assignment_group_id, description, unlock_at, lock_at,
--                grading_type, allowed_attempts, workflow_state,
--                omit_from_final_grade, canvas_created_at, canvas_updated_at
--   submissions  canvas_user_id, canvas_submission_id, workflow_state,
--                attempt, last_synced_at, last_uploaded_at
--
-- Usage:
--   psql -U asci -d asci -f 2026-12-09-general-assignments.sql
--
-- Run order: after 2026-08-17-canvas-lms-submissions.sql.
--
-- Idempotent: each step checks what exists first (the legacy rename runs only
-- while assignments still has the legacy "type" column, the copies only while
-- the canvas_lms_* tables exist), so a second run is a no-op. The whole script
-- runs in one transaction. Only needed for databases initialized before this
-- migration; fresh installs get the new tables from init.sql.

BEGIN;

-- 1. Move the legacy tables aside
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'assignments' AND column_name = 'type'
  ) THEN
    ALTER TABLE assignments RENAME TO legacy_assignments;
    ALTER INDEX assignments_pkey RENAME TO legacy_assignments_pkey;
    ALTER SEQUENCE assignments_id_seq RENAME TO legacy_assignments_id_seq;

    ALTER TABLE submissions RENAME TO legacy_submissions;
    ALTER INDEX submissions_pkey RENAME TO legacy_submissions_pkey;
    ALTER SEQUENCE submissions_id_seq RENAME TO legacy_submissions_id_seq;
  END IF;
END
$$;

-- 2. New tables
CREATE TABLE IF NOT EXISTS assignments (
  id SERIAL PRIMARY KEY,
  course_id INT NOT NULL REFERENCES courses (id),
  name TEXT,
  due_at TIMESTAMP,
  points_possible FLOAT,
  published BOOLEAN,
  submission_types TEXT[],
  html_url TEXT,
  position INT,
  canvas_assignment_id TEXT,
  last_synced_at TIMESTAMP,
  missing_from_canvas_at TIMESTAMP,
  UNIQUE (course_id, canvas_assignment_id)
);

CREATE TABLE IF NOT EXISTS submissions (
  id SERIAL PRIMARY KEY,
  assignment_id INT NOT NULL REFERENCES assignments (id) ON DELETE RESTRICT,
  user_id INT NOT NULL REFERENCES users (id),
  score NUMERIC(6,2),
  submitted_at TIMESTAMP,
  lateness INTERVAL,
  source TEXT NOT NULL CHECK (source IN ('canvas', 'gradescope')),
  UNIQUE (assignment_id, user_id)
);

CREATE INDEX IF NOT EXISTS submissions_user
ON submissions (user_id);

-- 3-5. Copy the Canvas tables' rows across, then drop them
DO $$
DECLARE
  skipped INT;
BEGIN
  IF to_regclass('canvas_lms_assignments') IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO assignments (
    id, course_id, name, due_at, points_possible, published, submission_types,
    html_url, position, canvas_assignment_id, last_synced_at, missing_from_canvas_at
  )
  SELECT
    id, asci_course_id, name, due_at, points_possible, published, submission_types,
    html_url, position, canvas_assignment_id, last_synced_at, missing_from_canvas_at
  FROM canvas_lms_assignments;

  PERFORM setval(
    pg_get_serial_sequence('assignments', 'id'),
    COALESCE((SELECT MAX(id) FROM assignments), 0) + 1,
    false
  );

  IF to_regclass('canvas_lms_submissions') IS NOT NULL THEN
    SELECT COUNT(*) INTO skipped FROM canvas_lms_submissions WHERE user_id IS NULL;
    IF skipped > 0 THEN
      RAISE NOTICE 'Skipped % canvas_lms_submissions rows with no ASCI user', skipped;
    END IF;

    INSERT INTO submissions (assignment_id, user_id, score, submitted_at, lateness, source)
    SELECT
      canvas_lms_assignment_id, user_id, score, submitted_at, lateness,
      CASE WHEN source = 'canvas_sync' THEN 'canvas' ELSE 'gradescope' END
    FROM canvas_lms_submissions
    WHERE user_id IS NOT NULL;

    DROP TABLE canvas_lms_submissions;
  END IF;

  DROP TABLE canvas_lms_assignments;
END
$$;

COMMIT;
