<?php

namespace asci\util;

/*
 * Registry of the sources a Task can count progress from.
 *
 * To add a source: add an entry to $SOURCES, a branch in recountQuery() that
 * counts each student's progress from that source's history, and a call to
 * TaskService::recountForUsers() from the source's event point.
 *
 * A source may set "fixed" Task fields that override what the client sends.
 * A source with no history to count (e.g. "manual", whose source_count is set
 * directly by staff awards) returns null from recountQuery().
 *
 * A source may also name a "requires_tool": an External Tool such as
 * "piazza", or an array of tools of which any one will do (e.g.
 * ["canvas", "gradescope"]). New Tasks can only use the source while one of
 * those tools is enabled for the course.
 */
class TaskSources
{
    public static $SOURCES = [
        "queue" => ["label" => "Office hours visits (Queue)"],
        "manual" => [
            "label" => "Manual",
            "fixed" => ["target_count" => 1, "award_mode" => "completion"],
        ],
        "piazza" => ["label" => "Piazza posts", "requires_tool" => "piazza"],
        "piazza_endorsements" => ["label" => "Piazza endorsements", "requires_tool" => "piazza"],
        "assignments_on_time" => [
            "label" => "On-time assignments",
            "requires_tool" => ["canvas", "gradescope"],
        ],
    ];

    public static function isValid($source) {
        return is_string($source) && array_key_exists($source, self::$SOURCES);
    }

    public static function labels() {
        $labels = [];
        foreach (self::$SOURCES as $key => $source)
            $labels[$key] = $source["label"];

        return $labels;
    }

    public static function requiredTools($source) {
        return (array) (self::$SOURCES[$source]["requires_tool"] ?? []);
    }

    public static function sourcesForTool($tool) {
        $keys = [];
        foreach (array_keys(self::$SOURCES) as $key) {
            if (in_array($tool, self::requiredTools($key), true))
                $keys[] = $key;
        }

        return $keys;
    }

    public static function creatable($enabledTools) {
        $keys = [];
        foreach (array_keys(self::$SOURCES) as $key) {
            $tools = self::requiredTools($key);
            $enabled = array_filter($tools, function ($tool) use ($enabledTools) {
                return !empty($enabledTools[$tool]);
            });
            if (empty($tools) || !empty($enabled))
                $keys[] = $key;
        }

        return $keys;
    }

    public static function fixedFields($source) {
        return self::$SOURCES[$source]["fixed"] ?? [];
    }

    public static function rules() {
        $rules = [];
        foreach (self::$SOURCES as $key => $source) {
            if (!empty($source["fixed"]))
                $rules[$key] = $source["fixed"];
        }

        return $rules;
    }

    public static function recountQuery($task, $user_ids = null) {
        $params = [
            $task["id"],
            $task["course_id"],
            $task["start_at"],
            $task["end_at"],
            $user_ids === null ? null : '{' . implode(',', array_map('intval', $user_ids)) . '}',
        ];

        switch ($task["source"]) {
            case "queue":
                $sql = "SELECT \$1::int AS task_id, UC.user_id, COUNT(DISTINCT S.id) AS source_count
                    FROM user_courses UC
                    LEFT JOIN session_users U
                           ON U.user_id = UC.user_id AND U.role = 'student'
                    LEFT JOIN sessions S
                           ON S.id = U.session_id
                          AND S.course_id = UC.course_id
                          AND S.status = 'completed'
                          AND S.exit_time IS NOT NULL AND S.fulfillment_time IS NOT NULL
                          AND S.exit_time - S.fulfillment_time >= interval '5 minutes'
                          AND (\$3::timestamp IS NULL OR S.exit_time >= \$3::timestamp)
                          AND (\$4::timestamp IS NULL OR S.exit_time <= \$4::timestamp)
                    WHERE UC.course_id = \$2 AND UC.role = 'student'
                      AND (\$5::int[] IS NULL OR UC.user_id = ANY(\$5::int[]))
                    GROUP BY UC.user_id";
                return [$sql, $params];
            case "piazza":
            case "piazza_endorsements":
                $endorsed = $task["source"] === "piazza_endorsements" ? "AND P.endorsed" : "";
                $sql = "SELECT \$1::int AS task_id, UC.user_id, COUNT(P.id) AS source_count
                    FROM user_courses UC
                    LEFT JOIN piazza_stream P
                           ON P.user_id = UC.user_id
                          AND P.course_id = UC.course_id
                          AND NOT (LOWER(COALESCE(P.action, '')) LIKE 'updated%'
                                   AND LOWER(COALESCE(P.action, '')) NOT LIKE '%answer%')
                          AND (\$3::timestamp IS NULL OR P.time >= \$3::timestamp)
                          AND (\$4::timestamp IS NULL OR P.time <= \$4::timestamp)
                          $endorsed
                    WHERE UC.course_id = \$2 AND UC.role = 'student'
                      AND (\$5::int[] IS NULL OR UC.user_id = ANY(\$5::int[]))
                    GROUP BY UC.user_id";
                return [$sql, $params];
            case "assignments_on_time":
                $sql = "SELECT \$1::int AS task_id, UC.user_id, COUNT(S.id) AS source_count
                    FROM user_courses UC
                    LEFT JOIN (submissions S
                               JOIN assignments A
                                 ON A.id = S.assignment_id
                                AND A.course_id = \$2
                                AND A.published
                                AND A.missing_from_canvas_at IS NULL
                                AND (\$3::timestamp IS NULL OR A.due_at >= \$3::timestamp)
                                AND (\$4::timestamp IS NULL OR A.due_at <= \$4::timestamp))
                           ON S.user_id = UC.user_id
                          AND S.submitted_at IS NOT NULL
                          AND CASE WHEN S.lateness IS NOT NULL THEN S.lateness <= interval '0'
                                   ELSE A.due_at IS NULL OR S.submitted_at <= A.due_at END
                    WHERE UC.course_id = \$2 AND UC.role = 'student'
                      AND (\$5::int[] IS NULL OR UC.user_id = ANY(\$5::int[]))
                    GROUP BY UC.user_id";
                return [$sql, $params];
            case "manual":
                return null;
            default:
                throw new \InvalidArgumentException("Unknown Task source: " . $task["source"]);
        }
    }
}
