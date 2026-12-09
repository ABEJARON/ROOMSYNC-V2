// Talks to the RoomSync backend. Load after sidebar.js (needs ROOT and USER_KEY).
//
// Backend URL: change API_BASE if the backend runs somewhere else.
const API_BASE = window.ROOMSYNC_API || 'http://localhost:3000/api';
const TOKEN_KEY = 'roomsync_token';

function getToken() { return sessionStorage.getItem(TOKEN_KEY); }

function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

// api('/rooms')                          -> GET
// api('/rooms', { method: 'POST', body: {...} })
// api('/schedule-imports/preview', { method: 'POST', body: formData })
// Returns the parsed JSON { success, message, data }. Never throws for HTTP errors,
// so callers just check json.success and show json.message.
async function api(path, options) {
  options = options || {};
  const headers = {};
  const token = getToken();
  if (token) headers['Authorization'] = 'Bearer ' + token;

  let body = options.body;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(API_BASE + path, { method: options.method || 'GET', headers, body });
  } catch (e) {
    return { success: false, message: 'Cannot reach the RoomSync server. Make sure the backend is running.' };
  }

  let json;
  try { json = await res.json(); }
  catch (e) { json = { success: false, message: 'Unexpected server response.' }; }

  // Token missing/expired -> back to login (except on the login call itself)
  if (res.status === 401 && token) {
    clearSession();
    window.location.href = ROOT + 'index.html';
  }
  json.status = res.status;
  return json;
}

// Builds "?a=1&b=2", skipping empty values
function qs(params) {
  const parts = Object.keys(params)
    .filter(k => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
  return parts.length ? '?' + parts.join('&') : '';
}

// ---------- Formatting helpers ----------

// Escape text so data from the backend can't inject HTML
function esc(text) {
  if (text === null || text === undefined) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

// "13:30:00" -> "1:30 PM"
function fmtTime(t) {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');
}

function fmtRange(start, end) {
  return start && end ? fmtTime(start) + '–' + fmtTime(end) : '';
}

// "2026-11-23" -> "23 November 2026"
function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = String(d).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

// "2026-11-23 14:05:00" -> "23 November 2026, 2:05 PM"
function fmtDateTime(dt) {
  if (!dt) return '';
  const s = String(dt).replace('T', ' ');
  return fmtDate(s.slice(0, 10)) + (s.length > 10 ? ', ' + fmtTime(s.slice(11, 19)) : '');
}

// Local date as YYYY-MM-DD (not UTC)
function isoDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function badge(status) {
  const s = String(status || '').toLowerCase();
  const cls = { cancelled: 'gray', failed: 'conflict', completed: 'approved' }[s] || s;
  return '<span class="badge ' + esc(cls) + '">' + esc(capitalize(s)) + '</span>';
}

// ---------- Small UI helpers ----------

// Fills a design table (.table-wrap with <table>, .empty-state and .table-foot)
function fillTable(wrap, rowsHtml, countText) {
  const table = wrap.querySelector('table');
  let tbody = table.querySelector('tbody');
  if (!tbody) { tbody = document.createElement('tbody'); table.appendChild(tbody); }
  tbody.innerHTML = rowsHtml.join('');
  const empty = wrap.querySelector('.empty-state');
  if (empty) empty.hidden = rowsHtml.length > 0;
  const foot = wrap.querySelector('.table-foot span');
  if (foot && countText !== false) {
    foot.textContent = rowsHtml.length ? (countText || 'Showing ' + rowsHtml.length + ' record(s)') : 'No records to display';
  }
}

// Shows a success/error alert inside a container element
function showAlert(container, type, message) {
  if (!container) { if (type === 'error') alert(message); return; }
  container.hidden = false;
  container.innerHTML = '<div class="alert alert-' + (type === 'error' ? 'error' : type === 'warn' ? 'warn' : 'success') +
    '"><div>' + esc(message) + '</div></div>';
}

// Inserts an empty alert slot after an element and returns it
function alertSlot(afterEl) {
  const div = document.createElement('div');
  div.className = 'mt';
  div.hidden = true;
  afterEl.insertAdjacentElement('afterend', div);
  return div;
}

// Fills a <select> with rooms from the backend
async function loadRoomOptions(select, placeholder) {
  const json = await api('/rooms');
  if (!json.success) return [];
  const rooms = json.data.filter(r => !r.status || r.status === 'active');
  select.innerHTML = '<option value="">' + esc(placeholder || 'Select room') + '</option>' +
    rooms.map(r => '<option value="' + r.room_id + '">' + esc(r.room_name) + '</option>').join('');
  select.classList.toggle('has-value', select.value !== '');
  return rooms;
}

// Sets a time <select> (labels like "9:00 AM") from "09:00:00"
function setTimeSelect(select, t) {
  const label = fmtTime(t);
  if (label && ![...select.options].some(o => o.value === label)) select.add(new Option(label, label));
  select.value = label;
  select.classList.toggle('has-value', select.value !== '');
}

// Sets a date <select> from "2026-11-23", adding the option if it's outside the list
function setDateSelect(select, d) {
  if (!d) return;
  if (![...select.options].some(o => o.value === d)) select.add(new Option(fmtDate(d), d));
  select.value = d;
  select.classList.toggle('has-value', select.value !== '');
}
