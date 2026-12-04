/**
 * game-timer.js
 * -------------
 * Phase 11: Countdown Timer & HUD Display.
 *
 * Responsibilities:
 * - Provide distinct starting durations for Level 1 (45s) and Level 2 (60s).
 * - Smoothly count down using frame deltaTime without ever going negative.
 * - Support start, pause, resume, stop, and reset operations.
 * - Render the remaining time and low-time visual warnings in the top HUD area.
 */

const GameTimer = (() => {
  const LEVEL_DURATIONS = Object.freeze({
    1: 45, // Level 1: 45 seconds
    2: 60  // Level 2: 60 seconds
  });

  const LOW_TIME_THRESHOLD = 15;
  const CRITICAL_TIME_THRESHOLD = 5;

  const state = {
    level: 1,
    totalSeconds: LEVEL_DURATIONS[1],
    remainingSeconds: LEVEL_DURATIONS[1],
    running: false,
    paused: false,
    timedOut: false
  };

  function getDurationForLevel(levelNumber) {
    if (typeof LevelConfig !== "undefined") {
      return LevelConfig.getLevel(levelNumber).startingTimer;
    }
    return LEVEL_DURATIONS[levelNumber] || LEVEL_DURATIONS[1];
  }

  /**
   * Initializes and starts the timer for the given level.
   */
  function startForLevel(levelNumber = 1) {
    const level =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.clampLevelNumber(levelNumber)
        : levelNumber === 2
        ? 2
        : 1;
    const duration = getDurationForLevel(level);

    state.level = level;
    state.totalSeconds = duration;
    state.remainingSeconds = duration;
    state.running = true;
    state.paused = false;
    state.timedOut = false;
  }

  function pause() {
    if (state.running) {
      state.paused = true;
    }
  }

  function resume() {
    if (state.running && state.remainingSeconds > 0) {
      state.paused = false;
    }
  }

  /**
   * Adds balanced bonus seconds without ever exceeding the level's starting max duration.
   * Returns the actual number of seconds added.
   */
  function addBonusTime(seconds) {
    if (!state.running || state.timedOut || seconds <= 0) {
      return 0;
    }

    const before = state.remainingSeconds;
    state.remainingSeconds = Math.min(state.totalSeconds, state.remainingSeconds + seconds);
    return Number((state.remainingSeconds - before).toFixed(2));
  }

  function stop() {
    state.running = false;
    state.paused = false;
  }

  function isRunning() {
    return state.running && !state.paused && !state.timedOut;
  }

  function hasTimedOut() {
    return state.timedOut;
  }

  function getRemainingSeconds() {
    return state.remainingSeconds;
  }

  function getWarningLevel() {
    if (state.remainingSeconds <= CRITICAL_TIME_THRESHOLD) return "critical";
    if (state.remainingSeconds <= LOW_TIME_THRESHOLD) return "low";
    return "normal";
  }

  /**
   * Updates remaining time smoothly. Returns true on the exact frame time hits zero.
   */
  function update(deltaTime) {
    if (!isRunning()) return false;

    state.remainingSeconds = Math.max(0, state.remainingSeconds - deltaTime);

    if (state.remainingSeconds <= 0) {
      state.remainingSeconds = 0;
      state.running = false;
      state.paused = false;
      state.timedOut = true;
      return true;
    }

    return false;
  }

  /**
   * Formats remaining time cleanly (MM:SS above 10s, MM:SS.t under 10s).
   */
  function formatTime(seconds) {
    const clamped = Math.max(0, seconds);
    if (clamped < 10 && clamped > 0) {
      return `0:0${clamped.toFixed(1)}`;
    }
    const whole = Math.ceil(clamped);
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  }

  function getSnapshot() {
    return {
      level: state.level,
      totalSeconds: state.totalSeconds,
      remainingSeconds: state.remainingSeconds,
      formatted: formatTime(state.remainingSeconds),
      progress: state.totalSeconds > 0 ? state.remainingSeconds / state.totalSeconds : 0,
      running: state.running,
      paused: state.paused,
      timedOut: state.timedOut,
      warningLevel: getWarningLevel()
    };
  }

  function roundRectPath(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, width, height, radius);
      return;
    }
    const r = Math.min(radius, width / 2, height / 2);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /**
   * Renders the Countdown Timer and Workshop HUD inside the top reserved beam (y: 12..60).
   */
  function drawHud(ctx, canvasWidth, levelNumber, gameState) {
    const warning = getWarningLevel();
    const formatted = formatTime(state.remainingSeconds);
    const ratio = state.totalSeconds > 0
      ? Math.max(0, Math.min(1, state.remainingSeconds / state.totalSeconds))
      : 0;

    ctx.save();

    // Left HUD Slot: Level Indicator (yielded to TensionSystem when active)
    if (typeof TensionSystem === "undefined") {
      ctx.fillStyle = "rgba(42, 26, 16, 0.9)";
      roundRectPath(ctx, 28, 13, 210, 44, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(230, 179, 75, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = "#cbb49b";
      ctx.font = "600 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("WORKSHOP BENCH", 42, 29);

      ctx.fillStyle = "#f7cf73";
      ctx.font = "bold 14px Georgia, serif";
      const levelText =
        typeof LevelConfig !== "undefined"
          ? `LEVEL ${levelNumber} • ${LevelConfig.getLevel(levelNumber).difficulty.toUpperCase()}`
          : levelNumber === 2
          ? "LEVEL 2 • MEDIUM"
          : "LEVEL 1 • EASY";
      ctx.fillText(levelText, 42, 47);
    }

    // Center HUD Slot: Countdown Timer + Progress Bar
    const timerW = 280;
    const timerX = (canvasWidth - timerW) / 2;
    const timerY = 11;
    const timerH = 48;

    const pulse =
      warning === "critical" && gameState === "playing"
        ? 0.55 + 0.45 * Math.sin(state.remainingSeconds * 10)
        : 1;

    let borderColor = "#e6b34b";
    let textColor = "#f7cf73";
    let barColor = "#e6b34b";
    let cardBg = "rgba(38, 22, 13, 0.94)";
    let statusTag = gameState === "paused" ? "PAUSED" : "TIME LEFT";

    if (warning === "low") {
      borderColor = "#ff9f59";
      textColor = "#ffbe7d";
      barColor = "#ec7d34";
      cardBg = "rgba(56, 28, 12, 0.95)";
      statusTag = gameState === "paused" ? "PAUSED" : "LOW TIME";
    } else if (warning === "critical") {
      borderColor = `rgba(255, 107, 107, ${0.5 + 0.5 * pulse})`;
      textColor = "#ff9188";
      barColor = "#ff6b6b";
      cardBg = `rgba(74, 20, 18, ${0.75 + 0.2 * pulse})`;
      statusTag = state.remainingSeconds <= 0 ? "TIME UP!" : "HURRY!";
    }

    ctx.fillStyle = cardBg;
    roundRectPath(ctx, timerX, timerY, timerW, timerH, 11);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = warning === "normal" ? 1.8 : 2.3;
    ctx.stroke();

    // Timer status label on left, formatted clock on right
    ctx.fillStyle = textColor;
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(statusTag, timerX + 14, timerY + 23);

    ctx.font = "bold 22px Consolas, 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText(formatted, timerX + timerW - 14, timerY + 26);

    // Smooth countdown bar inside timer card
    const barX = timerX + 14;
    const barY = timerY + 34;
    const barW = timerW - 28;
    const barH = 7;

    ctx.fillStyle = "rgba(18, 10, 5, 0.85)";
    roundRectPath(ctx, barX, barY, barW, barH, 4);
    ctx.fill();

    if (ratio > 0) {
      ctx.fillStyle = barColor;
      roundRectPath(ctx, barX, barY, Math.max(6, barW * ratio), barH, 4);
      ctx.fill();
    }

    // Right HUD Slot: Placeholder when SpoolManager is not loaded
    if (typeof SpoolManager === "undefined") {
      ctx.fillStyle = "rgba(42, 26, 16, 0.9)";
      roundRectPath(ctx, canvasWidth - 238, 13, 210, 44, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(230, 179, 75, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = "#cbb49b";
      ctx.font = "600 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("WORKSHOP HUD", canvasWidth - 42, 29);

      ctx.fillStyle = "rgba(247, 207, 115, 0.58)";
      ctx.font = "600 12px 'Segoe UI', sans-serif";
      ctx.fillText("SCORE & COMBO READY", canvasWidth - 42, 46);
    }

    ctx.restore();
  }

  return {
    LEVEL_DURATIONS,
    LOW_TIME_THRESHOLD,
    CRITICAL_TIME_THRESHOLD,
    getDurationForLevel,
    startForLevel,
    pause,
    resume,
    addBonusTime,
    stop,
    isRunning,
    hasTimedOut,
    getRemainingSeconds,
    getWarningLevel,
    update,
    formatTime,
    getSnapshot,
    drawHud
  };
})();
