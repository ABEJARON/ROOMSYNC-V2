// Activity History (Registrar): GET /api/registrar/activity?date=YYYY-MM-DD
// Shows schedule imports and request approvals/rejections. No date = all activity.

(function () {
  const [filterPanel, registerPanel] = document.querySelectorAll('section.panel');
  const dateInput = document.getElementById('ah-date');
  const applyBtn = filterPanel.querySelector('.btn-primary');
  const resetBtn = filterPanel.querySelector('.btn-outline');
  const wrap = registerPanel.querySelector('.table-wrap');
  const emptyTitle = wrap.querySelector('.empty-state strong');
  const emptyText = wrap.querySelector('.empty-state span');
  const foot = wrap.querySelector('.table-foot span');

  // Activity can only be in the past, so no future dates
  dateInput.max = isoDate(new Date());

  // Badge colour per action
  const ACTION_BADGE = { 'Import schedule': 'gray', 'Approve request': 'approved', 'Reject request': 'rejected' };

  async function load() {
    const date = dateInput.value;
    applyBtn.disabled = true;
    const json = await api('/registrar/activity' + qs({ date }));
    applyBtn.disabled = false;

    if (!json.success) {
      fillTable(wrap, [], false);
      emptyTitle.textContent = 'Unable to load activity';
      emptyText.textContent = json.message || 'Please try again.';
      foot.textContent = '';
      return;
    }

    fillTable(wrap, json.data.map(a =>
      '<tr>' +
        '<td>' + esc(fmtDateTime(a.timestamp)) + '</td>' +
        '<td>' + esc(a.user_identifier || 'Deleted account') + '</td>' +
        '<td><span class="badge ' + (ACTION_BADGE[a.action] || 'gray') + '">' + esc(a.action) + '</span></td>' +
        '<td><span class="room-name">' + esc(a.related_record || '—') + '</span></td>' +
        '<td>' + esc(a.description) + '</td>' +
      '</tr>'
    ), false);

    emptyTitle.textContent = date ? 'No activity on ' + fmtDate(date) : 'No activity records yet';
    emptyText.textContent = date
      ? 'No schedule imports, approvals or rejections were recorded on this date.'
      : 'Schedule imports, approvals and rejections will appear here.';
    foot.textContent = (json.data.length
      ? json.data.length + ' record(s)' + (date ? ' on ' + fmtDate(date) : '') + ' • '
      : '') + 'Time is displayed in Philippine Standard Time (UTC+8).';
  }

  applyBtn.addEventListener('click', load);
  dateInput.addEventListener('change', load);   // choosing a date filters right away
  resetBtn.addEventListener('click', () => { dateInput.value = ''; load(); });

  load();
})();
