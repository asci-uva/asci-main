<?php

namespace asci\util;

/*
 * Progress rules for Tasks: recounting source_count from source history,
 * and computing window status, progress and points on read.
 */
class TaskService
{
    private $db;
    private $taskStore;
    private $taskProgressStore;

    public function __construct($db)
    {
        $this->db = $db;
        $this->taskStore = new \asci\server\database\DBTask($db);
        $this->taskProgressStore = new \asci\server\database\DBTaskProgress($db);
    }

    public function recountTask($task) {
        $query = TaskSources::recountQuery($task);
        if ($query === null)
            return;

        [$sql, $params] = $query;
        $this->taskProgressStore->upsertSourceCounts($sql, $params);
    }

    public function recountSource($course_id, $source) {
        foreach ($this->taskStore->getTasksForCourse($course_id, $source) as $task)
            $this->recountTask($task);
    }

    public function recountForUsers($course_id, $source, $user_ids) {
        if (count($user_ids) === 0)
            return;

        foreach ($this->taskStore->getTasksForCourse($course_id, $source) as $task) {
            $query = TaskSources::recountQuery($task, $user_ids);
            if ($query === null)
                continue;

            [$sql, $params] = $query;
            $this->taskProgressStore->upsertSourceCounts($sql, $params);
        }
    }

    public function recountForSession($session_id, $course_id) {
        $rows = $this->db->fetchAll($this->db->query(
            "SELECT DISTINCT user_id FROM session_users WHERE session_id = $1 AND role = 'student'",
            [$session_id]
        ));

        $user_ids = array_map(fn($row) => (int)$row["user_id"], $rows ?: []);
        $this->recountForUsers($course_id, "queue", $user_ids);
    }

    public function now() {
        $row = $this->db->fetchRow($this->db->query(
            "SELECT to_char(now(), 'YYYY-MM-DD HH24:MI:SS') AS now",
            []
        ));

        return $row["now"];
    }

    public static function windowStatus($task, $now) {
        $now = substr($now, 0, 19);

        if ($task["start_at"] !== null && $now < substr($task["start_at"], 0, 19))
            return "upcoming";
        if ($task["end_at"] !== null && $now > substr($task["end_at"], 0, 19))
            return "ended";
        return "active";
    }

    public static function progress($source_count, $adjustment, $target) {
        return max(0, min($target, $source_count + $adjustment));
    }

    public static function points($task, $progress) {
        if ($task["award_mode"] === "completion")
            return $progress >= $task["target_count"] ? $task["points"] : 0;

        return intdiv($task["points"] * $progress, $task["target_count"]);
    }

    public static function cell($task, $raw) {
        $source_count = $raw["source_count"] ?? 0;
        $adjustment = $raw["adjustment"] ?? 0;
        $progress = self::progress($source_count, $adjustment, $task["target_count"]);

        return [
            "source_count" => $source_count,
            "adjustment" => $adjustment,
            "progress" => $progress,
            "points" => self::points($task, $progress),
            "completed" => $progress >= $task["target_count"],
        ];
    }
}
