// Schedule import (Excel/CSV) and the schedule register - Registrar only
//
// Import has 2 steps, like the Schedule Import page:
//   1. POST /api/schedule-imports/preview  -> checks the file, saves NOTHING
//   2. POST /api/schedule-imports/confirm  -> checks again, saves only if there are no problems
//
// Expected columns (header row): Date, Start, End, Room, Subject / Activity, Faculty (optional)

const path = require('path');
const XLSX = require('xlsx');
const db = require('../config/db');
const { toDate, toTime24 } = require('../utils/validators');
const { notify } = require('../utils/notify');

// " Subject / Activity " -> "subject_activity"
function cleanKey(key) {
  return String(key).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

// Possible header names for each column
const COLUMNS = {
  date:       ['date', 'sched_date'],
  start:      ['start', 'start_time', 'time_start'],
  end:        ['end', 'end_time', 'time_end'],
  room:       ['room', 'room_name', 'room_number', 'room_code'],
  sub_or_act: ['subject_activity', 'subject', 'activity', 'sub_or_act', 'subject_or_activity'],
  faculty:    ['faculty', 'instructor']
};

function pick(row, names) {
  for (const n of names) {
    if (row[n] !== undefined && row[n] !== '') return row[n];
  }
  return null;
}

// Reads the uploaded file into a list of rows with clean column names
function readFile(file) {
  const workbook = XLSX.read(file.buffer, { type: 'buffer', raw: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  return rawRows.map(raw => {
    const row = {};
    for (const key in raw) row[cleanKey(key)] = raw[key];
    return row;
  });
}

// Checks every row. Returns a summary + the result of each row.
async function validateRows(rows) {
  // 1. Required columns
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  const missing = [];
  for (const col of ['date', 'start', 'end', 'room', 'sub_or_act']) {
    if (!COLUMNS[col].some(name => headers.includes(name))) missing.push(col);
  }
  if (rows.length === 0 || missing.length > 0) {
    return {
      ok: false,
      message: rows.length === 0 ? 'The file has no rows.' : 'Missing required columns: ' + missing.join(', '),
      summary: { total: rows.length, valid: 0, invalid: rows.length, conflicts: 0 },
      rows: []
    };
  }

  // Load rooms once: { "room 101": 1, ... }  (not case sensitive)
  const [rooms] = await db.query('SELECT room_id, room_name FROM room');
  const roomMap = {};
  rooms.forEach(r => { roomMap[r.room_name.toLowerCase()] = r.room_id; });

  const checked = [];   // rows that passed so far, used to find duplicates/overlaps inside the file
  const results = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const item = {
      row: i + 2, // +2 because row 1 is the header in Excel
      date: toDate(pick(row, COLUMNS.date)),
      start_time: toTime24(pick(row, COLUMNS.start)),
      end_time: toTime24(pick(row, COLUMNS.end)),
      room: String(pick(row, COLUMNS.room) || '').trim(),
      sub_or_act: String(pick(row, COLUMNS.sub_or_act) || '').trim(),
      faculty: String(pick(row, COLUMNS.faculty) || '').trim() || null,
      result: 'valid',
      message: null
    };
    item.room_id = roomMap[item.room.toLowerCase()] || null;

    // 2. Malformed / invalid values
    if (!item.room || !item.sub_or_act) {
      item.result = 'invalid'; item.message = 'Missing room or subject/activity.';
    } else if (!item.date) {
      item.result = 'invalid'; item.message = 'Invalid date. Use YYYY-MM-DD or MM/DD/YYYY.';
    } else if (!item.start_time || !item.end_time) {
      item.result = 'invalid'; item.message = 'Invalid start or end time.';
    } else if (item.start_time >= item.end_time) {
      item.result = 'invalid'; item.message = 'End time must be later than the start time.';
    } else if (!item.room_id) {
      item.result = 'invalid'; item.message = `Unknown room "${item.room}". Add it in Manage Rooms first.`;
    }

    // 3. Duplicates and overlaps inside the same file
    if (item.result === 'valid') {
      for (const other of checked) {
        if (other.room_id !== item.room_id || other.date !== item.date) continue;
        const same = other.start_time === item.start_time && other.end_time === item.end_time && other.sub_or_act === item.sub_or_act;
        if (same) {
          item.result = 'conflict'; item.message = `Duplicate of row ${other.row}.`; break;
        }
        if (item.start_time < other.end_time && item.end_time > other.start_time) {
          item.result = 'conflict'; item.message = `Overlaps with row ${other.row} (${other.sub_or_act}).`; break;
        }
      }
    }

    // 4. Overlaps with records already in the database (we never overwrite them)
    if (item.result === 'valid') {
      const [existing] = await db.query(
        `SELECT sub_or_act, start_time, end_time FROM class_schedule
         WHERE room_id = ? AND sched_date = ? AND start_time < ? AND end_time > ? LIMIT 1`,
        [item.room_id, item.date, item.end_time, item.start_time]
      );
      if (existing.length > 0) {
        const e = existing[0];
        item.result = 'conflict';
        item.message = `Already in saved schedules: ${e.sub_or_act} (${e.start_time}-${e.end_time}).`;
      }
    }

    if (item.result === 'valid') {
      const [approved] = await db.query(
        `SELECT reference_number FROM room_request
         WHERE assigned_room_id = ? AND assigned_date = ? AND status = 'approved'
           AND assigned_start_time < ? AND assigned_end_time > ? LIMIT 1`,
        [item.room_id, item.date, item.end_time, item.start_time]
      );
      if (approved.length > 0) {
        item.result = 'conflict';
        item.message = `Overlaps with approved request ${approved[0].reference_number}.`;
      }
    }

    if (item.result === 'valid') checked.push(item);
    results.push(item);
  }

  const summary = {
    total: results.length,
    valid: results.filter(r => r.result === 'valid').length,
    invalid: results.filter(r => r.result === 'invalid').length,
    conflicts: results.filter(r => r.result === 'conflict').length
  };

  return {
    ok: summary.invalid === 0 && summary.conflicts === 0,
    message: null,
    summary,
    rows: results
  };
}

// POST /api/schedule-imports/preview   (form-data: file)
async function previewImport(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Please select an .xlsx or .csv file.' });
  }
  try {
    let rows;
    try {
      rows = readFile(req.file);
    } catch (e) {
      return res.status(400).json({ success: false, message: 'Could not read the file. Please check the format.' });
    }

    const check = await validateRows(rows);
    res.json({
      success: true,
      message: check.message || (check.ok
        ? 'All rows are valid. You can confirm the import.'
        : 'Some rows need review before the import can be confirmed.'),
      data: { can_confirm: check.ok, summary: check.summary, rows: check.rows }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error during preview.' });
  }
}

// POST /api/schedule-imports/confirm   (form-data: file)  - send the SAME file again
async function confirmImport(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Please select an .xlsx or .csv file.' });
  }

  const fileName = req.file.originalname;
  const fileType = path.extname(fileName).replace('.', '').toLowerCase();

  let rows;
  try {
    rows = readFile(req.file);
  } catch (e) {
    return res.status(400).json({ success: false, message: 'Could not read the file. Please check the format.' });
  }

  const conn = await db.getConnection();
  try {
    const check = await validateRows(rows);

    // Problems found -> save a "failed" history record and stop
    if (!check.ok) {
      await conn.query(
        "INSERT INTO schedule_import (imported_by, file_name, file_type, import_status) VALUES (?, ?, ?, 'failed')",
        [req.user.user_id, fileName, fileType]
      );
      await notify(req.user.user_id, 'Import validation failed',
        `${fileName}: ${check.summary.invalid} invalid row(s), ${check.summary.conflicts} conflict(s).`,
        'pages/registrar/schedule-import.html');

      return res.status(400).json({
        success: false,
        message: check.message || 'Import not saved. Fix the rows that need review and try again.',
        data: { summary: check.summary, rows: check.rows }
      });
    }

    // All good -> save everything in one transaction
    await conn.beginTransaction();

    const [imp] = await conn.query(
      "INSERT INTO schedule_import (imported_by, file_name, file_type, import_status) VALUES (?, ?, ?, 'completed')",
      [req.user.user_id, fileName, fileType]
    );

    for (const r of check.rows) {
      await conn.query(
        `INSERT INTO class_schedule (import_id, room_id, sched_date, start_time, end_time, sub_or_act)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [imp.insertId, r.room_id, r.date, r.start_time, r.end_time, r.sub_or_act]
      );
    }

    await conn.commit();

    await notify(req.user.user_id, 'Schedule import completed',
      `${fileName}: ${check.rows.length} schedule record(s) saved.`,
      'pages/registrar/room-schedules-management.html');

    res.json({
      success: true,
      message: `Import completed. ${check.rows.length} schedule record(s) saved.`,
      data: { import_id: imp.insertId, saved: check.rows.length }
    });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error during import. Nothing was saved.' });
  } finally {
    conn.release();
  }
}

// GET /api/schedule-imports   (import history)
async function getImportHistory(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT i.import_id, i.file_name, i.file_type, i.import_date, i.import_status,
              u.full_name AS imported_by,
              (SELECT COUNT(*) FROM class_schedule c WHERE c.import_id = i.import_id) AS record_count
       FROM schedule_import i LEFT JOIN \`user\` u ON u.user_id = i.imported_by
       ORDER BY i.import_date DESC, i.import_id DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /api/registrar/schedules?date=2026-11-23&room_id=1
// Schedule register: imported classes + approved RoomSync reservations (read-only)
async function getScheduleRegister(req, res) {
  try {
    const { date, room_id } = req.query;

    let classSql = `SELECT 'Imported class' AS source, c.schedule_id AS record_id, c.sched_date AS date,
                           r.room_name, c.room_id, c.start_time, c.end_time, c.sub_or_act AS subject_or_activity
                    FROM class_schedule c JOIN room r ON r.room_id = c.room_id WHERE 1 = 1`;
    let reqSql = `SELECT 'Approved RoomSync reservation' AS source, q.request_id AS record_id, q.assigned_date AS date,
                         r.room_name, q.assigned_room_id AS room_id, q.assigned_start_time AS start_time,
                         q.assigned_end_time AS end_time, q.activity_title AS subject_or_activity
                  FROM room_request q JOIN room r ON r.room_id = q.assigned_room_id
                  WHERE q.status = 'approved'`;
    const classParams = [];
    const reqParams = [];

    if (date)    { classSql += ' AND c.sched_date = ?'; classParams.push(date); reqSql += ' AND q.assigned_date = ?'; reqParams.push(date); }
    if (room_id) { classSql += ' AND c.room_id = ?'; classParams.push(room_id); reqSql += ' AND q.assigned_room_id = ?'; reqParams.push(room_id); }

    const [classes] = await db.query(classSql, classParams);
    const [requests] = await db.query(reqSql, reqParams);

    const all = [...classes, ...requests].sort((a, b) =>
      (a.date + a.room_name + a.start_time).localeCompare(b.date + b.room_name + b.start_time)
    );

    res.json({ success: true, data: all });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

module.exports = { previewImport, confirmImport, getImportHistory, getScheduleRegister };
