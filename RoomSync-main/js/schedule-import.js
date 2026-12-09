// Schedule Import (Registrar)
//   1. Select file  2. POST /api/schedule-imports/preview  3. POST /api/schedule-imports/confirm (same file)
//   4. GET /api/schedule-imports (history)

(function () {
  const fileInput = document.getElementById('file-input');
  const fileName = document.getElementById('file-name');
  const previewBtn = document.getElementById('preview-btn');
  const steps = document.querySelectorAll('.stepper .step');

  const [selectPanel, previewPanel, confirmPanel] = document.querySelectorAll('.layout-main-side > .stack:first-child > section.panel');
  const [checksPanel, resultPanel] = document.querySelectorAll('.layout-main-side > .stack:last-child > section.panel');

  // Preview table gets a Result column
  const wrap = previewPanel.querySelector('.table-wrap');
  wrap.querySelector('thead tr').insertAdjacentHTML('afterbegin', '<th>Row</th>');
  wrap.querySelector('thead tr').insertAdjacentHTML('beforeend', '<th>Result</th>');
  const counts = previewPanel.querySelectorAll('.kv-grid .kv-value');
  const previewBadge = previewPanel.querySelector('.badge');
  const previewMsg = alertSlot(previewPanel.querySelector('.kv-grid'));

  const [confirmBtn, cancelConfirm] = confirmPanel.querySelectorAll('button');
  const confirmBadge = confirmPanel.querySelector('.badge');
  confirmPanel.querySelector('.toolbar .inline-note').hidden = true;
  const confirmMsg = alertSlot(confirmPanel.querySelector('.toolbar'));

  // Validation checks list
  const checkItems = checksPanel.querySelectorAll('.dash-list li span:last-child');
  checksPanel.querySelector('.panel-sub').textContent = 'Counts appear after preview.';
  checksPanel.querySelector('.toolbar').hidden = true;
  checksPanel.querySelector('.inline-note.mt').textContent = 'Each problem row shows its row number and the correction needed.';

  // Result & history panel: replace the state previews with the real history
  const historyBox = document.createElement('div');
  const resultIntro = resultPanel.querySelector('.panel-text');
  [...resultPanel.children].forEach(el => {
    if (!el.classList.contains('panel-head') && !el.classList.contains('mt-lg')) el.hidden = true;
  });
  resultPanel.querySelector('.panel-head').insertAdjacentElement('afterend', historyBox);
  resultIntro.hidden = true;

  let canConfirm = false;

  function setStep(n) { steps.forEach((s, i) => s.classList.toggle('active', i < n)); }

  function categorize(rows, message) {
    const c = { columns: 0, datetime: 0, room: 0, duplicate: 0, overlap: 0, malformed: 0, format: 0 };
    if (message && message.startsWith('Missing required columns')) c.columns = 1;
    rows.forEach(r => {
      const m = r.message || '';
      if (r.result === 'valid') return;
      if (m.startsWith('Missing room')) c.malformed++;
      else if (m.startsWith('Invalid') || m.startsWith('End time')) c.datetime++;
      else if (m.startsWith('Unknown room')) c.room++;
      else if (m.startsWith('Duplicate')) c.duplicate++;
      else c.overlap++;
    });
    return [c.columns, c.datetime, c.room, c.duplicate, c.overlap, c.malformed, c.format];
  }

  function setChecks(values) {
    checkItems.forEach((el, i) => {
      el.textContent = values === null ? '—' : values[i];
      el.style.color = values && values[i] ? '#A03930' : '';
      el.style.fontWeight = values && values[i] ? '600' : '';
    });
  }

  function resetPreview() {
    canConfirm = false;
    fillTable(wrap, [], false);
    counts.forEach(c => { c.textContent = '—'; });
    previewBadge.className = 'badge gray';
    previewBadge.textContent = 'Awaiting upload';
    previewMsg.hidden = true;
    confirmMsg.hidden = true;
    confirmBtn.disabled = true;
    confirmBadge.className = 'badge gray';
    confirmBadge.textContent = 'Preview first';
    setChecks(null);
  }

  function showRows(data, message) {
    const RESULT = { valid: 'available', invalid: 'rejected', conflict: 'conflict' };
    fillTable(wrap, data.rows.map(r =>
      '<tr>' +
        '<td>' + r.row + '</td>' +
        '<td>' + esc(r.date || '—') + '</td>' +
        '<td>' + esc(fmtTime(r.start_time) || '—') + '</td>' +
        '<td>' + esc(fmtTime(r.end_time) || '—') + '</td>' +
        '<td>' + esc(r.room) + '</td>' +
        '<td>' + esc(r.sub_or_act) + '</td>' +
        '<td>' + esc(r.faculty || '—') + '</td>' +
        '<td><span class="badge ' + RESULT[r.result] + '">' + esc(capitalize(r.result)) + '</span>' +
          (r.message ? '<div class="inline-note">' + esc(r.message) + '</div>' : '') + '</td>' +
      '</tr>'
    ), false);
    counts[0].textContent = data.summary.valid;
    counts[1].textContent = data.summary.invalid;
    counts[2].textContent = data.summary.conflicts;
    setChecks(categorize(data.rows, message));
  }

  // ---------- 1. Select ----------
  document.getElementById('pick-file').addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    resetPreview();
    if (!file) return;
    fileName.textContent = file.name + ' (' + Math.max(1, Math.round(file.size / 1024)) + ' KB)';
    previewBtn.disabled = false;
    setStep(1);
  });

  document.getElementById('cancel-file').addEventListener('click', () => {
    fileInput.value = '';
    fileName.textContent = 'No file selected';
    previewBtn.disabled = true;
    resetPreview();
    setStep(1);
  });

  // ---------- 2. Preview ----------
  previewBtn.addEventListener('click', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    resetPreview();
    previewBtn.disabled = true;
    previewBadge.textContent = 'Validating schedule…';

    const fd = new FormData();
    fd.append('file', file);
    const json = await api('/schedule-imports/preview', { method: 'POST', body: fd });
    previewBtn.disabled = false;
    setStep(2);

    if (!json.success) {
      previewBadge.className = 'badge conflict';
      previewBadge.textContent = 'Failed';
      showAlert(previewMsg, 'error', json.message);
      if (/only .xlsx/i.test(json.message)) setChecks([0, 0, 0, 0, 0, 0, 1]);
      return;
    }

    showRows(json.data, json.message);
    canConfirm = json.data.can_confirm;
    previewBadge.className = 'badge ' + (canConfirm ? 'approved' : 'needs');
    previewBadge.textContent = canConfirm ? 'All rows valid' : 'Validation Issues';
    showAlert(previewMsg, canConfirm ? 'success' : 'warn', json.message);

    confirmBtn.disabled = !canConfirm;
    confirmBadge.className = 'badge ' + (canConfirm ? 'needs' : 'conflict');
    confirmBadge.textContent = canConfirm ? 'Ready for Review' : 'Fix issues first';
    if (canConfirm) setStep(3);
  });

  // ---------- 3. Confirm ----------
  confirmBtn.addEventListener('click', async () => {
    const file = fileInput.files[0];
    if (!file || !canConfirm) return;
    if (!confirm('Import ' + counts[0].textContent + ' schedule record(s) from ' + file.name + '?')) return;

    confirmBtn.disabled = true;
    const fd = new FormData();
    fd.append('file', file);
    const json = await api('/schedule-imports/confirm', { method: 'POST', body: fd });
    setStep(4);

    if (!json.success) {
      confirmBadge.className = 'badge conflict';
      confirmBadge.textContent = 'Failed';
      showAlert(confirmMsg, 'error', json.message);
      if (json.data && json.data.rows) showRows(json.data, json.message);
    } else {
      confirmBadge.className = 'badge approved';
      confirmBadge.textContent = 'Imported';
      showAlert(confirmMsg, 'success', json.message);
      canConfirm = false;
    }
    loadHistory();
  });

  cancelConfirm.addEventListener('click', () => document.getElementById('cancel-file').click());

  // ---------- 4. History ----------
  async function loadHistory() {
    const json = await api('/schedule-imports');
    if (!json.success) { historyBox.innerHTML = '<p class="panel-text">' + esc(json.message) + '</p>'; return; }
    historyBox.innerHTML = json.data.length
      ? '<ul class="dash-list">' + json.data.slice(0, 10).map(i =>
          '<li><span><strong>' + esc(i.file_name) + '</strong><br><span class="inline-note">' +
            esc(fmtDateTime(i.import_date) + ' • ' + (i.imported_by || '—') + ' • ' + i.record_count + ' record(s)') +
          '</span></span>' + badge(i.import_status) + '</li>'
        ).join('') + '</ul>'
      : '<p class="panel-text" style="margin-top:0">No import has been performed yet.</p>';
  }

  resetPreview();
  loadHistory();
})();
