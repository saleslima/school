'use strict';

const firebaseConfig = {
  apiKey: 'AIzaSyBzG4DybTL8mlTySs2GYDil2xtIFcYVwiQ',
  authDomain: 'mota-71fa7.firebaseapp.com',
  databaseURL: 'https://mota-71fa7-default-rtdb.firebaseio.com',
  projectId: 'mota-71fa7',
  storageBucket: 'mota-71fa7.firebasestorage.app',
  messagingSenderId: '453319545392',
  appId: '1:453319545392:web:9a458dff1c38340daa53f5',
  measurementId: 'G-2ZQ4ZZVWG0'
};

let firebaseApi = null;
let database = null;
let studentsRef = null;
let connectionRef = null;

const THEME_KEY = 'tutoria-tema-v2';
const LEVELS = [
  { name: 'Avançado', key: 'advanced', css: '--advanced' },
  { name: 'Proficiente', key: 'proficient', css: '--proficient' },
  { name: 'Básico', key: 'basic', css: '--basic' },
  { name: 'Abaixo do Básico', key: 'below', css: '--below' }
];

let students = [];
let currentTheme = localStorage.getItem(THEME_KEY) || 'day';
let toastTimer;
let studentsLoaded = false;

const els = {
  root: document.documentElement,
  search: document.querySelector('#searchInput'),
  subjectFilter: document.querySelector('#subjectFilter'),
  levelFilter: document.querySelector('#levelFilter'),
  resultsSection: document.querySelector('#searchResultsSection'),
  resultsContainer: document.querySelector('#searchResults'),
  empty: document.querySelector('#emptyState'),
  resultCount: document.querySelector('#resultCount'),
  levelChart: document.querySelector('#levelChart'),
  subjectChart: document.querySelector('#subjectChart'),
  levelLegend: document.querySelector('#levelLegend'),
  dialog: document.querySelector('#studentDialog'),
  form: document.querySelector('#studentForm'),
  formTitle: document.querySelector('#formTitle'),
  formSaveBtn: document.querySelector('#formSaveBtn'),
  id: document.querySelector('#studentId'),
  name: document.querySelector('#studentName'),
  series: document.querySelector('#studentSeries'),
  subject: document.querySelector('#studentSubject'),
  level: document.querySelector('#studentLevel'),
  note: document.querySelector('#studentNote'),
  noteCounter: document.querySelector('#noteCounter'),
  toast: document.querySelector('#toast'),
  firebaseStatus: document.querySelector('#firebaseStatus'),
  printReportBody: document.querySelector('#printReportBody'),
  printReportEmpty: document.querySelector('#printReportEmpty'),
  printReportTable: document.querySelector('.print-table')
};

function escapeHTML(value = '') {
  return String(value).replace(/[&<>'"]/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  })[char]);
}

function normalize(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function cssColor(variable) {
  return getComputedStyle(els.root).getPropertyValue(variable).trim();
}

function setSyncStatus(state, label) {
  if (!els.firebaseStatus) return;
  els.firebaseStatus.dataset.state = state;
  const text = els.firebaseStatus.querySelector('span');
  if (text) text.textContent = label;
}

function setButtonBusy(button, busy, busyText = 'Salvando...') {
  if (!button) return;
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.textContent = busyText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
    delete button.dataset.originalText;
  }
}

function showToast(message, type = 'success') {
  clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.dataset.type = type;
  els.toast.classList.add('show');
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 3200);
}

function getFilteredStudents() {
  const queryText = normalize(els.search.value);
  const subject = els.subjectFilter.value;
  const level = els.levelFilter.value;

  return students.filter((student) => {
    const matchesQuery = normalize(`${student.name || ''} ${student.series || ''}`).includes(queryText);
    const matchesSubject = subject === 'all' || student.subject === subject;
    const matchesLevel = level === 'all' || student.level === level;
    return matchesQuery && matchesSubject && matchesLevel;
  });
}

function truncateForPrint(value = '', limit = 300) {
  const text = String(value).trim();
  const characters = Array.from(text);
  return characters.length > limit
    ? `${characters.slice(0, limit).join('')}...`
    : text;
}

function renderPrintReport() {
  const source = getFilteredStudents();
  const hasRows = source.length > 0;

  els.printReportTable.hidden = !hasRows;
  els.printReportEmpty.hidden = hasRows;
  els.printReportBody.innerHTML = source.map((student) => `
    <tr>
      <td><span class="print-cell-content">${escapeHTML(student.name || '')}</span></td>
      <td><span class="print-cell-content">${escapeHTML(student.series || '')}</span></td>
      <td><span class="print-cell-content">${escapeHTML(student.subject || '')}</span></td>
      <td><span class="print-cell-content">${escapeHTML(student.level || '')}</span></td>
      <td><span class="print-cell-content">${escapeHTML(truncateForPrint(student.note || '', 300))}</span></td>
    </tr>`).join('');
}

function render() {
  const hasQuery = normalize(els.search.value).length > 0;
  const filtered = hasQuery ? getFilteredStudents() : [];
  renderStats(students);
  renderSearchResults(filtered, hasQuery);
  renderCharts(students);
}

function renderStats(source) {
  const total = source.length;
  LEVELS.forEach((level) => {
    const count = source.filter((student) => student.level === level.name).length;
    document.querySelector(`#${level.key}Count`).textContent = count;
    document.querySelector(`#${level.key}Percent`).textContent = total
      ? `${Math.round((count / total) * 100)}% do total`
      : '0% do total';
  });
}

function renderSearchResults(source, hasQuery) {
  els.resultsSection.hidden = !hasQuery;

  if (!hasQuery) {
    els.resultsContainer.innerHTML = '';
    els.resultsContainer.hidden = false;
    els.empty.hidden = true;
    els.resultCount.textContent = '0';
    return;
  }

  els.resultCount.textContent = source.length;

  if (!studentsLoaded) {
    els.empty.hidden = false;
    els.resultsContainer.hidden = true;
    els.empty.querySelector('h3').textContent = 'Carregando estudantes...';
    els.empty.querySelector('p').textContent = 'Aguarde a sincronização com o Firebase.';
    return;
  }

  els.empty.querySelector('h3').textContent = 'Nenhum estudante encontrado';
  els.empty.querySelector('p').textContent = 'Confira o nome ou a série e tente novamente.';
  els.empty.hidden = source.length !== 0;
  els.resultsContainer.hidden = source.length === 0;
  els.resultsContainer.innerHTML = source.map(searchResultTemplate).join('');
}

function searchResultTemplate(student) {
  const level = LEVELS.find((item) => item.name === student.level);
  const levelColor = level ? `var(${level.css})` : 'var(--primary)';
  const safeId = escapeHTML(student.id);

  return `
    <article class="search-result-card" data-id="${safeId}" style="--badge-color:${levelColor}">
      <div class="search-result-head">
        <div>
          <span class="student-series-chip">${escapeHTML(student.series || 'Série não informada')}</span>
          <h3>${escapeHTML(student.name || 'Estudante sem nome')}</h3>
        </div>
        <span class="level-badge">${escapeHTML(student.level || 'Sem nível')}</span>
      </div>
      <form class="inline-student-form" data-id="${safeId}">
        <div class="result-form-grid">
          <label class="inline-field">
            <span>Nome completo</span>
            <input class="result-input" name="name" value="${escapeHTML(student.name || '')}" maxlength="100" required disabled />
          </label>
          <label class="inline-field">
            <span>Série</span>
            <input class="result-input" name="series" value="${escapeHTML(student.series || '')}" maxlength="20" required disabled />
          </label>
          <label class="inline-field">
            <span>Matéria</span>
            <select class="result-input" name="subject" required disabled>
              <option value="Matemática" ${student.subject === 'Matemática' ? 'selected' : ''}>Matemática</option>
              <option value="Língua Portuguesa" ${student.subject === 'Língua Portuguesa' ? 'selected' : ''}>Língua Portuguesa</option>
            </select>
          </label>
          <label class="inline-field">
            <span>Nível</span>
            <select class="result-input" name="level" required disabled>
              ${LEVELS.map((item) => `<option value="${item.name}" ${student.level === item.name ? 'selected' : ''}>${item.name}</option>`).join('')}
            </select>
          </label>
          <label class="inline-field inline-field-wide">
            <span>Observação / relatório do aluno</span>
            <textarea class="result-input" name="note" maxlength="600" disabled>${escapeHTML(student.note || '')}</textarea>
          </label>
        </div>
        <div class="result-actions no-print">
          <button class="btn btn-ghost edit-result-btn" type="button">✎ Editar</button>
          <button class="btn btn-danger delete-result-btn" type="button">⌫ Excluir</button>
          <button class="btn btn-primary save-result-btn" type="submit" disabled>✓ Salvar</button>
        </div>
      </form>
    </article>`;
}

function renderCharts(source) {
  const levelData = LEVELS.map((level) => source.filter((student) => student.level === level.name).length);
  const levelColors = LEVELS.map((level) => cssColor(level.css));
  drawDonut(els.levelChart, levelData, levelColors, source.length);

  els.levelLegend.innerHTML = LEVELS.map((level, index) => `
    <div class="legend-item" style="color:${levelColors[index]}">
      <i class="legend-dot" style="background:${levelColors[index]}"></i>
      <span>${level.name}</span>
      <strong>${levelData[index]}</strong>
    </div>`).join('');

  const subjectData = [
    source.filter((student) => student.subject === 'Matemática').length,
    source.filter((student) => student.subject === 'Língua Portuguesa').length
  ];
  drawBars(
    els.subjectChart,
    subjectData,
    ['Matemática', 'Língua Portuguesa'],
    [cssColor('--primary'), cssColor('--accent')]
  );
}

function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const cssWidth = Math.max(rect.width, 300);
  const cssHeight = Math.max(rect.height || 260, 240);
  canvas.width = Math.floor(cssWidth * dpr);
  canvas.height = Math.floor(cssHeight * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: cssWidth, height: cssHeight };
}

function drawDonut(canvas, values, colors, total) {
  const { ctx, width, height } = setupCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) * 0.34;
  const lineWidth = Math.max(24, radius * 0.28);
  const gap = 0.035;
  const sum = values.reduce((a, b) => a + b, 0);
  const safeSum = sum || 1;
  let start = -Math.PI / 2;

  ctx.lineCap = 'round';
  if (!sum) {
    ctx.strokeStyle = cssColor('--line');
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    values.forEach((value, index) => {
      if (!value) return;
      const sweep = (value / safeSum) * Math.PI * 2;
      ctx.strokeStyle = colors[index];
      ctx.lineWidth = lineWidth;
      ctx.shadowColor = colors[index];
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, start + gap, start + sweep - gap);
      ctx.stroke();
      start += sweep;
    });
  }

  ctx.shadowBlur = 0;
  ctx.fillStyle = cssColor('--text');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.max(30, radius * 0.36)}px Inter, system-ui`;
  ctx.fillText(String(total), centerX, centerY - 8);
  ctx.fillStyle = cssColor('--muted');
  ctx.font = `700 ${Math.max(11, radius * 0.12)}px Inter, system-ui`;
  ctx.fillText(total === 1 ? 'ESTUDANTE' : 'ESTUDANTES', centerX, centerY + 27);
}

function drawBars(canvas, values, labels, colors) {
  const { ctx, width, height } = setupCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  const padding = { top: 32, right: 24, bottom: 58, left: 38 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const max = Math.max(...values, 1);
  const gridLines = 4;

  ctx.strokeStyle = cssColor('--line');
  ctx.fillStyle = cssColor('--muted');
  ctx.font = '700 11px Inter, system-ui';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= gridLines; i += 1) {
    const y = padding.top + (plotHeight / gridLines) * i;
    const value = Math.round(max - (max / gridLines) * i);
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
    ctx.fillText(String(value), padding.left - 8, y);
  }

  const slot = plotWidth / values.length;
  const barWidth = Math.min(110, slot * 0.48);

  values.forEach((value, index) => {
    const x = padding.left + slot * index + (slot - barWidth) / 2;
    const barHeight = (value / max) * plotHeight;
    const y = padding.top + plotHeight - barHeight;
    const radius = 12;

    const gradient = ctx.createLinearGradient(0, y, 0, padding.top + plotHeight);
    gradient.addColorStop(0, colors[index]);
    gradient.addColorStop(1, `${colors[index]}55`);
    ctx.fillStyle = gradient;
    ctx.shadowColor = colors[index];
    ctx.shadowBlur = 14;
    roundedRect(ctx, x, y, barWidth, barHeight, radius);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = cssColor('--text');
    ctx.font = '900 16px Inter, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(String(value), x + barWidth / 2, Math.max(padding.top + 10, y - 15));

    ctx.fillStyle = cssColor('--muted');
    ctx.font = '800 11px Inter, system-ui';
    const label = labels[index] === 'Língua Portuguesa' ? 'Língua\nPortuguesa' : labels[index];
    label.split('\n').forEach((line, lineIndex) => {
      ctx.fillText(line, x + barWidth / 2, padding.top + plotHeight + 24 + lineIndex * 14);
    });
  });
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function applyTheme(theme) {
  currentTheme = theme;
  els.root.dataset.theme = theme;
  localStorage.setItem(THEME_KEY, theme);
  document.querySelectorAll('.theme-btn').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.theme === theme);
  });
  requestAnimationFrame(() => renderCharts(students));
}

function openStudentForm(student = null) {
  els.form.reset();
  els.id.value = student?.id || '';
  els.formTitle.textContent = student ? 'Editar estudante' : 'Novo estudante';
  els.name.value = student?.name || '';
  els.series.value = student?.series || '';
  els.subject.value = student?.subject || 'Matemática';
  els.level.value = student?.level || 'Proficiente';
  els.note.value = student?.note || '';
  updateNoteCounter();
  els.dialog.showModal();
  setTimeout(() => els.name.focus(), 80);
}

function closeStudentForm() {
  if (els.dialog.open) els.dialog.close();
}

function updateNoteCounter() {
  els.noteCounter.textContent = els.note.value.length;
}

async function handleSubmit(event) {
  event.preventDefault();
  if (!els.form.reportValidity()) return;

  if (!firebaseApi || !database || !studentsRef) {
    showToast('O Firebase ainda não está conectado.', 'error');
    return;
  }

  const { ref, push, set, update, serverTimestamp } = firebaseApi;
  const id = els.id.value;
  const payload = {
    name: els.name.value.trim(),
    series: els.series.value.trim(),
    subject: els.subject.value,
    level: els.level.value,
    note: els.note.value.trim(),
    updatedAt: serverTimestamp()
  };

  setButtonBusy(els.formSaveBtn, true);
  try {
    if (id) {
      await update(ref(database, `students/${id}`), payload);
      showToast('Estudante atualizado no Firebase.');
    } else {
      const newStudentRef = push(studentsRef);
      await set(newStudentRef, { ...payload, createdAt: serverTimestamp() });
      showToast('Estudante salvo no Firebase.');
    }
    els.search.value = payload.name;
    closeStudentForm();
  } catch (error) {
    console.error(error);
    showToast('Não foi possível salvar. Verifique o Firebase e as regras do banco.', 'error');
  } finally {
    setButtonBusy(els.formSaveBtn, false);
  }
}

function setResultEditing(card, editing) {
  card.classList.toggle('is-editing', editing);
  card.querySelectorAll('.result-input').forEach((field) => {
    field.disabled = !editing;
  });
  card.querySelector('.edit-result-btn').disabled = editing;
  card.querySelector('.save-result-btn').disabled = !editing;
  if (editing) card.querySelector('[name="name"]').focus();
}

async function handleResultClick(event) {
  const card = event.target.closest('.search-result-card');
  if (!card) return;
  const student = students.find((item) => item.id === card.dataset.id);
  if (!student) return;

  if (event.target.closest('.edit-result-btn')) {
    setResultEditing(card, true);
    return;
  }

  const deleteButton = event.target.closest('.delete-result-btn');
  if (deleteButton) {
    if (!firebaseApi || !database) {
      showToast('O Firebase ainda não está conectado.', 'error');
      return;
    }
    const { ref, remove } = firebaseApi;
    const confirmed = confirm(`Excluir o registro de ${student.name}?`);
    if (!confirmed) return;

    setButtonBusy(deleteButton, true, 'Excluindo...');
    try {
      await remove(ref(database, `students/${student.id}`));
      showToast('Registro excluído do Firebase.');
    } catch (error) {
      console.error(error);
      showToast('Não foi possível excluir o registro.', 'error');
      setButtonBusy(deleteButton, false);
    }
  }
}

async function handleResultSubmit(event) {
  const form = event.target.closest('.inline-student-form');
  if (!form) return;
  event.preventDefault();
  if (!form.reportValidity()) return;

  if (!firebaseApi || !database) {
    showToast('O Firebase ainda não está conectado.', 'error');
    return;
  }
  const { ref, update, serverTimestamp } = firebaseApi;

  const data = new FormData(form);
  const payload = {
    name: String(data.get('name') || '').trim(),
    series: String(data.get('series') || '').trim(),
    subject: String(data.get('subject') || 'Matemática'),
    level: String(data.get('level') || 'Proficiente'),
    note: String(data.get('note') || '').trim(),
    updatedAt: serverTimestamp()
  };

  const saveButton = form.querySelector('.save-result-btn');
  setButtonBusy(saveButton, true);
  try {
    await update(ref(database, `students/${form.dataset.id}`), payload);
    els.search.value = payload.name;
    showToast('Alterações salvas no Firebase.');
  } catch (error) {
    console.error(error);
    showToast('Não foi possível salvar as alterações.', 'error');
    setButtonBusy(saveButton, false);
  }
}

function bindEvents() {
  document.querySelectorAll('.theme-btn').forEach((button) => {
    button.addEventListener('click', () => applyTheme(button.dataset.theme));
  });

  document.querySelector('#pdfBtn').addEventListener('click', () => {
    renderPrintReport();
    setTimeout(() => window.print(), 100);
  });
  document.querySelector('#openFormBtn').addEventListener('click', () => openStudentForm());
  document.querySelector('#closeDialogBtn').addEventListener('click', closeStudentForm);
  document.querySelector('#cancelBtn').addEventListener('click', closeStudentForm);

  [els.search, els.subjectFilter, els.levelFilter].forEach((element) => {
    element.addEventListener('input', render);
    element.addEventListener('change', render);
  });

  els.note.addEventListener('input', updateNoteCounter);
  els.form.addEventListener('submit', handleSubmit);
  els.resultsContainer.addEventListener('click', handleResultClick);
  els.resultsContainer.addEventListener('submit', handleResultSubmit);

  els.dialog.addEventListener('click', (event) => {
    const rect = els.dialog.getBoundingClientRect();
    const isOutside = event.clientX < rect.left
      || event.clientX > rect.right
      || event.clientY < rect.top
      || event.clientY > rect.bottom;
    if (isOutside) closeStudentForm();
  });

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      els.search.focus();
    }
    if (event.key === 'Escape' && els.dialog.open) closeStudentForm();
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderCharts(students), 160);
  });

  window.addEventListener('beforeprint', renderPrintReport);
}

async function startFirebaseSync() {
  setSyncStatus('loading', 'Conectando...');

  try {
    const [appSdk, databaseSdk] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js')
    ]);

    const app = appSdk.initializeApp(firebaseConfig);
    firebaseApi = databaseSdk;
    database = databaseSdk.getDatabase(app);
    studentsRef = databaseSdk.ref(database, 'students');
    connectionRef = databaseSdk.ref(database, '.info/connected');

    databaseSdk.onValue(connectionRef, (snapshot) => {
      const connected = snapshot.val() === true;
      setSyncStatus(connected ? 'online' : 'offline', connected ? 'Firebase online' : 'Sem conexão');
    });

    databaseSdk.onValue(
      studentsRef,
      (snapshot) => {
        const value = snapshot.val() || {};
        students = Object.entries(value)
          .map(([id, student]) => ({ id, ...student }))
          .filter((student) => student.name && student.series)
          .sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
        studentsLoaded = true;
        render();
      },
      (error) => {
        console.error(error);
        studentsLoaded = true;
        setSyncStatus('error', 'Erro no Firebase');
        showToast('Falha ao carregar dados. Confira o databaseURL e as regras do Firebase.', 'error');
        render();
      }
    );
  } catch (error) {
    console.error(error);
    studentsLoaded = true;
    setSyncStatus('error', 'Erro no Firebase');
    showToast('Não foi possível carregar o SDK do Firebase. Verifique a internet.', 'error');
    render();
  }
}

applyTheme(currentTheme);
bindEvents();
render();
startFirebaseSync();
