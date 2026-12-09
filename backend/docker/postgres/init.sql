ALTER DATABASE asci SET timezone TO 'America/New_York';

CREATE TYPE roles AS ENUM (
  'student',
  'instructor',
  'primary_instructor',
  'ta'
);

CREATE TYPE status_type AS ENUM (
  'waiting',
  'in_progress',
  'completed',
  'grouping',
  'group'
);

CREATE TYPE session_user_status AS ENUM (
  'active',
  'inactive'
);

CREATE TYPE group_mapping_status AS ENUM (
  'active',
  'inactive'
);

CREATE TYPE external_tool AS ENUM (
  'canvas',
  'gradescope',
  'piazza'
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  computing_id VARCHAR(12),
  fname TEXT,
  lname TEXT,
  pname TEXT,
  discord_username VARCHAR(30),
  password TEXT
);

CREATE UNIQUE INDEX users_computing_id_lower_unique
ON users (LOWER(computing_id));

CREATE TABLE user_courses (
  user_id INT,
  course_id INT,
  role roles,
  PRIMARY KEY (user_id, course_id)
);

CREATE UNIQUE INDEX user_courses_one_primary_instructor
ON user_courses (course_id)
WHERE role = 'primary_instructor';

CREATE TABLE courses (
  id SERIAL PRIMARY KEY,
  mnemonic VARCHAR(10),
  number SMALLINT,
  name TEXT,
  semester TEXT
);

CREATE TABLE ta_activity (
  id SERIAL,
  user_id INT,
  course_id INT,
  entry_time timestamp default (now()),
  exit_time timestamp default (now())
);

CREATE TABLE session_users (
  session_id SERIAL,
  user_id INT,
  role roles,
  user_status session_user_status
);

DROP TABLE IF EXISTS sessions;

CREATE TABLE sessions (
  id SERIAL PRIMARY KEY,
  course_id INT,
  issue TEXT,
  issue_subject TEXT,
  location TEXT,
  status status_type,
  group_option TEXT,
  entry_time timestamp DEFAULT (now()),
  fulfillment_time timestamp,
  exit_time timestamp,
  code TEXT,
  llm_summary TEXT
);

CREATE TABLE group_mapping (
  from_session INT,
  to_session INT,
  status group_mapping_status
);

CREATE TABLE survey (
  session_id INT,
  user_id INT,
  q1_score INT,
  q2_score INT,
  q3_score INT,
  q4_score INT,
  q5_score INT,
  feedback TEXT
);

CREATE TABLE course_settings (
  course_id INT,
  discord_server_id TEXT,
  show_queue_list BOOL DEFAULT (true),
  grouping_enabled BOOL DEFAULT (true),
  smart_grouping BOOL DEFAULT (true),
  self_grouping BOOL DEFAULT (true),
  llm_enabled BOOL DEFAULT (true),
  archived BOOL DEFAULT (false),
  queue_enabled BOOL DEFAULT (true),
  tasks_enabled BOOL DEFAULT (false),
  tasks_min_points INT NOT NULL DEFAULT 0 CHECK (tasks_min_points >= 0)
);

CREATE TABLE logs (
  log_id SERIAL PRIMARY KEY,
  user_id SERIAL,
  log_type TEXT,
  action TEXT,
  timestamp TIMESTAMP DEFAULT (now())
);




CREATE TABLE queue (
  id SERIAL PRIMARY KEY,
  user_id INT,
  session_id INT
);

-- Assignments and submissions. An assignment comes from a source such as a
-- Canvas sync (canvas_assignment_id set); a submission's source says which
-- upload or sync last wrote it. Only the columns ASCI reads are stored.
CREATE TABLE assignments (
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

CREATE TABLE submissions (
  id SERIAL PRIMARY KEY,
  assignment_id INT NOT NULL REFERENCES assignments (id) ON DELETE RESTRICT,
  user_id INT NOT NULL REFERENCES users (id),
  score NUMERIC(6,2),
  submitted_at TIMESTAMP,
  lateness INTERVAL,
  source TEXT NOT NULL CHECK (source IN ('canvas', 'gradescope')),
  UNIQUE (assignment_id, user_id)
);

CREATE INDEX submissions_user
ON submissions (user_id);

-- Piazza Data
CREATE TABLE piazza_stream (
  id SERIAL PRIMARY KEY,
  user_id INT,
  course_id INT,
  post_no INT,
  time timestamp,
  submission text,
  subject text,
  action text,
  endorsed boolean DEFAULT false,
  FOREIGN KEY (course_id) REFERENCES courses (id),
  FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE UNIQUE INDEX piazza_stream_contribution_unique
ON piazza_stream (course_id, post_no, user_id, time) NULLS NOT DISTINCT;

CREATE TABLE piazza_raw_stats (
  id SERIAL PRIMARY KEY,
  user_id INT,
  course_id INT,
  days int,
  posts int,
  asks int,
  answers int,
  views int,
  FOREIGN KEY (course_id) REFERENCES courses (id),
  FOREIGN KEY (user_id) REFERENCES users (id)
);

-- External tools
CREATE TABLE course_external_tools (
  course_id  INT NOT NULL REFERENCES courses(id),
  tool       external_tool NOT NULL,
  enabled    BOOL NOT NULL DEFAULT false,
  updated_at TIMESTAMP NOT NULL DEFAULT now(),
  last_uploaded_at TIMESTAMP,
  PRIMARY KEY (course_id, tool)
);

-- Canvas LMS
CREATE TABLE canvas_lms_access_tokens (
  user_id INT PRIMARY KEY,
  access_token TEXT,
  access_token_iv TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE canvas_lms_courses (
  asci_course_id INT PRIMARY KEY,
  canvas_course_id TEXT,
  name TEXT,
  course_code TEXT,
  last_synced_at TIMESTAMP,
  stale_period INTERVAL NOT NULL DEFAULT '7 days',
  autosync_enabled BOOLEAN NOT NULL DEFAULT false,
  FOREIGN KEY (asci_course_id) REFERENCES courses(id)
);

-- Tasks
CREATE TABLE tasks (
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

CREATE INDEX tasks_course_source_idx
ON tasks (course_id, source);

CREATE TABLE task_progress (
  task_id INT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users (id),
  source_count INT NOT NULL DEFAULT 0 CHECK (source_count >= 0),
  adjustment INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, user_id)
);

CREATE INDEX sessions_course_id_idx
ON sessions (course_id);

CREATE INDEX session_users_user_id_idx
ON session_users (user_id, session_id);

ALTER TABLE queue ADD FOREIGN KEY (user_id) REFERENCES users (id);

ALTER TABLE queue ADD FOREIGN KEY (session_id) REFERENCES sessions (id);

ALTER TABLE user_courses ADD FOREIGN KEY (user_id) REFERENCES users (id);

ALTER TABLE session_users ADD FOREIGN KEY (user_id) REFERENCES users (id);

ALTER TABLE user_courses ADD FOREIGN KEY (course_id) REFERENCES courses (id);

ALTER TABLE sessions ADD FOREIGN KEY (course_id) REFERENCES courses (id);

ALTER TABLE logs ADD FOREIGN KEY (user_id) REFERENCES users (id);

ALTER TABLE session_users ADD FOREIGN KEY (session_id) REFERENCES sessions (id);

ALTER TABLE survey ADD FOREIGN KEY (session_id) REFERENCES sessions (id);

ALTER TABLE survey ADD FOREIGN KEY (user_id) REFERENCES users (id);

ALTER TABLE group_mapping ADD FOREIGN KEY (from_session) REFERENCES sessions (id);

ALTER TABLE group_mapping ADD FOREIGN KEY (to_session) REFERENCES sessions (id);


-- insert some dummy data
-- insert mark and nada,
-- make up two dummy courses. Make them student and TA in each 

INSERT INTO users (id, computing_id, fname, lname , pname, password)
VALUES (1, 'mrf8t', 'Mark', 'Floryan', 'Mark', '$2y$10$diohkfZSkNpwzTW9ONHrvusUK/GdjFCoNNUpm8qzQGAuJFAEJq0dC');

INSERT INTO users (id, computing_id, fname, lname , pname, password)
VALUES (2, 'nb3f', 'Nada', 'Basit', 'Nada', '$2y$10$diohkfZSkNpwzTW9ONHrvusUK/GdjFCoNNUpm8qzQGAuJFAEJq0dC');

INSERT INTO users (id, computing_id, fname, lname , pname, password)
VALUES (3, 'jh2jf', 'John', 'Hott', 'Robbie', '$2y$10$diohkfZSkNpwzTW9ONHrvusUK/GdjFCoNNUpm8qzQGAuJFAEJq0dC');

INSERT INTO users (id, computing_id, fname, lname , pname, password)
VALUES (4, 'hz9xs', 'Hanzhang', 'Zhao', 'Hanzhang', '$2y$10$diohkfZSkNpwzTW9ONHrvusUK/GdjFCoNNUpm8qzQGAuJFAEJq0dC');

INSERT INTO courses (id, mnemonic, number, name, semester)
VALUES (1, 'CS', '2130', 'CSO1', 'SP-23');

INSERT INTO courses (id, mnemonic, number, name, semester)
VALUES (2, 'CS', '3100', 'DSA2', 'SP-23');

INSERT INTO courses (id, mnemonic, number, name, semester)
VALUES (3, 'CS', '3120', 'DMT2', 'F-23');

INSERT INTO user_courses (user_id, course_id, role)
VALUES (1, 1, 'student');

INSERT INTO user_courses (user_id, course_id, role)
VALUES (1, 2, 'primary_instructor');

INSERT INTO user_courses (user_id, course_id, role)
VALUES (2, 1, 'ta');

INSERT INTO user_courses (user_id, course_id, role)
VALUES (2, 2, 'student');

INSERT INTO user_courses (user_id, course_id, role)
VALUES (3, 1, 'student');

INSERT INTO course_settings (course_id, show_queue_list, grouping_enabled, smart_grouping, self_grouping)
VALUES (1, true, true, true, true);

INSERT INTO course_settings (course_id, show_queue_list, grouping_enabled, smart_grouping, self_grouping)
VALUES (2, true, true, true, true);

INSERT INTO user_courses (user_id, course_id, role)
VALUES (4, 3, 'primary_instructor');

INSERT INTO user_courses (user_id, course_id, role)
VALUES (2, 3, 'student');

INSERT INTO user_courses (user_id, course_id, role)
VALUES (3, 3, 'student');

INSERT INTO sessions (id, course_id, fulfillment_time, exit_time)
VALUES (1, 1, '2024-01-08 04:05:00', '2024-01-08 04:10:00');

INSERT INTO session_users (session_id, user_id)
VALUES (1, 1);

-- Sample Task: progress is recounted from the Queue when the Task is saved or a session ends
INSERT INTO tasks (course_id, title, description, source, target_count, points, award_mode)
VALUES (1, 'Visit office hours 3 times', 'Get help at office hours three times. Each visit must last at least 5 minutes.', 'queue', 3, 30, 'partial_credit');

SELECT setval(
    pg_get_serial_sequence('users', 'id'),
    COALESCE((SELECT MAX(id) FROM users), 1)
);