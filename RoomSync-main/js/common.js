// Small helpers used by many pages. Load after sidebar.js.

// 1) Fill dropdowns that have data-fill="times" or data-fill="dates"
function fillSelects() {
  document.querySelectorAll('select[data-fill]').forEach(sel => {
    const kind = sel.dataset.fill;
    if (kind === 'times') {
      for (let m = 7 * 60; m <= 21 * 60; m += 30) {
        const h = Math.floor(m / 60), min = m % 60;
        const label = ((h + 11) % 12 + 1) + ':' + String(min).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');
        sel.add(new Option(label, label));
      }
    } else if (kind === 'dates') {
      const d = new Date();
      for (let i = 0; i < 60; i++) {
        const label = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
        sel.add(new Option(label, isoDate(d)));
        d.setDate(d.getDate() + 1);
      }
    }
  });
  // Grey placeholder text until something is chosen
  document.querySelectorAll('select.control').forEach(sel => {
    const update = () => sel.classList.toggle('has-value', sel.value !== '');
    sel.addEventListener('change', update);
    update();
  });
}

// 2) Segmented controls (Day / Week / List, All / Pending ...): clicking moves the highlight
function initSegments() {
  document.querySelectorAll('.seg').forEach(seg => {
    seg.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    });
  });
}

// 3) Any button with data-logout clears the session and returns to the login page
function initLogoutButtons() {
  document.querySelectorAll('[data-logout]').forEach(btn => {
    btn.addEventListener('click', () => {
      clearSession();
      window.location.href = ROOT + 'index.html';
    });
  });
}

// 4) Text that depends on who is logged in
function fillRoleText() {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) return;
  const label = ROLE_LABEL[user.role] || user.role;
  document.querySelectorAll('[data-role-label]').forEach(el => { el.textContent = label; });
}

// 5) The role saved at login can be out of date if the Registrar changed it since.
//    Ask the backend once per page; if the role changed, save it and reload so the
//    right menu and workspace are shown.
async function refreshRole() {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user || typeof api !== 'function') return;
  const json = await api('/auth/me');
  if (!json.success || !json.data || json.data.role === user.role) return;
  sessionStorage.setItem(USER_KEY, JSON.stringify({ ...user, role: json.data.role, full_name: json.data.full_name }));
  location.reload();
}

fillSelects();
initSegments();
initLogoutButtons();
fillRoleText();
refreshRole();
