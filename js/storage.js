// ============================================================
// 11. Persistence & Stats
// ============================================================
const LS = {
  settings: 'sudoku_settings',
  game: 'sudoku_game',
  hashes: 'sudoku_hashes',
  stats: 'sudoku_stats',
  streak: 'sudoku_streak',
  daily: 'sudoku_daily',
  dailyState: 'sudoku_daily_state',
};

// Storage encryption key is fixed and independent of APP_VERSION. Bump
// STORAGE_SCHEMA (and add a migration below) when save shapes change, never
// APP_VERSION — displaying a new version must never make old saves unreadable.
const STORAGE_SCHEMA = 1;
const STORAGE_KEY_SEED = 'ascendoku-storage-v1';
const LEGACY_APP_VERSIONS = [
  '1.0.0', '1.0.1', '1.0.2', '1.1.0', '1.2.0', '1.3.0',
  '1.4.0', '1.5.0', '1.6.0', '1.7.0', '1.8.0', '1.9.0',
];

function _keyForVersion(ver) {
  return ver.split('').reduce((a, c) => a + c.charCodeAt(0), 17);
}
function _xorKey() {
  try { return _keyForVersion(STORAGE_KEY_SEED); } catch(e) { return 17; }
}
const _LEGACY_XOR_KEYS = LEGACY_APP_VERSIONS.map(_keyForVersion);

// Schema migrations. Keys are the target schema version. Each function
// receives decoded data + storage type and returns the updated object.
// Example for a future update:
//   2: (data, type) => { data.newField = data.newField ?? 0; return data; },
const STORAGE_MIGRATIONS = {};

function _migrateData(data, type) {
  let schema = data._schema || 0;
  if (schema > STORAGE_SCHEMA) return data; // newer data than this build expects
  while (schema < STORAGE_SCHEMA) {
    const next = schema + 1;
    const migrate = STORAGE_MIGRATIONS[next];
    if (typeof migrate === 'function') {
      const out = migrate(data, type);
      if (out && typeof out === 'object') data = out;
    }
    schema = next;
    data._schema = schema;
  }
  return data;
}

function encodeField(val) {
  if (val === undefined || val === null) return val;
  try {
    const json = JSON.stringify(val);
    const key = _xorKey();
    const buf = [];
    for (let i = 0; i < json.length; i++) {
      buf.push(json.charCodeAt(i) ^ (key + i) & 0xff);
    }
    return btoa(String.fromCharCode(...buf));
  } catch(e) { return val; }
}

function _decodeFieldWithKey(encoded, key) {
  const raw = atob(encoded);
  const buf = [];
  for (let i = 0; i < raw.length; i++) {
    buf.push(raw.charCodeAt(i) ^ (key + i) & 0xff);
  }
  return JSON.parse(String.fromCharCode(...buf));
}

function _decodeFieldInfo(encoded) {
  if (typeof encoded !== 'string') return { value: encoded, legacy: false };
  if (!/^[A-Za-z0-9+/=]+$/.test(encoded)) return { value: encoded, legacy: false };
  const keys = [_xorKey(), ..._LEGACY_XOR_KEYS];
  for (let i = 0; i < keys.length; i++) {
    try {
      return { value: _decodeFieldWithKey(encoded, keys[i]), legacy: i > 0 };
    } catch(e) {}
  }
  return { value: encoded, legacy: false };
}

function decodeField(encoded) {
  return _decodeFieldInfo(encoded).value;
}

function saveSettings() {
  log('[storage] saveSettings()');
  saveWithVault(LS.settings, state.settings, 'settings');
}
function loadSettings() {
  log('[storage] loadSettings()');
  const data = loadWithVault(LS.settings, 'settings', null);
  if (data) Object.assign(state.settings, data);
  else log('[storage] no settings found');
}

function clearGame() {
  log('[storage] clearGame()');
  if (state.difficulty && state.currentLevel && state.currentLevel > 1) {
    saveLevelProgress(state.difficulty, state.currentLevel);
  }
  if (state.timerInterval) { clearInterval(state.timerInterval); state.timerInterval = null; }
  state.timerRunning = false;
  state.timer = 0;
  state._timerAccum = 0; state._timerStartTs = 0;
  try { localStorage.removeItem(LS.game); localStorage.removeItem(LS.dailyState); } catch(e) { log('[storage] clearGame error', e); }
}

function saveGame() {
  log('[storage] saveGame()', { isDaily: state.isDaily, started: state.started, timer: state.timer });
  try {
    const data = {
      solution: encodeField(state.solution),
      givens: encodeField(state.givens),
      board: encodeField(state.board),
      notes: encodeField(state.notes.map(r => r.map(s => [...s]))),
      history: encodeField(state.history),
      historyIdx: state.historyIdx,
      timer: state.timer, mistakes: state.mistakes, hintsUsed: state.hintsUsed,
      hintsRemaining: state.hintsRemaining,
      difficulty: state.difficulty, gameOver: state.gameOver, won: state.won,
      started: state.started, selectedCell: state.selectedCell, isDaily: state.isDaily,
      isArchive: state.isArchive || false,
      size: state.size || 9,
      regions: encodeField(state.regions),
      irregular: !!state.irregular,
      isChallenge: state.isChallenge || false,
      challengeSeed: state.challengeSeed || null,
      challengeTarget: state.challengeTarget || null,
      _seed: state._seed || null,
      notesUsed: state.notesUsed, currentLevel: state.currentLevel,
      countdownMode: state.countdownMode, countdownTime: state.countdownTime,
      playMode: state.playMode || 'classic',
      secondChanceUsed: state.secondChanceUsed,
      _freeUndos: state._freeUndos || 0,
      _freeAuto: state._freeAuto || 0,
      _unlimitedHintsUntil: state._unlimitedHintsUntil || 0,
      _customOptions: state._customOptions || null,
      _customTier: state._customTier || null,
    };
    saveWithVault(LS.game, data, 'game');
    if (state.isDaily && !state.isArchive) saveDailyGame();
  } catch(e) { log('[storage] saveGame error', e); }
}

function loadGame() {
  log('[storage] loadGame()');
  try {
    const data = loadWithVault(LS.game, 'game', null);
    if (!data) { log('[storage] no saved game found'); return false; }
    state.solution = decodeField(data.solution);
    state.givens = decodeField(data.givens);
    state.board = decodeField(data.board);
    state.size = data.size || 9;
    if (data.regions) {
      state.regions = decodeField(data.regions);
      state.irregular = !!state.regions;
    } else if (data.irregular) {
      state.regions = decodeField(data.regions);
      state.irregular = true;
    } else {
      state.regions = null;
      state.irregular = false;
    }
    if (typeof syncGridConfig === 'function') syncGridConfig();
    if (typeof rebuildBoardForSize === 'function') rebuildBoardForSize();
    state.notes = decodeField(data.notes).map(r => r.map(s => new Set(s)));
    state.history = decodeField(data.history);
    state.historyIdx = data.historyIdx;
    state.timer = data.timer; state.mistakes = data.mistakes || 0;
    state.hintsUsed = data.hintsUsed || 0; state.hintsRemaining = (data.hintsRemaining ?? 3); state.difficulty = data.difficulty || 'easy';
    state.gameOver = data.gameOver || false; state.won = data.won || false;
    state.started = data.started || false; state.selectedCell = data.selectedCell || null;
    state.isDaily = data.isDaily || false; state.notesUsed = data.notesUsed || false;
    state.isArchive = data.isArchive || false;
    state.isChallenge = data.isChallenge || false;
    state.challengeSeed = data.challengeSeed || null;
    state.challengeTarget = data.challengeTarget || null;
    state._seed = data._seed || null;
    state.currentLevel = data.currentLevel || 1;
    state.countdownMode = data.countdownMode || false; state.countdownTime = data.countdownTime || 0;
    state.playMode = data.playMode || 'classic';
    state.zenMode = state.playMode === 'zen';
    state.hardcoreMode = state.playMode === 'hardcore';
    state.secondChanceUsed = data.secondChanceUsed || false;
    state._freeUndos = data._freeUndos || 0;
    state._freeAuto = data._freeAuto || 0;
    state._unlimitedHintsUntil = data._unlimitedHintsUntil || 0;
    state._customOptions = data._customOptions || null;
    state._customTier = data._customTier || null;
    state.gameMode = data.isChallenge ? 'challenge' : (data.isDaily ? 'daily' : 'normal');
    
    state.completed = { rows: new Set(), cols: new Set(), boxes: new Set() };
    state.completedAnimated = { rows: new Set(), cols: new Set(), boxes: new Set() };
    const sz = state.size || 9;
    for (let r = 0; r < sz; r++) {
      if (isHouseCompleted('row', r)) state.completed.rows.add(r);
    }
    for (let c = 0; c < sz; c++) {
      if (isHouseCompleted('col', c)) state.completed.cols.add(c);
    }
    for (let b = 0; b < boxCount(); b++) {
      if (isHouseCompleted('box', b)) state.completed.boxes.add(b);
    }
    
    log('[storage] game loaded', { difficulty: state.difficulty, timer: state.timer, mistakes: state.mistakes, won: state.won });
    return true;
  } catch(e) { log('[storage] loadGame error', e); return false; }
}

function saveDailyGame() {
  if (!state.isDaily) { log('[storage] saveDailyGame: not daily, skipping'); return; }
  log('[storage] saveDailyGame()');
  try {
    const data = {
      date: todayStr(),
      solution: encodeField(state.solution),
      givens: encodeField(state.givens),
      board: encodeField(state.board),
      notes: encodeField(state.notes.map(r => r.map(s => [...s]))),
      history: encodeField(state.history),
      historyIdx: state.historyIdx,
      timer: state.timer, mistakes: state.mistakes, hintsUsed: state.hintsUsed,
      difficulty: state.difficulty, gameOver: state.gameOver, won: state.won,
      started: state.started, selectedCell: state.selectedCell,
      notesUsed: state.notesUsed, currentLevel: state.currentLevel,
      size: state.size || 9,
      regions: encodeField(state.regions),
      irregular: !!state.irregular,
    };
    saveWithVault(LS.dailyState, data, 'dailyState');
  } catch(e) { log('[storage] saveDailyGame error', e); }
}
function loadDailyGame() {
  log('[storage] loadDailyGame()');
  try {
    const data = loadWithVault(LS.dailyState, 'dailyState', null);
    if (!data) { log('[storage] no daily game found'); return false; }
    if (data.date !== todayStr()) { log('[storage] daily game is from a different date', { saved: data.date, today: todayStr() }); return false; }
    state.solution = decodeField(data.solution);
    state.givens = decodeField(data.givens);
    state.board = decodeField(data.board);
    state.size = data.size || 9;
    if (data.regions) {
      state.regions = decodeField(data.regions);
      state.irregular = !!state.regions;
    } else if (data.irregular) {
      state.regions = decodeField(data.regions);
      state.irregular = true;
    } else {
      state.regions = null;
      state.irregular = false;
    }
    if (typeof syncGridConfig === 'function') syncGridConfig();
    if (typeof rebuildBoardForSize === 'function') rebuildBoardForSize();
    state.notes = decodeField(data.notes).map(r => r.map(s => new Set(s)));
    state.history = decodeField(data.history);
    state.historyIdx = data.historyIdx;
    state.timer = data.timer; state.mistakes = data.mistakes || 0;
    state.hintsUsed = data.hintsUsed || 0; state.difficulty = data.difficulty || 'medium';
    state.gameOver = data.gameOver || false; state.won = data.won || false;
    state.started = data.started || false; state.selectedCell = data.selectedCell || null;
    state.notesUsed = data.notesUsed || false; state.currentLevel = data.currentLevel || 1;
    state._freeUndos = data._freeUndos || 0;
    state._freeAuto = data._freeAuto || 0;
    state._unlimitedHintsUntil = data._unlimitedHintsUntil || 0;
    state.isDaily = true; state.gameMode = 'daily';
    
    state.completed = { rows: new Set(), cols: new Set(), boxes: new Set() };
    state.completedAnimated = { rows: new Set(), cols: new Set(), boxes: new Set() };
    const sz = state.size || 9;
    for (let r = 0; r < sz; r++) {
      if (isHouseCompleted('row', r)) state.completed.rows.add(r);
    }
    for (let c = 0; c < sz; c++) {
      if (isHouseCompleted('col', c)) state.completed.cols.add(c);
    }
    for (let b = 0; b < boxCount(); b++) {
      if (isHouseCompleted('box', b)) state.completed.boxes.add(b);
    }
    
    log('[storage] daily game loaded', { timer: state.timer, mistakes: state.mistakes });
    return true;
  } catch(e) { log('[storage] loadDailyGame error', e); return false; }
}

function saveHash(h) {
  log('[storage] saveHash()', { h });
  try {
    const raw = localStorage.getItem(LS.hashes);
    let hashes = raw ? decodeField(raw) : [];
    if (!Array.isArray(hashes)) hashes = [];
    hashes.push(h);
    if (hashes.length > 100) hashes = hashes.slice(-100);
    localStorage.setItem(LS.hashes, encodeField(hashes));
  } catch(e) { log('[storage] saveHash error', e); }
}
function loadHashes() {
  log('[storage] loadHashes()');
  try {
    const raw = localStorage.getItem(LS.hashes);
    if (raw) {
      const h = decodeField(raw);
      if (Array.isArray(h)) { log('[storage] hashes loaded', { count: h.length }); return h; }
    }
  } catch(e) { log('[storage] loadHashes error', e); }
  return [];
}

const ACHIEVEMENTS = [
  { id: 'firstWin',        name: 'First Win',        desc: 'Complete your first puzzle',                      icon: 'ico-trophy',    cat: 'progress' },
  { id: 'warmUp',          name: 'Warm Up',           desc: 'Solve 10 puzzles',                               icon: 'ico-trophy',    cat: 'progress' },
  { id: 'middleGame',      name: 'Middle Game',       desc: 'Solve 25 puzzles',                               icon: 'ico-target',   cat: 'progress' },
  { id: 'dedicated',       name: 'Dedicated',         desc: 'Solve 50 puzzles',                               icon: 'ico-target',   cat: 'progress' },
  { id: 'marathon',        name: 'Marathon',           desc: 'Solve 100 puzzles',                              icon: 'ico-crown',    cat: 'progress' },
  { id: 'grandMaster',     name: 'Grand Master',       desc: 'Solve 250 puzzles',                              icon: 'ico-crown',    cat: 'progress' },
  { id: 'lightSpeed',      name: 'Light Speed',        desc: 'Solve Easy in under 2 minutes',                  icon: 'ico-bolt',     cat: 'speed' },
  { id: 'speedster',       name: 'Speedster',          desc: 'Solve Medium in under 4 minutes',                icon: 'ico-bolt',     cat: 'speed' },
  { id: 'speedDemon',      name: 'Speed Demon',        desc: 'Solve Hard in under 5 minutes',                  icon: 'ico-bolt',     cat: 'speed' },
  { id: 'quickWin',        name: 'Quick Win',          desc: 'Solve any puzzle in under 90 seconds',           icon: 'ico-zap',      cat: 'speed' },
  { id: 'flawless',        name: 'Flawless',           desc: 'Complete a puzzle with 0 mistakes',              icon: 'ico-star',     cat: 'flawless' },
  { id: 'perfectionist',   name: 'Perfectionist',      desc: 'Complete 5 flawless puzzles',                    icon: 'ico-star',     cat: 'flawless' },
  { id: 'immaculate',      name: 'Immaculate',         desc: 'Complete 25 flawless puzzles',                   icon: 'ico-star',     cat: 'flawless' },
  { id: 'noHints',         name: 'Pure Logic',         desc: 'Solve a puzzle without using hints',             icon: 'ico-lightbulb', cat: 'nohints' },
  { id: 'hintHater',       name: 'Hint Hater',         desc: 'Solve 10 puzzles without hints',                 icon: 'ico-lightbulb', cat: 'nohints' },
  { id: 'pureLogic',       name: 'Pure Mind',          desc: 'Solve 50 puzzles without hints',                 icon: 'ico-brain',    cat: 'nohints' },
  { id: 'comeback',        name: 'Comeback',           desc: 'Complete a puzzle with 3+ mistakes',             icon: 'ico-shield',   cat: 'comeback' },
  { id: 'neverGiveUp',     name: 'Never Give Up',      desc: 'Complete a puzzle with 5+ mistakes',             icon: 'ico-shield',   cat: 'comeback' },
  { id: 'streakStarter',   name: 'Streak Starter',     desc: 'Reach a 3-day streak',                          icon: 'ico-fire',     cat: 'streak' },
  { id: 'streakMaster',    name: 'Streak Master',      desc: 'Reach a 7-day streak',                          icon: 'ico-fire',     cat: 'streak' },
  { id: 'streakLegend',    name: 'Streak Legend',      desc: 'Reach a 30-day streak',                         icon: 'ico-fire',     cat: 'streak' },
  { id: 'impossibleWin',   name: 'Brave Soul',         desc: 'Complete an Impossible puzzle',                  icon: 'ico-diamond',  cat: 'impossible' },
  { id: 'braveHeart',      name: 'Brave Heart',        desc: 'Complete 10 Impossible puzzles',                 icon: 'ico-diamond',  cat: 'impossible' },
  { id: 'allDifficulties', name: 'All-Rounder',        desc: 'Complete at least 1 puzzle of each difficulty',  icon: 'ico-target',   cat: 'progress' },
  { id: 'noteTaker',       name: 'Note Taker',         desc: 'Complete a puzzle using notes mode',             icon: 'ico-pencil',   cat: 'misc' },
  { id: 'dailyPlayer',     name: 'Daily Player',       desc: 'Complete 7 daily challenges',                    icon: 'ico-calendar', cat: 'daily' },
  { id: 'dailyDevotee',    name: 'Daily Devotee',      desc: 'Complete 30 daily challenges',                   icon: 'ico-calendar', cat: 'daily' },
  { id: 'collector',       name: 'Collector',          desc: 'Unlock 10 achievements',                        icon: 'ico-award',    cat: 'misc' },
  { id: 'twoGames', name: 'Getting Started', desc: 'Solve 2 puzzles', icon: 'ico-trophy', cat: 'progress' },
  { id: 'fiveGames', name: 'Puzzle Fan', desc: 'Solve 5 puzzles', icon: 'ico-trophy', cat: 'progress' },
  { id: 'fifteenGames', name: 'Fifteen Club', desc: 'Solve 15 puzzles', icon: 'ico-trophy', cat: 'progress' },
  { id: 'twentyGames', name: 'Score 20', desc: 'Solve 20 puzzles', icon: 'ico-trophy', cat: 'progress' },
  { id: 'thirtyGames', name: 'Thirty Club', desc: 'Solve 30 puzzles', icon: 'ico-trophy', cat: 'progress' },
  { id: 'fortyGames', name: 'Forty Club', desc: 'Solve 40 puzzles', icon: 'ico-trophy', cat: 'progress' },
  { id: 'sixtyGames', name: 'Sixty Club', desc: 'Solve 60 puzzles', icon: 'ico-target', cat: 'progress' },
  { id: 'seventyFiveGames', name: 'Seventy Five', desc: 'Solve 75 puzzles', icon: 'ico-target', cat: 'progress' },
  { id: 'oneTwentyFive', name: '125 and Counting', desc: 'Solve 125 puzzles', icon: 'ico-target', cat: 'progress' },
  { id: 'oneFifty', name: '150 Club', desc: 'Solve 150 puzzles', icon: 'ico-crown', cat: 'progress' },
  { id: 'oneSeventyFive', name: '175 Club', desc: 'Solve 175 puzzles', icon: 'ico-crown', cat: 'progress' },
  { id: 'twoHundred', name: 'Bicentennial', desc: 'Solve 200 puzzles', icon: 'ico-crown', cat: 'progress' },
  { id: 'threeHundred', name: 'Triple Century', desc: 'Solve 300 puzzles', icon: 'ico-crown', cat: 'progress' },
  { id: 'fourHundred', name: 'Quad Century', desc: 'Solve 400 puzzles', icon: 'ico-crown', cat: 'progress' },
  { id: 'fiveHundred', name: 'Half Millennium', desc: 'Solve 500 puzzles', icon: 'ico-crown', cat: 'progress' },
  { id: 'sevenFifty', name: 'Seven Fifty', desc: 'Solve 750 puzzles', icon: 'ico-crown', cat: 'progress' },
  { id: 'easyOneMin', name: 'Easy Breeze', desc: 'Solve Easy in under 1 minute', icon: 'ico-bolt', cat: 'speed' },
  { id: 'easyThreeMin', name: 'Easy Stroll', desc: 'Solve Easy in under 3 minutes', icon: 'ico-bolt', cat: 'speed' },
  { id: 'easyFiveMin', name: 'Easy Cruise', desc: 'Solve Easy in under 5 minutes', icon: 'ico-bolt', cat: 'speed' },
  { id: 'mediumTwoMin', name: 'Medium Rare', desc: 'Solve Medium in under 2 minutes', icon: 'ico-bolt', cat: 'speed' },
  { id: 'mediumThreeMin', name: 'Medium Well', desc: 'Solve Medium in under 3 minutes', icon: 'ico-bolt', cat: 'speed' },
  { id: 'mediumFiveMin', name: 'Medium Speed', desc: 'Solve Medium in under 5 minutes', icon: 'ico-bolt', cat: 'speed' },
  { id: 'mediumEightMin', name: 'Medium Pace', desc: 'Solve Medium in under 8 minutes', icon: 'ico-bolt', cat: 'speed' },
  { id: 'hardTwoMin', name: 'Hard Boiled', desc: 'Solve Hard in under 2 minutes', icon: 'ico-zap', cat: 'speed' },
  { id: 'hardFourMin', name: 'Hard Charger', desc: 'Solve Hard in under 4 minutes', icon: 'ico-zap', cat: 'speed' },
  { id: 'hardEightMin', name: 'Hard Push', desc: 'Solve Hard in under 8 minutes', icon: 'ico-zap', cat: 'speed' },
  { id: 'hardTenMin', name: 'Hard Grind', desc: 'Solve Hard in under 10 minutes', icon: 'ico-zap', cat: 'speed' },
  { id: 'impossibleFiveMin', name: 'Impossible Rush', desc: 'Solve Impossible in under 5 minutes', icon: 'ico-diamond', cat: 'speed' },
  { id: 'impossibleTenMin', name: 'Impossible Pace', desc: 'Solve Impossible in under 10 minutes', icon: 'ico-diamond', cat: 'speed' },
  { id: 'impossibleFifteenMin', name: 'Impossible Grind', desc: 'Solve Impossible in under 15 minutes', icon: 'ico-diamond', cat: 'speed' },
  { id: 'impossibleTwentyMin', name: 'Impossible Marathon', desc: 'Solve Impossible in under 20 minutes', icon: 'ico-diamond', cat: 'speed' },
  { id: 'blitzWin', name: 'Blitz', desc: 'Solve any puzzle in under 30 seconds', icon: 'ico-zap', cat: 'speed' },
  { id: 'twoFlawless', name: 'Double Perfect', desc: 'Complete 2 flawless puzzles', icon: 'ico-star', cat: 'flawless' },
  { id: 'threeFlawless', name: 'Hat Trick', desc: 'Complete 3 flawless puzzles', icon: 'ico-star', cat: 'flawless' },
  { id: 'tenFlawless', name: 'Perfect Ten', desc: 'Complete 10 flawless puzzles', icon: 'ico-star', cat: 'flawless' },
  { id: 'twentyFlawless', name: 'Perfect Score', desc: 'Complete 20 flawless puzzles', icon: 'ico-star', cat: 'flawless' },
  { id: 'thirtyFlawless', name: 'Flawless Thirty', desc: 'Complete 30 flawless puzzles', icon: 'ico-star', cat: 'flawless' },
  { id: 'fiftyFlawless', name: 'Golden Perfection', desc: 'Complete 50 flawless puzzles', icon: 'ico-star', cat: 'flawless' },
  { id: 'seventyFiveFlawless', name: 'Platinum Perfection', desc: 'Complete 75 flawless puzzles', icon: 'ico-star', cat: 'flawless' },
  { id: 'hundredFlawless', name: 'Diamond Perfection', desc: 'Complete 100 flawless puzzles', icon: 'ico-star', cat: 'flawless' },
  { id: 'threeNoHints', name: 'Pure Thoughts', desc: 'Solve 3 puzzles without hints', icon: 'ico-lightbulb', cat: 'nohints' },
  { id: 'fiveNoHints', name: 'Pure Streak', desc: 'Solve 5 puzzles without hints', icon: 'ico-lightbulb', cat: 'nohints' },
  { id: 'fifteenNoHints', name: 'Pure Focus', desc: 'Solve 15 puzzles without hints', icon: 'ico-lightbulb', cat: 'nohints' },
  { id: 'twentyNoHints', name: 'Pure Dedication', desc: 'Solve 20 puzzles without hints', icon: 'ico-brain', cat: 'nohints' },
  { id: 'thirtyNoHints', name: 'Pure Thirty', desc: 'Solve 30 puzzles without hints', icon: 'ico-brain', cat: 'nohints' },
  { id: 'fortyNoHints', name: 'Pure Forty', desc: 'Solve 40 puzzles without hints', icon: 'ico-brain', cat: 'nohints' },
  { id: 'seventyFiveNoHints', name: 'Pure Soul', desc: 'Solve 75 puzzles without hints', icon: 'ico-brain', cat: 'nohints' },
  { id: 'hundredNoHints', name: 'Pure Legend', desc: 'Solve 100 puzzles without hints', icon: 'ico-brain', cat: 'nohints' },
  { id: 'twoMistakes', name: 'Almost Perfect', desc: 'Complete a puzzle with exactly 2 mistakes', icon: 'ico-shield', cat: 'comeback' },
  { id: 'fourMistakes', name: 'Persistent', desc: 'Complete a puzzle with exactly 4 mistakes', icon: 'ico-shield', cat: 'comeback' },
  { id: 'sixMistakes', name: 'Never Say Die', desc: 'Complete a puzzle with 6+ mistakes', icon: 'ico-shield', cat: 'comeback' },
  { id: 'crutchUser', name: 'Help Seeker', desc: 'Complete a puzzle using 3+ hints', icon: 'ico-lightbulb', cat: 'comeback' },
  { id: 'streakTwo', name: 'Double Streak', desc: 'Reach a 2-day streak', icon: 'ico-fire', cat: 'streak' },
  { id: 'streakFive', name: 'Streak Five', desc: 'Reach a 5-day streak', icon: 'ico-fire', cat: 'streak' },
  { id: 'streakTen', name: 'Streak Ten', desc: 'Reach a 10-day streak', icon: 'ico-fire', cat: 'streak' },
  { id: 'streakTwoWeeks', name: 'Two Week Streak', desc: 'Reach a 14-day streak', icon: 'ico-fire', cat: 'streak' },
  { id: 'streakThreeWeeks', name: 'Three Week Streak', desc: 'Reach a 21-day streak', icon: 'ico-fire', cat: 'streak' },
  { id: 'streakFifty', name: 'Streak Fifty', desc: 'Reach a 50-day streak', icon: 'ico-fire', cat: 'streak' },
  { id: 'streakHundred', name: 'Century Streak', desc: 'Reach a 100-day streak', icon: 'ico-fire', cat: 'streak' },
  { id: 'yearStreak', name: 'Year-Long Warrior', desc: 'Maintain a streak for 1 full year', icon: 'ico-fire', cat: 'streak' },
  { id: 'threeImpossible', name: 'Brave Trio', desc: 'Complete 3 Impossible puzzles', icon: 'ico-diamond', cat: 'impossible' },
  { id: 'fiveImpossible', name: 'Brave Five', desc: 'Complete 5 Impossible puzzles', icon: 'ico-diamond', cat: 'impossible' },
  { id: 'twentyFiveImpossible', name: 'Brave Twenty Five', desc: 'Complete 25 Impossible puzzles', icon: 'ico-diamond', cat: 'impossible' },
  { id: 'fiftyImpossible', name: 'Brave Fifty', desc: 'Complete 50 Impossible puzzles', icon: 'ico-diamond', cat: 'impossible' },
  { id: 'hundredImpossible', name: 'Brave Hundred', desc: 'Complete 100 Impossible puzzles', icon: 'ico-diamond', cat: 'impossible' },
  { id: 'firstDaily', name: 'First Daily', desc: 'Complete your first daily challenge', icon: 'ico-calendar', cat: 'daily' },
  { id: 'threeDaily', name: 'Daily Trio', desc: 'Complete 3 daily challenges', icon: 'ico-calendar', cat: 'daily' },
  { id: 'tenDaily', name: 'Daily Ten', desc: 'Complete 10 daily challenges', icon: 'ico-calendar', cat: 'daily' },
  { id: 'twentyDaily', name: 'Daily Twenty', desc: 'Complete 20 daily challenges', icon: 'ico-calendar', cat: 'daily' },
  { id: 'fiftyDaily', name: 'Daily Fifty', desc: 'Complete 50 daily challenges', icon: 'ico-calendar', cat: 'daily' },
  { id: 'hundredDaily', name: 'Daily Century', desc: 'Complete 100 daily challenges', icon: 'ico-calendar', cat: 'daily' },
  { id: 'xp1000', name: 'Thousand XP', desc: 'Earn 1,000 total XP', icon: 'ico-trophy', cat: 'misc' },
  { id: 'xp5000', name: 'Five Thousand XP', desc: 'Earn 5,000 total XP', icon: 'ico-trophy', cat: 'misc' },
  { id: 'xp10000', name: 'Ten Thousand XP', desc: 'Earn 10,000 total XP', icon: 'ico-crown', cat: 'misc' },
  { id: 'xp25000', name: 'Twenty Five K XP', desc: 'Earn 25,000 total XP', icon: 'ico-crown', cat: 'misc' },
  { id: 'xp50000', name: 'Fifty K XP', desc: 'Earn 50,000 total XP', icon: 'ico-crown', cat: 'misc' },
  { id: 'xp100000', name: 'Century XP', desc: 'Earn 100,000 total XP', icon: 'ico-crown', cat: 'misc' },
  { id: 'time30m', name: 'Thirty Minutes', desc: 'Play for 30 minutes total', icon: 'ico-clock', cat: 'misc' },
  { id: 'time1h', name: 'One Hour', desc: 'Play for 1 hour total', icon: 'ico-clock', cat: 'misc' },
  { id: 'time10h', name: 'Ten Hours', desc: 'Play for 10 hours total', icon: 'ico-clock', cat: 'misc' },
  { id: 'time50h', name: 'Fifty Hours', desc: 'Play for 50 hours total', icon: 'ico-clock', cat: 'misc' },
  { id: 'time100h', name: 'Hundred Hours', desc: 'Play for 100 hours total', icon: 'ico-clock', cat: 'misc' },
  { id: 'mistakes50', name: 'Fifty Mistakes', desc: 'Make 50 total mistakes', icon: 'ico-x', cat: 'misc' },
  { id: 'mistakes100', name: 'Hundred Mistakes', desc: 'Make 100 total mistakes', icon: 'ico-x', cat: 'misc' },
  { id: 'mistakes500', name: 'Five Hundred Mistakes', desc: 'Make 500 total mistakes', icon: 'ico-x', cat: 'misc' },
  { id: 'mistakes1000', name: 'Thousand Mistakes', desc: 'Make 1,000 total mistakes', icon: 'ico-x', cat: 'misc' },
  { id: 'mistakes5000', name: 'Five Thousand Mistakes', desc: 'Make 5,000 total mistakes', icon: 'ico-x', cat: 'misc' },
  { id: 'notes100', name: 'Note Taker I', desc: 'Place 100 notes', icon: 'ico-pencil', cat: 'misc' },
  { id: 'notes500', name: 'Note Taker II', desc: 'Place 500 notes', icon: 'ico-pencil', cat: 'misc' },
  { id: 'notes1000', name: 'Note Taker III', desc: 'Place 1,000 notes', icon: 'ico-pencil', cat: 'misc' },
  { id: 'notes5000', name: 'Note Taker IV', desc: 'Place 5,000 notes', icon: 'ico-pencil', cat: 'misc' },
  { id: 'firstHint', name: 'First Hint', desc: 'Use your first hint ever', icon: 'ico-lightbulb', cat: 'misc' },
  { id: 'tenHints', name: 'Ten Hints', desc: 'Use 10 hints total', icon: 'ico-lightbulb', cat: 'misc' },
  { id: 'fiftyHints', name: 'Fifty Hints', desc: 'Use 50 hints total', icon: 'ico-lightbulb', cat: 'misc' },
  { id: 'hundredHints', name: 'Hundred Hints', desc: 'Use 100 hints total', icon: 'ico-lightbulb', cat: 'misc' },
  { id: 'fiveHundredHints', name: 'Hint Master', desc: 'Use 500 hints total', icon: 'ico-lightbulb', cat: 'misc' },
  { id: 'undo100', name: 'Undo Artist', desc: 'Undo 100 moves', icon: 'ico-undo', cat: 'misc' },
  { id: 'undo500', name: 'Undo Expert', desc: 'Undo 500 moves', icon: 'ico-undo', cat: 'misc' },
  { id: 'undo1000', name: 'Undo Master', desc: 'Undo 1,000 moves', icon: 'ico-undo', cat: 'misc' },
  { id: 'noAutoCandidates', name: 'Pure Skill', desc: 'Solve a puzzle without auto-candidates', icon: 'ico-brain', cat: 'misc' },
  { id: 'noNotesMode', name: 'Memory Master', desc: 'Solve a puzzle without using notes', icon: 'ico-brain', cat: 'misc' },
  { id: 'legendary', name: 'Legendary', desc: 'Solve 1,000 puzzles', icon: 'ico-crown', cat: 'progress' },
  { id: 'speedOfLight', name: 'Speed of Light', desc: 'Solve Impossible in under 60 seconds', icon: 'ico-zap', cat: 'speed' },
  { id: 'jackpot', name: 'Jackpot', desc: 'Score 80 XP in a single game', icon: 'ico-star', cat: 'misc' },
  { id: 'task_fighter', name: 'Task Fighter', desc: 'Complete 1 daily task', icon: 'ico-target', cat: 'daily' },
  { id: 'task_grinder', name: 'Task Grinder', desc: 'Complete 30 daily tasks', icon: 'ico-target', cat: 'daily' },
  { id: 'task_master', name: 'Task Master', desc: 'Complete all 3 daily tasks in one day', icon: 'ico-crown', cat: 'daily' },
];

const ACHIEVE_CATEGORIES = [
  { id: 'all',       name: 'All',         icon: 'ico-award' },
  { id: 'progress',  name: 'Progress',    icon: 'ico-trophy' },
  { id: 'speed',     name: 'Speed',       icon: 'ico-bolt' },
  { id: 'flawless',  name: 'Flawless',    icon: 'ico-star' },
  { id: 'nohints',   name: 'No Hints',    icon: 'ico-lightbulb' },
  { id: 'comeback',  name: 'Comeback',    icon: 'ico-shield' },
  { id: 'streak',    name: 'Streak',      icon: 'ico-fire' },
  { id: 'impossible', name: 'Impossible', icon: 'ico-diamond' },
  { id: 'daily',     name: 'Daily',       icon: 'ico-calendar' },
  { id: 'misc',      name: 'Misc',        icon: 'ico-award' },
];

function checkAchievements(difficulty, mistakes, hintsUsed, notesUsed, score, autoCandidates) {
  log('[storage] checkAchievements()', { difficulty, mistakes, hintsUsed, notesUsed, score, autoCandidates });
  const earned = stats.achievements || [];
  const newOnes = [];
  const total = stats.totalGames || 0;
  const flawlessCount = stats.flawlessCount || 0;
  const puzzlesNoHints = stats.puzzlesNoHints || 0;
  const dailyDone = stats.dailyChallengesDone || 0;

  if (!earned.includes('firstWin') && total >= 1) newOnes.push('firstWin');
  if (!earned.includes('warmUp') && total >= 10) newOnes.push('warmUp');
  if (!earned.includes('middleGame') && total >= 25) newOnes.push('middleGame');
  if (!earned.includes('dedicated') && total >= 50) newOnes.push('dedicated');
  if (!earned.includes('marathon') && total >= 100) newOnes.push('marathon');
  if (!earned.includes('grandMaster') && total >= 250) newOnes.push('grandMaster');

  if (!earned.includes('lightSpeed') && difficulty === 'easy' && state.timer < 120) newOnes.push('lightSpeed');
  if (!earned.includes('speedster') && difficulty === 'medium' && state.timer < 240) newOnes.push('speedster');
  if (!earned.includes('speedDemon') && difficulty === 'hard' && state.timer < 300) newOnes.push('speedDemon');
  if (!earned.includes('quickWin') && state.timer < 90) newOnes.push('quickWin');

  if (!earned.includes('flawless') && mistakes === 0) newOnes.push('flawless');
  if (!earned.includes('perfectionist') && flawlessCount >= 5) newOnes.push('perfectionist');
  if (!earned.includes('immaculate') && flawlessCount >= 25) newOnes.push('immaculate');

  if (!earned.includes('noHints') && hintsUsed === 0) newOnes.push('noHints');
  if (!earned.includes('hintHater') && puzzlesNoHints >= 10) newOnes.push('hintHater');
  if (!earned.includes('pureLogic') && puzzlesNoHints >= 50) newOnes.push('pureLogic');

  if (!earned.includes('comeback') && mistakes >= 3) newOnes.push('comeback');
  if (!earned.includes('neverGiveUp') && mistakes >= 5) newOnes.push('neverGiveUp');

  if (!earned.includes('streakStarter') && (streak.count || 0) >= 3) newOnes.push('streakStarter');
  if (!earned.includes('streakMaster') && (streak.count || 0) >= 7) newOnes.push('streakMaster');
  if (!earned.includes('streakLegend') && (streak.count || 0) >= 30) newOnes.push('streakLegend');

  if (!earned.includes('impossibleWin') && difficulty === 'impossible') newOnes.push('impossibleWin');
  if (!earned.includes('braveHeart') && (stats.gamesByDifficulty.impossible || 0) >= 10) newOnes.push('braveHeart');

  if (!earned.includes('allDifficulties') &&
      (stats.gamesByDifficulty.easy || 0) > 0 &&
      (stats.gamesByDifficulty.medium || 0) > 0 &&
      (stats.gamesByDifficulty.hard || 0) > 0 &&
      (stats.gamesByDifficulty.impossible || 0) > 0) newOnes.push('allDifficulties');

  if (!earned.includes('noteTaker') && notesUsed) newOnes.push('noteTaker');

  if (!earned.includes('dailyPlayer') && dailyDone >= 7) newOnes.push('dailyPlayer');
  if (!earned.includes('dailyDevotee') && dailyDone >= 30) newOnes.push('dailyDevotee');

  if (!earned.includes('collector') && (earned.length + newOnes.length) >= 10) newOnes.push('collector');

  if (!earned.includes('twoGames') && total >= 2) newOnes.push('twoGames');
  if (!earned.includes('fiveGames') && total >= 5) newOnes.push('fiveGames');
  if (!earned.includes('fifteenGames') && total >= 15) newOnes.push('fifteenGames');
  if (!earned.includes('twentyGames') && total >= 20) newOnes.push('twentyGames');
  if (!earned.includes('thirtyGames') && total >= 30) newOnes.push('thirtyGames');
  if (!earned.includes('fortyGames') && total >= 40) newOnes.push('fortyGames');
  if (!earned.includes('sixtyGames') && total >= 60) newOnes.push('sixtyGames');
  if (!earned.includes('seventyFiveGames') && total >= 75) newOnes.push('seventyFiveGames');
  if (!earned.includes('oneTwentyFive') && total >= 125) newOnes.push('oneTwentyFive');
  if (!earned.includes('oneFifty') && total >= 150) newOnes.push('oneFifty');
  if (!earned.includes('oneSeventyFive') && total >= 175) newOnes.push('oneSeventyFive');
  if (!earned.includes('twoHundred') && total >= 200) newOnes.push('twoHundred');
  if (!earned.includes('threeHundred') && total >= 300) newOnes.push('threeHundred');
  if (!earned.includes('fourHundred') && total >= 400) newOnes.push('fourHundred');
  if (!earned.includes('fiveHundred') && total >= 500) newOnes.push('fiveHundred');
  if (!earned.includes('sevenFifty') && total >= 750) newOnes.push('sevenFifty');

  if (!earned.includes('easyOneMin') && difficulty === 'easy' && state.timer < 60) newOnes.push('easyOneMin');
  if (!earned.includes('easyThreeMin') && difficulty === 'easy' && state.timer < 180) newOnes.push('easyThreeMin');
  if (!earned.includes('easyFiveMin') && difficulty === 'easy' && state.timer < 300) newOnes.push('easyFiveMin');
  if (!earned.includes('mediumTwoMin') && difficulty === 'medium' && state.timer < 120) newOnes.push('mediumTwoMin');
  if (!earned.includes('mediumThreeMin') && difficulty === 'medium' && state.timer < 180) newOnes.push('mediumThreeMin');
  if (!earned.includes('mediumFiveMin') && difficulty === 'medium' && state.timer < 300) newOnes.push('mediumFiveMin');
  if (!earned.includes('mediumEightMin') && difficulty === 'medium' && state.timer < 480) newOnes.push('mediumEightMin');
  if (!earned.includes('hardTwoMin') && difficulty === 'hard' && state.timer < 120) newOnes.push('hardTwoMin');
  if (!earned.includes('hardFourMin') && difficulty === 'hard' && state.timer < 240) newOnes.push('hardFourMin');
  if (!earned.includes('hardEightMin') && difficulty === 'hard' && state.timer < 480) newOnes.push('hardEightMin');
  if (!earned.includes('hardTenMin') && difficulty === 'hard' && state.timer < 600) newOnes.push('hardTenMin');
  if (!earned.includes('impossibleFiveMin') && difficulty === 'impossible' && state.timer < 300) newOnes.push('impossibleFiveMin');
  if (!earned.includes('impossibleTenMin') && difficulty === 'impossible' && state.timer < 600) newOnes.push('impossibleTenMin');
  if (!earned.includes('impossibleFifteenMin') && difficulty === 'impossible' && state.timer < 900) newOnes.push('impossibleFifteenMin');
  if (!earned.includes('impossibleTwentyMin') && difficulty === 'impossible' && state.timer < 1200) newOnes.push('impossibleTwentyMin');
  if (!earned.includes('blitzWin') && state.timer < 30) newOnes.push('blitzWin');

  if (!earned.includes('twoFlawless') && flawlessCount >= 2) newOnes.push('twoFlawless');
  if (!earned.includes('threeFlawless') && flawlessCount >= 3) newOnes.push('threeFlawless');
  if (!earned.includes('tenFlawless') && flawlessCount >= 10) newOnes.push('tenFlawless');
  if (!earned.includes('twentyFlawless') && flawlessCount >= 20) newOnes.push('twentyFlawless');
  if (!earned.includes('thirtyFlawless') && flawlessCount >= 30) newOnes.push('thirtyFlawless');
  if (!earned.includes('fiftyFlawless') && flawlessCount >= 50) newOnes.push('fiftyFlawless');
  if (!earned.includes('seventyFiveFlawless') && flawlessCount >= 75) newOnes.push('seventyFiveFlawless');
  if (!earned.includes('hundredFlawless') && flawlessCount >= 100) newOnes.push('hundredFlawless');

  if (!earned.includes('threeNoHints') && puzzlesNoHints >= 3) newOnes.push('threeNoHints');
  if (!earned.includes('fiveNoHints') && puzzlesNoHints >= 5) newOnes.push('fiveNoHints');
  if (!earned.includes('fifteenNoHints') && puzzlesNoHints >= 15) newOnes.push('fifteenNoHints');
  if (!earned.includes('twentyNoHints') && puzzlesNoHints >= 20) newOnes.push('twentyNoHints');
  if (!earned.includes('thirtyNoHints') && puzzlesNoHints >= 30) newOnes.push('thirtyNoHints');
  if (!earned.includes('fortyNoHints') && puzzlesNoHints >= 40) newOnes.push('fortyNoHints');
  if (!earned.includes('seventyFiveNoHints') && puzzlesNoHints >= 75) newOnes.push('seventyFiveNoHints');
  if (!earned.includes('hundredNoHints') && puzzlesNoHints >= 100) newOnes.push('hundredNoHints');

  if (!earned.includes('twoMistakes') && mistakes === 2) newOnes.push('twoMistakes');
  if (!earned.includes('fourMistakes') && mistakes === 4) newOnes.push('fourMistakes');
  if (!earned.includes('sixMistakes') && mistakes >= 6) newOnes.push('sixMistakes');
  if (!earned.includes('crutchUser') && hintsUsed >= 3) newOnes.push('crutchUser');

  if (!earned.includes('streakTwo') && (streak.count || 0) >= 2) newOnes.push('streakTwo');
  if (!earned.includes('streakFive') && (streak.count || 0) >= 5) newOnes.push('streakFive');
  if (!earned.includes('streakTen') && (streak.count || 0) >= 10) newOnes.push('streakTen');
  if (!earned.includes('streakTwoWeeks') && (streak.count || 0) >= 14) newOnes.push('streakTwoWeeks');
  if (!earned.includes('streakThreeWeeks') && (streak.count || 0) >= 21) newOnes.push('streakThreeWeeks');
  if (!earned.includes('streakFifty') && (streak.count || 0) >= 50) newOnes.push('streakFifty');
  if (!earned.includes('streakHundred') && (streak.count || 0) >= 100) newOnes.push('streakHundred');
  if (!earned.includes('yearStreak') && (streak.count || 0) >= 365) newOnes.push('yearStreak');

  if (!earned.includes('threeImpossible') && (stats.gamesByDifficulty.impossible || 0) >= 3) newOnes.push('threeImpossible');
  if (!earned.includes('fiveImpossible') && (stats.gamesByDifficulty.impossible || 0) >= 5) newOnes.push('fiveImpossible');
  if (!earned.includes('twentyFiveImpossible') && (stats.gamesByDifficulty.impossible || 0) >= 25) newOnes.push('twentyFiveImpossible');
  if (!earned.includes('fiftyImpossible') && (stats.gamesByDifficulty.impossible || 0) >= 50) newOnes.push('fiftyImpossible');
  if (!earned.includes('hundredImpossible') && (stats.gamesByDifficulty.impossible || 0) >= 100) newOnes.push('hundredImpossible');

  if (!earned.includes('firstDaily') && dailyDone >= 1) newOnes.push('firstDaily');
  if (!earned.includes('threeDaily') && dailyDone >= 3) newOnes.push('threeDaily');
  if (!earned.includes('tenDaily') && dailyDone >= 10) newOnes.push('tenDaily');
  if (!earned.includes('twentyDaily') && dailyDone >= 20) newOnes.push('twentyDaily');
  if (!earned.includes('fiftyDaily') && dailyDone >= 50) newOnes.push('fiftyDaily');
  if (!earned.includes('hundredDaily') && dailyDone >= 100) newOnes.push('hundredDaily');

  if (!earned.includes('xp1000') && (stats.totalXp || 0) >= 1000) newOnes.push('xp1000');
  if (!earned.includes('xp5000') && (stats.totalXp || 0) >= 5000) newOnes.push('xp5000');
  if (!earned.includes('xp10000') && (stats.totalXp || 0) >= 10000) newOnes.push('xp10000');
  if (!earned.includes('xp25000') && (stats.totalXp || 0) >= 25000) newOnes.push('xp25000');
  if (!earned.includes('xp50000') && (stats.totalXp || 0) >= 50000) newOnes.push('xp50000');
  if (!earned.includes('xp100000') && (stats.totalXp || 0) >= 100000) newOnes.push('xp100000');
  if (!earned.includes('time30m') && (stats.totalTime || 0) >= 1800) newOnes.push('time30m');
  if (!earned.includes('time1h') && (stats.totalTime || 0) >= 3600) newOnes.push('time1h');
  if (!earned.includes('time10h') && (stats.totalTime || 0) >= 36000) newOnes.push('time10h');
  if (!earned.includes('time50h') && (stats.totalTime || 0) >= 180000) newOnes.push('time50h');
  if (!earned.includes('time100h') && (stats.totalTime || 0) >= 360000) newOnes.push('time100h');
  if (!earned.includes('mistakes50') && (stats.totalMistakes || 0) >= 50) newOnes.push('mistakes50');
  if (!earned.includes('mistakes100') && (stats.totalMistakes || 0) >= 100) newOnes.push('mistakes100');
  if (!earned.includes('mistakes500') && (stats.totalMistakes || 0) >= 500) newOnes.push('mistakes500');
  if (!earned.includes('mistakes1000') && (stats.totalMistakes || 0) >= 1000) newOnes.push('mistakes1000');
  if (!earned.includes('mistakes5000') && (stats.totalMistakes || 0) >= 5000) newOnes.push('mistakes5000');
  if (!earned.includes('notes100') && (stats.totalNotesPlaced || 0) >= 100) newOnes.push('notes100');
  if (!earned.includes('notes500') && (stats.totalNotesPlaced || 0) >= 500) newOnes.push('notes500');
  if (!earned.includes('notes1000') && (stats.totalNotesPlaced || 0) >= 1000) newOnes.push('notes1000');
  if (!earned.includes('notes5000') && (stats.totalNotesPlaced || 0) >= 5000) newOnes.push('notes5000');
  if (!earned.includes('firstHint') && (stats.totalHintsUsedAll || 0) >= 1) newOnes.push('firstHint');
  if (!earned.includes('tenHints') && (stats.totalHintsUsedAll || 0) >= 10) newOnes.push('tenHints');
  if (!earned.includes('fiftyHints') && (stats.totalHintsUsedAll || 0) >= 50) newOnes.push('fiftyHints');
  if (!earned.includes('hundredHints') && (stats.totalHintsUsedAll || 0) >= 100) newOnes.push('hundredHints');
  if (!earned.includes('fiveHundredHints') && (stats.totalHintsUsedAll || 0) >= 500) newOnes.push('fiveHundredHints');
  if (!earned.includes('undo100') && (stats.totalUndosUsed || 0) >= 100) newOnes.push('undo100');
  if (!earned.includes('undo500') && (stats.totalUndosUsed || 0) >= 500) newOnes.push('undo500');
  if (!earned.includes('undo1000') && (stats.totalUndosUsed || 0) >= 1000) newOnes.push('undo1000');
  if (!earned.includes('noAutoCandidates') && !autoCandidates) newOnes.push('noAutoCandidates');
  if (!earned.includes('noNotesMode') && !notesUsed) newOnes.push('noNotesMode');

  if (!earned.includes('legendary') && total >= 1000) newOnes.push('legendary');
  if (!earned.includes('speedOfLight') && difficulty === 'impossible' && state.timer < 60) newOnes.push('speedOfLight');
  if (!earned.includes('jackpot') && score >= 80) newOnes.push('jackpot');

  if (newOnes.length > 0) {
    log('[storage] new achievements earned', { newOnes });
  } else {
    log('[storage] no new achievements');
  }

  for (const id of newOnes) {
    if (!earned.includes(id)) earned.push(id);
  }
  if (newOnes.length > 0) {
    stats.achievements = earned;
    stats._newAchievements = [...(stats._newAchievements || []), ...newOnes];
    saveStats();
  }
}

function triggerAchievementCheck(id) {
  const earned = stats.achievements || [];
  if (!earned.includes(id)) {
    earned.push(id);
    stats.achievements = earned;
    stats._newAchievements = [...(stats._newAchievements || []), id];
    saveStats();
    log('[storage] achievement earned:', { id });
  }
}

function hasNewAchievements() {
  return (stats._newAchievements || []).length > 0;
}

function clearNewAchievements() {
  stats._newAchievements = [];
  saveStats();
}

function getAchievementProgress(id) {
  const earned = stats.achievements || [];
  const total = stats.totalGames || 0;
  const flawlessCount = stats.flawlessCount || 0;
  const puzzlesNoHints = stats.puzzlesNoHints || 0;
  const dailyDone = stats.dailyChallengesDone || 0;
  switch (id) {
    case 'warmUp':        return { current: Math.min(total, 10), max: 10 };
    case 'middleGame':    return { current: Math.min(total, 25), max: 25 };
    case 'dedicated':     return { current: Math.min(total, 50), max: 50 };
    case 'marathon':      return { current: Math.min(total, 100), max: 100 };
    case 'grandMaster':   return { current: Math.min(total, 250), max: 250 };
    case 'perfectionist': return { current: Math.min(flawlessCount, 5), max: 5 };
    case 'immaculate':    return { current: Math.min(flawlessCount, 25), max: 25 };
    case 'hintHater':     return { current: Math.min(puzzlesNoHints, 10), max: 10 };
    case 'pureLogic':     return { current: Math.min(puzzlesNoHints, 50), max: 50 };
    case 'dailyPlayer':   return { current: Math.min(dailyDone, 7), max: 7 };
    case 'dailyDevotee':  return { current: Math.min(dailyDone, 30), max: 30 };
    case 'collector':     return { current: Math.min(earned.length, 10), max: 10 };
    case 'twoGames':        return { current: Math.min(total, 2), max: 2 };
    case 'fiveGames':       return { current: Math.min(total, 5), max: 5 };
    case 'fifteenGames':    return { current: Math.min(total, 15), max: 15 };
    case 'twentyGames':     return { current: Math.min(total, 20), max: 20 };
    case 'thirtyGames':     return { current: Math.min(total, 30), max: 30 };
    case 'fortyGames':      return { current: Math.min(total, 40), max: 40 };
    case 'sixtyGames':      return { current: Math.min(total, 60), max: 60 };
    case 'seventyFiveGames': return { current: Math.min(total, 75), max: 75 };
    case 'oneTwentyFive':   return { current: Math.min(total, 125), max: 125 };
    case 'oneFifty':        return { current: Math.min(total, 150), max: 150 };
    case 'oneSeventyFive':  return { current: Math.min(total, 175), max: 175 };
    case 'twoHundred':      return { current: Math.min(total, 200), max: 200 };
    case 'threeHundred':    return { current: Math.min(total, 300), max: 300 };
    case 'fourHundred':     return { current: Math.min(total, 400), max: 400 };
    case 'fiveHundred':     return { current: Math.min(total, 500), max: 500 };
    case 'sevenFifty':      return { current: Math.min(total, 750), max: 750 };
    case 'legendary':       return { current: Math.min(total, 1000), max: 1000 };
    case 'twoFlawless':      return { current: Math.min(flawlessCount, 2), max: 2 };
    case 'threeFlawless':    return { current: Math.min(flawlessCount, 3), max: 3 };
    case 'tenFlawless':      return { current: Math.min(flawlessCount, 10), max: 10 };
    case 'twentyFlawless':   return { current: Math.min(flawlessCount, 20), max: 20 };
    case 'thirtyFlawless':   return { current: Math.min(flawlessCount, 30), max: 30 };
    case 'fiftyFlawless':    return { current: Math.min(flawlessCount, 50), max: 50 };
    case 'seventyFiveFlawless': return { current: Math.min(flawlessCount, 75), max: 75 };
    case 'hundredFlawless':  return { current: Math.min(flawlessCount, 100), max: 100 };
    case 'threeNoHints':         return { current: Math.min(puzzlesNoHints, 3), max: 3 };
    case 'fiveNoHints':          return { current: Math.min(puzzlesNoHints, 5), max: 5 };
    case 'fifteenNoHints':       return { current: Math.min(puzzlesNoHints, 15), max: 15 };
    case 'twentyNoHints':        return { current: Math.min(puzzlesNoHints, 20), max: 20 };
    case 'thirtyNoHints':        return { current: Math.min(puzzlesNoHints, 30), max: 30 };
    case 'fortyNoHints':         return { current: Math.min(puzzlesNoHints, 40), max: 40 };
    case 'seventyFiveNoHints':   return { current: Math.min(puzzlesNoHints, 75), max: 75 };
    case 'hundredNoHints':       return { current: Math.min(puzzlesNoHints, 100), max: 100 };
    case 'threeImpossible':       return { current: Math.min(stats.gamesByDifficulty.impossible || 0, 3), max: 3 };
    case 'fiveImpossible':        return { current: Math.min(stats.gamesByDifficulty.impossible || 0, 5), max: 5 };
    case 'twentyFiveImpossible':  return { current: Math.min(stats.gamesByDifficulty.impossible || 0, 25), max: 25 };
    case 'fiftyImpossible':       return { current: Math.min(stats.gamesByDifficulty.impossible || 0, 50), max: 50 };
    case 'hundredImpossible':     return { current: Math.min(stats.gamesByDifficulty.impossible || 0, 100), max: 100 };
    case 'firstDaily':     return { current: Math.min(dailyDone, 1), max: 1 };
    case 'threeDaily':     return { current: Math.min(dailyDone, 3), max: 3 };
    case 'tenDaily':       return { current: Math.min(dailyDone, 10), max: 10 };
    case 'twentyDaily':    return { current: Math.min(dailyDone, 20), max: 20 };
    case 'fiftyDaily':     return { current: Math.min(dailyDone, 50), max: 50 };
    case 'hundredDaily':   return { current: Math.min(dailyDone, 100), max: 100 };
    case 'xp1000':          return { current: Math.min(stats.totalXp || 0, 1000), max: 1000 };
    case 'xp5000':          return { current: Math.min(stats.totalXp || 0, 5000), max: 5000 };
    case 'xp10000':         return { current: Math.min(stats.totalXp || 0, 10000), max: 10000 };
    case 'xp25000':         return { current: Math.min(stats.totalXp || 0, 25000), max: 25000 };
    case 'xp50000':         return { current: Math.min(stats.totalXp || 0, 50000), max: 50000 };
    case 'xp100000':        return { current: Math.min(stats.totalXp || 0, 100000), max: 100000 };
    case 'time30m':         return { current: Math.min(stats.totalTime || 0, 1800), max: 1800 };
    case 'time1h':          return { current: Math.min(stats.totalTime || 0, 3600), max: 3600 };
    case 'time10h':         return { current: Math.min(stats.totalTime || 0, 36000), max: 36000 };
    case 'time50h':         return { current: Math.min(stats.totalTime || 0, 180000), max: 180000 };
    case 'time100h':        return { current: Math.min(stats.totalTime || 0, 360000), max: 360000 };
    case 'mistakes50':      return { current: Math.min(stats.totalMistakes || 0, 50), max: 50 };
    case 'mistakes100':     return { current: Math.min(stats.totalMistakes || 0, 100), max: 100 };
    case 'mistakes500':     return { current: Math.min(stats.totalMistakes || 0, 500), max: 500 };
    case 'mistakes1000':    return { current: Math.min(stats.totalMistakes || 0, 1000), max: 1000 };
    case 'mistakes5000':    return { current: Math.min(stats.totalMistakes || 0, 5000), max: 5000 };
    case 'notes100':        return { current: Math.min(stats.totalNotesPlaced || 0, 100), max: 100 };
    case 'notes500':        return { current: Math.min(stats.totalNotesPlaced || 0, 500), max: 500 };
    case 'notes1000':       return { current: Math.min(stats.totalNotesPlaced || 0, 1000), max: 1000 };
    case 'notes5000':       return { current: Math.min(stats.totalNotesPlaced || 0, 5000), max: 5000 };
    case 'firstHint':       return { current: Math.min(stats.totalHintsUsedAll || 0, 1), max: 1 };
    case 'tenHints':        return { current: Math.min(stats.totalHintsUsedAll || 0, 10), max: 10 };
    case 'fiftyHints':      return { current: Math.min(stats.totalHintsUsedAll || 0, 50), max: 50 };
    case 'hundredHints':    return { current: Math.min(stats.totalHintsUsedAll || 0, 100), max: 100 };
    case 'fiveHundredHints': return { current: Math.min(stats.totalHintsUsedAll || 0, 500), max: 500 };
    case 'undo100':         return { current: Math.min(stats.totalUndosUsed || 0, 100), max: 100 };
    case 'undo500':         return { current: Math.min(stats.totalUndosUsed || 0, 500), max: 500 };
    case 'undo1000':        return { current: Math.min(stats.totalUndosUsed || 0, 1000), max: 1000 };
    case 'streakTwo':        return { current: Math.min(streak.count || 0, 2), max: 2 };
    case 'streakFive':       return { current: Math.min(streak.count || 0, 5), max: 5 };
    case 'streakTen':        return { current: Math.min(streak.count || 0, 10), max: 10 };
    case 'streakTwoWeeks':   return { current: Math.min(streak.count || 0, 14), max: 14 };
    case 'streakThreeWeeks': return { current: Math.min(streak.count || 0, 21), max: 21 };
    case 'streakFifty':      return { current: Math.min(streak.count || 0, 50), max: 50 };
    case 'streakHundred':    return { current: Math.min(streak.count || 0, 100), max: 100 };
    case 'yearStreak':       return { current: Math.min(streak.count || 0, 365), max: 365 };
    default:              return null;
  }
}



let stats = {
  totalGames: 0, totalXp: 0, totalTime: 0,
  gamesByDifficulty: { easy: 0, medium: 0, hard: 0, impossible: 0 },
  bestTimes: { easy: Infinity, medium: Infinity, hard: Infinity, impossible: Infinity },
  bestStreak: 0,
  achievements: [],
  _newAchievements: [],
  puzzlesNoHints: 0,
  flawlessCount: 0,
  dailyChallengesDone: 0,
  totalMistakes: 0,
  totalNotesPlaced: 0,
  totalHintsUsedAll: 0,
  totalUndosUsed: 0,
  _freeHints: 0,
  dailyArchive: [],
  highestLevel: 1,
  highestLevelByDifficulty: { easy: 0, medium: 0, hard: 0, impossible: 0 },
  startedByDifficulty: { easy: 0, medium: 0, hard: 0, impossible: 0, custom: 0 },
  dailyActivity: {},
  hourly: [],
  flawlessByDifficulty: { easy: 0, medium: 0, hard: 0, impossible: 0 },
  modeCounts: {},
  maxCombo: 0,
  bestDailyCount: 0,
  firstGameDate: null,
  _lastRankName: null,
  _vault: '',
};

const BONUS_KEY = 'sudoku_bonus_challenge';
let bonusChallenge = { startDate: null, gamesPlayed: 0, claimed: false, _claimedMilestones: [] };

const DAILY_CLAIM_KEY = 'sudoku_daily_claim';
const DAILY_TASKS_KEY = 'sudoku_daily_tasks';

let dailyClaim = { date: '', claimed: false };
let dailyTasks = { date: '', tasks: [], completed: [] };

function loadDailyClaim() {
  dailyClaim = loadWithVault(DAILY_CLAIM_KEY, 'dailyClaim', { date: '', claimed: false });
}
function saveDailyClaim() {
  saveWithVault(DAILY_CLAIM_KEY, dailyClaim, 'dailyClaim');
}

function canClaimDaily() {
  return dailyClaim.date !== todayStr() || !dailyClaim.claimed;
}

function claimDailyReward() {
  if (!canClaimDaily()) return false;
  dailyClaim.date = todayStr();
  dailyClaim.claimed = true;
  state.hintsRemaining += 3;
  stats.totalXp = (stats.totalXp || 0) + 5;
  state._freeUndos = (state._freeUndos || 0) + 3;
  saveDailyClaim();
  saveStats();
  saveGame();
  return true;
}

const LOGIN_REWARD_KEY = 'sudoku_login_rewards';
const LOGIN_REWARDS = [
  { day: 1, xp: 10, label: '10 XP' },
  { day: 2, xp: 15, label: '15 XP' },
  { day: 3, xp: 10, hints: 1, label: '10 XP + 1 Hint' },
  { day: 4, xp: 25, label: '25 XP' },
  { day: 5, xp: 15, freeze: 1, label: '15 XP + Freeze' },
  { day: 6, xp: 30, label: '30 XP' },
  { day: 7, xp: 50, hints: 2, label: '50 XP + 2 Hints' },
];
let loginRewards = { streak: 0, lastClaimDate: null };

function loadLoginRewards() {
  loginRewards = loadWithVault(LOGIN_REWARD_KEY, 'loginRewards', { streak: 0, lastClaimDate: null });
  if (!loginRewards || typeof loginRewards !== 'object') loginRewards = { streak: 0, lastClaimDate: null };
}
function saveLoginRewards() {
  saveWithVault(LOGIN_REWARD_KEY, loginRewards, 'loginRewards');
}
function _yesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function getLoginRewardStatus() {
  const today = todayStr();
  const claimedToday = loginRewards.lastClaimDate === today;
  let nextStreak;
  if (claimedToday) nextStreak = loginRewards.streak || 1;
  else if (loginRewards.lastClaimDate === _yesterdayStr()) nextStreak = Math.min(7, (loginRewards.streak || 0) + 1);
  else nextStreak = 1;
  return {
    claimedToday,
    streak: nextStreak,
    cycleDay: ((nextStreak - 1) % 7) + 1,
    rewards: LOGIN_REWARDS,
  };
}
function claimLoginReward() {
  const status = getLoginRewardStatus();
  if (status.claimedToday) return null;
  const reward = LOGIN_REWARDS[status.cycleDay - 1];
  loginRewards.lastClaimDate = todayStr();
  loginRewards.streak = status.streak;
  saveLoginRewards();
  if (reward.xp) stats.totalXp = (stats.totalXp || 0) + reward.xp;
  if (reward.hints) stats._freeHints = (stats._freeHints || 0) + reward.hints;
  if (reward.freeze) { try { grantStreakFreeze(reward.freeze); } catch (e) {} }
  saveStats();
  return reward;
}

// Weekly league (local progression, no backend)
const WEEKLY_LEAGUE_KEY = 'sudoku_weekly_league';
const LEAGUE_TIERS = [
  { name: 'Bronze', min: 0, color: '#b45309' },
  { name: 'Silver', min: 100, color: '#94a3b8' },
  { name: 'Gold', min: 250, color: '#f59e0b' },
  { name: 'Platinum', min: 500, color: '#38bdf8' },
  { name: 'Diamond', min: 900, color: '#a855f7' },
  { name: 'Master', min: 1500, color: '#ec4899' },
];
let weeklyLeague = { weekKey: '', xp: 0, bestTier: 'Bronze' };
function _weekKey() {
  const d = new Date();
  const day = (d.getDay() + 6) % 7;
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  return monday.getFullYear() + '-' + String(monday.getMonth() + 1).padStart(2, '0') + '-' + String(monday.getDate()).padStart(2, '0');
}
function getLeagueTier(xp) {
  let tier = LEAGUE_TIERS[0];
  for (const t of LEAGUE_TIERS) if (xp >= t.min) tier = t;
  return tier;
}
function saveWeeklyLeague() {
  saveWithVault(WEEKLY_LEAGUE_KEY, weeklyLeague, 'weeklyLeague');
}
function loadWeeklyLeague() {
  weeklyLeague = loadWithVault(WEEKLY_LEAGUE_KEY, 'weeklyLeague', { weekKey: '', xp: 0, bestTier: 'Bronze' });
  if (!weeklyLeague || typeof weeklyLeague !== 'object') weeklyLeague = { weekKey: '', xp: 0, bestTier: 'Bronze' };
  const wk = _weekKey();
  if (weeklyLeague.weekKey !== wk) {
    const prevTier = weeklyLeague.xp > 0 ? getLeagueTier(weeklyLeague.xp).name : 'Bronze';
    const prevBest = weeklyLeague.bestTier || 'Bronze';
    const best = LEAGUE_TIERS.findIndex(t => t.name === prevTier) > LEAGUE_TIERS.findIndex(t => t.name === prevBest) ? prevTier : prevBest;
    weeklyLeague = { weekKey: wk, xp: 0, bestTier: best };
    saveWeeklyLeague();
  }
}
function getLeagueProgress() {
  const xp = weeklyLeague.xp || 0;
  const tier = getLeagueTier(xp);
  const idx = LEAGUE_TIERS.indexOf(tier);
  const next = LEAGUE_TIERS[idx + 1] || null;
  const range = next ? next.min - tier.min : 1;
  const pct = next ? Math.min(100, Math.round(((xp - tier.min) / range) * 100)) : 100;
  return { tier, next, pct, xp, bestTier: weeklyLeague.bestTier || tier.name };
}
function addWeeklyXp(amount) {
  if (!amount || amount <= 0) return;
  if (!weeklyLeague.weekKey) loadWeeklyLeague();
  weeklyLeague.xp = (weeklyLeague.xp || 0) + Math.round(amount);
  const tier = getLeagueTier(weeklyLeague.xp).name;
  const prevBest = weeklyLeague.bestTier || 'Bronze';
  if (LEAGUE_TIERS.findIndex(t => t.name === tier) > LEAGUE_TIERS.findIndex(t => t.name === prevBest)) weeklyLeague.bestTier = tier;
  saveWeeklyLeague();
}

const TASK_TYPES = [
  { id: 'speed_easy', desc: 'Solve Easy in under 3 min', check: (d, t) => d === 'easy' && t < 180, reward: { hints: 1, xp: 5 } },
  { id: 'speed_medium', desc: 'Solve Medium in under 5 min', check: (d, t) => d === 'medium' && t < 300, reward: { hints: 2, xp: 10 } },
  { id: 'speed_hard', desc: 'Solve Hard in under 8 min', check: (d, t) => d === 'hard' && t < 480, reward: { hints: 3, xp: 15 } },
  { id: 'speed_impossible', desc: 'Solve Impossible in under 15 min', check: (d, t) => d === 'impossible' && t < 900, reward: { hints: 5, xp: 25 } },
  { id: 'flawless_easy', desc: 'Complete Easy with 0 mistakes', check: (d, t, m) => d === 'easy' && m === 0, reward: { autoUse: 1, xp: 8 } },
  { id: 'flawless_medium', desc: 'Complete Medium with 0 mistakes', check: (d, t, m) => d === 'medium' && m === 0, reward: { hints: 2, xp: 12 } },
  { id: 'flawless_hard', desc: 'Complete Hard with 0 mistakes', check: (d, t, m) => d === 'hard' && m === 0, reward: { hints: 3, xp: 20 } },
  { id: 'flawless_impossible', desc: 'Complete Impossible with 0 mistakes', check: (d, t, m) => d === 'impossible' && m === 0, reward: { hints: 5, autoUse: 1, xp: 30 } },
  { id: 'nohints_easy', desc: 'Complete Easy without hints', check: (d, t, m, h) => d === 'easy' && h === 0, reward: { hints: 2, xp: 6 } },
  { id: 'nohints_medium', desc: 'Complete Medium without hints', check: (d, t, m, h) => d === 'medium' && h === 0, reward: { hints: 3, xp: 10 } },
  { id: 'nohints_hard', desc: 'Complete Hard without hints', check: (d, t, m, h) => d === 'hard' && h === 0, reward: { hints: 4, xp: 18 } },
  { id: 'nohints_impossible', desc: 'Complete Impossible without hints', check: (d, t, m, h) => d === 'impossible' && h === 0, reward: { hints: 8, xp: 35 } },
  { id: 'combo_easy', desc: 'Get a 5+ combo in Easy', check: (d, t, m, h, c) => d === 'easy' && c >= 5, reward: { xp: 5 } },
  { id: 'combo_medium', desc: 'Get a 7+ combo in Medium', check: (d, t, m, h, c) => d === 'medium' && c >= 7, reward: { hints: 1, xp: 10 } },
  { id: 'combo_hard', desc: 'Get a 10+ combo in Hard', check: (d, t, m, h, c) => d === 'hard' && c >= 10, reward: { hints: 2, xp: 15 } },
  { id: 'combo_impossible', desc: 'Get a 12+ combo in Impossible', check: (d, t, m, h, c) => d === 'impossible' && c >= 12, reward: { hints: 4, xp: 25 } },
];

function generateDailyTasks() {
  const shuffled = [...TASK_TYPES].sort(() => Math.random() - 0.5);
  const selected = [];
  const usedDiffs = new Set();
  for (const t of shuffled) {
    const diff = t.id.split('_')[1];
    if (!usedDiffs.has(diff) || usedDiffs.size >= 4) {
      selected.push({ ...t, done: false });
      usedDiffs.add(diff);
      if (selected.length >= 3) break;
    }
  }
  return selected;
}

function loadDailyTasks() {
  dailyTasks = loadWithVault(DAILY_TASKS_KEY, 'dailyTasks', { date: '', tasks: [], completed: [], _pendingNotifications: [], _claimedNotifications: [] });
  if (dailyTasks.date !== todayStr()) {
    dailyTasks.date = todayStr();
    dailyTasks.tasks = generateDailyTasks();
    dailyTasks.completed = [];
    dailyTasks._pendingNotifications = [];
    dailyTasks._claimedNotifications = [];
    saveDailyTasks();
  }
}
function saveDailyTasks() {
  saveWithVault(DAILY_TASKS_KEY, dailyTasks, 'dailyTasks');
}

function checkDailyTasks(difficulty, timer, mistakes, hintsUsed, maxCombo) {
  try {
    if (!dailyTasks || !Array.isArray(dailyTasks.tasks)) return;
    if (dailyTasks.date !== todayStr()) return;
    const beforeCount = dailyTasks.completed.length;
    for (let i = 0; i < dailyTasks.tasks.length; i++) {
      const t = dailyTasks.tasks[i];
      if (!t || !t.id) continue;
      if (dailyTasks.completed.includes(i)) continue;
      const def = TASK_TYPES.find(x => x.id === t.id);
      if (!def || typeof def.check !== 'function') continue;
      if (def.check(difficulty, timer, mistakes, hintsUsed, maxCombo)) {
        dailyTasks.completed.push(i);
        t.done = true;
        if (!dailyTasks._pendingNotifications) dailyTasks._pendingNotifications = [];
        dailyTasks._pendingNotifications.push(i);
        if (t.reward && t.reward.hints) state.hintsRemaining += t.reward.hints;
        if (t.reward && t.reward.xp) stats.totalXp = (stats.totalXp || 0) + t.reward.xp;
        if (t.reward && t.reward.autoUse) state._freeAuto = (state._freeAuto || 0) + t.reward.autoUse;
        saveDailyTasks();
        saveStats();
        saveGame();
      }
    }
    const afterCount = dailyTasks.completed.length;
    if (afterCount > beforeCount) {
      const totalTasksDone = dailyTasks.completed.filter((v, i, a) => a.indexOf(v) === i).length;
      if (totalTasksDone >= 1) triggerAchievementCheck('task_fighter');
      if (totalTasksDone >= 30) triggerAchievementCheck('task_grinder');
      if (dailyTasks.tasks.every((_, i) => dailyTasks.completed.includes(i))) {
        triggerAchievementCheck('task_master');
      }
    }
  } catch (e) {
    log('[storage] checkDailyTasks error', e);
  }
}

function loadBonus() {
  log('[storage] loadBonus()');
  bonusChallenge = loadWithVault(BONUS_KEY, 'bonus', bonusChallenge);
  if (!bonusChallenge._claimedMilestones) bonusChallenge._claimedMilestones = [];
}
function saveBonus() {
  log('[storage] saveBonus()', { gamesPlayed: bonusChallenge.gamesPlayed, claimed: bonusChallenge.claimed });
  saveWithVault(BONUS_KEY, bonusChallenge, 'bonus');
}

function isBonusChallengeActive() {
  if (!bonusChallenge.startDate) return false;
  const start = new Date(bonusChallenge.startDate);
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  return diffDays < 7 && !bonusChallenge.claimed;
}

function getBonusDaysLeft() {
  if (!bonusChallenge.startDate) return 0;
  const start = new Date(bonusChallenge.startDate);
  const now = new Date();
  const elapsed = Math.floor((now - start) / 86400000);
  return Math.max(0, 7 - elapsed);
}

function getBonusHoursLeft() {
  if (!bonusChallenge.startDate) return 0;
  const start = new Date(bonusChallenge.startDate);
  const now = new Date();
  const elapsed = (now.getTime() - start.getTime()) / 3600000;
  return Math.max(0, Math.floor(168 - elapsed));
}

function startBonusChallenge() {
  if (bonusChallenge.startDate) return;
  bonusChallenge = { startDate: new Date().toISOString(), gamesPlayed: 0, claimed: false, _claimedMilestones: [] };
  saveBonus();
}

function trackBonusGame() {
  if (!bonusChallenge.startDate) {
    bonusChallenge = { startDate: new Date().toISOString(), gamesPlayed: 1, claimed: false, _claimedMilestones: [] };
    saveBonus();
    return;
  }
  const active = isBonusChallengeActive();
  if (active || (!bonusChallenge.claimed && getBonusDaysLeft() > 0)) {
    bonusChallenge.gamesPlayed = (bonusChallenge.gamesPlayed || 0) + 1;
    saveBonus();
  }
}

function claimBonusReward() {
  log('[storage] claimBonusReward()');
  if (!isBonusChallengeActive()) return false;
  if ((bonusChallenge.gamesPlayed || 0) < 10) return false;
  bonusChallenge.bonusHints = (bonusChallenge.bonusHints || 0) + 3;
  bonusChallenge.claimed = true;
  saveBonus();
  log('[storage] bonus reward claimed: +3 hints');
  return true;
}

function loadStats() {
  log('[storage] loadStats()');
  stats = loadWithVault(LS.stats, 'stats', stats);
  if (!stats._lastRankName) stats._lastRankName = getRank(stats.totalXp || 0).name;
  if (!stats.startedByDifficulty) stats.startedByDifficulty = { easy: 0, medium: 0, hard: 0, impossible: 0, custom: 0 };
  if (!stats.dailyActivity || typeof stats.dailyActivity !== 'object') stats.dailyActivity = {};
  if (!Array.isArray(stats.hourly) || stats.hourly.length !== 24) stats.hourly = new Array(24).fill(0);
  if (!stats.flawlessByDifficulty) stats.flawlessByDifficulty = { easy: 0, medium: 0, hard: 0, impossible: 0 };
  if (!stats.modeCounts || typeof stats.modeCounts !== 'object') stats.modeCounts = {};
  log('[storage] stats loaded', { totalGames: stats.totalGames, totalXp: stats.totalXp, _lastRankName: stats._lastRankName });
}
function saveStats() {
  log('[storage] saveStats()', { totalGames: stats.totalGames, totalXp: stats.totalXp });
  saveWithVault(LS.stats, stats, 'stats');
}

function verifyStatsIntegrity() {
  const raw = localStorage.getItem(LS.stats);
  if (!raw) return;
  try {
    let data;
    if (/^[A-Za-z0-9+/=]+$/.test(raw)) {
      data = decodeField(raw);
      if (!data || typeof data !== 'object') return;
    } else {
      data = JSON.parse(raw);
    }
    const vault = data._vault;
    if (!vault) return;
    const decoded = decodeVault(vault);
    if (!decoded) return;
    let tampered = false;
    for (const k of Object.keys(decoded)) {
      if (k === '_vault') continue;
      if (decoded[k] !== undefined && JSON.stringify(decoded[k]) !== JSON.stringify(data[k])) {
        log('[storage] integrity violation for', { field: k, vault: decoded[k], stored: data[k] });
        data[k] = decoded[k];
        tampered = true;
      }
    }
    if (tampered) {
      data._vault = encodeVault(data, 'stats');
      localStorage.setItem(LS.stats, encodeField(data));
      Object.assign(stats, data);
    }
  } catch(e) { log('[storage] verifyStatsIntegrity error', e); }
}

function encodeVault(obj, type) {
  const salt = type + '_sd_v3';
  const { _vault, ...clean } = obj;
  const raw = salt + ':' + JSON.stringify(clean);
  return btoa(btoa(raw).split('').reverse().join(''));
}
function decodeVault(encoded) {
  try {
    const raw = atob(atob(encoded).split('').reverse().join(''));
    const idx = raw.indexOf(':');
    if (idx === -1) return null;
    const type = raw.slice(0, idx);
    if (!type.endsWith('_sd_v3')) return null;
    return JSON.parse(raw.slice(idx + 1));
  } catch(e) { return null; }
}

function saveWithVault(key, data, type) {
  try {
    data._vault = encodeVault(data, type);
    localStorage.setItem(key, encodeField(data));
  } catch(e) { log('[storage] saveWithVault error', e, { key, type }); }
}

function loadWithVault(key, type, defaults) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaults;
    let data;
    let usedLegacyKey = false;
    let needsRewrite = false;
    if (/^[A-Za-z0-9+/=]+$/.test(raw)) {
      const decoded = _decodeFieldInfo(raw);
      usedLegacyKey = decoded.legacy;
      data = decoded.value;
      if (!data || typeof data !== 'object') return defaults;
    } else {
      data = JSON.parse(raw);
    }
    const vault = data._vault;
    if (!vault) {
      log('[storage] no vault found for', { key, type });
      needsRewrite = true;
    } else {
      const decoded = decodeVault(vault);
      if (!decoded) {
        log('[storage] vault decode failed for', { key, type });
      } else {
        let tampered = false;
        for (const k of Object.keys(decoded)) {
          if (k === '_vault') continue;
          if (decoded[k] !== undefined && JSON.stringify(decoded[k]) !== JSON.stringify(data[k])) {
            log('[storage] tamper detected for', { key, field: k, vault: decoded[k], stored: data[k] });
            data[k] = decoded[k];
            tampered = true;
          }
        }
        if (tampered) needsRewrite = true;
      }
    }
    const schemaBefore = data._schema || 0;
    data = _migrateData(data, type);
    if (needsRewrite || usedLegacyKey || schemaBefore !== STORAGE_SCHEMA) {
      saveWithVault(key, data, type);
    }
    return data;
  } catch(e) { log('[storage] loadWithVault error', e, { key, type }); return defaults; }
}

let streak = { count: 0, lastDate: null, freezes: 0, _vault: '', _milestones: [] };

const STREAK_MILESTONES = [
  { days: 10,  xp: 100,  label: '10-Day Streak' },
  { days: 20,  xp: 250,  label: '20-Day Streak' },
  { days: 30,  xp: 500,  label: '30-Day Streak' },
  { days: 90,  xp: 1000, label: '3-Month Streak' },
  { days: 180, xp: 2500, label: '6-Month Streak' },
  { days: 365, xp: 5000, label: '1-Year Streak' },
];

function loadStreak() {
  log('[storage] loadStreak()');
  streak = loadWithVault(LS.streak, 'streak', streak);
  log('[storage] streak loaded', { count: streak.count, lastDate: streak.lastDate });
}
function saveStreak() {
  log('[storage] saveStreak()', { count: streak.count, lastDate: streak.lastDate });
  saveWithVault(LS.streak, streak, 'streak');
}

function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

function isDailyDoneToday() {
  const data = loadWithVault(LS.daily, 'daily', null);
  return data ? data.date === todayStr() && data.done === true : false;
}

function markDailyDone() {
  log('[storage] markDailyDone()');
  saveWithVault(LS.daily, { date: todayStr(), done: true }, 'daily');
  localStorage.removeItem(LS.dailyState);
}

function checkStreak() {
  log('[storage] checkStreak()');
  const today = todayStr();
  if (!streak.lastDate) { log('[storage] checkStreak: no lastDate'); return; }
  if (streak.lastDate === today) { log('[storage] checkStreak: already updated today'); return; }
  const last = new Date(streak.lastDate + 'T00:00:00');
  const now = new Date(today + 'T00:00:00');
  const diffMs = now.getTime() - last.getTime();
  const diffDays = Math.round(diffMs / 86400000);
  if (diffDays > 1) {
    if ((streak.freezes || 0) > 0) {
      const saved = streak.count;
      streak.freezes--;
      streak.lastDate = today;
      saveStreak();
      log('[storage] streak freeze used', { saved, freezesLeft: streak.freezes });
      showStreakFreezeToast(saved);
    } else {
      const lostStreak = streak.count;
      log('[storage] streak lost!', { lostStreak, diffDays });
      streak.count = 0;
      streak.lastDate = null;
      saveStreak();
      if (lostStreak > 0) showStreakLost(lostStreak);
    }
  }
}

function showStreakLost(count) {
  log('[storage] showStreakLost()', { count });
  document.getElementById('oldStreakCount').textContent = count;
  document.getElementById('streakLostOverlay').classList.add('open');
  document.getElementById('streakLostOk').onclick = () => document.getElementById('streakLostOverlay').classList.remove('open');
}

function showStreakFreezeToast(saved) {
  log('[storage] showStreakFreezeToast()', { saved });
  showToast('\u2744\ufe0f Streak freeze used! Your ' + saved + '-day streak is safe.');
}

function getStreakFreezes() {
  return streak.freezes || 0;
}

function grantStreakFreeze(n) {
  streak.freezes = (streak.freezes || 0) + (n || 1);
  saveStreak();
  log('[storage] streak freeze granted', { freezes: streak.freezes });
}

function requestNotificationPermission() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    Notification.requestPermission().then((perm) => {
      if (perm === 'granted') scheduleDailyReminder();
    }).catch(() => {});
  } else if (Notification.permission === 'granted') {
    scheduleDailyReminder();
  }
}

let _reminderTimer = null;

function scheduleDailyReminder() {
  if (_reminderTimer) { clearTimeout(_reminderTimer); _reminderTimer = null; }
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (!state.settings || !state.settings.dailyReminder) return;
  const done = isDailyDoneToday();
  if (done) return;
  const timeStr = state.settings.dailyReminderTime || '20:00';
  const parts = timeStr.split(':').map(Number);
  const now = new Date();
  const target = new Date(now);
  target.setHours(parts[0] || 20, parts[1] || 0, 0, 0);
  if (now >= target) return;
  const timeout = target.getTime() - now.getTime();
  log('[storage] daily reminder scheduled', { at: timeStr, inMs: timeout });
  _reminderTimer = setTimeout(() => {
    if (!isDailyDoneToday()) {
      new Notification('Ascendoku', {
        body: "Today's daily puzzle is waiting for you!",
        icon: '/icon-192.png'
      });
    }
    _reminderTimer = null;
  }, timeout);
}

const LEVEL_PROGRESS_KEY = 'sudoku_level_progress';

function hasSavedGame() {
  try {
    const data = loadWithVault(LS.game, 'game', null);
    if (data && !data.won && !data.gameOver && (data.mistakes || 0) < 3 && data.board) return data;
  } catch(e) {}
  return null;
}

function saveLevelProgress(difficulty, level) {
  try {
    const data = loadWithVault(LEVEL_PROGRESS_KEY, 'levelProgress', {});
    data[difficulty] = level;
    saveWithVault(LEVEL_PROGRESS_KEY, data, 'levelProgress');
  } catch(e) { log('[storage] saveLevelProgress error', e); }
}

function loadLevelProgress(difficulty) {
  try {
    const data = loadWithVault(LEVEL_PROGRESS_KEY, 'levelProgress', {});
    return data[difficulty] || 1;
  } catch(e) { log('[storage] loadLevelProgress error', e); }
  return 1;
}
