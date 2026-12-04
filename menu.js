/**
 * menu.js
 * -------
 * Manages Main Menu navigation, Level Selection, How to Play,
 * Settings controls, and opening the Level 1 / Level 2 placeholder screens.
 *
 * Authentication checks remain separated in auth-service.js and auth-guard.js.
 */

const SETTINGS_STORAGE_KEY = "rhythm_workshop_settings";

// Metadata for the two workshop levels
const LEVEL_DATA = {
  1: {
    badge: "Level 1 — Easy",
    title: "Guided Workshop",
    summary:
      "Goal: Complete 4 simple seam patterns using A/← (Left) and D/→ (Right). Watch your timer, spool thread, and string tension!"
  },
  2: {
    badge: "Level 2 — Medium",
    title: "Dual Bobbin Challenge",
    summary:
      "Goal: Complete 5 dual-bobbin patterns! Press 1/2 (or click bobbins) to switch lanes, and A/← or D/→ to wind."
  }
};

/**
 * Protects screen navigation: redirects to login.html if the demo session is missing.
 */
function ensureAuthenticated() {
  if (typeof AuthService === "undefined" || !AuthService.isLoggedIn()) {
    window.location.replace("login.html");
    return false;
  }
  return true;
}

/**
 * Switches smoothly between workshop screens inside index.html.
 */
function showScreen(targetId) {
  if (!ensureAuthenticated()) return;

  const screens = document.querySelectorAll(".screen");
  screens.forEach((screen) => {
    screen.classList.remove("is-active");
    screen.hidden = true;
  });

  const targetScreen = document.getElementById(targetId);
  if (!targetScreen) return;

  targetScreen.hidden = false;
  // Trigger transition on the next animation frame after removing hidden
  requestAnimationFrame(() => {
    targetScreen.classList.add("is-active");
  });

  // Stop the Canvas animation loop when navigating away from the game screen
  if (targetId !== "gamePlaceholderScreen" && window.RhythmGame) {
    window.RhythmGame.returnToMenu();
  }
}

/**
 * Marks a level card as selected in the Level Selection grid.
 */
function selectLevelCard(levelNumber) {
  const cards = document.querySelectorAll(".level-card");
  cards.forEach((card) => {
    const isMatch = Number(card.getAttribute("data-level")) === levelNumber;
    card.classList.toggle("is-selected", isMatch);
  });
}

function getLevelMetadata(levelNumber) {
  if (typeof LevelConfig !== "undefined") {
    const cfg = LevelConfig.getLevel(levelNumber);
    return {
      badge: `Level ${cfg.level} — ${cfg.difficulty}`,
      title: cfg.name,
      summary: cfg.description,
      cfg
    };
  }
  return LEVEL_DATA[levelNumber] || LEVEL_DATA[1];
}

/**
 * Renders all 10 level cards in #levelsGrid with locked/unlocked/completed states.
 */
function renderLevelSelection() {
  const grid = document.getElementById("levelsGrid");
  const summaryEl = document.getElementById("levelProgressSummary");
  if (!grid) return;

  const levels =
    typeof LevelConfig !== "undefined"
      ? LevelConfig.getAllLevels()
      : [1, 2].map((n) => ({
          level: n,
          name: LEVEL_DATA[n].title,
          difficulty: n === 2 ? "Medium" : "Easy",
          description: LEVEL_DATA[n].summary,
          bobbins: n,
          patternsToComplete: n === 2 ? 5 : 4,
          startingTimer: n === 2 ? 75 : 90
        }));

  const progressSummary =
    typeof ProgressManager !== "undefined"
      ? ProgressManager.getSummary()
      : {
          completedCount: 0,
          totalLevels: levels.length,
          highestUnlockedLevel: 1,
          allLevelsCompleted: false,
          totalBestScore: 0
        };

  if (summaryEl) {
    const completeTag = progressSummary.allLevelsCompleted
      ? " • Master Luthier Complete!"
      : "";
    summaryEl.textContent = `Completed: ${progressSummary.completedCount} / ${progressSummary.totalLevels} • Unlocked: Level ${progressSummary.highestUnlockedLevel} • Total Best Score: ${progressSummary.totalBestScore}${completeTag}`;
  }

  grid.innerHTML = "";
  levels.forEach((lvl) => {
    const stats =
      typeof ProgressManager !== "undefined"
        ? ProgressManager.getLevelStats(lvl.level)
        : {
            level: lvl.level,
            unlocked: lvl.level === 1,
            completed: false,
            bestScore: 0,
            highestCombo: 0
          };

    const card = document.createElement("article");
    card.className = "level-card";
    if (stats.completed) card.classList.add("is-completed");
    else if (stats.unlocked) card.classList.add("is-unlocked");
    else card.classList.add("is-locked");
    card.setAttribute("data-level", String(lvl.level));
    card.setAttribute("tabindex", stats.unlocked ? "0" : "-1");

    const statusBadgeText = stats.completed
      ? "✓ Completed"
      : stats.unlocked
      ? "Unlocked"
      : "🔒 Locked";
    const statusClass = stats.completed
      ? "status-completed"
      : stats.unlocked
      ? "status-unlocked"
      : "status-locked";

    const statsLine = stats.completed
      ? `Best: ${stats.bestScore} pts • ${stats.highestCombo}x`
      : `${lvl.bobbins} ${lvl.bobbins === 1 ? "Bobbin" : "Bobbins"} • ${lvl.patternsToComplete} Seams • ${lvl.startingTimer}s`;

    const btnLabel = stats.completed
      ? `Replay Level ${lvl.level}`
      : stats.unlocked
      ? `Play Level ${lvl.level}`
      : "Locked";

    card.innerHTML = `
      <div class="level-meta">
        <span class="level-tag">Level ${lvl.level}</span>
        <span class="difficulty-badge">${lvl.difficulty}</span>
      </div>
      <div class="level-status-row">
        <span class="level-status-badge ${statusClass}">${statusBadgeText}</span>
        <span class="level-mini-stats">${statsLine}</span>
      </div>
      <h3 class="level-name">${lvl.name}</h3>
      <p class="level-desc">${lvl.description}</p>
      <button type="button" class="btn-workshop ${
        stats.unlocked ? "btn-primary" : "btn-secondary"
      } play-level-btn" data-level="${lvl.level}" ${stats.unlocked ? "" : "disabled"}>
        ${btnLabel}
      </button>
    `;
    grid.appendChild(card);
  });
}

window.renderLevelSelection = renderLevelSelection;

/**
 * Opens the selected level if unlocked, refusing locked levels.
 */
function openLevelPlaceholder(levelNumber) {
  if (!ensureAuthenticated()) return;

  const lvl = Number(levelNumber);
  if (typeof ProgressManager !== "undefined" && !ProgressManager.isLevelUnlocked(lvl)) {
    return false;
  }

  const levelInfo = getLevelMetadata(lvl);
  if (!levelInfo) return false;

  selectLevelCard(lvl);

  const badgeEl = document.getElementById("placeholderLevelBadge");
  const titleEl = document.getElementById("placeholderLevelTitle");
  const summaryEl = document.getElementById("placeholderLevelSummary");

  if (badgeEl) badgeEl.textContent = levelInfo.badge;
  if (titleEl) titleEl.textContent = levelInfo.title;
  if (summaryEl) summaryEl.textContent = levelInfo.summary;

  showScreen("gamePlaceholderScreen");

  if (typeof window.renderGamePlaceholder === "function") {
    window.renderGamePlaceholder(lvl, levelInfo);
  }
  return true;
}

window.openLevelPlaceholder = openLevelPlaceholder;

/**
 * Loads audio preference values from localStorage with safe defaults.
 */
function loadSettings() {
  const defaults = {
    musicVolume: 70,
    sfxVolume: 80,
    sfxEnabled: true
  };

  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);

    return {
      musicVolume:
        typeof parsed.musicVolume === "number" ? parsed.musicVolume : defaults.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === "number" ? parsed.sfxVolume : defaults.sfxVolume,
      sfxEnabled:
        typeof parsed.sfxEnabled === "boolean" ? parsed.sfxEnabled : defaults.sfxEnabled
    };
  } catch (error) {
    return defaults;
  }
}

/**
 * Saves audio preferences locally (no sensitive data).
 */
function saveSettings(settings) {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

/**
 * Sets up interactive Settings sliders, toggle switch, and live labels.
 */
function initSettingsPanel() {
  const musicSlider = document.getElementById("musicVolumeSlider");
  const musicValue = document.getElementById("musicVolumeValue");
  const sfxSlider = document.getElementById("sfxVolumeSlider");
  const sfxValue = document.getElementById("sfxVolumeValue");
  const sfxToggle = document.getElementById("sfxEnabledToggle");
  const sfxToggleText = document.getElementById("sfxToggleText");
  const statusEl = document.getElementById("settingsStatus");

  if (!musicSlider || !sfxSlider || !sfxToggle) return;

  const currentSettings = loadSettings();

  function syncSettingsUI(statusMessage) {
    musicSlider.value = String(currentSettings.musicVolume);
    musicValue.textContent = `${currentSettings.musicVolume}%`;

    sfxSlider.value = String(currentSettings.sfxVolume);
    sfxValue.textContent = currentSettings.sfxEnabled
      ? `${currentSettings.sfxVolume}%`
      : "Muted";

    sfxToggle.checked = currentSettings.sfxEnabled;
    sfxToggleText.textContent = currentSettings.sfxEnabled ? "Enabled" : "Disabled";

    sfxSlider.disabled = !currentSettings.sfxEnabled;
    const sfxRow = sfxSlider.closest(".setting-row");
    if (sfxRow) {
      sfxRow.classList.toggle("is-muted", !currentSettings.sfxEnabled);
    }

    if (statusMessage && statusEl) {
      statusEl.textContent = statusMessage;
    }
  }

  syncSettingsUI();
  if (typeof SoundFX !== "undefined") {
    SoundFX.setSettings(currentSettings);
  }

  musicSlider.addEventListener("input", () => {
    currentSettings.musicVolume = Number(musicSlider.value);
    saveSettings(currentSettings);
    if (typeof SoundFX !== "undefined") {
      SoundFX.setSettings(currentSettings);
    }
    syncSettingsUI(`Music volume set to ${currentSettings.musicVolume}% (saved locally).`);
  });

  sfxSlider.addEventListener("input", () => {
    currentSettings.sfxVolume = Number(sfxSlider.value);
    saveSettings(currentSettings);
    if (typeof SoundFX !== "undefined") {
      SoundFX.setSettings(currentSettings);
    }
    syncSettingsUI(
      `Sound effects volume set to ${currentSettings.sfxVolume}% (saved locally).`
    );
  });

  sfxToggle.addEventListener("change", () => {
    currentSettings.sfxEnabled = sfxToggle.checked;
    saveSettings(currentSettings);
    if (typeof SoundFX !== "undefined") {
      SoundFX.setSettings(currentSettings);
    }
    syncSettingsUI(
      currentSettings.sfxEnabled
        ? "Sound effects enabled (saved locally)."
        : "Sound effects disabled (saved locally)."
    );
  });

  // Reset Progress controls with inline confirmation
  const resetBtn = document.getElementById("resetProgressBtn");
  const confirmBox = document.getElementById("resetConfirmBox");
  const confirmBtn = document.getElementById("confirmResetProgressBtn");
  const cancelBtn = document.getElementById("cancelResetProgressBtn");

  if (resetBtn && confirmBox) {
    resetBtn.addEventListener("click", () => {
      confirmBox.hidden = false;
    });
  }
  if (cancelBtn && confirmBox) {
    cancelBtn.addEventListener("click", () => {
      confirmBox.hidden = true;
    });
  }
  if (confirmBtn && confirmBox) {
    confirmBtn.addEventListener("click", () => {
      if (typeof ProgressManager !== "undefined") {
        ProgressManager.resetProgress();
      }
      confirmBox.hidden = true;
      renderLevelSelection();
      syncSettingsUI("Workshop progress has been reset to Level 1.");
    });
  }
}

let isMenuInitialized = false;

/**
 * Connects all buttons for Main Menu, Level Selection, How to Play, and Settings.
 */
function initWorkshopNavigation() {
  if (isMenuInitialized) return;
  if (!ensureAuthenticated()) return;
  isMenuInitialized = true;

  // Main Menu buttons
  const playGameBtn = document.getElementById("playGameBtn");
  const levelSelectBtn = document.getElementById("levelSelectBtn");
  const howToPlayBtn = document.getElementById("howToPlayBtn");
  const settingsBtn = document.getElementById("settingsBtn");
  const backToLevelsBtn = document.getElementById("backToLevelsBtn");
  const resultLevelSelectBtn = document.getElementById("resultLevelSelectBtn");
  const resultNextLevelBtn = document.getElementById("resultNextLevelBtn");

  const openLevelSelect = () => {
    renderLevelSelection();
    showScreen("levelSelectScreen");
  };

  if (playGameBtn) {
    playGameBtn.addEventListener("click", openLevelSelect);
  }
  if (levelSelectBtn) {
    levelSelectBtn.addEventListener("click", openLevelSelect);
  }
  if (howToPlayBtn) {
    howToPlayBtn.addEventListener("click", () => showScreen("howToPlayScreen"));
  }
  if (settingsBtn) {
    settingsBtn.addEventListener("click", () => showScreen("settingsScreen"));
  }
  if (backToLevelsBtn) {
    backToLevelsBtn.addEventListener("click", openLevelSelect);
  }
  if (resultLevelSelectBtn) {
    resultLevelSelectBtn.addEventListener("click", openLevelSelect);
  }
  if (resultNextLevelBtn) {
    resultNextLevelBtn.addEventListener("click", () => {
      const current =
        window.RhythmGame && typeof window.RhythmGame.getCurrentLevel === "function"
          ? window.RhythmGame.getCurrentLevel()
          : 1;
      const total = typeof LevelConfig !== "undefined" ? LevelConfig.TOTAL_LEVELS : 10;
      if (current < total) {
        openLevelPlaceholder(current + 1);
      }
    });
  }

  // All "Back to Main Menu" buttons across secondary screens
  document.querySelectorAll(".back-to-menu-btn").forEach((button) => {
    button.addEventListener("click", () => showScreen("mainMenuScreen"));
  });

  // Delegated Level Selection grid clicks & keyboard selection
  const levelsGrid = document.getElementById("levelsGrid");
  if (levelsGrid) {
    levelsGrid.addEventListener("click", (event) => {
      const playBtn =
        event.target && typeof event.target.closest === "function"
          ? event.target.closest(".play-level-btn")
          : null;
      if (playBtn) {
        const levelNum = Number(playBtn.getAttribute("data-level"));
        openLevelPlaceholder(levelNum);
        return;
      }
      const card =
        event.target && typeof event.target.closest === "function"
          ? event.target.closest(".level-card")
          : null;
      if (card) {
        selectLevelCard(Number(card.getAttribute("data-level")));
      }
    });

    levelsGrid.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const card =
        event.target && typeof event.target.closest === "function"
          ? event.target.closest(".level-card")
          : null;
      if (!card) return;
      event.preventDefault();
      const levelNum = Number(card.getAttribute("data-level"));
      openLevelPlaceholder(levelNum);
    });
  }

  renderLevelSelection();

  // Connect Phase 5 Canvas game state preview buttons (Playing, Pause, Won, Game Over)
  document.querySelectorAll("[data-state-btn]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!ensureAuthenticated() || !window.RhythmGame) return;
      const targetState = button.getAttribute("data-state-btn");
      window.RhythmGame.setState(targetState);
    });
  });

  // Connect Phase 7 Thread-Winding Animation controls (Start, Stop, Reset, Colors)
  const animStartBtn = document.getElementById("animStartBtn");
  const animStopBtn = document.getElementById("animStopBtn");
  const animResetBtn = document.getElementById("animResetBtn");

  if (animStartBtn) {
    animStartBtn.addEventListener("click", () => {
      if (ensureAuthenticated() && window.RhythmGame) {
        window.RhythmGame.startAnimation();
      }
    });
  }
  if (animStopBtn) {
    animStopBtn.addEventListener("click", () => {
      if (ensureAuthenticated() && window.RhythmGame) {
        window.RhythmGame.stopAnimation();
      }
    });
  }
  if (animResetBtn) {
    animResetBtn.addEventListener("click", () => {
      if (ensureAuthenticated() && window.RhythmGame) {
        window.RhythmGame.resetAnimation();
      }
    });
  }

  document.querySelectorAll("[data-thread-color]").forEach((swatch) => {
    swatch.addEventListener("click", () => {
      if (!ensureAuthenticated() || !window.RhythmGame) return;
      const colorKey = swatch.getAttribute("data-thread-color");
      window.RhythmGame.setThreadColor(colorKey);
    });
  });

  initSettingsPanel();
}

document.addEventListener("DOMContentLoaded", initWorkshopNavigation);
