// Notifications - each user only sees their OWN notifications
const db = require('../config/db');

// GET /api/notifications?filter=unread   (all / unread / read)
async function getMyNotifications(req, res) {
  try {
    let sql = `SELECT notification_id, title, message, created_at, is_read, destination
               FROM notification WHERE user_id = ?`;
    const params = [req.user.user_id];

    if (req.query.filter === 'unread') sql += ' AND is_read = FALSE';
    if (req.query.filter === 'read') sql += ' AND is_read = TRUE';
    sql += ' ORDER BY created_at DESC, notification_id DESC';

    const [rows] = await db.query(sql, params);
    const [[count]] = await db.query('SELECT COUNT(*) AS n FROM notification WHERE user_id = ? AND is_read = FALSE', [req.user.user_id]);

    res.json({ success: true, data: { unread_count: count.n, notifications: rows } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// PATCH /api/notifications/:id/read
async function markAsRead(req, res) {
  try {
    const [result] = await db.query(
      'UPDATE notification SET is_read = TRUE WHERE notification_id = ? AND user_id = ?',
      [req.params.id, req.user.user_id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    res.json({ success: true, message: 'Marked as read.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// PATCH /api/notifications/read-all
async function markAllAsRead(req, res) {
  try {
    await db.query('UPDATE notification SET is_read = TRUE WHERE user_id = ?', [req.user.user_id]);
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

module.exports = { getMyNotifications, markAsRead, markAllAsRead };
