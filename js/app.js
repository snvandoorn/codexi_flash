import { createDefaultState, loadState, saveState, upsertDeck, upsertUser, removeDeck, updateStats, exportSettings, importSettings } from './storage.js';

const appEl = document.getElementById('app');
const userSelectEl = document.getElementById('userSelect');
const addUserBtn = document.getElementById('addUserBtn');
const toastEl = document.getElementById('toast');

let state = loadState();
if (!state.selectedUserId && state.users[0]) state.selectedUserId = state.users[0].id;
saveState(state);

const id = () => crypto.randomUUID();

const templates = {
  deckCard(deck) {
    const cardCount = deck.cards?.length || 0;
    return `<div class="list-item"> 
      <header>
        <div>
          <h3>${deck.title}</h3>
          <p>${deck.description || 'No description provided.'}</p>
          <div class="chips">
            <span class="chip">Level: ${deck.level || 'n/a'}</span>
            <span class="chip">Language: ${deck.language || 'n/a'}</span>
            <span class="chip">Cards: ${cardCount}</span>
          </div>
        </div>
        <div class="flex">
          <button data-action="export-deck" data-id="${deck.id}" class="ghost">Export</button>
          <button data-action="edit-deck" data-id="${deck.id}" class="primary">Open</button>
          <button data-action="delete-deck" data-id="${deck.id}" class="danger">Delete</button>
        </div>
      </header>
    </div>`;
  },
  cardRow(card) {
    const languages = card.languages?.map((lang) => `<span class="chip">${lang.code}: ${lang.title}</span>`).join(' ') || '<span class="chip">no locales</span>';
    return `<div class="list-item">
      <header>
        <div>
          <h3>${card.languages?.[0]?.title || card.title || 'Untitled card'}</h3>
          <p>${card.languages?.[0]?.description || '—'}</p>
          <div class="chips">${languages}</div>
        </div>
        <button class="danger" data-action="remove-card" data-id="${card.id}">Remove</button>
      </header>
    </div>`;
  },
  statBlock(label, value) {
    return `<div class="stat">
      <div class="eyebrow">${label}</div>
      <div class="h3">${value}</div>
    </div>`;
  },
};

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  setTimeout(() => toastEl.classList.remove('show'), 2500);
}

function renderUserSwitcher() {
  userSelectEl.innerHTML = state.users.map((u) => `<option value="${u.id}">${u.name}</option>`).join('');
  userSelectEl.value = state.selectedUserId;
}

addUserBtn.addEventListener('click', () => {
  const name = prompt('Learner name');
  if (!name) return;
  const user = { id: id(), name, trainingModes: [...(state.users[0]?.trainingModes || [])], stats: {} };
  upsertUser(state, user);
  state.selectedUserId = user.id;
  render();
  showToast('Learner added');
});

userSelectEl.addEventListener('change', (e) => {
  state.selectedUserId = e.target.value;
  saveState(state);
  render();
});

function createDeck(payload) {
  const deck = { id: id(), title: payload.title, level: payload.level, language: payload.language, description: payload.description, cards: [] };
  upsertDeck(state, deck);
  render();
  showToast('Deck created');
}

function addCard(deckId, card) {
  const deck = state.decks.find((d) => d.id === deckId);
  if (!deck) return;
  deck.cards = deck.cards || [];
  deck.cards.push(card);
  upsertDeck(state, deck);
  showToast('Card added');
  render();
}

function deleteDeck(deckId) {
  if (!confirm('Delete this deck and its cards?')) return;
  removeDeck(state, deckId);
  render();
  showToast('Deck removed');
}

function renderDecks() {
  const list = state.decks.map((deck) => templates.deckCard(deck)).join('') || '<p>No decks yet.</p>';
  return `<section class="card">
    <div class="section-title">
      <h2>Decks</h2>
      <button id="toggleDeckForm" class="ghost">New deck</button>
    </div>
    <div id="deckList" class="list">${list}</div>
    <form id="deckForm" class="hidden">
      <label>Title<input name="title" required /></label>
      <label>Level<input name="level" placeholder="A1, Intro, etc." /></label>
      <label>Language<input name="language" placeholder="EN, ES, ZH..." /></label>
      <label>Description<textarea name="description"></textarea></label>
      <button class="primary" type="submit">Create deck</button>
    </form>
  </section>`;
}

function renderCardEditor(deckId) {
  const deck = state.decks.find((d) => d.id === deckId);
  if (!deck) return '';
  const list = deck.cards?.map((card) => templates.cardRow(card)).join('') || '<p>No cards yet.</p>';
  return `<section class="card">
    <div class="section-title"><h2>${deck.title} · Cards</h2><button id="closeEditor" class="ghost">Close</button></div>
    <div class="list" id="cardList">${list}</div>
    <form id="cardForm">
      <div class="grid">
        <label>Primary language code<input name="code" placeholder="en" required /></label>
        <label>Title<input name="title" required /></label>
        <label>Description<textarea name="description" required></textarea></label>
        <label>Additional languages (JSON array)<textarea name="languages" placeholder='[{"code":"es","title":"Hola","description":"..."}]'></textarea></label>
        <label>Image A label<input name="imageLabelA" placeholder="Illustration" /></label>
        <label>Image A file<input name="imageA" type="file" accept="image/*" /></label>
        <label>Image B label<input name="imageLabelB" placeholder="Reference" /></label>
        <label>Image B file<input name="imageB" type="file" accept="image/*" /></label>
        <label>Sound A label<input name="soundLabelA" placeholder="Pronunciation" /></label>
        <label>Sound A file<input name="soundA" type="file" accept="audio/*" /></label>
        <label>Sound B label<input name="soundLabelB" placeholder="Context" /></label>
        <label>Sound B file<input name="soundB" type="file" accept="audio/*" /></label>
      </div>
      <button class="primary" type="submit">Add card</button>
    </form>
  </section>`;
}

function renderTrainingModes() {
  const user = state.users.find((u) => u.id === state.selectedUserId) || state.users[0];
  const list = user.trainingModes?.map((mode) => `<div class="list-item">
      <header>
        <div>
          <h3>${mode.name}</h3>
          <p>Front: ${mode.front.join(', ')} · Back: ${mode.back.join(', ')}${mode.autoPlaySound ? ' · auto sound' : ''}</p>
        </div>
        <button data-action="delete-mode" data-id="${mode.id}" class="ghost">Remove</button>
      </header>
    </div>`).join('') || '<p>No custom modes.</p>';
  return `<section class="card">
    <div class="section-title"><h2>Training modes</h2></div>
    <div class="list">${list}</div>
    <form id="modeForm" class="grid">
      <label>Name<input name="name" required /></label>
      <label>Front fields (comma separated)<input name="front" placeholder="title,description" required /></label>
      <label>Back fields (comma separated)<input name="back" placeholder="description,images" required /></label>
      <label class="flex"><input type="checkbox" name="autoPlay" />Auto-play sounds on flip</label>
      <label>Quiz options<input type="number" name="quiz" min="2" max="6" value="4" /></label>
      <button class="primary" type="submit">Add mode</button>
    </form>
  </section>`;
}

function renderTraining() {
  const deckOptions = state.decks.map((d) => `<option value="${d.id}">${d.title}</option>`).join('');
  const user = state.users.find((u) => u.id === state.selectedUserId) || state.users[0];
  const modeOptions = user.trainingModes?.map((m) => `<option value="${m.id}">${m.name}</option>`).join('') || '';
  return `<section class="card">
    <div class="section-title"><h2>Practice</h2></div>
    <form id="practiceForm" class="grid">
      <label>Deck<select name="deck" required><option value="">Choose a deck</option>${deckOptions}</select></label>
      <label>Mode<select name="mode" required>${modeOptions}</select></label>
      <label>Quiz options<input type="number" name="quiz" min="2" max="6" value="${state.settings.quizOptions}" /></label>
      <label>Memory grid<select name="grid"><option>2x2</option><option>3x2</option><option>4x3</option><option>4x4</option></select></label>
      <label>Reveal seconds<input type="number" name="reveal" value="${state.settings.revealSeconds}" min="2" max="12" /></label>
      <div class="flex">
        <button class="primary" data-mode="flash" type="submit">Start flashcards</button>
        <button class="ghost" data-mode="quiz" type="submit">Start quiz</button>
        <button class="ghost" data-mode="memory" type="submit">Memory mode</button>
      </div>
    </form>
    <div id="session"></div>
  </section>`;
}

function renderStatistics() {
  const user = state.users.find((u) => u.id === state.selectedUserId) || state.users[0];
  const deckStats = state.decks.map((deck) => {
    const stat = user.stats[deck.id] || { hits: 0, misses: 0, attempts: 0, totalTimeMs: 0 };
    const avg = stat.attempts ? Math.round(stat.totalTimeMs / stat.attempts) : 0;
    return `<div class="list-item">
      <header><h3>${deck.title}</h3><span class="badge">${deck.language}</span></header>
      <div class="stat-grid">
        ${templates.statBlock('Hits', stat.hits)}
        ${templates.statBlock('Misses', stat.misses)}
        ${templates.statBlock('Attempts', stat.attempts)}
        ${templates.statBlock('Avg ms', avg)}
      </div>
    </div>`;
  }).join('') || '<p>No stats yet.</p>';
  return `<section class="card">
    <div class="section-title"><h2>Progress</h2></div>
    <div class="list">${deckStats}</div>
  </section>`;
}

function renderImportExport() {
  return `<section class="card">
    <div class="section-title"><h2>Import / Export</h2></div>
    <div class="grid">
      <div>
        <h3>Decks</h3>
        <div class="flex">
          <button id="exportAllDecks" class="ghost">Export decks (JSON)</button>
          <button id="exportCompressed" class="ghost">Export decks (compressed)</button>
          <input type="file" id="importDeckFile" accept=".json,.gz,.flashbundle" />
        </div>
      </div>
      <div>
        <h3>Configuration</h3>
        <div class="flex">
          <button id="exportSettings" class="ghost">Export learners & modes</button>
          <input type="file" id="importSettingsFile" accept=".json,.gz,.flashconfig" />
        </div>
      </div>
    </div>
  </section>`;
}

function render() {
  renderUserSwitcher();
  const deckEditor = state.__openDeck ? renderCardEditor(state.__openDeck) : '';
  appEl.innerHTML = `<div class="grid">${renderDecks()}${renderTrainingModes()}</div>${deckEditor}${renderTraining()}${renderStatistics()}${renderImportExport()}`;
  bindDeckForm();
  bindDeckList();
  bindCardForm();
  bindModeForm();
  bindPracticeForm();
  bindImportExport();
}

function bindDeckForm() {
  const toggle = document.getElementById('toggleDeckForm');
  const form = document.getElementById('deckForm');
  toggle?.addEventListener('click', () => form?.classList.toggle('hidden'));
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    createDeck({
      title: fd.get('title'),
      level: fd.get('level'),
      language: fd.get('language'),
      description: fd.get('description'),
    });
    form.reset();
    form.classList.add('hidden');
  });
}

function bindDeckList() {
  document.querySelectorAll('[data-action="edit-deck"]').forEach((btn) => btn.addEventListener('click', () => {
    state.__openDeck = btn.dataset.id;
    render();
  }));
  document.querySelectorAll('[data-action="delete-deck"]').forEach((btn) => btn.addEventListener('click', () => deleteDeck(btn.dataset.id)));
  document.querySelectorAll('[data-action="export-deck"]').forEach((btn) => btn.addEventListener('click', () => exportDeck(btn.dataset.id, false)));
}

function bindCardForm() {
  const form = document.getElementById('cardForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const languagesJson = fd.get('languages');
    let extraLang = [];
    if (languagesJson) {
      try { extraLang = JSON.parse(languagesJson.toString()); } catch { showToast('Invalid languages JSON'); return; }
    }
    const mainLang = { code: fd.get('code'), title: fd.get('title'), description: fd.get('description') };
    const images = [];
    const sounds = [];
    if (fd.get('imageA')?.size) images.push({ label: fd.get('imageLabelA') || 'Image A', dataUrl: await fileToDataUrl(fd.get('imageA')) });
    if (fd.get('imageB')?.size) images.push({ label: fd.get('imageLabelB') || 'Image B', dataUrl: await fileToDataUrl(fd.get('imageB')) });
    if (fd.get('soundA')?.size) sounds.push({ label: fd.get('soundLabelA') || 'Sound A', dataUrl: await fileToDataUrl(fd.get('soundA')) });
    if (fd.get('soundB')?.size) sounds.push({ label: fd.get('soundLabelB') || 'Sound B', dataUrl: await fileToDataUrl(fd.get('soundB')) });
    addCard(state.__openDeck, { id: id(), languages: [mainLang, ...extraLang], images, sounds });
    form.reset();
  });

  document.querySelectorAll('[data-action="remove-card"]').forEach((btn) => btn.addEventListener('click', () => {
    const deck = state.decks.find((d) => d.id === state.__openDeck);
    if (!deck) return;
    deck.cards = deck.cards.filter((c) => c.id !== btn.dataset.id);
    upsertDeck(state, deck);
    render();
  }));
  document.getElementById('closeEditor')?.addEventListener('click', () => { delete state.__openDeck; render(); });
}

function bindModeForm() {
  const form = document.getElementById('modeForm');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const user = state.users.find((u) => u.id === state.selectedUserId);
    if (!user) return;
    user.trainingModes = user.trainingModes || [];
    user.trainingModes.push({
      id: id(),
      name: fd.get('name'),
      front: fd.get('front').split(',').map((s) => s.trim()),
      back: fd.get('back').split(',').map((s) => s.trim()),
      autoPlaySound: !!fd.get('autoPlay'),
      quizOptions: Number(fd.get('quiz')) || 4,
    });
    upsertUser(state, user);
    render();
    form.reset();
  });
  document.querySelectorAll('[data-action="delete-mode"]').forEach((btn) => btn.addEventListener('click', () => {
    const user = state.users.find((u) => u.id === state.selectedUserId);
    if (!user) return;
    user.trainingModes = (user.trainingModes || []).filter((m) => m.id !== btn.dataset.id);
    upsertUser(state, user);
    render();
  }));
}

function bindPracticeForm() {
  const form = document.getElementById('practiceForm');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const mode = e.submitter?.dataset.mode || 'flash';
    const fd = new FormData(form);
    const deckId = fd.get('deck');
    const modeId = fd.get('mode');
    const quizOptions = Number(fd.get('quiz')) || 4;
    state.settings.quizOptions = quizOptions;
    state.settings.memoryGrid = fd.get('grid');
    state.settings.revealSeconds = Number(fd.get('reveal')) || state.settings.revealSeconds;
    saveState(state);
    const deck = state.decks.find((d) => d.id === deckId);
    const user = state.users.find((u) => u.id === state.selectedUserId);
    if (!deck || !deck.cards?.length) { showToast('Deck needs cards'); return; }
    const trainingMode = user.trainingModes.find((m) => m.id === modeId) || user.trainingModes[0];
    if (!trainingMode) { showToast('Add a training mode first'); return; }
    if (mode === 'quiz') return renderQuiz(deck, trainingMode, quizOptions);
    if (mode === 'memory') return renderMemory(deck, trainingMode);
    renderFlash(deck, trainingMode);
  });
}

function fieldContent(card, fields) {
  const parts = [];
  fields.forEach((field) => {
    if (field === 'title') parts.push(card.languages?.[0]?.title || '');
    else if (field === 'description') parts.push(card.languages?.[0]?.description || '');
    else if (field.startsWith('lang:')) {
      const code = field.split(':')[1];
      const lang = card.languages?.find((l) => l.code === code);
      if (lang) parts.push(`${lang.title} — ${lang.description}`);
    } else if (field === 'images') {
      card.images?.forEach((img) => parts.push(`<div><small>${img.label}</small><br/><img src="${img.dataUrl}" alt="${img.label}"/></div>`));
    } else if (field === 'sounds') {
      card.sounds?.forEach((s) => parts.push(`<button class="audio-btn" data-sound="${s.dataUrl}">🔊 ${s.label}</button>`));
    }
  });
  return parts.filter(Boolean).join('<br/>');
}

function attachAudioHandlers(container) {
  container.querySelectorAll('[data-sound]').forEach((btn) => btn.addEventListener('click', () => {
    new Audio(btn.dataset.sound).play();
  }));
}

function renderFlash(deck, mode) {
  const sessionEl = document.getElementById('session');
  const cards = [...deck.cards];
  let idx = 0;
  let start = performance.now();
  function draw() {
    const card = cards[idx % cards.length];
    const front = fieldContent(card, mode.front);
    const back = fieldContent(card, mode.back);
    sessionEl.innerHTML = `<div class="list-item">
      <header><h3>${deck.title} · ${mode.name}</h3><span class="badge">${idx + 1}/${cards.length}</span></header>
      <div id="flashFront">${front || '—'}</div>
      <div id="flashBack" style="margin-top:0.75rem; display:none;">${back || '—'}</div>
      <div class="flex" style="margin-top:0.75rem;">
        <button id="showBtn" class="ghost">Flip</button>
        <button id="correctBtn" class="success">Got it</button>
        <button id="missBtn" class="danger">Missed</button>
      </div>
    </div>`;
    attachAudioHandlers(sessionEl);
    if (mode.autoPlaySound && card.sounds?.[0]) new Audio(card.sounds[0].dataUrl).play();
    const showBtn = sessionEl.querySelector('#showBtn');
    const backEl = sessionEl.querySelector('#flashBack');
    showBtn.addEventListener('click', () => backEl.style.display = 'block');
    sessionEl.querySelector('#correctBtn').addEventListener('click', () => mark(true));
    sessionEl.querySelector('#missBtn').addEventListener('click', () => mark(false));
  }
  function mark(hit) {
    const now = performance.now();
    updateStats(state, state.selectedUserId, deck.id, { hits: hit ? 1 : 0, misses: hit ? 0 : 1, attempts: 1, totalTimeMs: now - start });
    idx = (idx + 1) % cards.length;
    start = performance.now();
    draw();
    renderStatistics();
  }
  draw();
}

function renderQuiz(deck, mode, options) {
  const sessionEl = document.getElementById('session');
  let currentCard = null;
  function next() {
    currentCard = deck.cards[Math.floor(Math.random() * deck.cards.length)];
    const distractors = deck.cards.filter((c) => c.id !== currentCard.id).sort(() => 0.5 - Math.random()).slice(0, options - 1);
    const answers = [currentCard, ...distractors].sort(() => 0.5 - Math.random());
    const question = fieldContent(currentCard, mode.front) || '—';
    sessionEl.innerHTML = `<div class="list-item">
      <header><h3>Quiz · ${deck.title}</h3><span class="badge">${options} options</span></header>
      <div>${question}</div>
      <div class="grid" style="margin-top:0.75rem;">
        ${answers.map((a) => `<button class="ghost" data-answer="${a.id}">${fieldContent(a, mode.back) || a.languages?.[0]?.title}</button>`).join('')}
      </div>
    </div>`;
    attachAudioHandlers(sessionEl);
    sessionEl.querySelectorAll('[data-answer]').forEach((btn) => btn.addEventListener('click', () => {
      const correct = btn.dataset.answer === currentCard.id;
      btn.classList.add(correct ? 'success' : 'danger');
      updateStats(state, state.selectedUserId, deck.id, { hits: correct ? 1 : 0, misses: correct ? 0 : 1, attempts: 1, totalTimeMs: 0 });
      setTimeout(next, 500);
    }));
  }
  next();
}

function renderMemory(deck, mode) {
  const sessionEl = document.getElementById('session');
  const [cols, rows] = state.settings.memoryGrid.split('x').map(Number);
  const pairCount = (cols * rows) / 2;
  const cards = deck.cards.slice(0, pairCount).map((c) => ({ ...c, pairId: id() }));
  const pairs = cards.flatMap((c) => [{ ...c, cardKey: c.pairId + 'a' }, { ...c, cardKey: c.pairId + 'b' }]).sort(() => 0.5 - Math.random());
  let revealed = [];
  let matched = new Set();
  sessionEl.innerHTML = `<div class="list-item">
    <header><h3>Memory · ${deck.title}</h3><span class="badge">${cols}×${rows}</span></header>
    <div class="memory-grid" style="grid-template-columns: repeat(${cols}, minmax(0,1fr));"></div>
  </div>`;
  const grid = sessionEl.querySelector('.memory-grid');
  pairs.forEach((card) => {
    const cell = document.createElement('div');
    cell.className = 'memory-cell';
    cell.dataset.key = card.cardKey;
    cell.dataset.pair = card.pairId;
    cell.innerHTML = `<span>${card.languages?.[0]?.title || 'Card'}</span>`;
    grid.appendChild(cell);
  });
  function hideCells() {
    revealed.forEach((k) => {
      const el = grid.querySelector(`[data-key="${k}"]`);
      el?.classList.remove('revealed');
      el?.querySelector('span')?.classList.remove('hidden');
    });
    revealed = [];
  }
  grid.querySelectorAll('.memory-cell').forEach((cell) => cell.addEventListener('click', () => {
    if (matched.has(cell.dataset.pair) || revealed.includes(cell.dataset.key)) return;
    cell.classList.add('revealed');
    const card = pairs.find((p) => p.cardKey === cell.dataset.key);
    cell.innerHTML = fieldContent(card, mode.front) || '<span>—</span>';
    attachAudioHandlers(cell);
    revealed.push(cell.dataset.key);
    if (mode.autoPlaySound && card.sounds?.[0]) new Audio(card.sounds[0].dataUrl).play();
    if (revealed.length === 2) {
      const [a, b] = revealed.map((k) => pairs.find((p) => p.cardKey === k));
      if (a.pairId === b.pairId) {
        matched.add(a.pairId);
        updateStats(state, state.selectedUserId, deck.id, { hits: 1, attempts: 1, misses: 0, totalTimeMs: 0 });
        revealed = [];
        if (matched.size === pairCount) showToast('Memory cleared!');
      } else {
        updateStats(state, state.selectedUserId, deck.id, { hits: 0, attempts: 1, misses: 1, totalTimeMs: 0 });
        setTimeout(() => {
          const aEl = grid.querySelector(`[data-key="${a.cardKey}"]`);
          const bEl = grid.querySelector(`[data-key="${b.cardKey}"]`);
          if (aEl && bEl) {
            aEl.innerHTML = `<span>${a.languages?.[0]?.title}</span>`;
            bEl.innerHTML = `<span>${b.languages?.[0]?.title}</span>`;
            aEl.classList.remove('revealed');
            bEl.classList.remove('revealed');
          }
          hideCells();
        }, state.settings.revealSeconds * 1000);
      }
    }
  }));
}

async function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function exportDeck(deckId, compressed) {
  const deck = state.decks.find((d) => d.id === deckId);
  if (!deck) return;
  const payload = JSON.stringify(deck, null, 2);
  if (compressed && 'CompressionStream' in window) {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(new TextEncoder().encode(payload));
    writer.close();
    const compressedBlob = new Response(cs.readable).blob();
    downloadBlob(await compressedBlob, `${deck.title}.flashbundle`);
  } else {
    downloadBlob(new Blob([payload], { type: 'application/json' }), `${deck.title}.json`);
  }
  showToast('Deck exported');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function bindImportExport() {
  document.getElementById('exportAllDecks')?.addEventListener('click', () => {
    downloadBlob(new Blob([JSON.stringify(state.decks, null, 2)], { type: 'application/json' }), 'decks.json');
  });
  document.getElementById('exportCompressed')?.addEventListener('click', async () => {
    if (!('CompressionStream' in window)) { showToast('CompressionStream not supported'); return; }
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(new TextEncoder().encode(JSON.stringify({ decks: state.decks }, null, 2)));
    writer.close();
    const blob = await new Response(cs.readable).blob();
    downloadBlob(blob, 'decks.flashbundle');
  });
  document.getElementById('importDeckFile')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const text = await readMaybeCompressed(file);
    try {
      const data = JSON.parse(text);
      if (Array.isArray(data)) state.decks = data; else if (data.decks) state.decks = data.decks; else state.decks.push(data);
      saveState(state);
      render();
      showToast('Decks imported');
    } catch (err) { showToast('Invalid deck file'); }
  });
  document.getElementById('exportSettings')?.addEventListener('click', () => {
    downloadBlob(new Blob([JSON.stringify(exportSettings(state), null, 2)], { type: 'application/json' }), 'config.json');
  });
  document.getElementById('importSettingsFile')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const text = await readMaybeCompressed(file);
    try {
      const payload = JSON.parse(text);
      importSettings(state, payload);
      render();
      showToast('Configuration imported');
    } catch (err) { showToast('Invalid configuration'); }
  });
}

async function readMaybeCompressed(file) {
  if (file.name.endsWith('.gz') || file.name.endsWith('.flashbundle')) {
    if (!('DecompressionStream' in window)) return file.text();
    const ds = new DecompressionStream('gzip');
    const stream = file.stream().pipeThrough(ds);
    const blob = await new Response(stream).blob();
    return blob.text();
  }
  return file.text();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js'));
}

render();
