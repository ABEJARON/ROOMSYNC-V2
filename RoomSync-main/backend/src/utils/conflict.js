// Conflict detection
// Two time ranges overlap if: newStart < existingEnd AND newEnd > existingStart
// (so 7:30-9:00 and 9:00-10:30 do NOT overlap, they just touch)

const db = require('../config/db');

// Finds imported class schedules and APPROVED room requests that overlap
// with the given room + date + time.
// ignoreRequestId: used when approving, so a request doesn't conflict with itself.
// conn: pass it when you are inside a transaction.
async function findConflicts(roomId, date, startTime, endTime, ignoreRequestId = null, conn = db) {
  const [classes] = await conn.query(
    `SELECT schedule_id, sub_or_act, sched_date, start_time, end_time
     FROM class_schedule
     WHERE room_id = ? AND sched_date = ?
       AND start_time < ? AND end_time > ?`,
    [roomId, date, endTime, startTime]
  );

  let sql = `SELECT r.request_id, r.reference_number, r.activity_title,
                    r.assigned_start_time AS start_time, r.assigned_end_time AS end_time,
                    u.full_name AS requested_by
             FROM room_request r
             JOIN \`user\` u ON u.user_id = r.requester_id
             WHERE r.assigned_room_id = ? AND r.assigned_date = ? AND r.status = 'approved'
               AND r.assigned_start_time < ? AND r.assigned_end_time > ?`;
  const params = [roomId, date, endTime, startTime];

  if (ignoreRequestId) {
    sql += ' AND r.request_id <> ?';
    params.push(ignoreRequestId);
  }

  const [requests] = await conn.query(sql, params);

  return {
    hasConflict: classes.length > 0 || requests.length > 0,
    classes,
    requests
  };
}

// Checks if we have ANY imported schedule for that date.
// If not, we can't say a room is "Available" -> it becomes "Unknown"
// (the doc says an empty timetable does NOT mean the room is free)
async function hasScheduleData(date) {
  const [rows] = await db.query('SELECT 1 FROM class_schedule WHERE sched_date = ? LIMIT 1', [date]);
  return rows.length > 0;
}

module.exports = { findConflicts, hasScheduleData };
