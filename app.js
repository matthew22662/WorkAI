(() => {
  'use strict';

  const { subjects, categories, featured, dailyPlan } = window.CURRICULUM;
  const byId = id => document.getElementById(id);
  const qsa = selector => [...document.querySelectorAll(selector)];
  const totalTopics = subjects.reduce((sum, subject) => sum + subject.topics.length, 0);
  const subjectMap = new Map(subjects.map(subject => [subject.id, subject]));

  const state = {
    view: 'home',
    category: 'Все',
    subjectQuery: '',
    topicQuery: '',
    currentSubject: null,
    currentTopic: null,
    favoritesOnly: false,
    favorites: new Set(JSON.parse(localStorage.getItem('class7_favorites') || '[]')),
    completed: new Set(JSON.parse(localStorage.getItem('class7_completed') || '[]')),
    history: JSON.parse(localStorage.getItem('class7_ai_history') || '[]'),
    planDone: new Set(JSON.parse(localStorage.getItem('class7_plan_done') || '[]')),
    aiConfigured: false,
  };

  const accentColors = {
    violet: 'rgba(139,92,246,.2)', blue: 'rgba(76,120,255,.2)', cyan: 'rgba(57,213,255,.18)',
    rose: 'rgba(255,100,155,.18)', amber: 'rgba(245,177,52,.18)', green: 'rgba(53,212,154,.18)',
    teal: 'rgba(38,199,190,.18)', gold: 'rgba(230,183,63,.18)', orange: 'rgba(255,132,70,.18)',
    indigo: 'rgba(99,102,241,.18)', slate: 'rgba(130,150,180,.18)', red: 'rgba(255,86,100,.18)',
    purple: 'rgba(170,95,255,.18)', brown: 'rgba(177,120,75,.18)', pink: 'rgba(255,105,180,.18)',
    fuchsia: 'rgba(229,86,232,.18)', lime: 'rgba(158,220,70,.18)', emerald: 'rgba(31,201,135,.18)'
  };

  function escapeHtml(value = '') {
    return String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  }

  function inlineMarkdown(text) {
    return escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  function renderMarkdown(markdown = '') {
    const lines = String(markdown).replace(/\r/g, '').split('\n');
    let html = '';
    let listType = null;
    const closeList = () => {
      if (listType) html += `</${listType}>`;
      listType = null;
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { closeList(); continue; }
      if (line.startsWith('### ')) { closeList(); html += `<h3>${inlineMarkdown(line.slice(4))}</h3>`; continue; }
      if (line.startsWith('## ')) { closeList(); html += `<h2>${inlineMarkdown(line.slice(3))}</h2>`; continue; }
      if (line.startsWith('# ')) { closeList(); html += `<h1>${inlineMarkdown(line.slice(2))}</h1>`; continue; }
      const bullet = line.match(/^[-•]\s+(.+)/);
      if (bullet) {
        if (listType !== 'ul') { closeList(); listType = 'ul'; html += '<ul>'; }
        html += `<li>${inlineMarkdown(bullet[1])}</li>`;
        continue;
      }
      const numbered = line.match(/^\d+[.)]\s+(.+)/);
      if (numbered) {
        if (listType !== 'ol') { closeList(); listType = 'ol'; html += '<ol>'; }
        html += `<li>${inlineMarkdown(numbered[1])}</li>`;
        continue;
      }
      closeList();
      html += `<p>${inlineMarkdown(line)}</p>`;
    }
    closeList();
    return html;
  }

  function topicKey(subjectId, topicIndex) { return `${subjectId}:${topicIndex}`; }

  function saveSets() {
    localStorage.setItem('class7_favorites', JSON.stringify([...state.favorites]));
    localStorage.setItem('class7_completed', JSON.stringify([...state.completed]));
    localStorage.setItem('class7_plan_done', JSON.stringify([...state.planDone]));
  }

  function showToast(message) {
    const toast = byId('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function setView(view) {
    state.view = view;
    qsa('.view').forEach(el => el.classList.toggle('active', el.id === `${view}View`));
    qsa('[data-view-target]').forEach(el => el.classList.toggle('active', el.dataset.viewTarget === view));
    qsa('.mobile-nav button').forEach(el => el.classList.toggle('active', el.dataset.viewTarget === view));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (view === 'subjects') renderSubjects();
    if (view === 'planner') renderPlanner();
    if (view === 'ai') renderHistory();
  }

  function subjectCard(subject) {
    return `<button class="subject-card" data-open-subject="${subject.id}" style="--card-glow:${accentColors[subject.accent] || accentColors.violet}">
      <div class="subject-card-top"><span class="subject-icon">${subject.icon}</span><span class="topic-count">${subject.topics.length} тем</span></div>
      <h3>${escapeHtml(subject.title)}</h3>
      <p>${escapeHtml(subject.description)}</p>
      <div class="subject-card-footer"><span>${escapeHtml(subject.category)}</span><b>Открыть →</b></div>
    </button>`;
  }

  function renderFeatured() {
    byId('featuredGrid').innerHTML = featured.map(id => subjectCard(subjectMap.get(id))).join('');
  }

  function renderCategoryChips() {
    byId('categoryChips').innerHTML = categories.map(category =>
      `<button class="category-chip ${state.category === category ? 'active' : ''}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`
    ).join('');
  }

  function searchableSubject(subject, query) {
    if (!query) return true;
    const haystack = [subject.title, subject.description, subject.category, ...subject.topics.flatMap(t => [t.title, t.summary, t.formula, ...(t.tags || [])])].join(' ').toLowerCase();
    return haystack.includes(query.toLowerCase());
  }

  function renderSubjects() {
    renderCategoryChips();
    const filtered = subjects.filter(subject =>
      (state.category === 'Все' || subject.category === state.category) && searchableSubject(subject, state.subjectQuery)
    );
    byId('subjectsGrid').innerHTML = filtered.length
      ? filtered.map(subjectCard).join('')
      : '<div class="empty-grid">Ничего не найдено. Попробуй изменить запрос или категорию.</div>';
  }

  function openSubject(subjectId) {
    const subject = subjectMap.get(subjectId);
    if (!subject) return;
    state.currentSubject = subject;
    state.topicQuery = '';
    state.favoritesOnly = false;
    byId('topicSearch').value = '';
    byId('showFavorites').textContent = '☆ Избранное';
    byId('subjectHeroIcon').textContent = subject.icon;
    byId('subjectCategory').textContent = subject.category;
    byId('subjectTitle').textContent = subject.title;
    byId('subjectDescription').textContent = subject.description;
    byId('subjectTopicCount').textContent = subject.topics.length;
    byId('subjectHero').style.background = `linear-gradient(135deg, ${accentColors[subject.accent] || accentColors.violet}, rgba(30,44,82,.1))`;
    renderTopics();
    setView('subject');
  }

  function renderTopics() {
    const subject = state.currentSubject;
    if (!subject) return;
    const query = state.topicQuery.toLowerCase();
    const rows = subject.topics.map((topic, index) => ({ topic, index })).filter(({ topic, index }) => {
      const matches = !query || [topic.title, topic.summary, topic.details, topic.formula, ...(topic.tags || [])].join(' ').toLowerCase().includes(query);
      const favorite = state.favorites.has(topicKey(subject.id, index));
      return matches && (!state.favoritesOnly || favorite);
    });

    byId('topicsGrid').innerHTML = rows.length ? rows.map(({ topic, index }) => {
      const key = topicKey(subject.id, index);
      const completed = state.completed.has(key);
      const favorite = state.favorites.has(key);
      return `<button class="topic-card ${completed ? 'completed' : ''}" data-open-topic="${index}">
        <div class="topic-top"><span class="topic-number">ТЕМА ${String(index + 1).padStart(2, '0')}</span><span class="topic-badges">${favorite ? '<i class="topic-badge">★</i>' : ''}${completed ? '<i class="topic-badge">✓</i>' : ''}</span></div>
        <h3>${escapeHtml(topic.title)}</h3><p>${escapeHtml(topic.summary)}</p>
        ${topic.formula ? `<div class="topic-formula-preview">${escapeHtml(topic.formula)}</div>` : ''}
        <span class="open-label">Подробнее ↗</span>
      </button>`;
    }).join('') : '<div class="empty-grid">В этом разделе подходящих тем не найдено.</div>';
  }

  function openTopic(subjectId, topicIndex) {
    const subject = subjectMap.get(subjectId);
    const topic = subject?.topics?.[topicIndex];
    if (!subject || !topic) return;
    state.currentTopic = { subject, topic, index: topicIndex };
    const key = topicKey(subject.id, topicIndex);
    byId('modalSubject').textContent = `${subject.icon} ${subject.title} · тема ${topicIndex + 1}`;
    byId('modalTitle').textContent = topic.title;
    byId('modalSummary').textContent = topic.summary;
    byId('modalDetails').textContent = topic.details;
    byId('modalFormula').textContent = topic.formula;
    byId('modalFormulaWrap').style.display = topic.formula ? 'block' : 'none';
    byId('modalVariables').innerHTML = (topic.variables || []).map(item => `<li>${escapeHtml(item)}</li>`).join('');
    byId('variablesSection').style.display = topic.variables?.length ? 'block' : 'none';
    byId('modalWhen').textContent = topic.when || '';
    byId('whenSection').style.display = topic.when ? 'block' : 'none';
    byId('modalExample').textContent = topic.example || '';
    byId('exampleBox').style.display = topic.example ? 'block' : 'none';
    byId('favoriteTopic').textContent = state.favorites.has(key) ? '★ В избранном' : '☆ В избранное';
    byId('completeTopic').textContent = state.completed.has(key) ? '✓ Изучено' : '✓ Отметить изученной';
    byId('topicModal').classList.add('open');
    byId('topicModal').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (window.MathJax?.typesetPromise) window.MathJax.typesetPromise([byId('topicModal')]).catch(() => {});
  }

  function closeTopic() {
    byId('topicModal').classList.remove('open');
    byId('topicModal').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function updateProgress() {
    const count = state.completed.size;
    const percent = Math.round((count / totalTopics) * 100);
    byId('homeProgressText').textContent = `${count} тем`;
    byId('homeProgressBar').style.width = `${percent}%`;
    byId('dashboardProgress').textContent = `${percent}%`;
    byId('completedCount').textContent = `${count} из ${totalTopics} тем`;
    byId('dashboardBar').style.width = `${percent}%`;
    byId('favoriteCount').textContent = state.favorites.size;
    byId('aiWorkCount').textContent = state.history.length;
    byId('levelNumber').textContent = Math.max(1, Math.floor(count / 12) + 1);
  }

  function globalMatches(query) {
    const value = query.trim().toLowerCase();
    if (value.length < 2) return [];
    const results = [];
    for (const subject of subjects) {
      if ([subject.title, subject.description].join(' ').toLowerCase().includes(value)) {
        results.push({ subject, type: 'subject' });
      }
      subject.topics.forEach((topic, index) => {
        if ([topic.title, topic.summary, topic.details, topic.formula, ...(topic.tags || [])].join(' ').toLowerCase().includes(value)) {
          results.push({ subject, topic, index, type: 'topic' });
        }
      });
    }
    return results.slice(0, 10);
  }

  function renderSearchResults(query) {
    const box = byId('searchResults');
    const results = globalMatches(query);
    if (!query.trim()) { box.classList.remove('open'); box.innerHTML = ''; return; }
    box.innerHTML = results.length ? results.map((result, i) => `<button class="search-item" data-search-index="${i}">
      <span>${result.subject.icon}</span><div><b>${escapeHtml(result.topic?.title || result.subject.title)}</b><small>${escapeHtml(result.topic?.summary || result.subject.description)}</small></div><em>${escapeHtml(result.subject.title)}</em>
    </button>`).join('') : '<div class="empty-grid">Ничего не найдено</div>';
    box.dataset.results = JSON.stringify(results.map(r => ({ subjectId: r.subject.id, index: r.index, type: r.type })));
    box.classList.add('open');
  }

  function populateSubjectSelects() {
    const options = ['<option value="">Определить автоматически</option>', ...subjects.map(s => `<option value="${escapeHtml(s.title)}">${s.icon} ${escapeHtml(s.title)}</option>`)].join('');
    ['notesSubject', 'homeworkSubject', 'tutorSubject'].forEach(id => byId(id).innerHTML = options);
  }

  async function checkAIStatus() {
    const pill = byId('aiStatusPill');
    const card = byId('aiStatusCard');
    try {
      const response = await fetch('/api/status');
      const data = await response.json();
      state.aiConfigured = Boolean(data.aiConfigured);
      if (state.aiConfigured) {
        pill.className = 'ai-pill online'; pill.querySelector('b').textContent = 'ИИ подключён';
        card.className = 'ai-status-card online'; card.querySelector('b').textContent = 'ИИ подключён'; card.querySelector('small').textContent = `${data.model} · диктофон готов`;
      } else {
        pill.className = 'ai-pill offline'; pill.querySelector('b').textContent = 'Нужен API-ключ';
        card.className = 'ai-status-card offline'; card.querySelector('b').textContent = 'ИИ пока не подключён'; card.querySelector('small').textContent = 'Добавь OPENAI_API_KEY в Render';
      }
    } catch (error) {
      pill.className = 'ai-pill offline'; pill.querySelector('b').textContent = 'Сервер недоступен';
      card.className = 'ai-status-card offline'; card.querySelector('b').textContent = 'Нет связи с сервером'; card.querySelector('small').textContent = 'Проверь запуск проекта';
    }
  }

  function loadingResult(element, text = 'ИИ анализирует материал…') {
    element.innerHTML = `<div class="loading-state"><div class="loading-orb"></div><h3>${escapeHtml(text)}</h3><p>Это может занять немного времени.</p></div>`;
  }

  function resultTitle(type) {
    return ({ notes: 'Умный конспект', homework: 'Разбор задания', tutor: 'Ответ репетитора' })[type] || 'Результат';
  }

  function showResult(element, type, text, meta = {}) {
    element.innerHTML = `<div class="result-content"><div class="result-head"><h3>${resultTitle(type)}</h3><div class="result-actions"><button data-copy-result>Копировать</button><button data-download-result>Скачать</button></div></div><div class="result-body">${renderMarkdown(text)}</div></div>`;
    element.dataset.rawText = text;
    element.dataset.resultType = type;
    if (!meta.skipHistory) addHistory(type, text, meta.subject || '7 класс');
  }

  function showResultError(element, error) {
    element.innerHTML = `<div class="empty-state"><span>⚠️</span><h3>Не получилось выполнить запрос</h3><p>${escapeHtml(error)}</p></div>`;
  }

  function addHistory(type, text, subject) {
    const item = { id: Date.now(), type, text, subject, date: new Date().toISOString() };
    state.history.unshift(item);
    state.history = state.history.slice(0, 20);
    localStorage.setItem('class7_ai_history', JSON.stringify(state.history));
    renderHistory(); updateProgress();
  }

  function renderHistory() {
    const grid = byId('historyGrid');
    if (!state.history.length) {
      grid.innerHTML = '<div class="empty-grid">Пока нет сохранённых конспектов и решений.</div>';
      return;
    }
    grid.innerHTML = state.history.slice(0, 6).map(item => `<button class="history-card" data-history-id="${item.id}"><span>${resultTitle(item.type)}</span><h3>${escapeHtml(item.subject)}</h3><p>${escapeHtml(item.text)}</p><small>${new Date(item.date).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></button>`).join('');
  }

  async function postJson(url, payload) {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Ошибка сервера: ${response.status}`);
    return data;
  }

  async function makeNotesFromText() {
    const transcript = byId('transcriptInput').value.trim();
    if (!transcript) return showToast('Сначала запиши урок или вставь текст');
    const result = byId('notesResult');
    loadingResult(result, 'Создаём структурированный конспект…');
    try {
      const data = await postJson('/api/notes', { transcript, subject: byId('notesSubject').value });
      showResult(result, 'notes', data.notes, { subject: byId('notesSubject').value || 'Конспект урока' });
    } catch (error) { showResultError(result, error.message); }
  }

  let mediaRecorder = null;
  let mediaStream = null;
  let recordingChunks = [];
  let recordStarted = 0;
  let recordTimer = null;

  function updateRecordClock() {
    const seconds = Math.floor((Date.now() - recordStarted) / 1000);
    byId('recordTime').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function supportedAudioType() {
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
    return types.find(type => window.MediaRecorder?.isTypeSupported?.(type)) || '';
  }

  async function toggleRecording() {
    if (mediaRecorder?.state === 'recording') {
      mediaRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      return showToast('Этот браузер не поддерживает запись. Используй Chrome или Edge.');
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingChunks = [];
      const type = supportedAudioType();
      mediaRecorder = new MediaRecorder(mediaStream, type ? { mimeType: type } : undefined);
      mediaRecorder.ondataavailable = event => { if (event.data.size) recordingChunks.push(event.data); };
      mediaRecorder.onstop = async () => {
        clearInterval(recordTimer);
        byId('recorderBox').classList.remove('recording');
        byId('recordTitle').textContent = 'Запись завершена';
        byId('recordHint').textContent = 'Отправляем запись и создаём конспект';
        mediaStream?.getTracks().forEach(track => track.stop());
        const blob = new Blob(recordingChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
        await sendRecording(blob);
      };
      mediaRecorder.start(500);
      recordStarted = Date.now();
      updateRecordClock();
      recordTimer = setInterval(updateRecordClock, 500);
      byId('recorderBox').classList.add('recording');
      byId('recordTitle').textContent = 'Идёт запись урока';
      byId('recordHint').textContent = 'Нажми ещё раз, чтобы остановить';
    } catch (error) {
      showToast('Не удалось получить доступ к микрофону');
    }
  }

  async function sendRecording(blob) {
    const result = byId('notesResult');
    loadingResult(result, 'Распознаём речь и собираем конспект…');
    try {
      const form = new FormData();
      const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
      form.append('audio', blob, `lesson.${extension}`);
      form.append('subject', byId('notesSubject').value || 'Общий урок');
      const response = await fetch('/api/transcribe', { method: 'POST', body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Ошибка: ${response.status}`);
      byId('transcriptInput').value = data.transcript;
      showResult(result, 'notes', data.notes, { subject: byId('notesSubject').value || 'Запись урока' });
      byId('recordTitle').textContent = 'Конспект готов';
      byId('recordHint').textContent = 'Можно записать ещё один урок';
    } catch (error) { showResultError(result, error.message); }
  }

  async function solveHomework() {
    const file = byId('homeworkFile').files[0];
    const task = byId('homeworkText').value.trim();
    if (!file && !task) return showToast('Добавь файл или напиши условие');
    const result = byId('homeworkResult');
    loadingResult(result, 'Распознаём условие и строим решение…');
    try {
      const form = new FormData();
      if (file) form.append('file', file, file.name);
      form.append('task', task);
      form.append('subject', byId('homeworkSubject').value || 'Определи предмет');
      form.append('mode', document.querySelector('input[name="homeworkMode"]:checked').value);
      const response = await fetch('/api/homework', { method: 'POST', body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Ошибка: ${response.status}`);
      showResult(result, 'homework', data.solution, { subject: byId('homeworkSubject').value || 'Домашнее задание' });
    } catch (error) { showResultError(result, error.message); }
  }

  async function askTutor() {
    const question = byId('tutorQuestion').value.trim();
    if (!question) return showToast('Напиши вопрос репетитору');
    const result = byId('tutorResult');
    loadingResult(result, 'Репетитор готовит объяснение…');
    try {
      const data = await postJson('/api/chat', { question, subject: byId('tutorSubject').value || 'Любой предмет' });
      showResult(result, 'tutor', data.answer, { subject: byId('tutorSubject').value || 'Вопрос репетитору' });
    } catch (error) { showResultError(result, error.message); }
  }

  function renderPlanner() {
    updateProgress();
    byId('dailyPlan').innerHTML = dailyPlan.map((item, index) => {
      const done = state.planDone.has(String(index));
      return `<div class="plan-item ${done ? 'done' : ''}"><span>${escapeHtml(item.time)}</span><div><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.text)}</small></div><button data-plan-index="${index}">${done ? '✓' : '○'}</button></div>`;
    }).join('');

    const favoriteRows = [];
    for (const key of state.favorites) {
      const [subjectId, indexText] = key.split(':');
      const subject = subjectMap.get(subjectId);
      const topic = subject?.topics?.[Number(indexText)];
      if (subject && topic) favoriteRows.push({ subject, topic, index: Number(indexText) });
    }
    byId('favoritesList').innerHTML = favoriteRows.length ? favoriteRows.slice(0, 8).map(row => `<button class="favorite-item" data-favorite-open="${row.subject.id}:${row.index}"><span>${row.subject.icon}</span><div><b>${escapeHtml(row.topic.title)}</b><small>${escapeHtml(row.subject.title)}</small></div><em>→</em></button>`).join('') : '<div class="favorites-empty">Нажимай ☆ в карточках тем — они появятся здесь.</div>';
  }

  function initEvents() {
    document.addEventListener('click', event => {
      const viewButton = event.target.closest('[data-view-target]');
      if (viewButton) { setView(viewButton.dataset.viewTarget); return; }
      const subjectButton = event.target.closest('[data-open-subject]');
      if (subjectButton) { openSubject(subjectButton.dataset.openSubject); return; }
      const miniSubject = event.target.closest('[data-subject]');
      if (miniSubject && !miniSubject.dataset.topic) { openSubject(miniSubject.dataset.subject); return; }
      if (miniSubject?.dataset.topic !== undefined) { openTopic(miniSubject.dataset.subject, Number(miniSubject.dataset.topic)); return; }
      const topicButton = event.target.closest('[data-open-topic]');
      if (topicButton && state.currentSubject) { openTopic(state.currentSubject.id, Number(topicButton.dataset.openTopic)); return; }
      const categoryButton = event.target.closest('[data-category]');
      if (categoryButton) { state.category = categoryButton.dataset.category; renderSubjects(); return; }
      const searchItem = event.target.closest('[data-search-index]');
      if (searchItem) {
        const results = JSON.parse(byId('searchResults').dataset.results || '[]');
        const result = results[Number(searchItem.dataset.searchIndex)];
        byId('searchResults').classList.remove('open');
        if (result?.type === 'topic') openTopic(result.subjectId, Number(result.index)); else if (result) openSubject(result.subjectId);
        return;
      }
      const aiTab = event.target.closest('[data-ai-tab]');
      if (aiTab) {
        qsa('.ai-tab').forEach(tab => tab.classList.toggle('active', tab === aiTab));
        qsa('.ai-panel').forEach(panel => panel.classList.toggle('active', panel.id === `${aiTab.dataset.aiTab}Panel`));
        return;
      }
      const suggestion = event.target.closest('.suggestion-chips button');
      if (suggestion) { byId('tutorQuestion').value = `${suggestion.textContent}: `; byId('tutorQuestion').focus(); return; }
      const copyButton = event.target.closest('[data-copy-result]');
      if (copyButton) {
        const result = copyButton.closest('.result-card');
        navigator.clipboard.writeText(result.dataset.rawText || '').then(() => showToast('Результат скопирован'));
        return;
      }
      const downloadButton = event.target.closest('[data-download-result]');
      if (downloadButton) {
        const result = downloadButton.closest('.result-card');
        downloadText(result.dataset.rawText || '', `${resultTitle(result.dataset.resultType)}.txt`);
        return;
      }
      const historyCard = event.target.closest('[data-history-id]');
      if (historyCard) {
        const item = state.history.find(row => row.id === Number(historyCard.dataset.historyId));
        if (!item) return;
        const panelName = item.type === 'notes' ? 'notes' : item.type === 'homework' ? 'homework' : 'tutor';
        qsa('.ai-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.aiTab === panelName));
        qsa('.ai-panel').forEach(panel => panel.classList.toggle('active', panel.id === `${panelName}Panel`));
        showResult(byId(`${panelName}Result`), item.type, item.text, { skipHistory: true });
        setView('ai');
        return;
      }
      const planButton = event.target.closest('[data-plan-index]');
      if (planButton) {
        const key = planButton.dataset.planIndex;
        state.planDone.has(key) ? state.planDone.delete(key) : state.planDone.add(key);
        saveSets(); renderPlanner(); return;
      }
      const favoriteOpen = event.target.closest('[data-favorite-open]');
      if (favoriteOpen) {
        const [subjectId, index] = favoriteOpen.dataset.favoriteOpen.split(':');
        openTopic(subjectId, Number(index)); return;
      }
    });

    byId('subjectSearch').addEventListener('input', event => { state.subjectQuery = event.target.value.trim(); renderSubjects(); });
    byId('topicSearch').addEventListener('input', event => { state.topicQuery = event.target.value.trim(); renderTopics(); });
    byId('globalSearch').addEventListener('input', event => renderSearchResults(event.target.value));
    byId('globalSearch').addEventListener('focus', event => renderSearchResults(event.target.value));
    document.addEventListener('click', event => { if (!event.target.closest('.global-search')) byId('searchResults').classList.remove('open'); });
    document.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setView('home'); byId('globalSearch').focus(); }
      if (event.key === 'Escape') closeTopic();
    });

    byId('backToSubjects').addEventListener('click', () => setView('subjects'));
    byId('showFavorites').addEventListener('click', event => {
      state.favoritesOnly = !state.favoritesOnly;
      event.currentTarget.textContent = state.favoritesOnly ? '★ Только избранное' : '☆ Избранное';
      renderTopics();
    });
    byId('modalClose').addEventListener('click', closeTopic);
    byId('topicModal').addEventListener('click', event => { if (event.target === byId('topicModal')) closeTopic(); });
    byId('copyFormula').addEventListener('click', () => {
      const formula = state.currentTopic?.topic?.formula || '';
      navigator.clipboard.writeText(formula).then(() => showToast('Формула скопирована'));
    });
    byId('favoriteTopic').addEventListener('click', () => {
      if (!state.currentTopic) return;
      const { subject, index } = state.currentTopic;
      const key = topicKey(subject.id, index);
      state.favorites.has(key) ? state.favorites.delete(key) : state.favorites.add(key);
      saveSets(); openTopic(subject.id, index); renderTopics(); updateProgress();
      showToast(state.favorites.has(key) ? 'Добавлено в избранное' : 'Удалено из избранного');
    });
    byId('completeTopic').addEventListener('click', () => {
      if (!state.currentTopic) return;
      const { subject, index } = state.currentTopic;
      const key = topicKey(subject.id, index);
      state.completed.has(key) ? state.completed.delete(key) : state.completed.add(key);
      saveSets(); openTopic(subject.id, index); renderTopics(); updateProgress();
      showToast(state.completed.has(key) ? 'Тема отмечена изученной' : 'Отметка снята');
    });

    byId('themeToggle').addEventListener('click', () => {
      document.body.classList.toggle('light');
      const light = document.body.classList.contains('light');
      localStorage.setItem('class7_theme', light ? 'light' : 'dark');
      byId('themeToggle').textContent = light ? '☀' : '☾';
    });

    byId('makeNotesButton').addEventListener('click', makeNotesFromText);
    byId('recordButton').addEventListener('click', toggleRecording);
    byId('solveHomeworkButton').addEventListener('click', solveHomework);
    byId('askTutorButton').addEventListener('click', askTutor);

    const dropZone = byId('dropZone');
    const fileInput = byId('homeworkFile');
    fileInput.addEventListener('change', () => { byId('fileName').textContent = fileInput.files[0]?.name || 'До 25 МБ'; });
    ['dragenter', 'dragover'].forEach(type => dropZone.addEventListener(type, event => { event.preventDefault(); dropZone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(type => dropZone.addEventListener(type, event => { event.preventDefault(); dropZone.classList.remove('dragover'); }));
    dropZone.addEventListener('drop', event => {
      const file = event.dataTransfer.files[0];
      if (!file) return;
      const transfer = new DataTransfer(); transfer.items.add(file); fileInput.files = transfer.files;
      byId('fileName').textContent = file.name;
    });

    byId('clearHistory').addEventListener('click', () => {
      state.history = []; localStorage.removeItem('class7_ai_history'); renderHistory(); updateProgress(); showToast('История очищена');
    });
    byId('shufflePlan').addEventListener('click', () => {
      const parent = byId('dailyPlan');
      [...parent.children].sort(() => Math.random() - .5).forEach(node => parent.appendChild(node));
      showToast('План перемешан');
    });
  }

  function downloadText(text, filename) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename; link.click();
    URL.revokeObjectURL(url);
  }

  function init() {
    const savedTheme = localStorage.getItem('class7_theme');
    if (savedTheme === 'light') { document.body.classList.add('light'); byId('themeToggle').textContent = '☀'; }
    byId('currentDate').textContent = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    renderFeatured(); renderSubjects(); populateSubjectSelects(); renderHistory(); renderPlanner(); updateProgress(); initEvents(); checkAIStatus();
  }

  init();
})();
