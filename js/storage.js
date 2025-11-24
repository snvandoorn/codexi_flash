const STORAGE_KEY = 'codexi_flash_state_v1';

const defaultTrainingMode = {
  id: crypto.randomUUID(),
  name: 'Titles ↔ Descriptions',
  front: ['title'],
  back: ['description'],
  autoPlaySound: false,
  quizOptions: 4,
};

export function createDefaultState() {
  return {
    users: [
      {
        id: crypto.randomUUID(),
        name: 'Primary Learner',
        trainingModes: [defaultTrainingMode],
        stats: {},
      },
    ],
    decks: [],
    selectedUserId: null,
    settings: {
      memoryGrid: '4x3',
      memoryRevealSeconds: 3,
      quizOptions: 4,
      revealSeconds: 4,
    },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load state', err);
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save state', err);
  }
}

export function upsertUser(state, user) {
  const idx = state.users.findIndex((u) => u.id === user.id);
  if (idx >= 0) {
    state.users[idx] = user;
  } else {
    state.users.push(user);
  }
  saveState(state);
}

export function upsertDeck(state, deck) {
  const idx = state.decks.findIndex((d) => d.id === deck.id);
  if (idx >= 0) state.decks[idx] = deck;
  else state.decks.push(deck);
  saveState(state);
}

export function removeDeck(state, deckId) {
  state.decks = state.decks.filter((d) => d.id !== deckId);
  state.users.forEach((u) => {
    if (u.stats[deckId]) delete u.stats[deckId];
  });
  saveState(state);
}

export function updateStats(state, userId, deckId, delta) {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return;
  const stat = user.stats[deckId] || { hits: 0, misses: 0, totalTimeMs: 0, attempts: 0 };
  stat.hits += delta.hits || 0;
  stat.misses += delta.misses || 0;
  stat.totalTimeMs += delta.totalTimeMs || 0;
  stat.attempts += delta.attempts || 0;
  user.stats[deckId] = stat;
  saveState(state);
}

export function exportSettings(state) {
  const { users, settings } = state;
  return { users, settings };
}

export function importSettings(state, payload) {
  if (payload.users && Array.isArray(payload.users)) {
    state.users = payload.users;
    state.selectedUserId = payload.users[0]?.id || null;
  }
  if (payload.settings) state.settings = payload.settings;
  saveState(state);
}
