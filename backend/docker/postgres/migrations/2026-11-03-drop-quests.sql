-- Migration: remove the Quest/Points system (2026-11-03)
--
-- The Tasks Course Tool (2026-10-09-tasks.sql) replaces Quests. This drops
-- everything Quests stored:
--
--   user_quests, course_quests, quests   the quest tables and their rows
--   quest_completion_status              the enum used by user_quests.status
--   course_settings.show_quests          the per-course "Earn Points" toggle
--
-- Existing quest data is deleted permanently, with no conversion to Tasks.
--
-- Usage:
--   psql -U asci -d asci -f 2026-11-03-drop-quests.sql
--
-- Idempotent: DROP TABLE IF EXISTS, DROP TYPE IF EXISTS and DROP COLUMN IF
-- EXISTS are no-ops on a second run. Only needed for databases initialized
-- before this migration; fresh installs no longer create these from init.sql.

BEGIN;

DROP TABLE IF EXISTS user_quests, course_quests, quests;

DROP TYPE IF EXISTS quest_completion_status;

ALTER TABLE course_settings DROP COLUMN IF EXISTS show_quests;

COMMIT;
