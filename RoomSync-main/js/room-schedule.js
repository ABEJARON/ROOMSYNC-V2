// Room Schedule: one room, one day. GET /api/rooms/:id/schedule?date=
// Students/faculty get time + status only. Registrar also gets the details.

(function () {
  const params = new URLSearchParams(location.search);
  const panels = document.querySelectorAll('section.panel');
  const toolbar = panels[0];
  const dayPanel = panels[1];
  const availPanel = panels[2];

  const [roomSel, dateSel] = toolbar.querySelectorAll('select.control');
  const [prevBtn, todayBtn, nextBtn] = toolbar.querySelectorAll('.btn-outline');
  const seg = toolbar.querySelector('.seg');
  if (seg) seg.hidden = true; // only the day view is available

  const requestBtn = document.querySelector('.page-head .btn-outline');
  const canRequest = ROLE_MENU[getUser().role] === 'student';
  if (!canRequest) requestBtn.hidden = true;

  const daySub = dayPanel.querySelector('.panel-sub');
  const grid = dayPanel.querySelector('.table-wrap');
  const availTitle = availPanel.querySelector('p');
  const availText = availPanel.querySelectorAll('p')[1];

  const SOURCE_BADGE = { Occupied: 'gray', Reserved: 'approved' };

  function shiftDate(days) {
    const [y, m, d] = (dateSel.value || isoDate(new Date())).split('-').map(Number);
    setDateSelect(dateSel, isoDate(new Date(y, m - 1, d + days)));
    load();
  }

  async function load() {
    requestBtn.disabled = !roomSel.value;
    if (!roomSel.value || !dateSel.value) {
      daySub.textContent = 'Select a recorded room and date to begin.';
      return;
    }
    const json = await api('/rooms/' + roomSel.value + '/schedule' + qs({ date: dateSel.value }));
    if (!json.success) { daySub.textContent = json.message; return; }

    const d = json.data;
    history.replaceState(null, '', '?room=' + roomSel.value + '&date=' + dateSel.value);
    daySub.textContent = d.room.room_name + ' • ' + fmtDate(d.date);

    const rows = d.periods.map(p => {
      const detail = p.sub_or_act || p.activity_title
        ? ' — ' + esc(p.sub_or_act || (p.reference_number + ': ' + p.activity_title + (p.requested_by ? ' (' + p.requested_by + ')' : '')))
        : '';
      return '<div class="sched-row"><span>' + esc(fmtRange(p.start_time, p.end_time)) + '</span>' +
        '<span><span class="badge ' + SOURCE_BADGE[p.status] + '">' + esc(p.status) + '</span> ' +
        esc(p.source || (p.status === 'Occupied' ? 'Imported class' : 'Approved reservation')) + detail + '</span></div>';
    });
    grid.innerHTML = '<div class="sched-head"><span>Time</span><span>Schedule / source</span></div>' +
      (rows.length ? rows.join('') : '<div class="sched-row"><span>—</span><span>' +
        (d.has_schedule_data ? 'No classes or reservations recorded for this room.' : 'Schedule not verified — no schedule imported for this date.') +
        '</span></div>');

    if (!d.has_schedule_data) {
      availTitle.lastChild.textContent = 'Unknown / Needs Review';
      availText.textContent = 'No schedule has been imported for this date. Do not treat an empty timetable as free time.';
    } else {
      availTitle.lastChild.textContent = rows.length ? rows.length + ' recorded period(s)' : 'No recorded periods';
      availText.textContent = rows.length
        ? 'Times not listed on the left have no imported class or approved reservation.'
        : 'This room has no imported classes or approved reservations on this date.';
    }
  }

  requestBtn.addEventListener('click', () => {
    location.href = ROOT + 'pages/student/request-room.html?room=' + roomSel.value + '&date=' + dateSel.value;
  });
  roomSel.addEventListener('change', load);
  dateSel.addEventListener('change', load);
  prevBtn.addEventListener('click', () => shiftDate(-1));
  nextBtn.addEventListener('click', () => shiftDate(1));
  todayBtn.addEventListener('click', () => { setDateSelect(dateSel, isoDate(new Date())); load(); });

  (async () => {
    const rooms = await loadRoomOptions(roomSel);
    const room = params.get('room') || (rooms[0] && rooms[0].room_id);
    if (room) { roomSel.value = room; roomSel.classList.add('has-value'); }
    setDateSelect(dateSel, params.get('date') || isoDate(new Date()));
    load();
  })();
})();
