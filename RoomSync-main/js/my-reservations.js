// My Reservation Requests: GET /api/room-requests/my-requests?status=&search=
// Only the signed-in user's own requests.

(function () {
  const panels = document.querySelectorAll('section.panel');
  const listPanel = panels[0];
  const detailPanel = panels[1];
  const decisionPanel = panels[2];

  const headBtn = listPanel.querySelector('.panel-head .btn-outline');
  if (headBtn) headBtn.hidden = true; // each row has its own View Details link

  const search = listPanel.querySelector('input.control');
  const seg = listPanel.querySelector('.seg');
  const clearBtn = listPanel.querySelector('.toolbar > .btn-outline');
  const wrap = listPanel.querySelector('.table-wrap');

  const detailBadge = detailPanel.querySelector('.panel-head .badge');
  const detailSub = detailPanel.querySelector('.panel-sub');
  const kv = detailPanel.querySelector('.kv-grid');
  const reasonInput = decisionPanel.querySelector('input.control');

  const actions = document.createElement('div');
  actions.className = 'head-actions mt';
  detailPanel.appendChild(actions);

  let status = '';
  let requests = [];
  let timer = null;

  function kvItem(label, value) {
    return '<div><div class="kv-label">' + esc(label) + '</div><div class="kv-value">' + (value || '—') + '</div></div>';
  }

  function showDetails(r) {
    detailBadge.className = 'badge ' + (r.status === 'cancelled' ? 'gray' : r.status);
    detailBadge.textContent = capitalize(r.status);
    detailSub.textContent = r.reference_number + ' • ' + r.activity_title;

    const assigned = r.status === 'approved'
      ? esc((r.assigned_room || '') + ' • ' + fmtDate(r.assigned_date) + ', ' + fmtRange(r.assigned_start_time, r.assigned_end_time))
      : r.status === 'pending' ? 'Not assigned — pending review' : 'Not assigned';

    kv.innerHTML =
      kvItem('Reference number', esc(r.reference_number)) +
      kvItem('Activity', esc(r.activity_title + ' (' + r.activity_type + ')')) +
      kvItem('Original requested date / time', esc(fmtDate(r.requested_date) + ', ' + fmtRange(r.requested_start_time, r.requested_end_time))) +
      kvItem('Original preferred room', esc(r.preferred_room || 'Not specified')) +
      kvItem('Alternative schedule', r.alternative_date ? esc(fmtDate(r.alternative_date) + ', ' + fmtRange(r.alternative_start_time, r.alternative_end_time)) : 'None') +
      kvItem('Expected attendees', esc(r.expected_attendees || 'Not specified')) +
      kvItem('Purpose', esc(r.purpose)) +
      kvItem('Additional notes', esc(r.additional_notes || 'None')) +
      kvItem('Submitted at', esc(fmtDateTime(r.submitted_at))) +
      kvItem('Decision at', r.decision_at ? esc(fmtDateTime(r.decision_at)) : 'Not available until a decision') +
      kvItem('Final assigned room / time', assigned);

    reasonInput.value = r.status === 'rejected' ? (r.rejection_reason || '') : 'Not applicable';

    actions.innerHTML = r.status === 'pending'
      ? '<button type="button" class="btn-danger" id="cancel-req">Cancel Request</button>' : '';
    const cancel = document.getElementById('cancel-req');
    if (cancel) cancel.addEventListener('click', async () => {
      if (!confirm('Cancel request ' + r.reference_number + '? This cannot be undone.')) return;
      const json = await api('/room-requests/' + r.request_id + '/cancel', { method: 'POST' });
      if (!json.success) { alert(json.message); return; }
      await load();
      const fresh = requests.find(x => x.request_id === r.request_id);
      if (fresh) showDetails(fresh);
    });
    detailPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function load() {
    const json = await api('/room-requests/my-requests' + qs({ status, search: search.value.trim() }));
    if (!json.success) { fillTable(wrap, []); wrap.querySelector('.table-foot span').textContent = json.message; return; }
    requests = json.data;
    fillTable(wrap, requests.map(r =>
      '<tr>' +
        '<td><span class="room-name">' + esc(r.reference_number) + '</span></td>' +
        '<td>' + esc(r.activity_title) + '</td>' +
        '<td>' + esc(fmtDate(r.requested_date)) + '</td>' +
        '<td>' + esc(fmtRange(r.requested_start_time, r.requested_end_time)) + '</td>' +
        '<td>' + badge(r.status) + '</td>' +
        '<td>' + esc(fmtDateTime(r.last_updated)) + '</td>' +
        '<td><a class="link-green" href="#" data-id="' + r.request_id + '">View details</a></td>' +
      '</tr>'
    ));
  }

  wrap.addEventListener('click', (e) => {
    const link = e.target.closest('[data-id]');
    if (!link) return;
    e.preventDefault();
    const r = requests.find(x => String(x.request_id) === link.dataset.id);
    if (r) showDetails(r);
  });

  seg.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    status = btn.textContent.trim() === 'All' ? '' : btn.textContent.trim().toLowerCase();
    load();
  });

  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 300); });

  clearBtn.addEventListener('click', () => {
    search.value = '';
    status = '';
    seg.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === 0));
    load();
  });

  load();
})();
