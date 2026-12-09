// Sign up, login, "who am I", and profile
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { isCmuEmail, toCmuEmail, isStrongPassword } = require('../utils/validators');

const SALT_ROUNDS = 10;
const STUDENT_ROLE_ID = 1;
const FACULTY_ROLE_ID = 2;

// POST /api/auth/register
// body: { full_name, email, password, role, student_id, dept_program, year_level }
// role can only be "student" (default) or "faculty". Faculty has the same access as a
// student, so choosing it grants nothing extra. Anything else (e.g. "registrar") is
// ignored and the account becomes a student: only the Registrar can make another
// Registrar (see userController.js).
async function register(req, res) {
  try {
    const { full_name, password, dept_program } = req.body;
    const role = req.body.role === 'faculty' ? 'faculty' : 'student';
    // Faculty don't have a student ID or year level
    const student_id = role === 'student' ? req.body.student_id : null;
    const year_level = role === 'student' ? req.body.year_level : null;
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!full_name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please fill in your name, email, and password.' });
    }

    if (!isCmuEmail(email)) {
      return res.status(400).json({ success: false, message: 'Only CMU institutional emails (@cmu.edu.ph) are allowed.' });
    }

    if (!isStrongPassword(password)) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters and have letters and numbers.' });
    }

    const [existing] = await db.query('SELECT user_id FROM `user` WHERE institutional_email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'This email is already registered.' });
    }

    // Hash the password, we never save the plain text
    const pass_hash = await bcrypt.hash(password, SALT_ROUNDS);

    const [result] = await db.query(
      `INSERT INTO \`user\` (role_id, full_name, institutional_email, pass_hash, student_id, dept_program, year_level)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [role === 'faculty' ? FACULTY_ROLE_ID : STUDENT_ROLE_ID, full_name.trim(), email, pass_hash, student_id || null, dept_program || null, year_level || null]
    );

    res.status(201).json({
      success: true,
      message: 'Account created. You can now log in.',
      data: { user_id: result.insertId, email, role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error during sign up.' });
  }
}

// POST /api/auth/login
// body: { login_id, password }   login_id can be the full email or just the part before @
async function login(req, res) {
  try {
    const email = toCmuEmail(req.body.login_id || req.body.email);
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    if (!isCmuEmail(email)) {
      return res.status(400).json({ success: false, message: 'Only CMU institutional emails (@cmu.edu.ph) are allowed.' });
    }

    const [rows] = await db.query(
      `SELECT u.*, r.role_name AS role FROM \`user\` u JOIN role r ON r.role_id = u.role_id
       WHERE u.institutional_email = ?`,
      [email]
    );

    // Same message for wrong email or wrong password (matches the login page text)
    const failMessage = 'Unable to sign in. Check your credentials and try again.';
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: failMessage });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.pass_hash);
    if (!match) {
      return res.status(401).json({ success: false, message: failMessage });
    }

    const token = jwt.sign(
      { user_id: user.user_id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    );

    res.json({
      success: true,
      message: 'Login successful.',
      data: {
        token,
        user: {
          user_id: user.user_id,
          full_name: user.full_name,
          email: user.institutional_email,
          role: user.role
        }
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error during login.' });
  }
}

// GET /api/auth/me  and  GET /api/profile
function me(req, res) {
  res.json({ success: true, data: req.user });
}

// PUT /api/profile
// body: { full_name, dept_program, year_level }
// Email and role are LOCKED. Even if the frontend sends them, we ignore them.
async function updateProfile(req, res) {
  try {
    const { full_name, dept_program, year_level } = req.body;

    if (full_name !== undefined && String(full_name).trim() === '') {
      return res.status(400).json({ success: false, message: 'Unable to save changes. Name cannot be empty.' });
    }

    await db.query(
      `UPDATE \`user\` SET
         full_name    = COALESCE(?, full_name),
         dept_program = COALESCE(?, dept_program),
         year_level   = COALESCE(?, year_level)
       WHERE user_id = ?`,
      [full_name ? full_name.trim() : null, dept_program ?? null, year_level ?? null, req.user.user_id]
    );

    res.json({ success: true, message: 'Profile changes saved.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Unable to save changes. Review details and try again.' });
  }
}

module.exports = { register, login, me, updateProfile };
