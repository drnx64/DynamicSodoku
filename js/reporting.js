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
// Discord usage insights (daily activity + level progress)
// ============================================================
var DAILY_ACTIVITY_KEY = 'sudoku_dau_ping_date';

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

function _insightField(name, value, inline) {
  var v = (value === undefined || value === null || value === '') ? '-' : String(value);
  v = v.replace(/@(everyone|here)/gi, '@\u200b$1').slice(0, 1000);
  return { name: name, value: v, inline: !!inline };
}

function publishUsageInsight(title, fields, color) {
  if (!WEBHOOK_URL || _isAutomatedClient()) return;
  var identity = _getClientIdentity();
  var playerLabel = identity.name + (identity.id !== 'unknown' ? ' \u00b7 `' + identity.id.slice(0, 8) + '`' : '');
  var allFields = [_insightField('Player', playerLabel, true)].concat((fields || []).map(function (f) {
    return _insightField(f.name, f.value, f.inline);
  }));
  var payload = {
    allowed_mentions: { parse: [] },
    embeds: [{
      title: title || 'Ascendoku Usage Insight',
      color: typeof color === 'number' ? color : 0x3b82f6,
      fields: allFields,
      footer: { text: 'Ascendoku v' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?') },
      timestamp: new Date().toISOString()
    }]
  };
  try {
    fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(function () {});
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
    var levels = { easy: 1, medium: 1, hard: 1, impossible: 1 };
    try {
      if (typeof loadLevelProgress === 'function') {
        for (var d in levels) levels[d] = loadLevelProgress(d);
      }
    } catch (e) {}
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
    ], 0x22c55e);
    localStorage.setItem(DAILY_ACTIVITY_KEY, today);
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
  publishUsageInsight(title, fields, 0xf59e0b);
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
