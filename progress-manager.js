/**
 * progress-manager.js
 * -------------------
 * Manages sequential level unlocking, completed levels, best scores, and
 * highest combos in localStorage with safe validation and reset support.
 * Passwords are NEVER stored here.
 */

const ProgressManager = (() => {
  const STORAGE_KEY = "rhythm_workshop_progress";
  const TOTAL_LEVELS =
    typeof LevelConfig !== "undefined" ? LevelConfig.TOTAL_LEVELS : 10;

  function createDefaultProgress() {
    return {
      highestUnlockedLevel: 1,
      completedLevels: [],
      bestScores: {},
      highestCombos: {},
      allLevelsCompleted: false
    };
  }

  function sanitizeProgress(raw) {
    const defaults = createDefaultProgress();
    if (!raw || typeof raw !== "object") return defaults;

    const highestUnlockedLevel = Math.max(
      1,
      Math.min(
        TOTAL_LEVELS,
        Math.floor(Number(raw.highestUnlockedLevel) || 1)
      )
    );

    const completedSet = new Set();
    if (Array.isArray(raw.completedLevels)) {
      for (const item of raw.completedLevels) {
        const lvl = Math.floor(Number(item));
        if (lvl >= 1 && lvl <= TOTAL_LEVELS) {
          completedSet.add(lvl);
        }
      }
    }
    const completedLevels = Array.from(completedSet).sort((a, b) => a - b);

    const bestScores = {};
    if (raw.bestScores && typeof raw.bestScores === "object") {
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const val = Number(raw.bestScores[i]);
        if (Number.isFinite(val) && val > 0) {
          bestScores[i] = Math.round(val);
        }
      }
    }

    const highestCombos = {};
    if (raw.highestCombos && typeof raw.highestCombos === "object") {
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const val = Number(raw.highestCombos[i]);
        if (Number.isFinite(val) && val > 0) {
          highestCombos[i] = Math.floor(val);
        }
      }
    }

    const maxCompleted =
      completedLevels.length > 0 ? completedLevels[completedLevels.length - 1] : 0;
    const derivedUnlocked = Math.min(
      TOTAL_LEVELS,
      Math.max(highestUnlockedLevel, maxCompleted + 1)
    );

    return {
      highestUnlockedLevel: derivedUnlocked,
      completedLevels,
      bestScores,
      highestCombos,
      allLevelsCompleted:
        Boolean(raw.allLevelsCompleted) || completedLevels.includes(TOTAL_LEVELS)
    };
  }

  function loadProgress() {
    try {
      if (typeof localStorage === "undefined") return createDefaultProgress();
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultProgress();
      return sanitizeProgress(JSON.parse(raw));
    } catch (err) {
      return createDefaultProgress();
    }
  }

  function saveProgress(progress) {
    const clean = sanitizeProgress(progress);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (err) {
      // Ignore storage quota errors safely
    }
    return clean;
  }

  function getProgress() {
    return loadProgress();
  }

  function isLevelUnlocked(levelNumber) {
    const lvl = Math.floor(Number(levelNumber));
    if (lvl < 1 || lvl > TOTAL_LEVELS) return false;
    return lvl <= loadProgress().highestUnlockedLevel;
  }

  function isLevelCompleted(levelNumber) {
    const lvl = Math.floor(Number(levelNumber));
    return loadProgress().completedLevels.includes(lvl);
  }

  function getLevelStats(levelNumber) {
    const lvl = Math.floor(Number(levelNumber));
    const progress = loadProgress();
    return {
      level: lvl,
      unlocked: lvl >= 1 && lvl <= progress.highestUnlockedLevel,
      completed: progress.completedLevels.includes(lvl),
      bestScore: progress.bestScores[lvl] || 0,
      highestCombo: progress.highestCombos[lvl] || 0
    };
  }

  function recordLevelCompletion(levelNumber, score = 0, highestCombo = 0) {
    const lvl = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(Number(levelNumber) || 1)));
    const progress = loadProgress();

    if (!progress.completedLevels.includes(lvl)) {
      progress.completedLevels.push(lvl);
      progress.completedLevels.sort((a, b) => a - b);
    }

    const nextUnlock = Math.min(TOTAL_LEVELS, lvl + 1);
    if (nextUnlock > progress.highestUnlockedLevel) {
      progress.highestUnlockedLevel = nextUnlock;
    }

    const cleanScore = Math.max(0, Math.round(Number(score) || 0));
    if (cleanScore > (progress.bestScores[lvl] || 0)) {
      progress.bestScores[lvl] = cleanScore;
    }

    const cleanCombo = Math.max(0, Math.floor(Number(highestCombo) || 0));
    if (cleanCombo > (progress.highestCombos[lvl] || 0)) {
      progress.highestCombos[lvl] = cleanCombo;
    }

    if (lvl === TOTAL_LEVELS || progress.completedLevels.length === TOTAL_LEVELS) {
      progress.allLevelsCompleted = true;
    }

    return saveProgress(progress);
  }

  function resetProgress() {
    const fresh = createDefaultProgress();
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      }
    } catch (err) {
      // Ignore storage errors safely
    }
    return fresh;
  }

  function getSummary() {
    const progress = loadProgress();
    let totalBestScore = 0;
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      totalBestScore += progress.bestScores[i] || 0;
    }
    return {
      totalLevels: TOTAL_LEVELS,
      completedCount: progress.completedLevels.length,
      highestUnlockedLevel: progress.highestUnlockedLevel,
      allLevelsCompleted: progress.allLevelsCompleted,
      totalBestScore
    };
  }

  return {
    STORAGE_KEY,
    TOTAL_LEVELS,
    getProgress,
    isLevelUnlocked,
    isLevelCompleted,
    getLevelStats,
    recordLevelCompletion,
    resetProgress,
    getSummary
  };
})();

if (typeof window !== "undefined") {
  window.ProgressManager = ProgressManager;
}
