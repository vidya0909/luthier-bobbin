/**
 * tension-system.js
 * -----------------
 * Phase 13: String Tension and Error System.
 *
 * Responsibilities:
 * - Track string tension (0..100) across Normal, Warning (High), and Critical states.
 * - Increase tension on incorrect winding actions.
 * - Reduce tension on correct winding actions / pattern completion / explicit recovery.
 * - Prevent further winding once tension reaches the critical limit (100).
 * - Render the Tension Meter and visual warnings on the Canvas HUD.
 */

const TensionSystem = (() => {
  const MAX_TENSION = 100;
  const WARNING_THRESHOLD = 60;
  const CRITICAL_THRESHOLD = 100;

  const LEVEL_CONFIG = Object.freeze({
    1: {
      mistakeIncrease: 25, // 4 mistakes reach critical 100
      correctRelief: 10,
      patternCompleteRelief: 15,
      manualRecoverAmount: 35
    },
    2: {
      mistakeIncrease: 30, // Harder Level 2 builds tension faster
      correctRelief: 8,
      patternCompleteRelief: 15,
      manualRecoverAmount: 35
    }
  });

  const state = {
    level: 1,
    tension: 0,
    pulseTimer: 0,
    criticalHits: 0,
    criticalFailure: false
  };

  function getConfig(levelNumber = state.level) {
    if (typeof LevelConfig !== "undefined") {
      const cfg = LevelConfig.getLevel(levelNumber);
      return {
        mistakeIncrease: cfg.mistakeIncrease,
        correctRelief: cfg.correctStepRelief,
        patternCompleteRelief: cfg.patternCompleteRelief,
        manualRecoverAmount: cfg.recoverAmount
      };
    }
    return LEVEL_CONFIG[levelNumber === 2 ? 2 : 1];
  }

  function resetForLevel(levelNumber = 1) {
    state.level =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.clampLevelNumber(levelNumber)
        : levelNumber === 2
        ? 2
        : 1;
    state.tension = 0;
    state.pulseTimer = 0;
    state.criticalHits = 0;
    state.criticalFailure = false;
  }

  function getTension() {
    return state.tension;
  }

  function getStatus() {
    if (state.tension >= CRITICAL_THRESHOLD) return "critical";
    if (state.tension >= WARNING_THRESHOLD) return "warning";
    return "normal";
  }

  function isWarning() {
    return state.tension >= WARNING_THRESHOLD && state.tension < CRITICAL_THRESHOLD;
  }

  function isCritical() {
    return state.tension >= CRITICAL_THRESHOLD;
  }

  /**
   * Prevents further winding when string tension reaches the critical limit.
   */
  function canWind() {
    return state.tension < CRITICAL_THRESHOLD;
  }

  function hasCriticalFailure() {
    return state.criticalFailure;
  }

  /**
   * Increases tension on an incorrect winding input.
   * Reaching critical (100%) a second time in the same run snaps the string (Critical Failure).
   */
  function applyMistake(customIncrease = null) {
    const cfg = getConfig();
    const wasCritical = state.tension >= CRITICAL_THRESHOLD;
    const delta = customIncrease !== null ? customIncrease : cfg.mistakeIncrease;
    state.tension = Math.min(MAX_TENSION, state.tension + delta);
    state.pulseTimer = 0.7;

    if (state.tension >= CRITICAL_THRESHOLD) {
      if (!wasCritical) {
        state.criticalHits += 1;
      }
      if (wasCritical || state.criticalHits >= 2) {
        state.criticalFailure = true;
      }
    }

    return getSnapshot();
  }

  /**
   * Reduces tension when the player performs a correct winding step or completes a pattern.
   */
  function applyCorrectStep(completedPattern = false) {
    const cfg = getConfig();
    const relief = completedPattern
      ? cfg.correctRelief + cfg.patternCompleteRelief
      : cfg.correctRelief;
    state.tension = Math.max(0, state.tension - relief);

    return getSnapshot();
  }

  /**
   * Clear recovery mechanism: releases built-up tension (e.g. Space when high/critical
   * or clicking the Release Tension button), unlocking critical winding lock.
   */
  function recover(customAmount = null) {
    if (state.tension <= 0) {
      return { recovered: false, amount: 0, ...getSnapshot() };
    }

    const cfg = getConfig();
    const before = state.tension;
    const amount = customAmount !== null ? customAmount : cfg.manualRecoverAmount;
    state.tension = Math.max(0, state.tension - amount);
    state.pulseTimer = 0.4;

    return {
      recovered: true,
      amount: before - state.tension,
      unlockedCritical: before >= CRITICAL_THRESHOLD && state.tension < CRITICAL_THRESHOLD,
      ...getSnapshot()
    };
  }

  function update(deltaTime) {
    if (state.pulseTimer > 0) {
      state.pulseTimer = Math.max(0, state.pulseTimer - deltaTime);
    }
  }

  function getSnapshot() {
    const status = getStatus();
    return {
      level: state.level,
      tension: state.tension,
      maxTension: MAX_TENSION,
      ratio: state.tension / MAX_TENSION,
      status,
      isWarning: status === "warning",
      isCritical: status === "critical",
      canWind: status !== "critical",
      criticalHits: state.criticalHits,
      criticalFailure: state.criticalFailure,
      pulseTimer: state.pulseTimer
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
   * Renders the Tension Meter in the Left HUD Slot (x: 24..284, y: 11..59)
   * and shows a clear critical recovery banner when tension reaches 100%.
   */
  function drawHud(ctx, canvasWidth, levelNumber) {
    const status = getStatus();
    const ratio = state.tension / MAX_TENSION;

    const boxX = 24;
    const boxY = 11;
    const boxW = 264;
    const boxH = 48;

    let borderColor = "rgba(230, 179, 75, 0.48)";
    let bgColor = "rgba(42, 26, 16, 0.92)";
    let barColor = "#68c97a"; // Normal: calm green
    let labelColor = "#d7f9dd";
    let statusText = `TENSION ${state.tension}%`;

    if (status === "warning") {
      borderColor = "#ff9f59";
      bgColor = "rgba(58, 28, 12, 0.95)";
      barColor = "#ff9f59"; // Warning: amber-orange
      labelColor = "#ffbe7d";
      statusText = `HIGH TENSION ${state.tension}%`;
    } else if (status === "critical") {
      borderColor = "#ff5e57";
      bgColor = "rgba(78, 18, 16, 0.96)";
      barColor = "#ff5e57"; // Critical: crimson-red
      labelColor = "#ff9188";
      statusText = `CRITICAL ${state.tension}%!`;
    }

    ctx.save();
    ctx.fillStyle = bgColor;
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = status === "normal" ? 1.5 : 2.3;
    ctx.stroke();

    // Top line: Level badge on left, Tension readout on right
    ctx.fillStyle = "#cbb49b";
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    const isDual =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.isDualBobbin(levelNumber)
        : levelNumber === 2;
    ctx.fillText(
      isDual ? `LV ${levelNumber} • DUAL` : "LV 1 • EASY",
      boxX + 12,
      boxY + 17
    );

    ctx.fillStyle = labelColor;
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "right";
    ctx.fillText(statusText, boxX + boxW - 12, boxY + 17);

    // Tension meter bar
    const barX = boxX + 12;
    const barY = boxY + 26;
    const barW = boxW - 24;
    const barH = 11;

    ctx.fillStyle = "rgba(18, 10, 5, 0.9)";
    roundRectPath(ctx, barX, barY, barW, barH, 5);
    ctx.fill();

    if (ratio > 0) {
      ctx.fillStyle = barColor;
      roundRectPath(ctx, barX, barY, Math.max(6, barW * ratio), barH, 5);
      ctx.fill();
    }

    // Visual threshold tick mark at 60% warning zone
    const warnX = barX + barW * (WARNING_THRESHOLD / MAX_TENSION);
    ctx.strokeStyle = "rgba(253, 243, 231, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(warnX, barY - 1);
    ctx.lineTo(warnX, barY + barH + 1);
    ctx.stroke();

    // On-canvas recovery banner when tension hits Critical or Warning
    if (status === "critical") {
      const warnW = 470;
      const warnXPos = (canvasWidth - warnW) / 2;
      const warnYPos = 78;
      ctx.fillStyle = "rgba(92, 20, 18, 0.96)";
      roundRectPath(ctx, warnXPos, warnYPos, warnW, 26, 8);
      ctx.fill();
      ctx.strokeStyle = "#ff6b6b";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = "#ffd6d2";
      ctx.font = "bold 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "CRITICAL TENSION! Winding locked — Press Space or Release Tension",
        canvasWidth / 2,
        warnYPos + 17
      );
    } else if (status === "warning") {
      const warnW = 390;
      const warnXPos = (canvasWidth - warnW) / 2;
      const warnYPos = 78;
      ctx.fillStyle = "rgba(64, 30, 10, 0.94)";
      roundRectPath(ctx, warnXPos, warnYPos, warnW, 24, 8);
      ctx.fill();
      ctx.strokeStyle = "#ff9f59";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#ffcf96";
      ctx.font = "600 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "HIGH TENSION WARNING — Match steps or press Space to release",
        canvasWidth / 2,
        warnYPos + 16
      );
    }

    ctx.restore();
  }

  return {
    MAX_TENSION,
    WARNING_THRESHOLD,
    CRITICAL_THRESHOLD,
    LEVEL_CONFIG,
    getConfig,
    resetForLevel,
    getTension,
    getStatus,
    isWarning,
    isCritical,
    hasCriticalFailure,
    canWind,
    applyMistake,
    applyCorrectStep,
    recover,
    update,
    getSnapshot,
    drawHud
  };
})();
