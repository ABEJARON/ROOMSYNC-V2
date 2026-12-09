// Room-use Request Review (Registrar)
//   GET  /api/registrar/requests?status=&search=   list
//   GET  /api/room-requests/:id                    details
//   POST /api/registrar/check-conflict             "Check Conflicts"
//   POST /api/room-requests/:id/approve | /reject
// Open a specific request with ?id=12

(function () {
  const content = document.querySelector('.content');
  const toolbar = content.querySelector('.content > .toolbar');
  const search = toolbar.querySelector('input.control');
  const toolbarBadge = toolbar.querySelector('.badge');
  toolbar.querySelector('.inline-note').hidden = true;
  content.querySelector('.page-head .btn-outline').lastChild.textContent = 'Back to Dashboard';

  const steps = content.querySelectorAll('.stepper .step');
  const [rowA, rowB] = content.querySelectorAll('.content > .cols-2');
  const [detailPanel, assignPanel] = rowA.querySelectorAll('section.panel');
  const [approvePanel, rejectPanel] = rowB.querySelectorAll('section.panel');

  // ---- Request list (added above the details) ----
  const listPanel = document.createElement('section');
  listPanel.className = 'panel';
  listPanel.innerHTML =
    '<div class="panel-head"><div><h2 class="panel-title">Room-use requests</h2></div>' +
      '<div class="seg"><button class="active">Pending</button><button>Approved</button><button>Rejected</button><button>All</button></div></div>' +
    '<div class="table-wrap"><table><thead><tr><th>Reference</th><th>Requester</th><th>Activity</th><th>Requested Schedule</th>' +
      '<th>Preferred Room</th><th>Status</th><th>Action</th></tr></thead></table>' +
      '<div class="empty-state"><strong>No requests found</strong><span>Try another status or search.</span></div>' +
      '<div class="table-foot"><span>No records to display</span></div></div>';
  toolbar.insertAdjacentElement('afterend', listPanel);
  const listWrap = listPanel.querySelector('.table-wrap');
  const listSeg = listPanel.querySelector('.seg');

  // ---- Details ----
  const detailBadge = detailPanel.querySelector('.panel-head .badge');
  const detailTitle = detailPanel.querySelector('.panel-title');
  const kv = detailPanel.querySelector('.kv-grid');
  const scheduleAlertBox = document.createElement('div');
  detailPanel.querySelector('.alert').replaceWith(scheduleAlertBox);

  // ---- Assignment ----
  const [roomSel, dateSel, startSel, endSel] = assignPanel.querySelectorAll('select.control');
  const assignAlert = assignPanel.querySelector('.mt');
  const checkBtn = assignPanel.querySelector('.btn-primary');
  const checkBadge = checkBtn.nextElementSibling;
  const [approveBtn, rejectBtn] = assignPanel.querySelector('.head-actions.mt').querySelectorAll('button');

  // ---- Confirm dialogs (inline panels) ----
  approvePanel.querySelector('.panel-sub').textContent = 'Available after a conflict check with no conflicts';
  const approveText = approvePanel.querySelector('.inline-note');
  const [confirmApprove, cancelApprove] = approvePanel.querySelectorAll('button');
  const approveResult = alertSlot(approvePanel.querySelector('.head-actions'));

  rejectPanel.querySelector('.panel-sub').textContent = 'A reason is required';
  const reasonInput = rejectPanel.querySelector('input.control');
  reasonInput.classList.remove('invalid');
  const reasonError = rejectPanel.querySelector('.field-error');
  reasonError.hidden = true;
  const [confirmReject, cancelReject] = rejectPanel.querySelectorAll('button');
  const rejectResult = alertSlot(rejectPanel.querySelector('.head-actions'));

  let listStatus = 'pending';
  let current = null;       // selected request
  let checkedOk = false;    // last conflict check passed for the current assignment
  let timer = null;

  function setStep(n) { steps.forEach((s, i) => s.classList.toggle('active', i < n)); }

  function kvItem(label, value) {
    return '<div><div class="kv-label">' + esc(label) + '</div><div class="kv-value">' + (value || '—') + '</div></div>';
  }

  function setCheckBadge(cls, text) { checkBadge.className = 'badge ' + cls; checkBadge.textContent = text; }

  function describeConflicts(c) {
    const items = c.classes.map(x => 'Imported class: ' + x.sub_or_act + ' (' + fmtRange(x.start_time, x.end_time) + ')')
      .concat(c.requests.map(x => 'Approved request ' + x.reference_number + ': ' + x.activity_title + ' (' + fmtRange(x.start_time, x.end_time) + ')'));
    return items.join('; ');
  }

  function resetDecision() {
    checkedOk = false;
    approveBtn.disabled = true;
    confirmApprove.disabled = true;
    approveText.textContent = 'Final room: Not assigned • Date / time: Not assigned. The system re-checks the final assignment at approval to prevent double booking.';
    if (current && current.status === 'pending') setCheckBadge('needs', 'Needs Review');
  }

  function setPendingControls(enabled) {
    [roomSel, dateSel, startSel, endSel, checkBtn, rejectBtn, reasonInput].forEach(c => { c.disabled = !enabled; });
    confirmReject.disabled = true;
    if (!enabled) approveBtn.disabled = true;
  }

  // ---------- List ----------
  async function loadList() {
    const json = await api('/registrar/requests' + qs({ status: listStatus, search: search.value.trim() }));
    if (!json.success) { fillTable(listWrap, []); return; }
    toolbarBadge.className = 'badge ' + (json.data.length ? 'approved' : 'gray');
    toolbarBadge.textContent = json.data.length + ' request(s)';
    fillTable(listWrap, json.data.map(r =>
      '<tr' + (current && current.request_id === r.request_id ? ' style="background:#F3F8F4"' : '') + '>' +
        '<td><span class="room-name">' + esc(r.reference_number) + '</span></td>' +
        '<td>' + esc(r.requester_name) + '</td>' +
        '<td>' + esc(r.activity_title) + '</td>' +
        '<td>' + esc(fmtDate(r.requested_date) + ', ' + fmtRange(r.requested_start_time, r.requested_end_time)) + '</td>' +
        '<td>' + esc(r.preferred_room || 'Not specified') + '</td>' +
        '<td>' + badge(r.status) + '</td>' +
        '<td><a class="link-green" href="#" data-id="' + r.request_id + '">Review</a></td>' +
      '</tr>'
    ));
  }

  // ---------- Details ----------
  async function openRequest(id) {
    const json = await api('/room-requests/' + id);
    if (!json.success) { showAlert(scheduleAlertBox, 'error', json.message); return; }
    const r = current = json.data;
    history.replaceState(null, '', '?id=' + r.request_id);

    detailTitle.textContent = 'Request details';
    detailBadge.className = 'badge ' + (r.status === 'cancelled' ? 'gray' : r.status);
    detailBadge.textContent = capitalize(r.status);

    kv.innerHTML =
      kvItem('Reference / submitted at', esc(r.reference_number + ' • ' + fmtDateTime(r.submitted_at))) +
      kvItem('Requester / account / year level', esc([r.requester_name, r.student_id || r.requester_email, r.year_level || capitalize(r.requester_role)].filter(Boolean).join(' • '))) +
      kvItem('Activity title / type', esc(r.activity_title + ' / ' + r.activity_type)) +
      kvItem('Purpose', esc(r.purpose)) +
      kvItem('Requested date / time', esc(fmtDate(r.requested_date) + ', ' + fmtRange(r.requested_start_time, r.requested_end_time))) +
      kvItem('Preferred room', esc(r.preferred_room || 'Not specified')) +
      kvItem('Alternative schedule', r.alternative_date ? esc(fmtDate(r.alternative_date) + ', ' + fmtRange(r.alternative_start_time, r.alternative_end_time)) : 'None') +
      kvItem('Expected attendees', esc(r.expected_attendees || 'Not specified')) +
      kvItem('Additional notes', esc(r.additional_notes || 'None')) +
      (r.status === 'approved' ? kvItem('Final assignment', esc(r.assigned_room + ' • ' + fmtDate(r.assigned_date) + ', ' + fmtRange(r.assigned_start_time, r.assigned_end_time))) : '') +
      (r.status === 'rejected' ? kvItem('Rejection reason', esc(r.rejection_reason)) : '') +
      (r.reviewed_by_name ? kvItem('Decided by / at', esc(r.reviewed_by_name + ' • ' + fmtDateTime(r.decision_at))) : '');

    // Pre-fill the assignment with what was requested
    roomSel.value = r.assigned_room_id || r.preferred_room_id || '';
    roomSel.classList.toggle('has-value', roomSel.value !== '');
    setDateSelect(dateSel, r.assigned_date || r.requested_date);
    setTimeSelect(startSel, r.assigned_start_time || r.requested_start_time);
    setTimeSelect(endSel, r.assigned_end_time || r.requested_end_time);

    approveResult.hidden = true;
    rejectResult.hidden = true;
    reasonInput.value = '';
    resetDecision();

    if (r.status === 'pending') {
      setPendingControls(true);
      setStep(2);
      showAlert(assignAlert, 'warn', 'Select the final room and time, then Check Conflicts before approving.');
      // Initial schedule check against the preferred room
      if (r.preferred_room_id) {
        const c = await checkConflict(r.preferred_room_id, r.requested_date, r.requested_start_time, r.requested_end_time);
        if (c) showAlert(scheduleAlertBox, c.hasConflict ? 'error' : 'success', c.hasConflict
          ? 'Preferred room conflict — ' + describeConflicts(c) + '. Choose another room or time.'
          : 'No conflict found for the preferred room and requested time.');
      } else {
        showAlert(scheduleAlertBox, 'warn', 'Needs Review — no preferred room. Select a room in the assignment panel.');
      }
    } else {
      setPendingControls(false);
      setStep(5);
      setCheckBadge('gray', 'Already ' + r.status);
      showAlert(scheduleAlertBox, 'warn', 'This request is ' + r.status + ' and can no longer be changed.');
      showAlert(assignAlert, 'warn', 'Decisions can only be made on pending requests.');
    }
    loadList();
    detailPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function checkConflict(room_id, date, start_time, end_time) {
    const json = await api('/registrar/check-conflict', {
      method: 'POST', body: { room_id, date, start_time, end_time, request_id: current.request_id }
    });
    if (!json.success) { showAlert(assignAlert, 'error', json.message); return null; }
    return json.data;
  }

  // ---------- Assignment / conflict check ----------
  checkBtn.addEventListener('click', async () => {
    if (!current) return;
    if (!roomSel.value || !dateSel.value || !startSel.value || !endSel.value) {
      showAlert(assignAlert, 'error', 'Please select a room, date, start time and end time.');
      return;
    }
    if (endSel.selectedIndex <= startSel.selectedIndex) {
      showAlert(assignAlert, 'error', 'End time must be later than the start time.');
      return;
    }
    setStep(4);
    const c = await checkConflict(roomSel.value, dateSel.value, startSel.value, endSel.value);
    if (!c) return;
    if (c.hasConflict) {
      checkedOk = false;
      approveBtn.disabled = true;
      setCheckBadge('conflict', 'Conflict Detected');
      showAlert(assignAlert, 'error', 'Conflict — ' + describeConflicts(c) + '. Choose another room or time.');
    } else {
      checkedOk = true;
      approveBtn.disabled = false;
      setCheckBadge('available', 'No Conflict Detected');
      showAlert(assignAlert, 'success', 'No conflict detected. You can approve this assignment.');
    }
  });

  [roomSel, dateSel, startSel, endSel].forEach(s => s.addEventListener('change', () => { if (current) { setStep(3); resetDecision(); } }));

  // ---------- Approve ----------
  approveBtn.addEventListener('click', () => {
    if (!checkedOk) return;
    confirmApprove.disabled = false;
    approveText.textContent = 'Final room: ' + roomSel.selectedOptions[0].textContent + ' • Date / time: ' +
      fmtDate(dateSel.value) + ', ' + startSel.value + '–' + endSel.value +
      '. The system re-checks the final assignment at approval to prevent double booking.';
    approvePanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  cancelApprove.addEventListener('click', () => { confirmApprove.disabled = true; });

  confirmApprove.addEventListener('click', async () => {
    confirmApprove.disabled = true;
    const json = await api('/room-requests/' + current.request_id + '/approve', {
      method: 'POST',
      body: {
        assigned_room_id: roomSel.value, assigned_date: dateSel.value,
        assigned_start_time: startSel.value, assigned_end_time: endSel.value
      }
    });
    if (!json.success) {
      showAlert(approveResult, 'error', json.message + (json.data && json.data.classes ? ' ' + describeConflicts(json.data) : ''));
      return;
    }
    await openRequest(current.request_id);
    showAlert(approveResult, 'success', json.message);
  });

  // ---------- Reject ----------
  rejectBtn.addEventListener('click', () => {
    if (!current || current.status !== 'pending') return;
    reasonInput.focus();
    rejectPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  reasonInput.addEventListener('input', () => {
    const empty = reasonInput.value.trim() === '';
    confirmReject.disabled = empty;
    reasonInput.classList.remove('invalid');
    reasonError.hidden = true;
  });

  cancelReject.addEventListener('click', () => {
    reasonInput.value = '';
    confirmReject.disabled = true;
  });

  confirmReject.addEventListener('click', async () => {
    const rejection_reason = reasonInput.value.trim();
    if (!rejection_reason) { reasonInput.classList.add('invalid'); reasonError.hidden = false; return; }
    if (!confirm('Reject request ' + current.reference_number + '?')) return;
    confirmReject.disabled = true;
    const json = await api('/room-requests/' + current.request_id + '/reject', { method: 'POST', body: { rejection_reason } });
    if (!json.success) { showAlert(rejectResult, 'error', json.message); confirmReject.disabled = false; return; }
    await openRequest(current.request_id);
    showAlert(rejectResult, 'success', json.message);
  });

  // ---------- List events ----------
  listWrap.addEventListener('click', (e) => {
    const link = e.target.closest('[data-id]');
    if (!link) return;
    e.preventDefault();
    openRequest(link.dataset.id);
  });

  listSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    listSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    const t = btn.textContent.trim();
    listStatus = t === 'All' ? '' : t.toLowerCase();
    loadList();
  });

  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(loadList, 300); });

  // ---------- Start ----------
  setPendingControls(false);
  detailTitle.textContent = 'Request details';
  detailBadge.className = 'badge gray';
  detailBadge.textContent = 'No request selected';
  kv.innerHTML = kvItem('Request', 'Select Review on a request above.');
  setCheckBadge('gray', 'No request selected');
  showAlert(assignAlert, 'warn', 'Select a request to assign a room and time.');

  (async () => {
    await loadRoomOptions(roomSel);
    const id = new URLSearchParams(location.search).get('id');
    if (id) openRequest(id); else loadList();
  })();
})();
