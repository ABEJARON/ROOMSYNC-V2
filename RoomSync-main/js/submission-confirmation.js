// Shows what was just submitted (saved by request-room.js). Without a submission it keeps the illustrative example.
let last = null;
try { last = JSON.parse(sessionStorage.getItem('roomsync_last_request')); } catch (e) { /* keep the example text */ }

const cancelBtn = document.getElementById('cancel-request');

if (last && last.request_id) {
  document.getElementById('c-preview-warn').hidden = true;
  document.getElementById('c-ref').textContent = last.reference_number;
  document.getElementById('c-title').textContent = last.title;
  document.getElementById('c-type').textContent = last.type;
  document.getElementById('c-date').textContent = last.date;
  document.getElementById('c-time').textContent = last.time;
  document.getElementById('c-submitted').textContent = fmtDateTime(last.submitted_at);
  if (last.message) document.getElementById('c-message').textContent = last.message;
} else {
  cancelBtn.disabled = true;
}

// Cancel Request: asks first, then tells the server (only works while pending)
cancelBtn.addEventListener('click', async () => {
  if (!last || !confirm('Cancel this request? This cannot be undone.')) return;
  const json = await api('/room-requests/' + last.request_id + '/cancel', { method: 'POST' });
  if (!json.success) { alert(json.message); return; }
  sessionStorage.removeItem('roomsync_last_request');
  window.location.href = 'my-reservations.html';
});
