// Room-use requests
const db = require('../config/db');
const { findConflicts } = require('../utils/conflict');
const { isValidDate, toTime24, todayPH, nowTimePH } = require('../utils/validators');
const { notify, notifyRegistrars } = require('../utils/notify');

const ACTIVITY_TYPES = ['Examination', 'Thesis/Capstone Defense', 'Research Presentation', 'Meeting', 'Other'];

// Checks date + start + end. Returns an error message, or null if OK.
function checkDateTime(date, start, end) {
  if (!isValidDate(date)) return 'Please choose a valid date.';
  if (!start || !end) return 'Please choose a valid start and end time.';
  if (start >= end) return 'End time must be later than the start time.';
  if (date < todayPH()) return 'Please choose a future date.';
  if (date === todayPH() && start <= nowTimePH()) return 'Please choose a future time.';
  return null;
}

// Columns that the requester is allowed to see about their own request
const MY_SELECT = `
  SELECT q.request_id, q.reference_number, q.activity_title, q.activity_type, q.purpose,
         q.requested_date, q.requested_start_time, q.requested_end_time, q.expected_attendees,
         q.preferred_room_id, pr.room_name AS preferred_room,
         q.alternative_date, q.alternative_start_time, q.alternative_end_time, q.additional_notes,
         q.status, q.submitted_at, q.decision_at,
         COALESCE(q.decision_at, q.submitted_at) AS last_updated,
         CASE WHEN q.status = 'approved' THEN ar.room_name END AS assigned_room,
         CASE WHEN q.status = 'approved' THEN q.assigned_date END AS assigned_date,
         CASE WHEN q.status = 'approved' THEN q.assigned_start_time END AS assigned_start_time,
         CASE WHEN q.status = 'approved' THEN q.assigned_end_time END AS assigned_end_time,
         CASE WHEN q.status = 'rejected' THEN q.rejection_reason END AS rejection_reason
  FROM room_request q
  LEFT JOIN room pr ON pr.room_id = q.preferred_room_id
  LEFT JOIN room ar ON ar.room_id = q.assigned_room_id`;

// ========== STUDENT / FACULTY ==========

// POST /api/room-requests
async function createRequest(req, res) {
  try {
    const b = req.body;
    const title = String(b.activity_title || '').trim();
    const purpose = String(b.purpose || '').trim();
    const date = b.requested_date;
    const start = toTime24(b.requested_start_time);
    const end = toTime24(b.requested_end_time);

    // Required fields
    if (!title || !b.activity_type || !purpose || !date || !b.requested_start_time || !b.requested_end_time) {
      return res.status(400).json({ success: false, message: 'Please complete all required fields.' });
    }
    if (!ACTIVITY_TYPES.includes(b.activity_type)) {
      return res.status(400).json({ success: false, message: 'Please select a valid activity type.' });
    }

    const dtError = checkDateTime(date, start, end);
    if (dtError) return res.status(400).json({ success: false, message: dtError });

    // Expected attendees (optional for now, but must be a positive number if given)
    let attendees = null;
    if (b.expected_attendees !== undefined && b.expected_attendees !== '' && b.expected_attendees !== null) {
      attendees = parseInt(b.expected_attendees);
      if (isNaN(attendees) || attendees < 1) {
        return res.status(400).json({ success: false, message: 'Expected attendees must be at least 1.' });
      }
    }

    // Alternative schedule (optional, but if one part is given, all 3 are needed)
    let altDate = null, altStart = null, altEnd = null;
    if (b.alternative_date || b.alternative_start_time || b.alternative_end_time) {
      altDate = b.alternative_date;
      altStart = toTime24(b.alternative_start_time);
      altEnd = toTime24(b.alternative_end_time);
      const altError = checkDateTime(altDate, altStart, altEnd);
      if (altError) return res.status(400).json({ success: false, message: 'Alternative schedule: ' + altError });
    }

    // Preferred room (optional)
    let roomId = b.preferred_room_id || null;
    let roomTaken = false;
    if (roomId) {
      const [rooms] = await db.query("SELECT room_id FROM room WHERE room_id = ? AND status = 'active'", [roomId]);
      if (rooms.length === 0) {
        return res.status(400).json({ success: false, message: 'The selected room does not exist.' });
      }
      // First conflict check. We still save the request, the Registrar decides.
      const conflict = await findConflicts(roomId, date, start, end);
      roomTaken = conflict.hasConflict;
    }

    const [result] = await db.query(
      `INSERT INTO room_request
         (requester_id, preferred_room_id, activity_title, activity_type, purpose,
          requested_date, requested_start_time, requested_end_time, expected_attendees, additional_notes,
          alternative_date, alternative_start_time, alternative_end_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.user_id, roomId, title, b.activity_type, purpose, date, start, end, attendees,
       b.additional_notes || null, altDate, altStart, altEnd]
    );

    // Reference number is made after saving, example: RS-2026-00012
    const ref = 'RS-' + todayPH().slice(0, 4) + '-' + String(result.insertId).padStart(5, '0');
    await db.query('UPDATE room_request SET reference_number = ? WHERE request_id = ?', [ref, result.insertId]);

    // Notifications
    await notify(req.user.user_id, 'Request submitted', `Your request ${ref} is pending Registrar review.`,
      'pages/student/my-reservations.html');
    await notifyRegistrars('New room-use request', `${ref}: ${title}`, 'pages/registrar/request-review.html?id=' + result.insertId);
    if (roomTaken) {
      await notifyRegistrars('Conflict detected', `${ref}: the preferred room overlaps with an existing schedule.`,
        'pages/registrar/conflict-review.html?id=' + result.insertId);
    }

    const [saved] = await db.query('SELECT submitted_at FROM room_request WHERE request_id = ?', [result.insertId]);

    res.status(201).json({
      success: true,
      message: roomTaken
        ? 'Request submitted. Note: your preferred room looks taken at that time, so the Registrar may assign another room.'
        : 'Request submitted. Pending is not an approval. Please wait for the Registrar.',
      data: {
        request_id: result.insertId,
        reference_number: ref,
        status: 'pending',
        submitted_at: saved[0].submitted_at,
        preferred_room_available: roomId ? !roomTaken : null
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /api/room-requests/my-requests?status=pending&search=RS-2026
// ONLY the logged-in user's own requests
async function getMyRequests(req, res) {
  try {
    let sql = MY_SELECT + ' WHERE q.requester_id = ?';
    const params = [req.user.user_id];

    if (req.query.status) { sql += ' AND q.status = ?'; params.push(req.query.status); }
    if (req.query.search) {
      sql += ' AND (q.reference_number LIKE ? OR q.activity_title LIKE ?)';
      params.push('%' + req.query.search + '%', '%' + req.query.search + '%');
    }
    sql += ' ORDER BY q.submitted_at DESC, q.request_id DESC';

    const [rows] = await db.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /api/room-requests/:id
// Owner sees their own request. Registrar sees any request + requester info.
async function getRequest(req, res) {
  try {
    if (req.user.role === 'registrar') {
      const [rows] = await db.query(
        `SELECT q.*, u.full_name AS requester_name, u.institutional_email AS requester_email,
                u.student_id, u.dept_program, u.year_level, ro.role_name AS requester_role,
                pr.room_name AS preferred_room, ar.room_name AS assigned_room, rv.full_name AS reviewed_by_name
         FROM room_request q
         JOIN \`user\` u ON u.user_id = q.requester_id
         JOIN role ro ON ro.role_id = u.role_id
         LEFT JOIN room pr ON pr.room_id = q.preferred_room_id
         LEFT JOIN room ar ON ar.room_id = q.assigned_room_id
         LEFT JOIN \`user\` rv ON rv.user_id = q.reviewed_by
         WHERE q.request_id = ?`,
        [req.params.id]
      );
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'Request not found.' });
      return res.json({ success: true, data: rows[0] });
    }

    // Students/faculty: also check that it's THEIR request
    const [rows] = await db.query(MY_SELECT + ' WHERE q.request_id = ? AND q.requester_id = ?', [req.params.id, req.user.user_id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Request not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /api/room-requests/:id/cancel   (own request, only while pending)
async function cancelRequest(req, res) {
  try {
    const [result] = await db.query(
      `UPDATE room_request SET status = 'cancelled', decision_at = NOW()
       WHERE request_id = ? AND requester_id = ? AND status = 'pending'`,
      [req.params.id, req.user.user_id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Request not found or can no longer be cancelled.' });
    }
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// ========== REGISTRAR ==========

// GET /api/registrar/requests?status=pending&search=
async function getAllRequests(req, res) {
  try {
    let sql = `SELECT q.request_id, q.reference_number, q.activity_title, q.activity_type,
                      q.requested_date, q.requested_start_time, q.requested_end_time,
                      pr.room_name AS preferred_room, ar.room_name AS assigned_room,
                      q.assigned_date, q.assigned_start_time, q.assigned_end_time,
                      q.status, q.submitted_at, q.decision_at, u.full_name AS requester_name
               FROM room_request q
               JOIN \`user\` u ON u.user_id = q.requester_id
               LEFT JOIN room pr ON pr.room_id = q.preferred_room_id
               LEFT JOIN room ar ON ar.room_id = q.assigned_room_id
               WHERE 1 = 1`;
    const params = [];

    if (req.query.status) { sql += ' AND q.status = ?'; params.push(req.query.status); }
    if (req.query.search) {
      sql += ' AND (q.reference_number LIKE ? OR q.activity_title LIKE ? OR u.full_name LIKE ?)';
      const s = '%' + req.query.search + '%';
      params.push(s, s, s);
    }
    sql += ' ORDER BY q.submitted_at DESC, q.request_id DESC';

    const [rows] = await db.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /api/registrar/check-conflict
// body: { room_id, date, start_time, end_time, request_id (optional) }
// The "Check Conflicts" button. Shows full details of any overlap.
async function checkConflict(req, res) {
  try {
    const { room_id, date, request_id } = req.body;
    const start = toTime24(req.body.start_time);
    const end = toTime24(req.body.end_time);

    if (!room_id || !isValidDate(date) || !start || !end || start >= end) {
      return res.status(400).json({ success: false, message: 'Please select a room, date, start time, and end time.' });
    }

    const result = await findConflicts(room_id, date, start, end, request_id || null);
    res.json({
      success: true,
      message: result.hasConflict ? 'Conflict Detected' : 'No Conflict Detected',
      data: result
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /api/room-requests/:id/approve
// body: { assigned_room_id, assigned_date, assigned_start_time, assigned_end_time }
// Date/time default to what the user requested if not given. Room is required.
async function approveRequest(req, res) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Lock this request so two registrars can't approve it at the same time
    const [found] = await conn.query('SELECT * FROM room_request WHERE request_id = ? FOR UPDATE', [req.params.id]);
    if (found.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const q = found[0];
    if (q.status !== 'pending') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `This request is already ${q.status}.` });
    }

    const roomId = req.body.assigned_room_id;
    const date = req.body.assigned_date || q.requested_date;
    const start = req.body.assigned_start_time ? toTime24(req.body.assigned_start_time) : q.requested_start_time;
    const end = req.body.assigned_end_time ? toTime24(req.body.assigned_end_time) : q.requested_end_time;

    if (!roomId) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Please select the final room before approving.' });
    }

    const dtError = checkDateTime(date, start, end);
    if (dtError) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: dtError });
    }

    // Lock the room row too, so two approvals for the same room wait for each other
    const [rooms] = await conn.query("SELECT room_id FROM room WHERE room_id = ? AND status = 'active' FOR UPDATE", [roomId]);
    if (rooms.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Selected room not found or inactive.' });
    }

    // Final conflict recheck (prevents double booking)
    const conflict = await findConflicts(roomId, date, start, end, q.request_id, conn);
    if (conflict.hasConflict) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: 'Cannot approve. The selected room and time have a conflict. Choose another room or time.',
        data: conflict
      });
    }

    await conn.query(
      `UPDATE room_request SET
         status = 'approved', assigned_room_id = ?, assigned_date = ?,
         assigned_start_time = ?, assigned_end_time = ?,
         reviewed_by = ?, decision_at = NOW()
       WHERE request_id = ?`,
      [roomId, date, start, end, req.user.user_id, q.request_id]
    );

    await conn.commit();

    await notify(q.requester_id, 'Request approved',
      `Your request ${q.reference_number} was approved. Check your final room and time.`,
      'pages/student/my-reservations.html');

    res.json({ success: true, message: 'Request approved and room assigned.' });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  } finally {
    conn.release();
  }
}

// POST /api/room-requests/:id/reject   body: { rejection_reason }
async function rejectRequest(req, res) {
  try {
    const reason = String(req.body.rejection_reason || '').trim();
    if (!reason) {
      return res.status(400).json({ success: false, message: 'A reason is required to reject a request.' });
    }

    const [found] = await db.query('SELECT requester_id, reference_number FROM room_request WHERE request_id = ?', [req.params.id]);

    const [result] = await db.query(
      `UPDATE room_request SET status = 'rejected', rejection_reason = ?, reviewed_by = ?, decision_at = NOW()
       WHERE request_id = ? AND status = 'pending'`,
      [reason, req.user.user_id, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Request not found or already reviewed.' });
    }

    await notify(found[0].requester_id, 'Request rejected',
      `Your request ${found[0].reference_number} was rejected. Reason: ${reason}`,
      'pages/student/my-reservations.html');

    res.json({ success: true, message: 'Request rejected.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /api/registrar/dashboard
async function getDashboard(req, res) {
  try {
    const [[counts]] = await db.query(
      `SELECT SUM(status = 'pending') AS pending, SUM(status = 'approved') AS approved, SUM(status = 'rejected') AS rejected
       FROM room_request`
    );

    // Pending requests whose preferred room/time already has a conflict
    const [pending] = await db.query(
      `SELECT request_id, reference_number, activity_title, preferred_room_id,
              requested_date, requested_start_time, requested_end_time
       FROM room_request WHERE status = 'pending' ORDER BY submitted_at DESC`
    );
    const conflictAlerts = [];
    for (const p of pending) {
      if (!p.preferred_room_id) continue;
      const c = await findConflicts(p.preferred_room_id, p.requested_date, p.requested_start_time, p.requested_end_time, p.request_id);
      if (c.hasConflict) conflictAlerts.push({ request_id: p.request_id, reference_number: p.reference_number, activity_title: p.activity_title });
    }

    const [recentImports] = await db.query(
      'SELECT import_id, file_name, import_date, import_status FROM schedule_import ORDER BY import_date DESC, import_id DESC LIMIT 5'
    );

    res.json({
      success: true,
      data: {
        counts: {
          pending: Number(counts.pending || 0),
          approved: Number(counts.approved || 0),
          rejected: Number(counts.rejected || 0),
          conflicts: conflictAlerts.length
        },
        incoming_requests: pending.slice(0, 5),
        conflict_alerts: conflictAlerts,
        recent_imports: recentImports
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

module.exports = {
  createRequest, getMyRequests, getRequest, cancelRequest,
  getAllRequests, checkConflict, approveRequest, rejectRequest, getDashboard
};
