-- Migration: Tasks Course Tool (2026-10-09)
--
-- Adds the Tasks Course Tool. Instructors define Tasks (e.g. "Visit office
-- hours 3 times") that count student activity from a source such as the Queue
-- within an optional time window and award points.
--
--   course_settings.tasks_enabled  turns the tool on or off per course; the
--                                  Tasks card, nav link and page are hidden
--                                  when false. Defaults to false.
--   tasks                          one row per Task in a course.
--   task_progress                  per-student progress on a Task: source_count
--                                  is recounted from the source, adjustment is
--                                  set by staff.
--
-- Also adds indexes on sessions(course_id) and session_users(user_id,
-- session_id) for counting a student's office-hours sessions.
--
-- Usage:
--   psql -U asci -d asci -f 2026-10-09-tasks.sql
--
-- Idempotent: ADD COLUMN IF NOT EXISTS, CREATE TABLE IF NOT EXISTS and CREATE
-- INDEX IF NOT EXISTS are no-ops on a second run. Only needed for databases
-- initialized before this migration; fresh installs get these from init.sql.

BEGIN;

ALTER TABLE course_settings ADD COLUMN IF NOT EXISTS tasks_enabled BOOL DEFAULT (false);

CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  course_id INT NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  source VARCHAR(32) NOT NULL,
  target_count INT NOT NULL CHECK (target_count > 0),
  points INT NOT NULL CHECK (points >= 0),
  award_mode VARCHAR(16) NOT NULL CHECK (award_mode IN ('completion', 'partial_credit')),
  start_at TIMESTAMP NULL,
  end_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now(),
  CHECK (start_at IS NULL OR end_at IS NULL OR start_at < end_at)
);

CREATE INDEX IF NOT EXISTS tasks_course_source_idx ON tasks (course_id, source);

CREATE TABLE IF NOT EXISTS task_progress (
  task_id INT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users (id),
  source_count INT NOT NULL DEFAULT 0 CHECK (source_count >= 0),
  adjustment INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, user_id)
);

CREATE INDEX IF NOT EXISTS sessions_course_id_idx ON sessions (course_id);
CREATE INDEX IF NOT EXISTS session_users_user_id_idx ON session_users (user_id, session_id);

COMMIT;
