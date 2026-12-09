// Registrar dashboard: GET /api/registrar/dashboard + today's schedule register

(function () {
  // The backend dashboard has no date range, so the date filter is hidden
  const filters = document.querySelector('.content > .toolbar > .toolbar');
  if (filters) filters.style.visibility = 'hidden';

  const stats = document.querySelectorAll('.stats .stat-card');
  const panels = document.querySelectorAll('section.panel');
  const requestsPanel = panels[0];
  const conflictPanel = panels[1];
  const importPanel = panels[2];
  const schedulePanel = panels[3];

  function setStat(card, value, note) {
    const v = card.querySelector('.stat-value');
    v.textContent = value;
    v.classList.remove('empty');
    card.querySelector('.stat-note').textContent = note;
  }

  async function load() {
    const json = await api('/registrar/dashboard');
    if (!json.success) { requestsPanel.querySelector('.table-foot span').textContent = json.message; return; }
    const d = json.data;

    setStat(stats[0], d.counts.pending, 'Awaiting review');
    setStat(stats[1], d.counts.approved, 'All time');
    setStat(stats[2], d.counts.rejected, 'All time');
    setStat(stats[3], d.counts.conflicts, 'Pending requests with an overlap');
    const info = document.querySelector('.info-box div');
    if (info) info.textContent = 'Counts come from RoomSync request records.';

    // Incoming requests
    fillTable(requestsPanel.querySelector('.table-wrap'), d.incoming_requests.map(r =>
      '<tr>' +
        '<td><span class="room-name">' + esc(r.reference_number) + '</span></td>' +
        '<td>' + esc(r.activity_title) + '</td>' +
        '<td>' + esc(fmtDate(r.requested_date) + ', ' + fmtRange(r.requested_start_time, r.requested_end_time)) + '</td>' +
        '<td>' + badge('pending') + '</td>' +
        '<td><a class="link-green" href="request-review.html?id=' + r.request_id + '">Review</a></td>' +
      '</tr>'
    ), 'Showing ' + d.incoming_requests.length + ' of ' + d.counts.pending + ' pending');

    // Conflict alerts
    const cBadge = conflictPanel.querySelector('.panel-head .badge');
    const cText = conflictPanel.querySelector('.panel-text');
    if (d.conflict_alerts.length === 0) {
      cBadge.className = 'badge available';
      cBadge.textContent = 'No conflicts';
      cText.textContent = 'No pending request overlaps an imported class or approved reservation.';
    } else {
      cBadge.className = 'badge conflict';
      cBadge.textContent = d.conflict_alerts.length + ' to review';
      cText.innerHTML = d.conflict_alerts.map(c =>
        '<a class="link-green" href="conflict-review.html?id=' + c.request_id + '">' + esc(c.reference_number) + '</a> — ' + esc(c.activity_title)
      ).join('<br>');
    }

    // Recent imports
    const importBox = importPanel.querySelector('.row-actions > div');
    if (d.recent_imports.length) {
      importBox.innerHTML = '<ul class="dash-list" style="margin:0">' + d.recent_imports.map(i =>
        '<li><span>' + esc(i.file_name) + ' • ' + esc(fmtDateTime(i.import_date)) + '</span>' + badge(i.import_status) + '</li>'
      ).join('') + '</ul>';
    }
  }

  // Room schedule overview: imported classes + approved reservations for today and the next 7 days
  async function loadSchedules() {
    // The page has a <p> here; a list can't go inside a <p>, so swap it for a <div>
    const p = schedulePanel.querySelector('.panel-text');
    const text = document.createElement('div');
    text.className = p.className;
    text.style.cssText = p.style.cssText;
    p.replaceWith(text);

    const json = await api('/registrar/schedules');
    if (!json.success) { text.textContent = json.message || 'Unable to load room schedules.'; return; }

    const start = new Date();
    const end = new Date(); end.setDate(end.getDate() + 7);
    const from = isoDate(start), to = isoDate(end);
    const upcoming = json.data.filter(s => s.date >= from && s.date <= to);
    const todayCount = upcoming.filter(s => s.date === from).length;

    if (upcoming.length === 0) {
      text.textContent = 'No classes or approved reservations from today to ' + fmtDate(to) + '.';
      return;
    }

    const MAX = 6;
    text.innerHTML =
      esc('Today: ' + todayCount + ' record(s) • Next 7 days: ' + upcoming.length + ' record(s)') +
      '<ul class="dash-list" style="margin-top:8px">' + upcoming.slice(0, MAX).map(s =>
        '<li><span><strong style="color:var(--text)">' + esc(s.room_name) + '</strong> • ' +
          esc(s.subject_or_activity) + '<br>' +
          esc((s.date === from ? 'Today' : fmtDate(s.date)) + ', ' + fmtRange(s.start_time, s.end_time)) + '</span>' +
          '<span class="badge ' + (s.source === 'Imported class' ? 'gray' : 'approved') + '" style="align-self:center">' +
          (s.source === 'Imported class' ? 'Class' : 'Reservation') + '</span></li>'
      ).join('') + '</ul>' +
      (upcoming.length > MAX ? '<p class="panel-sub">+ ' + (upcoming.length - MAX) + ' more in Room Schedules</p>' : '');
  }

  load();
  loadSchedules();
})();
