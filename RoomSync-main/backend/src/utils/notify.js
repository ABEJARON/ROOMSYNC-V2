// Saves a notification for a user
const db = require('../config/db');

async function notify(userId, title, message, destination = null) {
  try {
    await db.query(
      'INSERT INTO notification (user_id, title, message, destination) VALUES (?, ?, ?, ?)',
      [userId, title, message, destination]
    );
  } catch (err) {
    // A failed notification should not break the main action, so we just log it
    console.error('Notification failed:', err.message);
  }
}

// Sends the same notification to every registrar
async function notifyRegistrars(title, message, destination = null) {
  const [registrars] = await db.query(
    `SELECT u.user_id FROM \`user\` u JOIN role r ON r.role_id = u.role_id WHERE r.role_name = 'registrar'`
  );
  for (const r of registrars) {
    await notify(r.user_id, title, message, destination);
  }
}

module.exports = { notify, notifyRegistrars };
