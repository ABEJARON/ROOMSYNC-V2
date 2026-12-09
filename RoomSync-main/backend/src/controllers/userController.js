// Registrar-only user management
const db = require('../config/db');
const { notify } = require('../utils/notify');

// GET /api/registrar/users
async function getAllUsers(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT u.user_id, u.full_name, u.institutional_email, u.student_id, u.dept_program, u.year_level,
              r.role_name AS role
       FROM \`user\` u JOIN role r ON r.role_id = u.role_id
       ORDER BY u.full_name`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// PATCH /api/registrar/users/:id/role   body: { role: "faculty" }
// This is the ONLY way to make someone faculty or registrar.
async function changeRole(req, res) {
  try {
    const userId = parseInt(req.params.id);
    const { role } = req.body;

    const [roles] = await db.query('SELECT role_id FROM role WHERE role_name = ?', [role]);
    if (roles.length === 0) {
      return res.status(400).json({ success: false, message: 'Role must be student, faculty, or registrar.' });
    }

    if (userId === req.user.user_id) {
      return res.status(400).json({ success: false, message: 'You cannot change your own role.' });
    }

    const [result] = await db.query('UPDATE `user` SET role_id = ? WHERE user_id = ?', [roles[0].role_id, userId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // changedRows is 0 when the user already had this role -> no notification
    if (result.changedRows > 0) {
      await notify(userId, 'Role updated', `Your account role is now ${role}.`, 'pages/shared/profile.html');
    }

    res.json({ success: true, message: `Role updated to ${role}.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

module.exports = { getAllUsers, changeRole };
