// Conflict Review (Registrar): shows how a request's preferred room/time overlaps existing records.
//   ?id=12 -> GET /api/room-requests/12 + POST /api/registrar/check-conflict
//   no id  -> list of pending requests with conflicts (from GET /api/registrar/dashboard)

(function () {
  const content = document.querySelector('.content');
  const openBtn = content.querySelector('.page-head .btn-primary');
  const warn = content.querySelector('.content > .mt-lg');
  const mainPanel = content.querySelector('.layout-main-side > section.panel');
  const mainBadge = mainPanel.querySelector('.panel-head .badge');
  const [kvTop, kvBottom] = mainPanel.querySelectorAll('.kv-grid');
  const timeline = mainPanel.querySelector('.timeline');
  const explain = mainPanel.querySelector('.mt-lg');

  const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const kvItem = (label, value) => '<div><div class="kv-label">' + esc(label) + '</div><div class="kv-value">' + (value || '—') + '</div></div>';

  function setBadge(cls, text) { mainBadge.className = 'badge ' + cls; mainBadge.textContent = text; }

  // Draws the requested period and every overlapping record on one scale
  function drawTimeline(r, records) {
    const all = records.concat([{ start_time: r.requested_start_time, end_time: r.requested_end_time }]);
    let min = Math.min(...all.map(x => toMin(x.start_time)));
    let max = Math.max(...all.map(x => toMin(x.end_time)));
    min = Math.floor(min / 60) * 60;
    max = Math.ceil(max / 60) * 60;
    const span = Math.max(max - min, 60);
    const pos = x => 'left:' + ((toMin(x.start_time) - min) / span * 100) + '%;width:' +
      ((toMin(x.end_time) - toMin(x.start_time)) / span * 100) + '%;';

    const ticks = [];
    for (let m = min; m <= max; m += 60) ticks.push('<span>' + fmtTime(Math.floor(m / 60) + ':' + (m % 60)) + '</span>');

    const bars = records.map((x, i) =>
      '<div class="tl-bar tl-existing" style="' + pos(x) + 'top:' + (i * 32) + 'px" title="' + esc(x.label) + '">' +
        esc(x.label + ' • ' + fmtRange(x.start_time, x.end_time)) + '</div>');
    bars.push('<div class="tl-bar tl-requested" style="' + pos(all[all.length - 1]) + 'top:' + (records.length * 32 + 6) + 'px">' +
      'Requested • ' + esc(fmtRange(r.requested_start_time, r.requested_end_time)) + '</div>');

    const overlaps = records.map(x => {
      const s = Math.max(toMin(x.start_time), toMin(r.requested_start_time));
      const e = Math.min(toMin(x.end_time), toMin(r.requested_end_time));
      return fmtTime(Math.floor(s / 60) + ':' + (s % 60)) + '–' + fmtTime(Math.floor(e / 60) + ':' + (e % 60));
    });

    timeline.innerHTML =
      '<div class="tl-axis">' + ticks.join('') + '</div>' +
      '<div class="tl-track" style="height:' + (records.length * 32 + 38) + 'px">' + bars.join('') + '</div>' +
      (records.length ? '<div class="tl-overlap">Overlap: ' + esc(overlaps.join(', ')) + '</div>' : '');
  }

  async function showList() {
    openBtn.hidden = true;
    timeline.hidden = true;
    kvBottom.hidden = true;
    explain.hidden = true;
    warn.hidden = true;
    mainPanel.querySelector('.panel-title').textContent = 'Requests with conflicts';

    const json = await api('/registrar/dashboard');
    if (!json.success) { kvTop.innerHTML = kvItem('Error', esc(json.message)); return; }
    const alerts = json.data.conflict_alerts;
    setBadge(alerts.length ? 'conflict' : 'available', alerts.length ? alerts.length + ' Conflict(s)' : 'No Conflict Detected');
    kvTop.style.gridTemplateColumns = '1fr';
    kvTop.innerHTML = alerts.length
      ? alerts.map(a => kvItem(a.reference_number, '<a class="link-green" href="?id=' + a.request_id + '">' + esc(a.activity_title) + ' — review conflict</a>')).join('')
      : kvItem('Pending requests', 'No pending request overlaps an imported class or approved reservation.');
  }

  async function showRequest(id) {
    openBtn.href = 'request-review.html?id=' + id;
    warn.hidden = true;

    const rj = await api('/room-requests/' + id);
    if (!rj.success) { kvTop.innerHTML = kvItem('Error', esc(rj.message)); return; }
    const r = rj.data;

    kvTop.innerHTML =
      kvItem('Related request', esc(r.reference_number + ' (' + r.status + ')')) +
      kvItem('Activity', esc(r.activity_title)) +
      kvItem('Room', esc(r.preferred_room || 'Not specified')) +
      kvItem('Category / date', 'Room-time overlap / ' + esc(fmtDate(r.requested_date)));

    if (!r.preferred_room_id) {
      setBadge('needs', 'Needs Review');
      timeline.hidden = true;
      kvBottom.hidden = true;
      explain.innerHTML = '<div class="info-box"><div>No preferred room was given, so there is nothing to compare yet. Assign a room in Request Review.</div></div>';
      return;
    }

    const cj = await api('/registrar/check-conflict', {
      method: 'POST',
      body: { room_id: r.preferred_room_id, date: r.requested_date, start_time: r.requested_start_time,
              end_time: r.requested_end_time, request_id: r.request_id }
    });
    if (!cj.success) { explain.innerHTML = '<div class="alert alert-error"><div>' + esc(cj.message) + '</div></div>'; return; }
    const c = cj.data;

    const records = c.classes.map(x => ({ start_time: x.start_time, end_time: x.end_time, label: x.sub_or_act, source: 'ISMS file import' }))
      .concat(c.requests.map(x => ({ start_time: x.start_time, end_time: x.end_time,
        label: x.reference_number + ': ' + x.activity_title, source: 'Approved RoomSync request' })));

    setBadge(c.hasConflict ? 'conflict' : 'available', c.hasConflict ? 'Conflict Detected' : 'No Conflict Detected');
    drawTimeline(r, records);

    kvBottom.innerHTML =
      kvItem('Existing event(s) / source', records.length ? esc(records.map(x => x.label + ' / ' + x.source).join('; ')) : 'None') +
      kvItem('Requested period / source', esc(r.activity_title + ' / RoomSync request'));

    if (!c.hasConflict) {
      explain.innerHTML = '<div class="alert alert-success"><div>No overlapping class or approved reservation was found for the preferred room and requested time.</div></div>';
    }
  }

  const id = new URLSearchParams(location.search).get('id');
  if (id) showRequest(id); else showList();
})();
