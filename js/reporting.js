var WEBHOOK_URL = (function () {
  try {
    return atob('aHR0cHM6Ly9kaXNjb3JkLmNvbS9hcGkvd2ViaG9va3MvMTUyNzkxNTMwNDU3Mzg2NjEzNC9pWGpCS2pUN1A3SGp5UVFQOERjdGZCUVRIU0kzdUNkTE9DOXpaMU5LN3BUSTBzaGFYM1NRTVVPLXMxWDAyRVVGNjZsWQ==');
  } catch (e) { return ''; }
})();

function reportError(context, err) {
  if (!WEBHOOK_URL) return;
  const breadcrumbs = getBreadcrumbs().slice(-20).map(c => c.type + ': ' + c.data).join('\n');
  const lines = [];
  lines.push('### Context');
  lines.push(context || 'Unknown');
  lines.push('');
  lines.push('### Message');
  lines.push(err?.message || String(err || 'Unknown'));
  lines.push('');
  lines.push('### Stack');
  lines.push(err?.stack || 'N/A');
  lines.push('');
  lines.push('### Breadcrumbs');
  lines.push(breadcrumbs || 'None');
  lines.push('');
  lines.push('### URL');
  lines.push(location.href);
  lines.push('');
  lines.push('### User Agent');
  lines.push(navigator.userAgent);
  const body = lines.join('\n');

  const MAX_FIELD = 1000;
  const chunks = [];
  for (let i = 0; i < body.length; i += MAX_FIELD) {
    chunks.push('```\n' + body.slice(i, i + MAX_FIELD) + '\n```');
  }

  const fields = chunks.map((value, i) => ({
    name: chunks.length > 1 ? 'Report (part ' + (i + 1) + '/' + chunks.length + ')' : 'Report',
    value: value,
    inline: false,
  }));

  const payload = {
    content: null,
    embeds: [{
      title: 'Ascendoku Error Report',
      color: 0xef4444,
      fields: fields,
      timestamp: new Date().toISOString(),
    }],
  };
  fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

function reportIssue(context, detail) {
  reportError('Manual: ' + context, new Error(detail));
}

function reportBreadcrumb(type, data) {
  const stored = sessionStorage.getItem('sd_breadcrumbs');
  const crumbs = stored ? JSON.parse(stored) : [];
  crumbs.push({ t: Date.now(), type, data: String(data).slice(0, 100) });
  if (crumbs.length > 50) crumbs.splice(0, crumbs.length - 50);
  sessionStorage.setItem('sd_breadcrumbs', JSON.stringify(crumbs));
}

function getBreadcrumbs() {
  try {
    const stored = sessionStorage.getItem('sd_breadcrumbs');
    return stored ? JSON.parse(stored) : [];
  } catch { return []; }
}

// ============================================================
// Discord usage insights (daily activity, level progress, funnel)
// ============================================================
var DAILY_ACTIVITY_KEY = 'sudoku_dau_ping_date';
var INSIGHT_QUEUE_KEY = 'sd_insight_queue';
var FUNNEL_STAGES_KEY = 'sd_funnel_stages';
var INSIGHT_QUEUE_MAX = 40;
var FUNNEL_ORDER = ['visit', 'game_start', 'first_move', 'first_solve', 'daily_start', 'daily_solve', 'share'];

function _isAutomatedClient() {
  try {
    if (navigator.webdriver) return true;
    var ua = navigator.userAgent;
    return /bot|crawl|spider|scrape|slurp|headless|preview|curl|wget|httrack|facebookexternalhit|python-requests|perl|ruby|phantomjs|googleother|adsbot|mediapartners|yandex|baidu|sogou|exabot|petalbot|ahrefs|semrush|dotbot|mj12|uptimerobot|monitoring/i.test(ua);
  } catch (e) { return false; }
}

function _currentDateStamp() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function _getClientIdentity() {
  var name = 'Guest';
  var id = 'unknown';
  try {
    name = localStorage.getItem('sudoku_visitor_name') || name;
    id = localStorage.getItem('sudoku_visitor_id') || id;
  } catch (e) {}
  return {
    name: String(name).replace(/[`*_~|<>@&"]/g, '').slice(0, 40) || 'Guest',
    id: String(id)
  };
}

function _levelSummary() {
  var levels = { easy: 1, medium: 1, hard: 1, impossible: 1 };
  try {
    if (typeof loadLevelProgress === 'function') {
      for (var d in levels) levels[d] = loadLevelProgress(d) || 1;
    }
  } catch (e) {}
  return levels;
}

function _playerLevelLine(difficulty) {
  var identity = _getClientIdentity();
  var s = (typeof stats !== 'undefined' && stats) ? stats : {};
  var diff = String(difficulty || s.lastDifficulty || 'easy');
  var diffLabel = diff.charAt(0).toUpperCase() + diff.slice(1);
  var levels = _levelSummary();
  var level = levels[diff] || (s.highestLevel || 1);
  return identity.name + ' / ' + diffLabel + ' LEVEL ' + level;
}

function _insightField(name, value, inline) {
  var v = (value === undefined || value === null || value === '') ? '-' : String(value);
  v = v.replace(/@(everyone|here)/gi, '@\u200b$1').slice(0, 1000);
  return { name: name, value: v, inline: !!inline };
}

function _loadInsightQueue() {
  try {
    var queue = JSON.parse(localStorage.getItem(INSIGHT_QUEUE_KEY) || '[]');
    return Array.isArray(queue) ? queue : [];
  } catch (e) { return []; }
}

function _saveInsightQueue(queue) {
  try {
    localStorage.setItem(INSIGHT_QUEUE_KEY, JSON.stringify(queue.slice(-INSIGHT_QUEUE_MAX)));
  } catch (e) {}
}

var _insightFlushing = false;
function flushInsightQueue() {
  if (_insightFlushing) return Promise.resolve();
  if (!WEBHOOK_URL || _isAutomatedClient()) return Promise.resolve();
  try { if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(); } catch (e) {}
  if (!_loadInsightQueue().length) return Promise.resolve();
  _insightFlushing = true;
  function sendNext() {
    var queue = _loadInsightQueue();
    if (!queue.length) return Promise.resolve();
    var payload = queue[0];
    return fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).then(function (res) {
      if (!res || !res.ok) throw new Error('insight queue send failed: ' + (res && res.status));
      var latest = _loadInsightQueue();
      latest.shift();
      _saveInsightQueue(latest);
      return sendNext();
    }).catch(function () {});
  }
  return sendNext().then(function () { _insightFlushing = false; }, function () { _insightFlushing = false; });
}

function enqueueUsageInsight(payload) {
  try {
    var queue = _loadInsightQueue();
    queue.push(payload);
    _saveInsightQueue(queue);
    flushInsightQueue();
  } catch (e) {}
}

function publishUsageInsight(title, fields, color, description) {
  if (!WEBHOOK_URL || _isAutomatedClient()) return;
  var identity = _getClientIdentity();
  var playerLabel = identity.name + (identity.id !== 'unknown' ? ' \u00b7 `' + identity.id.slice(0, 8) + '`' : '');
  var allFields = [_insightField('Player', playerLabel, true)].concat((fields || []).map(function (f) {
    return _insightField(f.name, f.value, f.inline);
  }));
  var embed = {
    title: title || 'Ascendoku Usage Insight',
    color: typeof color === 'number' ? color : 0x3b82f6,
    fields: allFields,
    footer: { text: 'Ascendoku v' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?') },
    timestamp: new Date().toISOString()
  };
  if (description) embed.description = String(description).replace(/@(everyone|here)/gi, '@\u200b$1').slice(0, 2000);
  enqueueUsageInsight({ allowed_mentions: { parse: [] }, embeds: [embed] });
}

function recordFunnelEvent(stage, extra) {
  try {
    if (!stage || _isAutomatedClient()) return;
    var stages = [];
    try { stages = JSON.parse(localStorage.getItem(FUNNEL_STAGES_KEY) || '[]'); } catch (e) {}
    if (!Array.isArray(stages)) stages = [];
    if (stages.indexOf(stage) !== -1) return;
    stages.push(stage);
    try { localStorage.setItem(FUNNEL_STAGES_KEY, JSON.stringify(stages)); } catch (e) {}
    var identity = _getClientIdentity();
    var s = (typeof stats !== 'undefined' && stats) ? stats : {};
    var levels = _levelSummary();
    var diff = (extra && extra.difficulty) || (s.lastDifficulty || 'easy');
    var diffLabel = String(diff).charAt(0).toUpperCase() + String(diff).slice(1);
    var level = (extra && extra.level) || levels[diff] || 1;
    var funnelPath = FUNNEL_ORDER.filter(function (x) { return stages.indexOf(x) !== -1; }).join(' \u2192 ');
    publishUsageInsight('\ud83e\udded Funnel: ' + stage, [
      { name: 'Stage', value: stage, inline: true },
      { name: 'Current Level', value: diffLabel + ' LEVEL ' + level, inline: true },
      { name: 'Total Games', value: String(s.totalGames || 0), inline: true },
      { name: 'Funnel Progress', value: funnelPath || stage, inline: false }
    ], 0x8b5cf6, identity.name + ' / ' + diffLabel + ' LEVEL ' + level);
  } catch (e) {}
}

function recordDailyActivity() {
  try {
    if (_isAutomatedClient()) return;
    var today = _currentDateStamp();
    if (localStorage.getItem(DAILY_ACTIVITY_KEY) === today) return;
    var s = (typeof stats !== 'undefined' && stats) ? stats : {};
    var st = (typeof streak !== 'undefined' && streak) ? streak : {};
    var rankName = 'Unranked';
    try { if (typeof getRank === 'function') rankName = getRank(s.totalXp || 0).name; } catch (e) {}
    var levels = _levelSummary();
    var identity = _getClientIdentity();
    var client = 'Browser';
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) client = 'PWA';
    } catch (e) {}
    publishUsageInsight('\ud83d\udcc8 Daily Active User', [
      { name: 'Rank', value: rankName + ' \u00b7 ' + (s.totalXp || 0) + ' XP', inline: true },
      { name: 'Highest Level', value: String(s.highestLevel || 1), inline: true },
      { name: 'Levels (E/M/H/I)', value: levels.easy + ' / ' + levels.medium + ' / ' + levels.hard + ' / ' + levels.impossible, inline: true },
      { name: 'Total Games', value: String(s.totalGames || 0), inline: true },
      { name: 'Streak', value: String(st.count || 0) + ' days', inline: true },
      { name: 'Client', value: client, inline: true }
    ], 0x22c55e, identity.name + ' / Easy LEVEL ' + levels.easy + ' \u00b7 Medium LEVEL ' + levels.medium + ' \u00b7 Hard LEVEL ' + levels.hard + ' \u00b7 Impossible LEVEL ' + levels.impossible);
    localStorage.setItem(DAILY_ACTIVITY_KEY, today);
    recordFunnelEvent('visit');
  } catch (e) {}
}

function recordLevelProgress(info) {
  if (!info) return;
  var title = '\ud83c\udfaf Level Complete';
  if (info.mode === 'daily') title = '\ud83d\udcc5 Daily Challenge Solved';
  else if (info.mode === 'challenge') title = '\u2694\ufe0f Challenge Solved';
  var fields = [];
  if (info.mode === 'normal') {
    fields.push({ name: 'Level Completed', value: String(info.levelCompleted || '-'), inline: true });
    fields.push({ name: 'Next Level', value: String(info.nextLevel || '-'), inline: true });
  }
  fields.push({ name: 'Difficulty', value: info.difficulty || '-', inline: true });
  fields.push({ name: 'Rank', value: (info.rank || '-') + ' \u00b7 ' + (info.totalXp || 0) + ' XP', inline: true });
  fields.push({ name: 'Highest Level', value: String(info.highestLevel || 1), inline: true });
  fields.push({ name: 'Total Games', value: String(info.totalGames || 0), inline: true });
  if (info.xpEarned !== undefined) fields.push({ name: 'XP Earned', value: '+' + info.xpEarned, inline: true });
  if (info.time !== undefined) fields.push({ name: 'Time', value: String(info.time) + 's', inline: true });
  var levelLine = _playerLevelLine(info.difficulty);
  if (info.mode === 'normal' && info.levelCompleted) {
    var identity = _getClientIdentity();
    var diffLabel = String(info.difficulty || 'easy');
    diffLabel = diffLabel.charAt(0).toUpperCase() + diffLabel.slice(1);
    levelLine = identity.name + ' / ' + diffLabel + ' LEVEL ' + info.levelCompleted;
  }
  publishUsageInsight(title, fields, 0xf59e0b, levelLine);
  if (typeof recordFunnelEvent === 'function') {
    recordFunnelEvent('first_solve', { difficulty: info.difficulty, level: info.levelCompleted || info.highestLevel || 1 });
    if (info.mode === 'daily') recordFunnelEvent('daily_solve', { difficulty: info.difficulty, level: info.highestLevel || 1 });
  }
}

function setupErrorReporting() {
  window.onerror = function (msg, url, line, col, err) {
    reportError('window.onerror: ' + msg, err);
    return true;
  };
  window.addEventListener('unhandledrejection', function (e) {
    reportError('Unhandled Promise rejection', e.reason);
  });
}

setupErrorReporting();

try {
  window.addEventListener('online', function () { flushInsightQueue(); });
} catch (e) {}
