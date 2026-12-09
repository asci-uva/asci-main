<?php

namespace asci\server\database;

/*
 * Interacts with the database to manage a course's assignments. Assignments
 * synced from Canvas carry canvas_assignment_id; one the sync no longer sees
 * is flagged with missing_from_canvas_at rather than deleted.
 */
class DBAssignment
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
        $this->logger = new \Monolog\Logger('DBAssignment');
        $this->logger->pushHandler($log);
    }

    private static $SELECT_COLUMNS =
        'id, course_id, canvas_assignment_id, name, html_url, due_at, points_possible,
         submission_types, position, published, last_synced_at, missing_from_canvas_at';

    public function getAssignmentsByCourseId($course_id) {
        $result = $this->db->query(
            'SELECT ' . self::$SELECT_COLUMNS . '
             FROM assignments
             WHERE course_id = $1
             ORDER BY position NULLS LAST, id',
            [$course_id]
        );

        $assignments = [];
        while ($row = $this->db->fetchRow($result)) {
            $assignments[] = $this->normalizeRow($row);
        }

        return $assignments;
    }

    public function getAssignmentByCanvasId($course_id, $canvas_assignment_id) {
        $row = $this->db->fetchRow($this->db->query(
            'SELECT ' . self::$SELECT_COLUMNS . '
             FROM assignments
             WHERE course_id = $1 AND canvas_assignment_id = $2',
            [$course_id, (string)$canvas_assignment_id]
        ));

        return $row ? $this->normalizeRow($row) : false;
    }

    public function getLastCanvasSyncAt($course_id) {
        $row = $this->db->fetchRow($this->db->query(
            'SELECT MAX(last_synced_at) AS last_synced_at FROM assignments
             WHERE course_id = $1 AND canvas_assignment_id IS NOT NULL',
            [$course_id]
        ));

        return $row ? $row['last_synced_at'] : null;
    }

    public function upsertCanvasAssignment($course_id, $canvasAssignment) {
        $params = $this->canvasAssignmentToRow($course_id, $canvasAssignment);
        if ($params === null) {
            $this->logger->error("Canvas assignment payload has no id, skipping", ["course" => $course_id]);
            return false;
        }

        $row = $this->db->fetchRow($this->db->query(
            'INSERT INTO assignments (
                course_id, canvas_assignment_id, name, html_url, due_at, points_possible,
                submission_types, position, published, last_synced_at
             ) VALUES (
                $1, $2, $3, $4,
                $5::timestamptz AT TIME ZONE current_setting(\'TimeZone\'),
                $6, $7, $8, $9,
                now()
             )
             ON CONFLICT (course_id, canvas_assignment_id) DO UPDATE SET
                name = EXCLUDED.name,
                html_url = EXCLUDED.html_url,
                due_at = EXCLUDED.due_at,
                points_possible = EXCLUDED.points_possible,
                submission_types = EXCLUDED.submission_types,
                position = EXCLUDED.position,
                published = EXCLUDED.published,
                last_synced_at = EXCLUDED.last_synced_at,
                missing_from_canvas_at = NULL
             RETURNING id',
            $params
        ));

        return $row ? $row['id'] : false;
    }

    public function syncCanvasAssignments($course_id, $canvasAssignments) {
        $added = 0;
        $updated = 0;
        $skipped = 0;
        $seen = [];

        $this->db->beginTransaction();

        $existing = [];
        $result = $this->db->query(
            'SELECT canvas_assignment_id FROM assignments
             WHERE course_id = $1 AND canvas_assignment_id IS NOT NULL',
            [$course_id]
        );
        while ($row = $this->db->fetchRow($result)) {
            $existing[$row['canvas_assignment_id']] = true;
        }

        foreach ($canvasAssignments as $canvasAssignment) {
            if (!isset($canvasAssignment['id'])) {
                $skipped += 1;
                continue;
            }

            $canvas_assignment_id = (string)$canvasAssignment['id'];
            $seen[$canvas_assignment_id] = true;

            if ($this->upsertCanvasAssignment($course_id, $canvasAssignment) === false) {
                $skipped += 1;
            } else if (isset($existing[$canvas_assignment_id])) {
                $updated += 1;
            } else {
                $added += 1;
            }
        }

        $guarded = count($seen) === 0 && count($existing) > 0;

        $flagged = 0;
        if (!$guarded) {
            foreach (array_keys($existing) as $canvas_assignment_id) {
                if (isset($seen[$canvas_assignment_id]))
                    continue;

                $this->db->query(
                    'UPDATE assignments
                     SET missing_from_canvas_at = COALESCE(missing_from_canvas_at, now())
                     WHERE course_id = $1 AND canvas_assignment_id = $2',
                    [$course_id, $canvas_assignment_id]
                );
                $flagged += 1;
            }
        }

        $this->db->commit();

        return [
            'added' => $added,
            'updated' => $updated,
            'flagged' => $flagged,
            'guarded' => $guarded,
            'skipped' => $skipped
        ];
    }

    /*
     * Deletes a Canvas assignment flagged as missing from Canvas, along with
     * its submissions. Returns the number of submissions deleted, or false
     * when no such flagged assignment exists.
     */
    public function deleteFlaggedCanvasAssignment($course_id, $canvas_assignment_id) {
        $this->db->beginTransaction();

        $row = $this->db->fetchRow($this->db->query(
            'SELECT id FROM assignments
             WHERE course_id = $1 AND canvas_assignment_id = $2
               AND missing_from_canvas_at IS NOT NULL
             FOR UPDATE',
            [$course_id, (string)$canvas_assignment_id]
        ));

        if (!$row) {
            $this->db->commit();
            return false;
        }

        $result = $this->db->query(
            'DELETE FROM submissions WHERE assignment_id = $1',
            [$row['id']]
        );
        $submissions = $this->db->affectedRows($result);

        $this->db->query('DELETE FROM assignments WHERE id = $1', [$row['id']]);

        $this->db->commit();

        return $submissions;
    }

    private function canvasAssignmentToRow($course_id, $canvasAssignment) {
        if (!isset($canvasAssignment['id']))
            return null;

        $field = function ($key) use ($canvasAssignment) {
            return isset($canvasAssignment[$key]) ? $canvasAssignment[$key] : null;
        };

        return [
            $course_id,
            (string)$canvasAssignment['id'],
            $field('name'),
            $field('html_url'),
            $field('due_at'),
            $field('points_possible'),
            $this->toPgArray($field('submission_types')),
            $field('position'),
            $this->toPgBool($field('published'))
        ];
    }

    private function toPgBool($value) {
        if ($value === null)
            return null;

        return $value ? 't' : 'f';
    }

    private function toPgArray($value) {
        if ($value === null)
            return null;
        if (!is_array($value))
            $value = [$value];

        $quoted = array_map(function ($item) {
            return '"' . str_replace(['\\', '"'], ['\\\\', '\\"'], (string)$item) . '"';
        }, $value);

        return '{' . implode(',', $quoted) . '}';
    }

    private function fromPgArray($value) {
        if ($value === null || $value === '{}')
            return [];

        return str_getcsv(trim($value, '{}'));
    }

    private function normalizeRow($row) {
        $row['submission_types'] = $this->fromPgArray($row['submission_types']);

        return $row;
    }
}
