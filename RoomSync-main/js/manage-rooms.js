// Manage Rooms (Registrar): GET /api/rooms, POST /api/rooms, PUT /api/rooms/:id

(function () {
  const [listCol, formCol] = document.querySelectorAll('.layout-main-side > div');
  const [listPanel, deactPanel] = listCol.querySelectorAll('section.panel');
  const formPanel = formCol.querySelector('section.panel');

  const headBadge = listPanel.querySelector('.panel-head .badge');
  const search = listPanel.querySelector('input.control');
  const wrap = listPanel.querySelector('.table-wrap');
  const [viewBtn, editBtn, deactBtn] = listPanel.querySelectorAll('.row-actions button');
  const actionsLabel = listPanel.querySelector('.row-actions > span');

  const deactText = deactPanel.querySelector('.inline-note');
  const [confirmDeact, cancelDeact] = deactPanel.querySelectorAll('button');
  const deactResult = alertSlot(deactPanel.querySelector('.head-actions'));

  const form = document.getElementById('room-form');
  const formSub = formPanel.querySelector('.panel-sub');
  const nameInput = document.getElementById('room-id');
  const nameError = nameInput.parentElement.querySelector('.field-error');
  const [, locInput, typeInput] = form.querySelectorAll('input.control');
  const descInput = form.querySelector('textarea');
  const statusSeg = form.querySelector('.seg');
  const cancelBtn = form.querySelector('.toolbar .btn-outline');
  const saved = document.getElementById('room-saved');
  const savedNote = saved.nextElementSibling;
  if (savedNote) savedNote.hidden = true;

  let rooms = [];
  let selected = null;   // room selected in the list
  let editing = null;    // room loaded into the form (null = add mode)

  function statusValue() {
    return statusSeg.querySelector('button.active').textContent.trim().toLowerCase();
  }
  function setStatus(status) {
    statusSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.textContent.trim().toLowerCase() === status));
  }

  function render() {
    const term = search.value.trim().toLowerCase();
    const shown = rooms.filter(r => r.room_name.toLowerCase().includes(term) || (r.location || '').toLowerCase().includes(term));
    fillTable(wrap, shown.map(r =>
      '<tr data-id="' + r.room_id + '" style="cursor:pointer' + (selected && selected.room_id === r.room_id ? ';background:#F3F8F4' : '') + '">' +
        '<td><span class="room-name">' + esc(r.room_name) + '</span></td>' +
        '<td>' + esc(r.location || '—') + '</td>' +
        '<td>' + esc(r.room_type || '—') + '</td>' +
        '<td>' + (r.status === 'active' ? '<span class="badge available">Active</span>' : '<span class="badge gray">Inactive</span>') + '</td>' +
        '<td><a href="#" class="link-green" data-edit="' + r.room_id + '">Edit</a></td>' +
      '</tr>'
    ), 'Showing ' + shown.length + ' of ' + rooms.length + ' rooms');
    headBadge.className = 'badge ' + (rooms.length ? 'approved' : 'gray');
    headBadge.textContent = rooms.length ? rooms.filter(r => r.status === 'active').length + ' active' : 'Not configured';
  }

  async function load() {
    const json = await api('/rooms');
    if (!json.success) { showAlert(deactResult, 'error', json.message); return; }
    rooms = json.data;
    if (selected) selected = rooms.find(r => r.room_id === selected.room_id) || null;
    render();
    updateActions();
  }

  function updateActions() {
    viewBtn.disabled = editBtn.disabled = deactBtn.disabled = !selected;
    actionsLabel.textContent = selected ? 'Selected: ' + selected.room_name : 'Select a room in the table';
    deactBtn.textContent = selected && selected.status === 'inactive' ? 'Activate' : 'Deactivate';
    confirmDeact.disabled = true;
    deactText.textContent = 'Room: ' + (selected ? selected.room_name : 'No room selected') +
      '. Confirm before changing its status. Review affected schedules and reservations before proceeding.';
  }

  function resetForm() {
    editing = null;
    form.reset();
    setStatus('active');
    formSub.textContent = 'Add mode • * Required field';
    nameInput.classList.remove('invalid');
    nameError.hidden = true;
  }

  function editRoom(r) {
    editing = r;
    nameInput.value = r.room_name;
    locInput.value = r.location || '';
    typeInput.value = r.room_type || '';
    descInput.value = r.description || '';
    setStatus(r.status);
    formSub.textContent = 'Edit mode • ' + r.room_name;
    saved.hidden = true;
    nameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    nameInput.focus();
  }

  // ---------- Table ----------
  wrap.addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-id]');
    if (!row) return;
    e.preventDefault();
    selected = rooms.find(r => String(r.room_id) === row.dataset.id);
    render();
    updateActions();
    if (e.target.closest('[data-edit]')) editRoom(selected);
  });

  search.addEventListener('input', render);

  viewBtn.addEventListener('click', () => {
    location.href = ROOT + 'pages/shared/room-schedule.html?room=' + selected.room_id;
  });
  editBtn.addEventListener('click', () => editRoom(selected));

  // ---------- Deactivate / activate ----------
  deactBtn.addEventListener('click', () => {
    confirmDeact.disabled = false;
    confirmDeact.textContent = selected.status === 'inactive' ? 'Confirm Activation' : 'Confirm Deactivation';
    deactResult.hidden = true;
    deactPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  cancelDeact.addEventListener('click', updateActions);

  confirmDeact.addEventListener('click', async () => {
    const status = selected.status === 'inactive' ? 'active' : 'inactive';
    confirmDeact.disabled = true;
    const json = await api('/rooms/' + selected.room_id, { method: 'PUT', body: { status } });
    if (!json.success) { showAlert(deactResult, 'error', json.message); return; }
    let msg = 'Room ' + (status === 'inactive' ? 'deactivated.' : 'activated.');
    if (json.data && json.data.affected) {
      const a = json.data.affected;
      msg += ' Still booked from today: ' + a.upcoming_class_schedules + ' class schedule(s), ' +
             a.upcoming_approved_requests + ' approved request(s).';
    }
    await load();
    showAlert(deactResult, json.data && json.data.affected &&
      (json.data.affected.upcoming_class_schedules || json.data.affected.upcoming_approved_requests) ? 'warn' : 'success', msg);
  });

  // ---------- Add / edit form ----------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const room_name = nameInput.value.trim();
    nameInput.classList.toggle('invalid', room_name === '');
    nameError.textContent = 'Identifier is required and must not duplicate an existing room.';
    nameError.hidden = room_name !== '';
    saved.hidden = true;
    if (!room_name) return;

    const body = {
      room_name,
      location: locInput.value.trim(),
      room_type: typeInput.value.trim(),
      description: descInput.value.trim(),
      status: statusValue()
    };
    const json = editing
      ? await api('/rooms/' + editing.room_id, { method: 'PUT', body })
      : await api('/rooms', { method: 'POST', body });

    if (!json.success) {
      nameInput.classList.add('invalid');
      nameError.textContent = json.message;
      nameError.hidden = false;
      return;
    }
    saved.querySelector('.alert div').textContent = json.message;
    saved.hidden = false;
    resetForm();
    load();
  });

  nameInput.addEventListener('input', () => {
    nameInput.classList.remove('invalid');
    nameError.hidden = true;
  });

  cancelBtn.addEventListener('click', () => { resetForm(); saved.hidden = true; });

  document.getElementById('add-room').addEventListener('click', () => {
    resetForm();
    nameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    nameInput.focus();
  });

  updateActions();
  load();
})();
