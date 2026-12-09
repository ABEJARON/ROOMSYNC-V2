// Rooms and room availability
const db = require('../config/db');
const { findConflicts, hasScheduleData } = require('../utils/conflict');
const { isValidDate, toTime24, todayPH, nowTimePH } = require('../utils/validators');

// GET /api/rooms?search=101   (everyone who is logged in)
async function getRooms(req, res) {
  try {
    const isRegistrar = req.user.role === 'registrar';

    let sql = isRegistrar
      ? 'SELECT room_id, room_name, location, room_type, description, status FROM room WHERE 1 = 1'
      : "SELECT room_id, room_name, location, room_type FROM room WHERE status = 'active'";
    const params = [];

    if (req.query.search) {
      sql += ' AND room_name LIKE ?';
      params.push('%' + req.query.search + '%');
    }
    sql += ' ORDER BY room_name';

    const [rows] = await db.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /api/rooms   (registrar)
// body: { room_name, location, room_type, description, status }
async function createRoom(req, res) {
  try {
    const { room_name, location, room_type, description, status } = req.body;
    if (!room_name || !room_name.trim()) {
      return res.status(400).json({ success: false, message: 'Room number or name is required.' });
    }
    if (status && !['active', 'inactive'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be active or inactive.' });
    }

    const [result] = await db.query(
      'INSERT INTO room (room_name, location, room_type, description, status) VALUES (?, ?, ?, ?, ?)',
      [room_name.trim(), location || null, room_type || null, description || null, status || 'active']
    );
    res.status(201).json({ success: true, message: 'Room record saved.', data: { room_id: result.insertId } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Duplicate room identifiers cannot be saved.' });
    }
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// PUT /api/rooms/:id   (registrar)  - also used to deactivate: { status: "inactive" }
async function updateRoom(req, res) {
  try {
    const { room_name, location, room_type, description, status } = req.body;

    if (status && !['active', 'inactive'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be active or inactive.' });
    }

    const [result] = await db.query(
      `UPDATE room SET
         room_name   = COALESCE(?, room_name),
         location    = COALESCE(?, location),
         room_type   = COALESCE(?, room_type),
         description = COALESCE(?, description),
         status      = COALESCE(?, status)
       WHERE room_id = ?`,
      [room_name ? room_name.trim() : null, location ?? null, room_type ?? null,
       description ?? null, status ?? null, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    // If the room was deactivated, tell the Registrar what is still booked there
    let affected = null;
    if (status === 'inactive') {
      const today = todayPH();
      const [[s]] = await db.query('SELECT COUNT(*) AS n FROM class_schedule WHERE room_id = ? AND sched_date >= ?', [req.params.id, today]);
      const [[r]] = await db.query(
        "SELECT COUNT(*) AS n FROM room_request WHERE assigned_room_id = ? AND status = 'approved' AND assigned_date >= ?",
        [req.params.id, today]
      );
      affected = { upcoming_class_schedules: s.n, upcoming_approved_requests: r.n };
    }

    res.json({ success: true, message: 'Room record saved.', data: affected ? { affected } : null });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Duplicate room identifiers cannot be saved.' });
    }
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// Works out one status for a room in a time period
// Occupied = class schedule, Reserved = approved request,
// Unknown = no imported schedule for that date, Available = none of these
function pickStatus(conflicts, hasData) {
  if (conflicts.classes.length > 0) return 'Occupied';
  if (conflicts.requests.length > 0) return 'Reserved';
  if (!hasData) return 'Unknown';
  return 'Available';
}

// GET /api/rooms/availability?date=2026-11-23&start=9:00 AM&end=10:30 AM
// No date/start/end = right now (used by the dashboard "Current Room Availability")
// Returns ONLY room name + status. No subjects, names, or purposes (data privacy).
async function getAvailability(req, res) {
  try {
    const date = req.query.date || todayPH();
    let start = toTime24(req.query.start);
    let end = toTime24(req.query.end);

    if (!req.query.start && !req.query.end) {
      start = nowTimePH();
      end = start;
    }

    if (!isValidDate(date) || !start || !end) {
      return res.status(400).json({ success: false, message: 'Please give a valid date, start, and end time.' });
    }
    if (start > end) {
      return res.status(400).json({ success: false, message: 'End time must be later than the start time.' });
    }

    const hasData = await hasScheduleData(date);
    const [rooms] = await db.query("SELECT room_id, room_name FROM room WHERE status = 'active' ORDER BY room_name");

    const result = [];
    for (const room of rooms) {
      const conflicts = await findConflicts(room.room_id, date, start, end);
      result.push({ room_id: room.room_id, room_name: room.room_name, status: pickStatus(conflicts, hasData) });
    }

    res.json({ success: true, data: { date, start, end, has_schedule_data: hasData, rooms: result } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /api/rooms/:id/schedule?date=2026-11-23
// The time periods of one room on one day (Room Schedule page).
// Students/faculty: only time + status. Registrar: full details.
async function getRoomSchedule(req, res) {
  try {
    const date = req.query.date || todayPH();
    if (!isValidDate(date)) {
      return res.status(400).json({ success: false, message: 'Please give a valid date (YYYY-MM-DD).' });
    }

    const [rooms] = await db.query('SELECT room_id, room_name FROM room WHERE room_id = ?', [req.params.id]);
    if (rooms.length === 0) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    const conflicts = await findConflicts(req.params.id, date, '00:00:00', '23:59:59');
    const isRegistrar = req.user.role === 'registrar';

    const periods = [];
    for (const c of conflicts.classes) {
      const item = { start_time: c.start_time, end_time: c.end_time, status: 'Occupied' };
      if (isRegistrar) { item.source = 'Imported class'; item.sub_or_act = c.sub_or_act; }
      periods.push(item);
    }
    for (const r of conflicts.requests) {
      const item = { start_time: r.start_time, end_time: r.end_time, status: 'Reserved' };
      if (isRegistrar) {
        item.source = 'Approved RoomSync reservation';
        item.reference_number = r.reference_number;
        item.activity_title = r.activity_title;
        item.requested_by = r.requested_by;
      }
      periods.push(item);
    }
    periods.sort((a, b) => a.start_time.localeCompare(b.start_time));

    res.json({
      success: true,
      data: { room: rooms[0], date, has_schedule_data: await hasScheduleData(date), periods }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

module.exports = { getRooms, createRoom, updateRoom, getAvailability, getRoomSchedule };
