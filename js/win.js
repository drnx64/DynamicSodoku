// ============================================================
// 12. Win Dialog & XP Awarding
// ============================================================
function fireConfetti() {
  log('[win] fireConfetti()');
  const colors = ['#dc2626', '#f59e0b', '#16a34a', '#2563eb', '#8b5cf6', '#ec4899', '#06b6d4'];
  const container = document.getElementById('confettiContainer');
  if (!container) { log('[win] WARN: #confettiContainer not found'); return; }
  container.innerHTML = '';
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.width = (Math.random() * 6 + 4) + 'px';
    piece.style.height = (Math.random() * 6 + 4) + 'px';
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    piece.style.animationDuration = (Math.random() * 2 + 1.5) + 's';
    piece.style.animationDelay = (Math.random() * 1.5) + 's';
    container.appendChild(piece);
  }
  setTimeout(() => container.innerHTML = '', 5000);
}

function showWinDialog() {
  log('[win] showWinDialog()');
  const baseDiff = resolveCustomDifficulty();
  const score = calcScore(baseDiff, state.timer, state.mistakes, state.hintsUsed);
  const comboMult = Math.min(state.maxCombo || 0, 9) / 10;
  const comboBonus = Math.round(score * comboMult);
  let modeMult = 1;
  if (state.playMode === 'hardcore') modeMult *= 1.5;
  if (state.isBossLevel) modeMult *= 1.5;
  const modeBonus = Math.round((score + comboBonus) * (modeMult - 1));
  let totalEarned = score + comboBonus + modeBonus;
  const prevXp = stats.totalXp;
  const prevRank = getRank(prevXp);

  document.getElementById('winTime').textContent = formatTime(state.timer);
  document.getElementById('winMistakes').textContent = String(state.mistakes);
  document.getElementById('winHints').textContent = String(state.hintsUsed);

  const diffNames = { easy: 'Easy', medium: 'Medium', hard: 'Hard', impossible: 'Impossible' };
  const customLabel = state.difficulty === 'custom' ? 'Custom' : null;

  const dailyBonus = state.isDaily ? calcDailyBonus() : 0;
  if (state.isDaily && !state.isArchive) {
    totalEarned += dailyBonus;
    markDailyDone();
    stats.dailyChallengesDone = (stats.dailyChallengesDone || 0) + 1;
    const archive = stats.dailyArchive || [];
    const today = todayStr();
    if (!archive.includes(today)) {
      archive.push(today);
      stats.dailyArchive = archive;
    }
    document.getElementById('winSubtitle').textContent = 'Daily Challenge completed!';
    updateStreak();
  } else if (state.isDaily && state.isArchive) {
    document.getElementById('winSubtitle').textContent = 'Archive replay solved!';
  } else if (state.isChallenge && state.challengeTarget) {
    const targetName = state.challengeTarget.name || 'Friend';
    if (!state.challengeTarget.time) {
      document.getElementById('winSubtitle').textContent = 'Challenge complete!';
    } else if (state.timer < state.challengeTarget.time) {
      document.getElementById('winSubtitle').textContent = 'You beat ' + targetName + '!';
    } else {
      document.getElementById('winSubtitle').textContent = targetName + ' beat you (' + formatTime(state.challengeTarget.time) + ')';
    }
  } else {
    document.getElementById('winSubtitle').textContent = (customLabel || diffNames[baseDiff]) + ' puzzle solved!';
  }
  if (state.playMode === 'rush') {
    state.rushSolved = (state.rushSolved || 0) + 1;
    stats.rushBest = Math.max(stats.rushBest || 0, state.rushSolved);
    document.getElementById('winSubtitle').textContent = 'Rush: ' + state.rushSolved + ' solved! ' + formatTime(state.timer) + ' left';
  } else if (state.playMode === 'hardcore') {
    document.getElementById('winSubtitle').textContent = 'Hardcore ' + (customLabel || diffNames[baseDiff]) + ' solved! x1.5 XP';
  } else if (state.isBossLevel) {
    document.getElementById('winSubtitle').textContent = 'Boss level ' + state.currentLevel + ' defeated! x1.5 XP';
  }

  const levelInfo = document.getElementById('winLevelInfo');
  const levelNum = document.getElementById('winLevelNum');
  let levelCompleted = null;
  if (!state.isDaily && !state.isChallenge) {
    levelInfo.style.display = 'inline-block';
    levelNum.textContent = state.currentLevel;
    const diff = baseDiff;
    if (stats.highestLevel === undefined || state.currentLevel > stats.highestLevel) stats.highestLevel = state.currentLevel;
    if (state.currentLevel > (stats.highestLevelByDifficulty[diff] || 0)) stats.highestLevelByDifficulty[diff] = state.currentLevel;
    levelCompleted = state.currentLevel;
    state.currentLevel++;
  } else {
    levelInfo.style.display = 'none';
  }

  if (!stats.firstGameDate) stats.firstGameDate = todayStr();
  stats.totalGames++;
  trackBonusGame();
  stats._lastRankName = prevRank.name;
  stats.totalXp += totalEarned;
  if (typeof addWeeklyXp === 'function') addWeeklyXp(totalEarned);
  stats.totalTime += state.timer;
  stats.gamesByDifficulty[baseDiff] = (stats.gamesByDifficulty[baseDiff] || 0) + 1;
  stats.lastDifficulty = baseDiff;
  stats.totalMistakes = (stats.totalMistakes || 0) + state.mistakes;
  if (stats.bestTimes[baseDiff] === undefined || state.timer < stats.bestTimes[baseDiff]) stats.bestTimes[baseDiff] = state.timer;
  if (streak.count > stats.bestStreak) stats.bestStreak = streak.count;
  if (state.mistakes === 0) stats.flawlessCount = (stats.flawlessCount || 0) + 1;
  if (state.mistakes === 0) earnSecondChance();
  if (state.isDaily) earnSecondChance();
  if (state.currentLevel % 5 === 0 && !state.isDaily) earnSecondChance();
  if (state.hintsUsed === 0) stats.puzzlesNoHints = (stats.puzzlesNoHints || 0) + 1;

  // Activity + performance analytics for the stats page
  if (!stats.dailyActivity || typeof stats.dailyActivity !== 'object') stats.dailyActivity = {};
  var todayKey = todayStr();
  stats.dailyActivity[todayKey] = (stats.dailyActivity[todayKey] || 0) + 1;
  stats.bestDailyCount = Math.max(stats.bestDailyCount || 0, stats.dailyActivity[todayKey]);
  if (!Array.isArray(stats.hourly) || stats.hourly.length !== 24) stats.hourly = new Array(24).fill(0);
  stats.hourly[new Date().getHours()] = (stats.hourly[new Date().getHours()] || 0) + 1;
  stats.maxCombo = Math.max(stats.maxCombo || 0, state.maxCombo || 0);
  if (state.mistakes === 0) {
    if (!stats.flawlessByDifficulty) stats.flawlessByDifficulty = { easy: 0, medium: 0, hard: 0, impossible: 0 };
    stats.flawlessByDifficulty[baseDiff] = (stats.flawlessByDifficulty[baseDiff] || 0) + 1;
  }
  if (!stats.modeCounts) stats.modeCounts = {};
  var modeKey = state.playMode || 'classic';
  stats.modeCounts[modeKey] = (stats.modeCounts[modeKey] || 0) + 1;
  saveStats();

  const newRank = getRank(stats.totalXp);
  const leveledUp = newRank.name !== prevRank.name;
  log('[win] stats updated', { score, comboMult, comboBonus, totalEarned, newTotalXp: stats.totalXp, prevRank: prevRank.name, newRank: newRank.name, leveledUp });
  if (typeof recordLevelProgress === 'function') {
    recordLevelProgress({
      difficulty: baseDiff,
      mode: state.isDaily ? 'daily' : (state.isChallenge ? 'challenge' : 'normal'),
      levelCompleted: levelCompleted,
      nextLevel: state.currentLevel,
      highestLevel: stats.highestLevel || 1,
      rank: newRank.name,
      totalXp: stats.totalXp,
      totalGames: stats.totalGames,
      xpEarned: totalEarned,
      time: state.timer
    });
  }

  const nextRank = getNextRank(stats.totalXp);
  const isMaxRank = nextRank.name === newRank.name;
  const rankDenom = isMaxRank ? 1 : (nextRank.xp - newRank.xp || 1);
  const newProgress = isMaxRank ? 100 : ((stats.totalXp - newRank.xp) / rankDenom) * 100;
  let prevProgress, oldRankProgress;
  if (leveledUp) {
    prevProgress = 0;
    const oldNextRank = getNextRank(prevXp);
    const oldDenom = oldNextRank.xp - prevRank.xp || 1;
    oldRankProgress = Math.min(100, ((prevXp - prevRank.xp) / oldDenom) * 100);
  } else if (isMaxRank) {
    prevProgress = 100;
    oldRankProgress = 100;
  } else {
    const prevDenom = nextRank.xp - newRank.xp || 1;
    prevProgress = Math.min(100, Math.max(0, ((prevXp - newRank.xp) / prevDenom) * 100));
    oldRankProgress = prevProgress;
  }

  document.getElementById('winRankCurrent').textContent = newRank.name;
  document.getElementById('winRankCurrentIcon').innerHTML = rankSvgImg(newRank.name, 16);
  document.getElementById('winRankNext').textContent = isMaxRank ? 'MAX RANK' : nextRank.name;
  document.getElementById('winRankNextIcon').innerHTML = isMaxRank ? '' : rankSvgImg(nextRank.name, 16);
  document.getElementById('winRankBarFill').style.width = prevProgress + '%';
  document.getElementById('winRankBarText').textContent = Math.round(rankDenom * prevProgress / 100) + ' / ' + rankDenom + ' XP';
  document.getElementById('winRankProgress').classList.add('has-text');
  document.getElementById('winRankProgress').style.display = 'block';

  const winXpEl = document.getElementById('winXp');
  winXpEl.textContent = '0';
  const comboEl = document.getElementById('winComboBonus');
  if (comboEl) {
    comboEl.style.display = state.maxCombo >= 2 ? 'inline' : 'none';
    if (state.maxCombo >= 2) comboEl.textContent = ' (incl. x' + (state.maxCombo > 9 ? 9 : state.maxCombo) + ' combo +' + comboBonus + ')';
  }
  const bdEl = document.getElementById('winXpBreakdown');
  if (bdEl) {
    const cappedCombo = state.maxCombo > 9 ? 9 : state.maxCombo;
    const parts = ['<b>' + score + '</b> base'];
    if (comboBonus > 0) parts.push('+ <b>' + comboBonus + '</b> combo x' + cappedCombo);
    if (modeBonus > 0) parts.push('+ <b>' + modeBonus + '</b> ' + (state.playMode === 'hardcore' ? 'hardcore' : 'boss') + ' bonus');
    if (state.isDaily && !state.isArchive && dailyBonus > 0) parts.push('+ <b>' + dailyBonus + '</b> daily bonus');
    parts.push('= <b>' + totalEarned + '</b> XP');
    bdEl.innerHTML = parts.join(' ');
    bdEl.style.display = 'block';
  }
  const levelUpEl = document.getElementById('winLevelUp');
  if (leveledUp) {
    levelUpEl.style.display = 'none';
    levelUpEl.innerHTML = rankSvgImg(newRank.name, 18) + '\u2002&#8593; ' + newRank.name + '!';
  } else {
    levelUpEl.style.display = 'none';
  }

  const nextBtn = document.getElementById('winNext');
  if (state.playMode === 'rush') {
    nextBtn.textContent = 'Next Puzzle';
  } else if (!state.isDaily && !state.isChallenge) {
    nextBtn.textContent = 'Next Level';
  } else {
    nextBtn.textContent = 'Back to Menu';
  }

  if (window.AscendokuChallenge) {
    try { window.AscendokuChallenge.setupWinUI(); }
    catch (e) { log('[win] challenge win UI error', e); }
  }

  checkAchievements(baseDiff, state.mistakes, state.hintsUsed, state.notesUsed, totalEarned, state.settings.autoCandidates);
  if (state.playMode === 'rush') state._rushRemaining = state.timer;
  clearGame();
  addScoreToLeaderboard(state.settings.playerName || 'Player', Math.round(totalEarned), baseDiff);
  fireConfetti();

  function animateBar(from, to, dur, maxXp, onDone) {
    const bar = document.getElementById('winRankBarFill');
    const barText = document.getElementById('winRankBarText');
    const steps = Math.ceil(dur / 16);
    let step = 0;
    function tick() {
      step++;
      const t = Math.min(step / steps, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      const current = from + (to - from) * ease;
      bar.style.width = current + '%';
      barText.textContent = Math.round(maxXp * current / 100) + ' / ' + maxXp + ' XP';
      winXpEl.textContent = Math.round(totalEarned * ease);
      if (t < 1) requestAnimationFrame(tick);
      else {
        bar.style.width = to + '%';
        barText.textContent = Math.round(maxXp * to / 100) + ' / ' + maxXp + ' XP';
        winXpEl.textContent = totalEarned;
        if (onDone) onDone();
      }
    }
    requestAnimationFrame(tick);
  }

  function showRankupOverlay() {
    log('[win] showing rank-up overlay');
    const overlay = document.getElementById('rankupOverlay');
    if (!overlay) return;
    document.getElementById('rankupOldIcon').innerHTML = rankSvgImg(prevRank.name, 80);
    document.getElementById('rankupNewIcon').innerHTML = rankSvgImg(newRank.name, 80);
    document.getElementById('rankupOldName').textContent = prevRank.name;
    document.getElementById('rankupNewName').textContent = newRank.name;
    document.getElementById('rankupEarnedXp').textContent = totalEarned;
    overlay.classList.add('open');
    setTimeout(() => {
      overlay.classList.remove('open');
      document.getElementById('winRankCurrent').textContent = newRank.name;
      document.getElementById('winRankCurrentIcon').innerHTML = rankSvgImg(newRank.name, 16);
      const nr = getNextRank(stats.totalXp);
      const nrName = nr.name === newRank.name ? 'MAX RANK' : nr.name;
      document.getElementById('winRankNext').textContent = nrName;
      document.getElementById('winRankNextIcon').innerHTML = nrName === 'MAX RANK' ? '' : rankSvgImg(nr.name, 16);
      document.getElementById('winRankBarFill').style.width = '0%';
      document.getElementById('winRankBarText').textContent = '0 / ' + rankDenom + ' XP';
      winXpEl.textContent = '0';
      setTimeout(() => {
        animateBar(0, Math.min(100, newProgress), 700, rankDenom, () => {
          levelUpEl.style.display = 'inline-block';
          levelUpEl.style.animation = 'pop 0.3s ease';
        });
      }, 300);
    }, 3800);
  }

  function openNormal() {
    const winOverlay = document.getElementById('winOverlay');
    if (!winOverlay) return;
    winOverlay.classList.add('open');
    updateMenuUI();
    document.getElementById('winRankBarFill').style.width = prevProgress + '%';
    setTimeout(() => {
      animateBar(prevProgress, Math.min(100, newProgress), 1000, rankDenom);
    }, 400);
  }

  if (leveledUp) {
    setTimeout(() => {
      const winOverlay = document.getElementById('winOverlay');
      if (!winOverlay) return;
      winOverlay.classList.add('open');
      updateMenuUI();
      const oldNext = getNextRank(prevXp);
      const oldRange = oldNext.xp - prevRank.xp || 1;
      document.getElementById('winRankCurrent').textContent = prevRank.name;
      document.getElementById('winRankCurrentIcon').innerHTML = rankSvgImg(prevRank.name, 16);
      const oldNextName = oldNext.name === prevRank.name ? 'MAX RANK' : oldNext.name;
      document.getElementById('winRankNext').textContent = oldNextName;
      document.getElementById('winRankNextIcon').innerHTML = oldNextName === 'MAX RANK' ? '' : rankSvgImg(oldNext.name, 16);
      document.getElementById('winRankBarFill').style.width = oldRankProgress + '%';
      document.getElementById('winRankBarText').textContent = Math.round(oldRange * oldRankProgress / 100) + ' / ' + oldRange + ' XP';
      setTimeout(() => {
        animateBar(oldRankProgress, 100, 700, oldRange, showRankupOverlay);
      }, 400);
    }, 100);
  } else {
    openNormal();
  }
}

function updateStreak() {
  log('[win] updateStreak()');
  const today = todayStr();
  if (streak.lastDate === today) { log('[win] updateStreak: already updated today'); return; }
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.getFullYear() + '-' + String(yesterday.getMonth()+1).padStart(2,'0') + '-' + String(yesterday.getDate()).padStart(2,'0');

  if (streak.lastDate === yStr) {
    streak.count++;
    log('[win] streak continued', { newCount: streak.count });
  } else if (streak.lastDate !== today) {
    streak.count = 1;
    log('[win] new streak started');
  }
  streak.lastDate = today;
  saveStreak();

  loadBonus();
  if (!bonusChallenge._claimedMilestones) bonusChallenge._claimedMilestones = [];
  for (const m of STREAK_MILESTONES) {
    if (streak.count >= m.days && !bonusChallenge._claimedMilestones.includes(m.days)) {
      log('[win] streak milestone reached', { days: m.days, xp: m.xp });
      bonusChallenge._claimedMilestones.push(m.days);
      stats.totalXp = (stats.totalXp || 0) + m.xp;
      grantStreakFreeze(1);
      saveStats();
      saveBonus();
      showMilestoneRewardToast(m);
    }
  }
}

function showMilestoneRewardToast(m) {
  log('[win] showMilestoneRewardToast()', { label: m.label });
  if (m.days === 365) {
    if (!stats.achievements) stats.achievements = [];
    if (!stats.achievements.includes('yearStreak')) stats.achievements.push('yearStreak');
    saveStats();
  }
  const toast = document.getElementById('toast');
  if (!toast) { log('[win] WARN: #toast not found'); return; }
  toast.innerHTML =
    '<div style="background:linear-gradient(135deg,#1a1a2e,#16213e);border:2px solid var(--xp-gold);border-radius:12px;padding:14px 20px;text-align:center;box-shadow:0 8px 32px rgba(251,191,36,0.3);">' +
    '<div style="font-size:28px;margin-bottom:4px;"><svg width="28" height="28" viewBox="0 0 24 24"><use href="#ico-party"/></svg></div>' +
    '<div style="font-size:15px;font-weight:800;color:var(--xp-gold);">' + m.label + '</div>' +
    '<div style="font-size:13px;color:#ccc;margin-top:2px;">+' + m.xp + ' XP Bonus!</div>' +
    '<div style="font-size:12px;color:#9be3ff;margin-top:2px;">\u2744\ufe0f +1 Streak Freeze</div>' +
    '</div>';
  toast.classList.add('open');
  setTimeout(() => toast.classList.remove('open'), 3000);
}
