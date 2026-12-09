// Creates the FIRST Registrar account (nobody can sign up as Registrar from the app)
// Usage: npm run create-registrar -- registrar@cmu.edu.ph Password123 "Juan Dela Cruz"
require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('../src/config/db');
const { isCmuEmail, isStrongPassword } = require('../src/utils/validators');

const REGISTRAR_ROLE_ID = 3;

async function main() {
  const [email, password, fullName] = process.argv.slice(2);

  if (!email || !password || !fullName) {
    console.log('Usage: npm run create-registrar -- <email> <password> "<full name>"');
    process.exit(1);
  }
  if (!isCmuEmail(email)) {
    console.log('Email must be a CMU email (@cmu.edu.ph).');
    process.exit(1);
  }
  if (!isStrongPassword(password)) {
    console.log('Password must be at least 8 characters with letters and numbers.');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  await db.query(
    `INSERT INTO \`user\` (role_id, full_name, institutional_email, pass_hash, dept_program)
     VALUES (?, ?, ?, ?, 'CISC Department')
     ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), pass_hash = VALUES(pass_hash)`,
    [REGISTRAR_ROLE_ID, fullName, email.toLowerCase(), hash]
  );

  console.log(`Registrar account ready: ${email}`);
  process.exit(0);
}

main().catch(err => {
  console.error('Failed:', err.message);
  process.exit(1);
});
