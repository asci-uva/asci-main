<?php

namespace asci\server\database;

/*
 * Interacts with the database to track student progress on Tasks.
 *
 * source_count is recounted from the Task's source; adjustment is set by staff.
 * Each is written by its own upsert so neither overwrites the other.
 */
class DBTaskProgress
{
    /* Reference to the database connection */
    private $db;

    /**
     * @var \Monolog\Logger $logger Logger for this class
     */
    private $logger = null;

    public function __construct($db)
    {
        global $log;

        $this->db = $db;
        $this->logger = new \Monolog\Logger('DBTaskProgress');
        $this->logger->pushHandler($log);
    }

    /*
     * Returns [task_id][user_id] => ["source_count" => int, "adjustment" => int]
     * for every stored row of the course's Tasks. Missing rows mean zero progress.
     */
    public function getProgressForCourse($course_id) {
        $rows = $this->db->fetchAll($this->db->query(
            'SELECT P.task_id, P.user_id, P.source_count, P.adjustment
             FROM task_progress P
             JOIN tasks T ON T.id = P.task_id
             WHERE T.course_id = $1',
            [$course_id]
        ));

        $progress = [];
        foreach ($rows ?: [] as $row) {
            $progress[(int)$row['task_id']][(int)$row['user_id']] = [
                "source_count" => (int)$row['source_count'],
                "adjustment" => (int)$row['adjustment'],
            ];
        }

        return $progress;
    }

    /*
     * Returns [task_id] => ["source_count" => int, "adjustment" => int] for one
     * student's stored rows in the course. Missing rows mean zero progress.
     */
    public function getProgressForUser($course_id, $user_id) {
        $rows = $this->db->fetchAll($this->db->query(
            'SELECT P.task_id, P.source_count, P.adjustment
             FROM task_progress P
             JOIN tasks T ON T.id = P.task_id
             WHERE T.course_id = $1 AND P.user_id = $2',
            [$course_id, $user_id]
        ));

        $progress = [];
        foreach ($rows ?: [] as $row) {
            $progress[(int)$row['task_id']] = [
                "source_count" => (int)$row['source_count'],
                "adjustment" => (int)$row['adjustment'],
            ];
        }

        return $progress;
    }

    /*
     * Sets a student's net adjustment, leaving source_count untouched. Only
     * writes when the user is enrolled as a student in the course. Returns
     * ["source_count" => int, "adjustment" => int], or null when not enrolled.
     */
    public function setAdjustment($task_id, $course_id, $user_id, $adjustment) {
        $row = $this->db->fetchRow($this->db->query(
            "INSERT INTO task_progress (task_id, user_id, adjustment, updated_at)
             SELECT \$1::int, \$2::int, \$3::int, now()
             WHERE EXISTS (
                SELECT 1 FROM user_courses
                WHERE user_id = \$2 AND course_id = \$4 AND role = 'student'
             )
             ON CONFLICT (task_id, user_id)
             DO UPDATE SET adjustment = EXCLUDED.adjustment, updated_at = now()
             RETURNING source_count, adjustment",
            [$task_id, $user_id, $adjustment, $course_id]
        ));

        if (!$row)
            return null;

        return [
            "source_count" => (int)$row['source_count'],
            "adjustment" => (int)$row['adjustment'],
        ];
    }

    /*
     * Runs a SELECT producing (task_id, user_id, source_count) rows and upserts
     * them into task_progress, leaving adjustment untouched.
     */
    public function upsertSourceCounts($select_sql, $params) {
        $this->db->query(
            'INSERT INTO task_progress (task_id, user_id, source_count, updated_at)
             SELECT task_id, user_id, source_count, now() FROM (' . $select_sql . ') counts
             ON CONFLICT (task_id, user_id)
             DO UPDATE SET source_count = EXCLUDED.source_count, updated_at = now()',
            $params
        );

        return true;
    }
}
