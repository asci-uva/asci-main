<?php

namespace asci\server\database;

/*
 * Interacts with the database to manage the Tasks defined for a course.
 */
class DBTask
{
    /* Reference to the database connection */
    private $db;

    /**
     * @var \Monolog\Logger $logger Logger for this class
     */
    private $logger = null;

    public static $AWARD_MODES = ["completion", "partial_credit"];

    private static $COLUMNS = 'id, course_id, title, description, source, target_count, points, award_mode,
        start_at, end_at, created_at, updated_at';

    public function __construct($db)
    {
        global $log;

        $this->db = $db;
        $this->logger = new \Monolog\Logger('DBTask');
        $this->logger->pushHandler($log);
    }

    public static function isValidAwardMode($award_mode) {
        return in_array($award_mode, self::$AWARD_MODES, true);
    }

    public function getTasksForCourse($course_id, $source = null) {
        $rows = $this->db->fetchAll($this->db->query(
            'SELECT ' . self::$COLUMNS . ' FROM tasks
             WHERE course_id = $1 AND ($2::text IS NULL OR source = $2::text)
             ORDER BY start_at NULLS FIRST, id',
            [$course_id, $source]
        ));

        return array_map([self::class, 'normalize'], $rows ?: []);
    }

    public function getTask($task_id) {
        $row = $this->db->fetchRow($this->db->query(
            'SELECT ' . self::$COLUMNS . ' FROM tasks WHERE id = $1',
            [$task_id]
        ));

        return $row ? self::normalize($row) : null;
    }

    public function createTask($course_id, $fields) {
        $row = $this->db->fetchRow($this->db->query(
            'INSERT INTO tasks (course_id, title, description, source, target_count, points, award_mode, start_at, end_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING ' . self::$COLUMNS,
            [
                $course_id,
                $fields['title'],
                $fields['description'],
                $fields['source'],
                $fields['target_count'],
                $fields['points'],
                $fields['award_mode'],
                $fields['start_at'],
                $fields['end_at'],
            ]
        ));

        return self::normalize($row);
    }

    public function updateTask($task_id, $fields) {
        $row = $this->db->fetchRow($this->db->query(
            'UPDATE tasks SET
                title = $2,
                description = $3,
                source = $4,
                target_count = $5,
                points = $6,
                award_mode = $7,
                start_at = $8,
                end_at = $9,
                updated_at = now()
             WHERE id = $1
             RETURNING ' . self::$COLUMNS,
            [
                $task_id,
                $fields['title'],
                $fields['description'],
                $fields['source'],
                $fields['target_count'],
                $fields['points'],
                $fields['award_mode'],
                $fields['start_at'],
                $fields['end_at'],
            ]
        ));

        return $row ? self::normalize($row) : null;
    }

    public function deleteTask($task_id) {
        $result = $this->db->query('DELETE FROM tasks WHERE id = $1', [$task_id]);

        return $this->db->affectedRows($result) > 0;
    }

    /*
     * Casts the integer columns, which come back from Postgres as strings.
     */
    private static function normalize($row) {
        foreach (['id', 'course_id', 'target_count', 'points'] as $column)
            $row[$column] = (int)$row[$column];

        return $row;
    }
}
