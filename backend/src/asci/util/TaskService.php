<?php

namespace asci\util;

/*
 * Progress rules for Tasks: recounting source_count from source history,
 * and computing window status, progress and points on read.
 */
class TaskService
{
    private $db;
    private $taskProgressStore;

    public function __construct($db)
    {
        $this->db = $db;
        $this->taskProgressStore = new \asci\server\database\DBTaskProgress($db);
    }

    public function recountTask($task) {
        [$sql, $params] = TaskSources::recountQuery($task);
        $this->taskProgressStore->upsertSourceCounts($sql, $params);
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
