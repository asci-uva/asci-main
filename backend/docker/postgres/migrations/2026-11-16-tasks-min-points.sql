-- Migration: Tasks minimum points (2026-11-16)
--
-- Adds a per-course minimum number of Task points a student must earn to be
-- considered done with Tasks.
--
--   course_settings.tasks_min_points  minimum Task points to be done; 0 means
--                                     no minimum. Set by instructors from the
--                                     Tasks page. Defaults to 0.
--
-- Usage:
--   psql -U asci -d asci -f 2026-11-16-tasks-min-points.sql
--
-- Idempotent: ADD COLUMN IF NOT EXISTS is a no-op on a second run. Only needed
-- for databases initialized before this migration; fresh installs get this
-- from init.sql.

BEGIN;

ALTER TABLE course_settings
  ADD COLUMN IF NOT EXISTS tasks_min_points INT NOT NULL DEFAULT 0 CHECK (tasks_min_points >= 0);

COMMIT;
