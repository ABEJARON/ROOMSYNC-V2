// Student / faculty dashboard: current room availability from the backend.
// GET /api/rooms/availability (no params = right now) + each room's schedule for today.

let ROOMS = [];

function countStatus(status) {
  return ROOMS.filter(r => r.status === status).length;
}

function renderStats() {
  const hasData = ROOMS.length > 0;
  const cards = [
    { label: 'Total Rooms',     value: ROOMS.length },
    { label: 'Available Rooms', value: countStatus('Available') },
    { label: 'Occupied Rooms',  value: countStatus('Occupied') },
    { label: 'Reserved Rooms',  value: countStatus('Reserved') },
  ];
  document.getElementById('stats').innerHTML = cards.map(c =>
    '<div class="stat-card">' +
      '<div class="stat-label">' + c.label + '</div>' +
      '<div class="stat-value' + (hasData ? '' : ' empty') + '">' + (hasData ? c.value : '—') + '</div>' +
      '<div class="stat-note">' + (hasData ? 'Right now' : 'Awaiting department records') + '</div>' +
    '</div>'
  ).join('');
}

function renderRooms() {
  const hasData = ROOMS.length > 0;

  document.getElementById('room-rows').innerHTML = ROOMS.map(r =>
    '<tr>' +
      '<td><span class="room-name">' + esc(r.room_name) + '</span></td>' +
      '<td><span class="badge ' + r.status.toLowerCase() + '">' + esc(r.status) + '</span></td>' +
      '<td>' + esc(r.schedule || 'No confirmed schedule data') + '</td>' +
      '<td><a class="link-green" href="../shared/room-schedule.html?room=' + r.room_id + '">View schedule</a></td>' +
    '</tr>'
  ).join('');

  document.getElementById('empty-state').hidden = hasData;
  document.getElementById('record-count').textContent =
    hasData ? 'Showing all ' + ROOMS.length + ' room records' : 'No records to display';
}

function renderDate(hasScheduleData) {
  const now = new Date();
  const text = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + ', ' +
               now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  document.getElementById('asof').textContent = text;
  document.getElementById('last-updated').textContent = 'Last updated: ' + text;

  const notice = document.querySelector('.notice-box div');
  if (notice) {
    notice.innerHTML = hasScheduleData
      ? '<strong>Connected to department records</strong>Statuses come from imported schedules and approved requests.'
      : '<strong>No imported schedule for today</strong>Rooms without schedule data show as Unknown, not Available.';
  }
}

async function loadDashboard() {
  const json = await api('/rooms/availability');
  if (!json.success) {
    document.getElementById('record-count').textContent = json.message;
    renderStats();
    return;
  }
  ROOMS = json.data.rooms;

  // Today's periods for each room (time + status only)
  await Promise.all(ROOMS.map(async room => {
    const s = await api('/rooms/' + room.room_id + '/schedule');
    if (s.success && s.data.periods.length) {
      room.schedule = s.data.periods.map(p => p.status + ' ' + fmtRange(p.start_time, p.end_time)).join(' · ');
    }
  }));

  renderStats();
  renderRooms();
  renderDate(json.data.has_schedule_data);
}

renderStats();
loadDashboard();
