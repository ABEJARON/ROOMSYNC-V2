// Profile: GET /api/profile and PUT /api/profile (name, department/program).
// Email and role are locked.

(function () {
  const user = getUser();
  if (user) document.getElementById('p-role').value = ROLE_LABEL[user.role] || user.role;

  const panel = document.querySelector('section.panel');
  const [nameInput, emailInput, , deptInput] = panel.querySelectorAll('.form-grid input.control');
  const saveBtn = panel.querySelector('.toolbar .btn-primary');
  deptInput.placeholder = 'e.g. BSIT';

  // The two state previews become the real result message
  const states = panel.parentElement.querySelector('.cols-2');
  states.innerHTML = '';
  states.hidden = true;
  states.style.gridTemplateColumns = '1fr';

  async function load() {
    const json = await api('/profile');
    if (!json.success) { showAlert(states, 'error', json.message); return; }
    const u = json.data;
    nameInput.value = u.full_name || '';
    emailInput.value = u.institutional_email || '';
    deptInput.value = u.dept_program || '';
    document.getElementById('p-role').value = ROLE_LABEL[u.role] || u.role;
  }

  saveBtn.addEventListener('click', async () => {
    const full_name = nameInput.value.trim();
    nameInput.classList.toggle('invalid', full_name === '');
    if (!full_name) { showAlert(states, 'error', 'Unable to save changes. Name cannot be empty.'); return; }

    saveBtn.disabled = true;
    const json = await api('/profile', {
      method: 'PUT',
      body: { full_name, dept_program: deptInput.value.trim() }
    });
    saveBtn.disabled = false;
    showAlert(states, json.success ? 'success' : 'error', json.message);

    if (json.success) {
      // Keep the saved name in the session so the top bar shows it
      const u = getUser();
      u.full_name = full_name;
      sessionStorage.setItem(USER_KEY, JSON.stringify(u));
      const tb = document.querySelector('.tb-user span:last-child');
      if (tb) tb.textContent = full_name;
    }
  });

  nameInput.addEventListener('input', () => nameInput.classList.remove('invalid'));
  load();
})();
