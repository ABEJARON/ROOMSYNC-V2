// Draws the sidebar on every page after login.
// Each page needs:  <body data-root="../../">  (the path back to the RoomSync folder)
// and:              <aside class="sidebar" id="sidebar"></aside>
//
// To change a role's menu, edit MENUS. To add a page, add a line to it.

const ROOT = document.body.dataset.root || '';
const USER_KEY = 'roomsync_user';

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  directory: '<path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h18"/><path d="M15 8h3a1 1 0 0 1 1 1v12"/><path d="M11 12v.01"/>',
  schedule:  '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
  requests:  '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 12h6M9 16h6"/>',
  directory2:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h6"/>',
  plus:      '<circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/>',
  conflict:  '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
  upload:    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/>',
  manage:    '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1 14h6M9 8h6M17 16h6"/>',
  bell:      '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  history:   '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user:      '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  users:     '<circle cx="9" cy="8" r="4"/><path d="M1 21c0-4 4-6 8-6s8 2 8 6"/><path d="M17 11a4 4 0 0 0 0-8M23 21c0-3-2-5-5-5.7"/>',
  logout:    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
};

function icon(name, size) {
  size = size || 18;
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
         'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
}

// href = path from the RoomSync folder
const SHARED_TAIL = [
  { label: 'Notifications',    href: 'pages/shared/notifications.html',   icon: 'bell' },
  { label: 'Activity History', href: 'pages/shared/activity-history.html', icon: 'history' },
  { label: 'Profile',          href: 'pages/shared/profile.html',          icon: 'user' },
];

const MENUS = {
  student: [
    { label: 'Dashboard',               href: 'pages/student/dashboard.html',       icon: 'dashboard' },
    { label: 'Room Directory',          href: 'pages/shared/room-directory.html',   icon: 'directory' },
    { label: 'Room Schedule',           href: 'pages/shared/room-schedule.html',    icon: 'schedule' },
    { label: 'My Reservation Requests', href: 'pages/student/my-reservations.html', icon: 'requests' },
    { label: 'Notifications',           href: 'pages/shared/notifications.html',    icon: 'bell' },
    { label: 'Profile',                 href: 'pages/shared/profile.html',          icon: 'user' },
  ],
  registrar: [
    { label: 'Dashboard',        href: 'pages/registrar/dashboard.html',                 icon: 'dashboard' },
    { label: 'Room Directory',   href: 'pages/shared/room-directory.html',               icon: 'directory' },
    { label: 'Room Schedules',   href: 'pages/registrar/room-schedules-management.html', icon: 'schedule' },
    { label: 'Room-use Requests',href: 'pages/registrar/request-review.html',            icon: 'requests' },
    { label: 'Conflict Review',  href: 'pages/registrar/conflict-review.html',           icon: 'conflict' },
    { label: 'Schedule Import',  href: 'pages/registrar/schedule-import.html',           icon: 'upload' },
    { label: 'Manage Rooms',     href: 'pages/registrar/manage-rooms.html',              icon: 'directory2' },
    { label: 'Manage Users',     href: 'pages/registrar/manage-users.html',              icon: 'users' },
    { label: 'Activity History', href: 'pages/shared/activity-history.html',             icon: 'history' },
    { label: 'Notifications',    href: 'pages/shared/notifications.html',                icon: 'bell' },
    { label: 'Profile',          href: 'pages/shared/profile.html',                      icon: 'user' },
  ],
};

// Which menu each backend role uses (faculty uses the student pages)
const ROLE_MENU = { student: 'student', faculty: 'student', registrar: 'registrar' };

// Name shown for each role
const ROLE_LABEL = { student: 'Student', faculty: 'Faculty', registrar: 'Registrar' };

const HOME = { student: 'pages/student/dashboard.html', registrar: 'pages/registrar/dashboard.html' };

function getUser() {
  try { return JSON.parse(sessionStorage.getItem(USER_KEY)); }
  catch (e) { return null; }
}

function sbEsc(text) {
  const d = document.createElement('div');
  d.textContent = text;
  return d.innerHTML;
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function renderSidebar() {
  const user = getUser();

  // Not logged in -> back to the login page
  if (!user || !sessionStorage.getItem('roomsync_token')) {
    window.location.href = ROOT + 'index.html';
    return;
  }

  const menuKey = ROLE_MENU[user.role] || 'student';

  // Wrong role for this folder (e.g. a student opening a registrar page) -> send to their own dashboard
  const area = ['student', 'registrar'].find(a => location.pathname.includes('/pages/' + a + '/'));
  if (area && area !== menuKey) {
    window.location.href = ROOT + HOME[menuKey];
    return;
  }

  // Page limited to some roles (<body data-roles="registrar">)
  const allowed = document.body.dataset.roles;
  if (allowed && !allowed.split(',').includes(menuKey)) {
    window.location.href = ROOT + HOME[menuKey];
    return;
  }

  const el = document.getElementById('sidebar');
  if (!el) return;

  const links = MENUS[menuKey].map(item =>
    '<li><a class="sb-link' + ((document.body.dataset.active ? item.href === document.body.dataset.active : location.pathname.endsWith('/' + item.href)) ? ' active' : '') +
    '" href="' + ROOT + item.href + '">' +
      icon(item.icon) + '<span>' + item.label + '</span></a></li>'
  ).join('');

  const label = ROLE_LABEL[user.role] || capitalize(user.role);

  el.innerHTML =
    '<div class="sb-brand">' +
      '<img class="sb-logo" src="' + ROOT + 'images/logo.png" alt="CMU logo" style="width:44px;height:44px;padding:4px;background:#fff;border-radius:50%;object-fit:contain;" />' +
      '<div><div class="sb-name">RoomSync</div><div class="sb-sub">CISC • CMU</div></div>' +
    '</div>' +
    '<div class="sb-role">' + label + ' workspace</div>' +
    '<ul class="sb-menu">' + links + '</ul>' +
    '<div class="sb-bottom">' +
      '<a class="sb-link" id="logout" href="' + ROOT + 'index.html">' + icon('logout') + '<span>Log Out</span></a>' +
      '<div class="sb-foot">Central Mindanao University<br>CISC Department • Philippines</div>' +
    '</div>';

  // Top bar (same on every page)
  const bar = document.querySelector('.topbar');
  if (bar) {
    bar.innerHTML =
      '<div class="tb-left"><strong>Central Mindanao University</strong><span class="tb-crumb">/ CISC Department</span></div>' +
      '<div class="tb-right">' +
        '<a class="tb-icon" href="' + ROOT + 'pages/shared/notifications.html" aria-label="Notifications">' + icon('bell', 18) + '</a>' +
        '<span class="tb-divider"></span>' +
        '<a class="tb-user" href="' + ROOT + 'pages/shared/profile.html">' +
          '<span class="tb-avatar">' + icon('user', 14) + '</span>' +
          '<span>' + (user.full_name ? sbEsc(user.full_name) : label + ' account') + '</span>' +
        '</a>' +
      '</div>';
  }

  // Logout clears the saved user
  document.getElementById('logout').addEventListener('click', () => {
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem('roomsync_token');
  });
}

renderSidebar();
