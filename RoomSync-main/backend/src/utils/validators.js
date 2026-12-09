// Small helper functions for checking user input

// Only CMU institutional emails are allowed (example: s.masculino.shem@cmu.edu.ph)
function isCmuEmail(email) {
  if (typeof email !== 'string') return false;
  return /^[a-zA-Z0-9._-]+@cmu\.edu\.ph$/.test(email.trim().toLowerCase());
}

// The login page accepts the full email OR just the part before the @
// "s.masculino.shem" -> "s.masculino.shem@cmu.edu.ph"
function toCmuEmail(loginId) {
  let id = String(loginId || '').trim().toLowerCase();
  if (id !== '' && !id.includes('@')) id += '@cmu.edu.ph';
  return id;
}

// At least 8 characters, with at least one letter and one number
function isStrongPassword(password) {
  if (typeof password !== 'string') return false;
  return password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
}

// Checks "YYYY-MM-DD"
function isValidDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return false;
  const d = new Date(dateStr + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === dateStr;
}

// Turns a date from Excel/CSV into "YYYY-MM-DD"
// Accepts: "2026-11-23", "11/23/2026" (month/day/year), or an Excel date number (46349)
function toDate(value) {
  if (value === null || value === undefined || value === '') return null;

  // Excel stores dates as "days since 1899-12-30"
  if (typeof value === 'number') {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000);
    return d.toISOString().slice(0, 10);
  }

  const text = String(value).trim();
  if (isValidDate(text)) return text;

  const m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const iso = `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    return isValidDate(iso) ? iso : null;
  }
  return null;
}

// Turns many time formats into "HH:MM:00"
// Accepts: "7:30", "07:30", "13:00:00", "7:30 AM", "1:00PM", or an Excel time number (0.3125)
// Returns null if the time is not valid
function toTime24(value) {
  if (value === null || value === undefined || value === '') return null;

  // Excel stores time as a part of a day (0.5 = 12:00 noon)
  if (typeof value === 'number') {
    const totalMinutes = Math.round((value % 1) * 24 * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  }

  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return null;

  let h = parseInt(match[1]);
  const m = parseInt(match[2]);
  const ampm = match[4] ? match[4].toUpperCase() : null;

  if (ampm) {
    if (h < 1 || h > 12) return null;
    if (ampm === 'PM' && h !== 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
  }
  if (h > 23 || m > 59) return null;

  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
}

// Today's date in the Philippines, like "2026-11-15"
function todayPH() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
}

// Current time in the Philippines, like "14:05:00"
function nowTimePH() {
  return new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Manila', hour12: false });
}

module.exports = { isCmuEmail, toCmuEmail, isStrongPassword, isValidDate, toDate, toTime24, todayPH, nowTimePH };
