// Manage Users (Registrar): GET /api/registrar/users, PATCH /api/registrar/users/:id/role

(function () {
  const ROLE_BADGE = { student: 'gray', faculty: 'reserved', registrar: 'approved' };

  const search = document.getElementById('user-search');
  const filterSeg = document.getElementById('role-filter');
  const wrap = document.getElementById('user-table');
  const countBadge = document.getElementById('user-count');
  const listAlert = document.getElementById('list-alert');

  const roleSub = document.getElementById('role-sub');
  const selName = document.getElementById('sel-name');
  const selEmail = document.getElementById('sel-email');
  const selRole = document.getElementById('sel-role');
  const pickSeg = document.getElementById('role-pick');
  const pickBtns = [...pickSeg.querySelectorAll('button')];
  const warn = document.getElementById('registrar-warn');
  const saveBtn = document.getElementById('save-role');
  const cancelBtn = document.getElementById('cancel-role');
  const roleAlert = document.getElementById('role-alert');

  const me = getUser();
  let users = [];
  let filterRole = '';
  let selected = null;   // user shown in the "Change role" panel
  let picked = null;     // role chosen in the panel

  function roleBadge(role) {
    return '<span class="badge ' + (ROLE_BADGE[role] || 'gray') + '">' + esc(ROLE_LABEL[role] || role) + '</span>';
  }

  function isMe(u) { return me && u.user_id === me.user_id; }

  function render() {
    const term = search.value.trim().toLowerCase();
    const shown = users.filter(u =>
      (!filterRole || u.role === filterRole) &&
      [u.full_name, u.institutional_email, u.student_id].some(v => (v || '').toLowerCase().includes(term))
    );

    fillTable(wrap, shown.map(u =>
      '<tr data-id="' + u.user_id + '" style="cursor:pointer' + (selected && selected.user_id === u.user_id ? ';background:#F3F8F4' : '') + '">' +
        '<td><strong>' + esc(u.full_name) + '</strong>' + (isMe(u) ? ' <span class="badge gray">You</span>' : '') + '</td>' +
        '<td>' + esc(u.institutional_email).replace('@', '<wbr>@') + '</td>' +
        '<td>' + esc(u.student_id || '—') + '</td>' +
        '<td>' + esc([u.dept_program, u.year_level].filter(Boolean).join(' • ') || '—') + '</td>' +
        '<td>' + roleBadge(u.role) + '</td>' +
        '<td>' + (isMe(u) ? '<span class="inline-note">—</span>' : '<a href="#" class="link-green" style="white-space:nowrap">Change role</a>') + '</td>' +
      '</tr>'
    ), 'Showing ' + shown.length + ' of ' + users.length + ' users');

    const counts = ['student', 'faculty', 'registrar'].map(r => users.filter(u => u.role === r).length);
    countBadge.className = 'badge ' + (users.length ? 'approved' : 'gray');
    countBadge.textContent = users.length
      ? counts[0] + ' student • ' + counts[1] + ' faculty • ' + counts[2] + ' registrar'
      : 'No accounts';
  }

  function renderPanel() {
    const has = !!selected;
    selName.textContent = has ? selected.full_name : '—';
    selEmail.textContent = has ? selected.institutional_email : '—';
    selEmail.style.wordBreak = 'break-all';
    selRole.innerHTML = has ? roleBadge(selected.role) : '—';

    const locked = !has || isMe(selected);
    roleSub.textContent = !has ? 'No user selected'
      : isMe(selected) ? 'You cannot change your own role.'
      : 'Choose the new role, then save.';

    pickBtns.forEach(b => {
      b.disabled = locked;
      b.classList.toggle('active', !!picked && b.dataset.role === picked);
    });
    warn.hidden = !(picked === 'registrar' && has && selected.role !== 'registrar');
    saveBtn.disabled = locked || !picked || picked === selected.role;
    cancelBtn.disabled = locked;
  }

  function selectUser(u) {
    selected = u;
    picked = u ? u.role : null;
    roleAlert.hidden = true;
    render();
    renderPanel();
  }

  async function load() {
    const json = await api('/registrar/users');
    if (!json.success) { showAlert(listAlert, 'error', json.message); countBadge.textContent = 'Unavailable'; return; }
    users = json.data;
    if (selected) selected = users.find(u => u.user_id === selected.user_id) || null;
    render();
    renderPanel();
  }

  // ---------- List ----------
  search.addEventListener('input', render);

  filterSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    filterRole = btn.dataset.role;
    render();
  });

  wrap.addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-id]');
    if (!row) return;
    e.preventDefault();
    selectUser(users.find(u => String(u.user_id) === row.dataset.id));
    if (window.innerWidth < 900) pickSeg.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // ---------- Change role ----------
  pickSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    picked = btn.dataset.role;
    roleAlert.hidden = true;
    renderPanel();
  });

  cancelBtn.addEventListener('click', () => {
    picked = selected ? selected.role : null;
    roleAlert.hidden = true;
    renderPanel();
  });

  saveBtn.addEventListener('click', async () => {
    if (!selected || !picked) return;
    if (picked === 'registrar' &&
        !confirm('Give ' + selected.full_name + ' full Registrar (administrator) access?')) return;

    saveBtn.disabled = true;
    const name = selected.full_name;
    const json = await api('/registrar/users/' + selected.user_id + '/role', { method: 'PATCH', body: { role: picked } });
    if (!json.success) {
      showAlert(roleAlert, 'error', json.message);
      renderPanel();
      return;
    }
    await load();
    showAlert(roleAlert, 'success', name + ': ' + json.message);
  });

  renderPanel();
  load();
})();
