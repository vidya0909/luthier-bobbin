/**
 * combo-score.js
 * --------------
 * Phase 14: Combo, Score, and Balanced Bonus-Time System.
 *
 * Responsibilities:
 * - Increase current combo on completed patterns and track highest combo.
 * - Reset current combo when the player makes a pattern mistake.
 * - Award score scaled by level difficulty, pattern length, and combo streak.
 * - Grant capped bonus time on combo milestones (every 2 consecutive patterns).
 * - Display Score, Current Combo, Highest Combo, and Milestone feedback on Canvas.
 */

const ComboSystem = (() => {
  const LEVEL_RULES = Object.freeze({
    1: {
      basePoints: 100,
      pointsPerStep: 20,
      comboStepBonus: 50,
      maxComboBonusSteps: 5,
      milestoneInterval: 2,     // Milestone every 2 completed patterns
      bonusSecondsPerMilestone: 5,
      maxTotalBonusSeconds: 15, // Hard cap prevents unlimited timer extension
      targetPatterns: 4         // Level 1 win goal: complete 4 seam patterns
    },
    2: {
      basePoints: 150,
      pointsPerStep: 25,
      comboStepBonus: 60,
      maxComboBonusSteps: 5,
      milestoneInterval: 2,
      bonusSecondsPerMilestone: 6,
      maxTotalBonusSeconds: 20,
      targetPatterns: 5         // Level 2 win goal: complete 5 dual-bobbin patterns
    }
  });

  const state = {
    level: 1,
    score: 0,
    currentCombo: 0,
    highestCombo: 0,
    patternsCompleted: 0,
    totalBonusTimeGranted: 0,
    lastPointsAwarded: 0,
    lastAccuracyBonus: 0,
    lastBonusGranted: 0,
    mistakesInPattern: 0,
    milestoneText: "",
    milestoneTimer: 0
  };

  function getRules(levelNumber = state.level) {
    if (typeof LevelConfig !== "undefined") {
      const cfg = LevelConfig.getLevel(levelNumber);
      const isDual = cfg.bobbins === 2;
      return {
        basePoints: Math.round(100 * cfg.scoreMultiplier),
        pointsPerStep: isDual ? 25 : 20,
        comboStepBonus: Math.round(50 * cfg.scoreMultiplier),
        maxComboBonusSteps: 5,
        milestoneInterval: 2,
        bonusSecondsPerMilestone: isDual ? 6 : 5,
        maxTotalBonusSeconds: isDual ? 20 : 15,
        targetPatterns: cfg.patternsToComplete,
        accuracyBonus: cfg.accuracyBonus || 0
      };
    }
    return LEVEL_RULES[levelNumber === 2 ? 2 : 1];
  }

  /**
   * Resets score, combo streaks, and bonus-time budget for a fresh level start/restart.
   */
  function resetForLevel(levelNumber = 1) {
    state.level =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.clampLevelNumber(levelNumber)
        : levelNumber === 2
        ? 2
        : 1;
    state.score = 0;
    state.currentCombo = 0;
    state.highestCombo = 0;
    state.patternsCompleted = 0;
    state.totalBonusTimeGranted = 0;
    state.lastPointsAwarded = 0;
    state.lastAccuracyBonus = 0;
    state.lastBonusGranted = 0;
    state.mistakesInPattern = 0;
    state.milestoneText = "";
    state.milestoneTimer = 0;
  }

  /**
   * Increases combo, awards score, and checks balanced milestone bonus time.
   */
  function onPatternCompleted(levelNumber = state.level, stepCount = 4, grantBonusFn = null) {
    const level =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.clampLevelNumber(levelNumber)
        : levelNumber === 2
        ? 2
        : 1;
    const rules = getRules(level);

    state.currentCombo += 1;
    state.patternsCompleted += 1;
    if (state.currentCombo > state.highestCombo) {
      state.highestCombo = state.currentCombo;
    }

    const comboSteps = Math.min(state.currentCombo - 1, rules.maxComboBonusSteps);
    const accuracyBonus = state.mistakesInPattern === 0 ? rules.accuracyBonus || 0 : 0;
    const pointsAwarded =
      rules.basePoints +
      stepCount * rules.pointsPerStep +
      comboSteps * rules.comboStepBonus +
      accuracyBonus;
    state.score += pointsAwarded;
    state.lastPointsAwarded = pointsAwarded;
    state.lastAccuracyBonus = accuracyBonus;
    state.mistakesInPattern = 0;

    // Check combo milestone for balanced bonus time
    let bonusGranted = 0;
    let isMilestone = false;
    let bonusCapReached = false;

    if (state.currentCombo > 0 && state.currentCombo % rules.milestoneInterval === 0) {
      isMilestone = true;
      const remainingBudget = Math.max(
        0,
        rules.maxTotalBonusSeconds - state.totalBonusTimeGranted
      );

      if (remainingBudget > 0) {
        const requested = Math.min(rules.bonusSecondsPerMilestone, remainingBudget);
        const applied = typeof grantBonusFn === "function" ? grantBonusFn(requested) : requested;
        bonusGranted = Math.max(0, Math.min(remainingBudget, applied));
        state.totalBonusTimeGranted = Number(
          (state.totalBonusTimeGranted + bonusGranted).toFixed(2)
        );
      } else {
        bonusCapReached = true;
      }

      state.milestoneTimer = 2.4;
      if (bonusGranted > 0) {
        state.milestoneText = `★ COMBO ${state.currentCombo}x MILESTONE! +${pointsAwarded} PTS • +${bonusGranted}s BONUS ★`;
      } else if (bonusCapReached) {
        state.milestoneText = `★ COMBO ${state.currentCombo}x! +${pointsAwarded} PTS (Max Bonus Reached) ★`;
      } else {
        state.milestoneText = `★ COMBO ${state.currentCombo}x! +${pointsAwarded} PTS ★`;
      }
    } else {
      state.milestoneText = "";
      state.milestoneTimer = 0;
    }

    state.lastBonusGranted = bonusGranted;

    return {
      score: state.score,
      pointsAwarded,
      currentCombo: state.currentCombo,
      highestCombo: state.highestCombo,
      patternsCompleted: state.patternsCompleted,
      targetPatterns: rules.targetPatterns,
      levelCompleted:
        rules.targetPatterns !== null && state.patternsCompleted >= rules.targetPatterns,
      isMilestone,
      bonusGranted,
      bonusCapReached,
      totalBonusTimeGranted: state.totalBonusTimeGranted,
      maxTotalBonusSeconds: rules.maxTotalBonusSeconds
    };
  }

  /**
   * Resets current combo to 0 on a pattern mistake while keeping highestCombo and score.
   */
  function onMistake() {
    const previousCombo = state.currentCombo;
    state.currentCombo = 0;
    state.mistakesInPattern += 1;
    state.lastBonusGranted = 0;
    state.milestoneText = "";
    state.milestoneTimer = 0;

    return {
      previousCombo,
      currentCombo: 0,
      highestCombo: state.highestCombo,
      score: state.score
    };
  }

  function update(deltaTime) {
    if (state.milestoneTimer > 0) {
      state.milestoneTimer = Math.max(0, state.milestoneTimer - deltaTime);
    }
  }

  function hasActiveMilestone() {
    return state.milestoneTimer > 0;
  }

  function getSnapshot() {
    const rules = getRules();
    return {
      level: state.level,
      score: state.score,
      currentCombo: state.currentCombo,
      highestCombo: state.highestCombo,
      patternsCompleted: state.patternsCompleted,
      targetPatterns: rules.targetPatterns,
      totalBonusTimeGranted: state.totalBonusTimeGranted,
      maxTotalBonusSeconds: rules.maxTotalBonusSeconds,
      lastPointsAwarded: state.lastPointsAwarded,
      lastBonusGranted: state.lastBonusGranted,
      milestoneText: state.milestoneText,
      milestoneTimer: state.milestoneTimer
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
   * Renders Score (upper-left wall), Current & Highest Combo (upper-right wall),
   * and celebratory Milestone Banner when triggered.
   */
  function drawHud(ctx, canvasWidth, tensionSnapshot = null) {
    const rules = getRules();
    const isHighTension =
      tensionSnapshot && (tensionSnapshot.isCritical || tensionSnapshot.isWarning);

    ctx.save();

    // 1. Upper-Left Score Plaque (x: 24..212, y: 80..126 - clear of left lamp & shelf)
    ctx.fillStyle = "rgba(32, 19, 11, 0.9)";
    roundRectPath(ctx, 24, 80, 188, 46, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(230, 179, 75, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = "#cbb49b";
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("SCORE", 36, 97);

    ctx.fillStyle = "#95ba8f";
    ctx.textAlign = "right";
    const seamsLabel = rules.targetPatterns
      ? `SEAMS: ${state.patternsCompleted}/${rules.targetPatterns}`
      : `SEAMS: ${state.patternsCompleted}`;
    ctx.fillText(seamsLabel, 200, 97);

    ctx.fillStyle = "#f7cf73";
    ctx.font = "bold 18px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText(String(state.score), 36, 118);

    // 2. Upper-Right Combo & Highest Combo Plaque (x: 748..936, y: 80..126)
    const comboActive = state.currentCombo > 0;
    ctx.fillStyle = comboActive ? "rgba(54, 30, 14, 0.92)" : "rgba(32, 19, 11, 0.9)";
    roundRectPath(ctx, canvasWidth - 212, 80, 188, 46, 10);
    ctx.fill();
    ctx.strokeStyle = comboActive ? "#ec7d34" : "rgba(230, 179, 75, 0.45)";
    ctx.lineWidth = comboActive ? 1.8 : 1.4;
    ctx.stroke();

    ctx.fillStyle = "#cbb49b";
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("COMBO", canvasWidth - 200, 97);

    ctx.fillStyle = "#f7cf73";
    ctx.textAlign = "right";
    ctx.fillText(`BEST: ${state.highestCombo}x`, canvasWidth - 36, 97);

    ctx.fillStyle = comboActive ? "#ffab66" : "#fdf3e7";
    ctx.font = "bold 18px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${state.currentCombo}x`, canvasWidth - 200, 118);

    ctx.fillStyle = "#95ba8f";
    ctx.font = "600 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(
      `+${state.totalBonusTimeGranted}s/${rules.maxTotalBonusSeconds}s`,
      canvasWidth - 36,
      117
    );

    // 3. Milestone celebration banner (shown at y: 78..104 when tension banner isn't active)
    if (state.milestoneTimer > 0 && state.milestoneText && !isHighTension) {
      const alpha = Math.min(1, state.milestoneTimer / 0.4);
      const pillW = 452;
      const pillX = (canvasWidth - pillW) / 2;
      const pillY = 78;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(28, 66, 36, 0.95)";
      roundRectPath(ctx, pillX, pillY, pillW, 25, 8);
      ctx.fill();
      ctx.strokeStyle = "#68c97a";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = "#d7f9dd";
      ctx.font = "bold 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(state.milestoneText, canvasWidth / 2, pillY + 16);
    }

    ctx.restore();
  }

  return {
    LEVEL_RULES,
    getRules,
    resetForLevel,
    onPatternCompleted,
    onMistake,
    update,
    hasActiveMilestone,
    getSnapshot,
    drawHud
  };
})();
