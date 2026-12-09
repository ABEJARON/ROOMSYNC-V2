// Room Schedules Management (Registrar): GET /api/registrar/schedules?date=&room_id=
// Imported classes + approved RoomSync reservations, read-only.

(function () {
  const panels = document.querySelectorAll('section.panel');
  const filterPanel = panels[0];
  const registerPanel = panels[1];

  const [dateSel, roomSel] = filterPanel.querySelectorAll('select.control');
  const [prevBtn, todayBtn, nextBtn, applyBtn] = filterPanel.querySelectorAll('.btn-outline');
  filterPanel.querySelector('.seg').hidden = true;

  // Allow "all dates"
  dateSel.options[0].textContent = 'All dates';

  const wrap = registerPanel.querySelector('.table-wrap');

  let records = [];

  const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };

  // Marks records that overlap another record in the same room on the same date
  function markConflicts(list) {
    list.forEach(a => {
      a.conflictWith = list.filter(b => b !== a && b.room_id === a.room_id && b.date === a.date &&
        toMin(a.start_time) < toMin(b.end_time) && toMin(a.end_time) > toMin(b.start_time));
    });
  }

  function shiftDate(days) {
    const [y, m, d] = (dateSel.value || isoDate(new Date())).split('-').map(Number);
    setDateSelect(dateSel, isoDate(new Date(y, m - 1, d + days)));
    load();
  }

  async function load() {
    const json = await api('/registrar/schedules' + qs({ date: dateSel.value, room_id: roomSel.value }));
    if (!json.success) { fillTable(wrap, []); wrap.querySelector('.table-foot span').textContent = json.message; return; }
    records = json.data;
    markConflicts(records);

    fillTable(wrap, records.map(r =>
      '<tr>' +
        '<td>' + esc(fmtDate(r.date)) + '</td>' +
        '<td><span class="room-name">' + esc(r.room_name) + '</span></td>' +
        '<td>' + esc(fmtTime(r.start_time)) + '</td>' +
        '<td>' + esc(fmtTime(r.end_time)) + '</td>' +
        '<td>' + esc(r.subject_or_activity) + '</td>' +
        '<td><span class="badge ' + (r.source === 'Imported class' ? 'gray' : 'approved') + '">' + esc(r.source) + '</span></td>' +
        '<td>' + (r.conflictWith.length
          // Hover the badge to see what it overlaps
          ? '<span class="badge conflict" title="' + esc('Overlaps ' + r.conflictWith.map(c => c.subject_or_activity + ' (' + fmtRange(c.start_time, c.end_time) + ')').join(', ')).replace(/"/g, '&quot;') + '">Conflict</span>'
          : '<span class="badge ok">None</span>') + '</td>' +
      '</tr>'
    ));
  }

  applyBtn.addEventListener('click', load);
  dateSel.addEventListener('change', load);
  roomSel.addEventListener('change', load);
  prevBtn.addEventListener('click', () => shiftDate(-1));
  nextBtn.addEventListener('click', () => shiftDate(1));
  todayBtn.addEventListener('click', () => { setDateSelect(dateSel, isoDate(new Date())); load(); });

  (async () => {
    await loadRoomOptions(roomSel, 'All recorded rooms');
    setDateSelect(dateSel, isoDate(new Date()));
    load();
  })();
})();
