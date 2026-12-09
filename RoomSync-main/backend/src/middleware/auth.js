// Login check and role check
const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Checks if the request has a valid token: "Authorization: Bearer <token>"
async function verifyToken(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Please log in first.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get the latest role from the database (in case the Registrar changed it)
    const [rows] = await db.query(
      `SELECT u.user_id, u.full_name, u.institutional_email, u.student_id, u.dept_program, u.year_level,
              r.role_name AS role
       FROM \`user\` u JOIN role r ON r.role_id = u.role_id
       WHERE u.user_id = ?`,
      [decoded.user_id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Account not found.' });
    }

    req.user = rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Session expired or invalid. Please log in again.' });
  }
}

// Only lets in users with the given roles
// Example: allowRoles('registrar')  or  allowRoles('student', 'faculty')
function allowRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'You are not allowed to do this.' });
    }
    next();
  };
}

module.exports = { verifyToken, allowRoles };
