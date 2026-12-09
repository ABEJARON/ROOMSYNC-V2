// Notifications: GET /api/notifications?filter=, PATCH /:id/read, PATCH /read-all

(function () {
  const seg = document.querySelector('.page-head .seg');
  const panel = document.querySelector('section.panel');
  const wrap = panel.querySelector('.table-wrap');
  const title = panel.querySelector('.panel-title');

  // Role previews below the feed are no longer needed now that it's live
  const previews = panel.nextElementSibling;
  if (previews && previews.classList.contains('cols-2')) previews.hidden = true;
  const info = document.querySelector('.content > .mt-lg');
  if (info) info.hidden = true;

  const readAll = document.createElement('button');
  readAll.type = 'button';
  readAll.className = 'btn-outline';
  readAll.textContent = 'Mark all as read';
  panel.querySelector('.panel-head').appendChild(readAll);

  let filter = '';

  async function load() {
    const json = await api('/notifications' + qs({ filter }));
    if (!json.success) { fillTable(wrap, []); return; }
    const { unread_count, notifications } = json.data;
    title.textContent = 'Your notifications' + (unread_count ? ' (' + unread_count + ' unread)' : '');
    readAll.disabled = unread_count === 0;

    fillTable(wrap, notifications.map(n =>
      '<tr' + (n.is_read ? '' : ' style="font-weight:600"') + '>' +
        '<td>' + esc(n.title) + '</td>' +
        '<td>' + esc(n.message) + '</td>' +
        '<td>' + esc(fmtDateTime(n.created_at)) + '</td>' +
        '<td>' + (n.is_read ? '<span class="badge gray">Read</span>'
                            : '<a href="#" class="link-green" data-read="' + n.notification_id + '">Mark as read</a>') + '</td>' +
        '<td>' + (n.destination
          ? '<a class="link-green" href="' + esc(ROOT + n.destination) + '" data-open="' + n.notification_id + '">Open →</a>' : '—') + '</td>' +
      '</tr>'
    ), false);
  }

  wrap.addEventListener('click', async (e) => {
    const read = e.target.closest('[data-read]');
    const open = e.target.closest('[data-open]');
    if (read) {
      e.preventDefault();
      await api('/notifications/' + read.dataset.read + '/read', { method: 'PATCH' });
      load();
    } else if (open) {
      e.preventDefault();
      await api('/notifications/' + open.dataset.open + '/read', { method: 'PATCH' });
      location.href = open.getAttribute('href');
    }
  });

  readAll.addEventListener('click', async () => {
    await api('/notifications/read-all', { method: 'PATCH' });
    load();
  });

  seg.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    filter = btn.textContent.trim() === 'All' ? '' : btn.textContent.trim().toLowerCase();
    load();
  });

  load();
})();
