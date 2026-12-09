// Activity History (Registrar only)
// There is no separate log table: the actions are read from the records that already
// store who did what and when.
//   - schedule imports   -> schedule_import (import_date, imported_by, import_status)
//   - approve / reject   -> room_request    (decision_at, reviewed_by, status)
const db = require('../config/db');
const { isValidDate } = require('../utils/validators');

// GET /api/registrar/activity?date=2026-11-30   (date is optional; without it, everything)
async function getActivity(req, res) {
  try {
    const { date } = req.query;
    if (date && !isValidDate(date)) {
      return res.status(400).json({ success: false, message: 'Invalid date. Use YYYY-MM-DD.' });
    }

    // Times are stored in the database's local time (Philippine time), so a plain
    // calendar-day range works: from 00:00 of the chosen day up to 00:00 of the next.
    const importWhere = date ? 'WHERE i.import_date >= ? AND i.import_date < CAST(? AS DATE) + INTERVAL 1 DAY' : '';
    const decisionWhere = date ? 'AND q.decision_at >= ? AND q.decision_at < CAST(? AS DATE) + INTERVAL 1 DAY' : '';

    const [imports] = await db.query(
      `SELECT i.import_date AS timestamp,
              u.institutional_email AS user_identifier,
              'Import schedule' AS action,
              i.file_name AS related_record,
              CONCAT(IF(i.import_status = 'completed', 'Completed', 'Failed'), ' • ',
                     (SELECT COUNT(*) FROM class_schedule c WHERE c.import_id = i.import_id),
                     ' schedule record(s) saved') AS description
       FROM schedule_import i
       LEFT JOIN \`user\` u ON u.user_id = i.imported_by
       ${importWhere}`,
      date ? [date, date] : []
    );

    const [decisions] = await db.query(
      `SELECT q.decision_at AS timestamp,
              u.institutional_email AS user_identifier,
              IF(q.status = 'approved', 'Approve request', 'Reject request') AS action,
              q.reference_number AS related_record,
              IF(q.status = 'approved',
                 CONCAT(q.activity_title, ' • ', r.room_name, ', ', DATE_FORMAT(q.assigned_date, '%e %b %Y'), ' ',
                        TIME_FORMAT(q.assigned_start_time, '%l:%i %p'), '–', TIME_FORMAT(q.assigned_end_time, '%l:%i %p')),
                 CONCAT(q.activity_title, IFNULL(CONCAT(' • Reason: ', q.rejection_reason), ''))) AS description
       FROM room_request q
       JOIN \`user\` u ON u.user_id = q.reviewed_by
       LEFT JOIN room r ON r.room_id = q.assigned_room_id
       WHERE q.status IN ('approved', 'rejected') AND q.decision_at IS NOT NULL
       ${decisionWhere}`,
      date ? [date, date] : []
    );

    // Newest first
    const all = [...imports, ...decisions].sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    res.json({ success: true, data: all });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

module.exports = { getActivity };
