// Room Directory: list rooms and check availability for a chosen period.
// GET /api/rooms?search=  and  GET /api/rooms/availability?date=&start=&end=

(function () {
  const panels = document.querySelectorAll('section.panel');
  const findPanel = panels[0];
  const listPanel = panels[1];

  const search = findPanel.querySelector('input.control');
  const [dateSel, startSel, endSel] = findPanel.querySelectorAll('select.control');
  const checkBtn = findPanel.querySelector('.btn-primary');
  const notice = findPanel.querySelector('.alert').parentElement;
  const wrap = listPanel.querySelector('.table-wrap');
  const headBadge = listPanel.querySelector('.panel-head .badge');
  const canRequest = ROLE_MENU[getUser().role] === 'student';

  // The per-row links replace the old disabled action buttons
  const rowActions = listPanel.querySelector('.row-actions');
  if (rowActions) rowActions.hidden = true;

  // Only students and faculty can request rooms, so the Registrar doesn't get that column at all
  if (!canRequest) {
    const th = [...wrap.querySelectorAll('thead th')].find(h => /request this room/i.test(h.textContent));
    if (th) th.remove();
  }

  let rooms = [];
  let statusById = {};
  let period = null;

  function render() {
    const term = search.value.trim().toLowerCase();
    const shown = rooms.filter(r => r.room_name.toLowerCase().includes(term));

    fillTable(wrap, shown.map(r => {
      const status = period ? (statusById[r.room_id] || 'Unknown') : null;
      const q = period ? '&date=' + period.date + '&start=' + encodeURIComponent(period.start) + '&end=' + encodeURIComponent(period.end) : '';
      return '<tr>' +
        '<td><span class="room-name">' + esc(r.room_name) + '</span>' +
          (r.location ? '<div class="inline-note">' + esc(r.location) + (r.room_type ? ' • ' + esc(r.room_type) : '') + '</div>' : '') + '</td>' +
        '<td>' + (status ? '<span class="badge ' + status.toLowerCase() + '">' + esc(status) + '</span>'
                         : '<span class="inline-note">Select a period</span>') + '</td>' +
        '<td><a class="link-green" href="room-schedule.html?room=' + r.room_id + (period ? '&date=' + period.date : '') + '">View schedule</a></td>' +
        (canRequest ? '<td><a class="link-green" href="../student/request-room.html?room=' + r.room_id + q + '">Request this room</a></td>' : '') +
      '</tr>';
    }), 'Showing ' + shown.length + ' of ' + rooms.length + ' rooms');
  }

  async function loadRooms() {
    const json = await api('/rooms');
    if (!json.success) { showAlert(notice, 'error', json.message); return; }
    rooms = json.data.filter(r => !r.status || r.status === 'active');
    headBadge.className = 'badge ' + (rooms.length ? 'approved' : 'gray');
    headBadge.textContent = rooms.length ? rooms.length + ' rooms' : 'Inventory not configured';
    if (rooms.length) showAlert(notice, 'warn', 'Select a date, start time and end time, then Check Availability. Unverified periods are never shown as available.');
    render();
  }

  checkBtn.addEventListener('click', async () => {
    if (!dateSel.value || !startSel.value || !endSel.value) {
      showAlert(notice, 'error', 'Please select a date, start time and end time.');
      return;
    }
    if (endSel.selectedIndex <= startSel.selectedIndex) {
      showAlert(notice, 'error', 'End time must be later than the start time.');
      return;
    }
    checkBtn.disabled = true;
    const json = await api('/rooms/availability' + qs({ date: dateSel.value, start: startSel.value, end: endSel.value }));
    checkBtn.disabled = false;
    if (!json.success) { showAlert(notice, 'error', json.message); return; }

    period = { date: dateSel.value, start: startSel.value, end: endSel.value };
    statusById = {};
    json.data.rooms.forEach(r => { statusById[r.room_id] = r.status; });
    showAlert(notice, json.data.has_schedule_data ? 'success' : 'warn',
      'Availability for ' + fmtDate(period.date) + ', ' + period.start + '–' + period.end + '.' +
      (json.data.has_schedule_data ? '' : ' No schedule has been imported for this date yet, so rooms show as Unknown.'));
    render();
  });

  search.addEventListener('input', render);
  loadRooms();
})();
