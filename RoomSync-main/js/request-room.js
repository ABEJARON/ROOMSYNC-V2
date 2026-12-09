// Request a Room: checks the form, asks for confirmation, then POST /api/room-requests.
// URL can pre-fill the form: ?room=1&date=2026-11-23&start=9:00 AM&end=10:00 AM

const form = document.getElementById('request-form');
const validation = document.getElementById('r-validation');
const validationText = document.getElementById('r-validation-text');
const confirmBtn = document.getElementById('confirm-submit');
const backBtn = document.getElementById('confirm-back');
const confirmBadge = document.getElementById('confirm-badge');
const DEFAULT_VALIDATION = validationText.textContent;

function el(id) { return document.getElementById(id); }
function val(id) { return el(id).value.trim(); }

function setReady(ready) {
  confirmBtn.disabled = !ready;
  backBtn.disabled = !ready;
  confirmBadge.className = 'badge ' + (ready ? 'pending' : 'gray');
  confirmBadge.textContent = ready ? 'Ready to submit' : 'Complete the form first';
}

function showError(message) {
  validationText.textContent = message;
  validation.hidden = false;
}

// Account details (read-only)
(async () => {
  const json = await api('/profile');
  if (!json.success) return;
  const u = json.data;
  el('r-name').value = u.full_name || 'Not provided by account';
  el('r-account').value = u.student_id || u.institutional_email || 'Not available';
  el('r-year').value = u.year_level || (u.role === 'faculty' ? 'Faculty' : 'Not provided');
})();

// Rooms + pre-fill from the URL
(async () => {
  await loadRoomOptions(el('r-room'), 'Select room');
  const p = new URLSearchParams(location.search);
  if (p.get('room')) { el('r-room').value = p.get('room'); el('r-room').classList.add('has-value'); }
  if (p.get('date')) setDateSelect(el('r-date'), p.get('date'));
  ['start', 'end'].forEach(k => {
    const sel = el('r-' + k);
    if (p.get(k) && [...sel.options].some(o => o.value === p.get(k))) { sel.value = p.get(k); sel.classList.add('has-value'); }
  });
})();

// Step 1: check the form, then enable the confirmation panel
form.addEventListener('submit', (e) => {
  e.preventDefault();
  validationText.textContent = DEFAULT_VALIDATION;

  const required = ['r-title', 'r-type', 'r-purpose', 'r-date', 'r-start', 'r-end'];
  let ok = true;
  required.forEach(id => {
    const empty = val(id) === '';
    el(id).classList.toggle('invalid', empty);
    if (empty) ok = false;
  });

  // End time must be after the start time (options are listed in time order)
  if (el('r-start').value && el('r-end').value && el('r-end').selectedIndex <= el('r-start').selectedIndex) {
    el('r-end').classList.add('invalid');
    ok = false;
  }

  // Alternative schedule: all three or none
  const alt = ['r-alt-date', 'r-alt-start', 'r-alt-end'];
  const altFilled = alt.filter(id => val(id) !== '').length;
  if (altFilled > 0 && altFilled < 3) {
    alt.forEach(id => el(id).classList.toggle('invalid', val(id) === ''));
    ok = false;
  } else if (altFilled === 3 && el('r-alt-end').selectedIndex <= el('r-alt-start').selectedIndex) {
    el('r-alt-end').classList.add('invalid');
    ok = false;
  }

  const attendees = val('r-attendees');
  if (attendees !== '' && !(parseInt(attendees) >= 1)) {
    el('r-attendees').classList.add('invalid');
    ok = false;
  }

  validation.hidden = ok;
  setReady(ok);
  if (ok) el('confirm-panel').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

backBtn.addEventListener('click', () => {
  setReady(false);
  el('r-title').focus();
});

// Step 2: send it to the backend
confirmBtn.addEventListener('click', async () => {
  const body = {
    activity_title: val('r-title'),
    activity_type: val('r-type'),
    purpose: val('r-purpose'),
    requested_date: val('r-date'),
    requested_start_time: val('r-start'),
    requested_end_time: val('r-end'),
    expected_attendees: val('r-attendees') || null,
    preferred_room_id: val('r-room') || null,
    alternative_date: val('r-alt-date') || null,
    alternative_start_time: val('r-alt-start') || null,
    alternative_end_time: val('r-alt-end') || null,
    additional_notes: val('r-notes') || null,
  };

  confirmBtn.disabled = true;
  const json = await api('/room-requests', { method: 'POST', body });
  if (!json.success) {
    showError(json.message);
    setReady(false);
    validation.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  // Keep the answers for the confirmation page
  sessionStorage.setItem('roomsync_last_request', JSON.stringify({
    request_id: json.data.request_id,
    reference_number: json.data.reference_number,
    submitted_at: json.data.submitted_at,
    message: json.message,
    title: body.activity_title,
    type: body.activity_type,
    date: fmtDate(body.requested_date),
    time: body.requested_start_time + '–' + body.requested_end_time + ' (UTC+8)',
  }));
  window.location.href = 'submission-confirmation.html';
});

// Remove the red border as soon as the person fixes a field; any change needs re-confirming
form.addEventListener('input', (e) => { e.target.classList.remove('invalid'); setReady(false); });
form.addEventListener('change', (e) => { e.target.classList.remove('invalid'); setReady(false); });
