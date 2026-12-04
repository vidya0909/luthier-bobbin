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

/**
 * Opens the Level 1 or Level 2 placeholder game screen without starting gameplay.
 */
function openLevelPlaceholder(levelNumber) {
  if (!ensureAuthenticated()) return;

  const levelInfo = LEVEL_DATA[levelNumber];
  if (!levelInfo) return;

  selectLevelCard(levelNumber);

  const badgeEl = document.getElementById("placeholderLevelBadge");
  const titleEl = document.getElementById("placeholderLevelTitle");
  const summaryEl = document.getElementById("placeholderLevelSummary");

  if (badgeEl) badgeEl.textContent = levelInfo.badge;
  if (titleEl) titleEl.textContent = levelInfo.title;
  if (summaryEl) summaryEl.textContent = levelInfo.summary;

  showScreen("gamePlaceholderScreen");

  // Ask script.js to draw the placeholder preview on the HTML5 canvas
  if (typeof window.renderGamePlaceholder === "function") {
    window.renderGamePlaceholder(levelNumber, levelInfo);
  }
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

  if (playGameBtn) {
    playGameBtn.addEventListener("click", () => showScreen("levelSelectScreen"));
  }
  if (levelSelectBtn) {
    levelSelectBtn.addEventListener("click", () => showScreen("levelSelectScreen"));
  }
  if (howToPlayBtn) {
    howToPlayBtn.addEventListener("click", () => showScreen("howToPlayScreen"));
  }
  if (settingsBtn) {
    settingsBtn.addEventListener("click", () => showScreen("settingsScreen"));
  }
  if (backToLevelsBtn) {
    backToLevelsBtn.addEventListener("click", () => showScreen("levelSelectScreen"));
  }
  if (resultLevelSelectBtn) {
    resultLevelSelectBtn.addEventListener("click", () => showScreen("levelSelectScreen"));
  }

  // All "Back to Main Menu" buttons across secondary screens
  document.querySelectorAll(".back-to-menu-btn").forEach((button) => {
    button.addEventListener("click", () => showScreen("mainMenuScreen"));
  });

  // Level cards: clicking a card highlights it; clicking Play Level 1/2 opens the placeholder
  document.querySelectorAll(".level-card").forEach((card) => {
    const levelNum = Number(card.getAttribute("data-level"));

    card.addEventListener("click", () => {
      selectLevelCard(levelNum);
    });

    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectLevelCard(levelNum);
      }
    });
  });

  document.querySelectorAll(".play-level-btn").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const levelNum = Number(button.getAttribute("data-level"));
      openLevelPlaceholder(levelNum);
    });
  });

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
