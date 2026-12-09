<?php

namespace asci\server\database;

/*
 * Interacts with the database to manage students' assignment submissions.
 * There is one row per (assignment, student); source records which upload
 * or sync last wrote it.
 */
class DBSubmission
{
    /* Reference to the database connection */
    private $db;

    /**
     * @var \Monolog\Logger $logger Logger for this class
     */
    private $logger = null;

    const SOURCE_CANVAS = 'canvas';
    const SOURCE_GRADESCOPE = 'gradescope';

    public function __construct($db)
    {
        global $log;

        $this->db = $db;
        $this->logger = new \Monolog\Logger('DBSubmission');
        $this->logger->pushHandler($log);
    }

    public function getSubmissionsByCourseId($course_id) {
        $result = $this->db->query(
            'SELECT s.id, s.assignment_id, s.user_id, s.score, s.submitted_at, s.lateness, s.source,
                    u.computing_id, u.fname, u.lname
             FROM submissions s
             JOIN assignments a ON a.id = s.assignment_id
             JOIN users u ON u.id = s.user_id
             WHERE a.course_id = $1
             ORDER BY a.position NULLS LAST, a.id, u.lname NULLS LAST, u.fname, s.id',
            [$course_id]
        );

        $submissions = [];
        while ($row = $this->db->fetchRow($result)) {
            $submissions[] = $row;
        }

        return $submissions;
    }

    /*
     * Upserts Gradescope CSV rows ({computing_id, email, score, submitted_at,
     * lateness}) for one assignment. A blank value never clears a stored one.
     */
    public function importGradescopeSubmissions($course_id, $assignment_id, $rows) {
        $imported = 0;
        $updated = 0;
        $skipped = 0;

        $this->db->beginTransaction();

        foreach ($rows as $row) {
            $user_id = $this->resolveAsciUserId(
                $course_id,
                isset($row['computing_id']) ? $row['computing_id'] : null,
                isset($row['email']) ? $row['email'] : null
            );
            if ($user_id === null) {
                $skipped += 1;
                continue;
            }

            $score = $this->toNumeric(isset($row['score']) ? $row['score'] : null);
            $submitted_at = $this->blankToNull(isset($row['submitted_at']) ? $row['submitted_at'] : null);
            $lateness = $this->blankToNull(isset($row['lateness']) ? $row['lateness'] : null);

            if ($score === null && $submitted_at === null &&
                ($lateness === null || $this->isZeroInterval($lateness))) {
                $skipped += 1;
                continue;
            }

            $written = $this->db->fetchRow($this->db->query(
                'INSERT INTO submissions (assignment_id, user_id, score, submitted_at, lateness, source)
                 VALUES (
                    $1, $2,
                    $3::numeric,
                    $4::timestamptz AT TIME ZONE current_setting(\'TimeZone\'),
                    $5::interval,
                    $6
                 )
                 ON CONFLICT (assignment_id, user_id) DO UPDATE SET
                    score = COALESCE(EXCLUDED.score, submissions.score),
                    submitted_at = COALESCE(EXCLUDED.submitted_at, submissions.submitted_at),
                    lateness = COALESCE(EXCLUDED.lateness, submissions.lateness),
                    source = EXCLUDED.source
                 RETURNING (xmax = 0) AS inserted',
                [$assignment_id, $user_id, $score, $submitted_at, $lateness, self::SOURCE_GRADESCOPE]
            ));

            if ($written && ($written['inserted'] === 't' || $written['inserted'] === true))
                $imported += 1;
            else
                $updated += 1;
        }

        $this->db->commit();

        return [
            'imported' => $imported,
            'updated' => $updated,
            'skipped' => $skipped
        ];
    }

    private function toNumeric($value) {
        if ($value === null || trim((string)$value) === '' || !is_numeric($value))
            return null;

        return (string)$value;
    }

    private function isZeroInterval($lateness) {
        return preg_match('/^-?0+:0+:0+(\.0+)?$/', trim((string)$lateness)) === 1;
    }

    private function blankToNull($value) {
        if ($value === null || trim((string)$value) === '')
            return null;

        return $value;
    }

    private function resolveAsciUserId($course_id, $computing_id, $email) {
        $candidates = [];
        if ($computing_id !== null && trim((string)$computing_id) !== '')
            $candidates[] = trim((string)$computing_id);
        if ($email !== null && strpos((string)$email, '@') !== false)
            $candidates[] = trim(substr((string)$email, 0, strpos((string)$email, '@')));

        foreach ($candidates as $candidate) {
            $row = $this->db->fetchRow($this->db->query(
                'SELECT u.id
                 FROM users u JOIN user_courses c ON c.user_id = u.id
                 WHERE LOWER(u.computing_id) = LOWER($1)
                   AND c.course_id = $2 AND c.role = \'student\'',
                [$candidate, $course_id]
            ));

            if ($row)
                return $row['id'];
        }

        return null;
    }
}
