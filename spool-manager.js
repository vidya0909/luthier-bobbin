/**
 * spool-manager.js
 * ----------------
 * Phase 12: Spool Depletion Mechanics & Visual Thread Gauges.
 *
 * Responsibilities:
 * - Set balanced starting thread quantities per level (Level 1 easier than Level 2).
 * - Deduct thread when the player winds a bobbin.
 * - Prevent winding when a spool is empty.
 * - Provide low-thread visual warnings and detect required-spool depletion -> Game Over.
 * - Reset spool quantities cleanly on level start / restart.
 */

const SpoolManager = (() => {
  const LEVEL_CONFIG = Object.freeze({
    1: {
      startingQuantity: 100,
      costPerWind: 4,      // 25 winds capacity for 3-5 step Easy patterns
      lowThreshold: 30,
      spoolCount: 1
    },
    2: {
      startingQuantity: 72,
      costPerWind: 3,      // 24 winds per spool for 5 dual-bobbin patterns (6-8 steps each)
      lowThreshold: 21,
      spoolCount: 2
    }
  });

  const state = {
    level: 1,
    spools: {
      1: { max: 100, remaining: 100 },
      2: { max: 100, remaining: 100 }
    },
    depletedGameOver: false
  };

  function getConfig(levelNumber = state.level) {
    if (typeof LevelConfig !== "undefined") {
      const cfg = LevelConfig.getLevel(levelNumber);
      return {
        startingQuantity: cfg.spoolQuantity,
        costPerWind: 1,
        lowThreshold: Math.max(4, Math.floor(cfg.spoolQuantity * 0.28)),
        spoolCount: cfg.bobbins
      };
    }
    return LEVEL_CONFIG[levelNumber === 2 ? 2 : 1];
  }

  /**
   * Resets spool quantities to full starting values for the given level.
   */
  function resetForLevel(levelNumber = 1) {
    const level =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.clampLevelNumber(levelNumber)
        : levelNumber === 2
        ? 2
        : 1;
    const cfg = getConfig(level);

    state.level = level;
    state.depletedGameOver = false;
    state.spools[1] = { max: cfg.startingQuantity, remaining: cfg.startingQuantity };
    state.spools[2] = { max: cfg.startingQuantity, remaining: cfg.startingQuantity };
  }

  function getSpool(spoolId = 1) {
    const isDual = getConfig(state.level).spoolCount === 2;
    const id = isDual && spoolId === 2 ? 2 : 1;
    return { ...state.spools[id] };
  }

  function getRatio(spoolId = 1) {
    const spool = getSpool(spoolId);
    return spool.max > 0 ? Math.max(0, Math.min(1, spool.remaining / spool.max)) : 0;
  }

  function isEmpty(spoolId = 1) {
    return getSpool(spoolId).remaining <= 0;
  }

  function isLow(spoolId = 1) {
    const cfg = getConfig();
    const rem = getSpool(spoolId).remaining;
    return rem > 0 && rem <= cfg.lowThreshold;
  }

  function canWind(spoolId = 1) {
    return !isEmpty(spoolId);
  }

  function hasDepletedGameOver() {
    return state.depletedGameOver;
  }

  /**
   * Reduces available thread on the target spool by costPerWind (or custom amount).
   * Returns a result object describing the updated quantity and warning state.
   */
  function consumeThread(spoolId = 1, customAmount = null) {
    const cfg = getConfig();
    const id = cfg.spoolCount === 2 && spoolId === 2 ? 2 : 1;
    const spool = state.spools[id];

    if (spool.remaining <= 0) {
      return {
        consumed: false,
        empty: true,
        low: false,
        spoolId: id,
        remaining: 0,
        max: spool.max
      };
    }

    const amount = customAmount !== null ? customAmount : cfg.costPerWind;
    spool.remaining = Math.max(0, spool.remaining - amount);

    return {
      consumed: true,
      empty: spool.remaining <= 0,
      low: spool.remaining > 0 && spool.remaining <= cfg.lowThreshold,
      spoolId: id,
      remaining: spool.remaining,
      max: spool.max
    };
  }

  /**
   * Determines whether the active pattern can no longer be completed because
   * a spool required by its remaining steps (or Level 1's single spool) is empty.
   */
  function isRequiredSpoolDepleted(matchSnapshot) {
    if (matchSnapshot && matchSnapshot.isCompleted) {
      return false;
    }

    if (state.level === 1) {
      return isEmpty(1);
    }

    // Level 2: check if any uncompleted step needs a depleted spool
    if (matchSnapshot && Array.isArray(matchSnapshot.requiredSequence)) {
      const idx = matchSnapshot.currentIndex || 0;
      const remainingSteps = matchSnapshot.requiredSequence.slice(idx);
      for (const step of remainingSteps) {
        if (isEmpty(step.bobbin)) {
          return true;
        }
      }
      return isEmpty(1) && isEmpty(2);
    }

    return isEmpty(1) || isEmpty(2);
  }

  function markDepletedGameOver() {
    state.depletedGameOver = true;
  }

  function getSnapshot() {
    return {
      level: state.level,
      spools: {
        1: {
          ...state.spools[1],
          ratio: getRatio(1),
          low: isLow(1),
          empty: isEmpty(1)
        },
        2: {
          ...state.spools[2],
          ratio: getRatio(2),
          low: isLow(2),
          empty: isEmpty(2)
        }
      },
      depletedGameOver: state.depletedGameOver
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
   * Draws a single compact spool gauge bar inside the Right HUD box.
   */
  function drawGaugeRow(ctx, { x, y, width, label, spoolId }) {
    const spool = getSpool(spoolId);
    const ratio = getRatio(spoolId);
    const low = isLow(spoolId);
    const empty = isEmpty(spoolId);

    let textColor = "#f7cf73";
    let barColor = "#d96b27";
    let status = `${spool.remaining}/${spool.max}`;

    if (empty) {
      textColor = "#ff8e83";
      barColor = "#ff6b6b";
      status = "EMPTY!";
    } else if (low) {
      textColor = "#ffbe7d";
      barColor = "#ff8c3a";
      status = `LOW ${spool.remaining}`;
    }

    ctx.fillStyle = "#cbb49b";
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, x, y);

    ctx.fillStyle = textColor;
    ctx.textAlign = "right";
    ctx.fillText(status, x + width, y);

    const barY = y + 4;
    const barH = 6;
    ctx.fillStyle = "rgba(18, 10, 5, 0.9)";
    roundRectPath(ctx, x, barY, width, barH, 3);
    ctx.fill();

    if (ratio > 0) {
      ctx.fillStyle = barColor;
      roundRectPath(ctx, x, barY, Math.max(4, width * ratio), barH, 3);
      ctx.fill();
    }
  }

  /**
   * Renders the Spool Thread Quantity HUD inside the Right HUD slot (x: 722..932).
   */
  function drawHud(ctx, canvasWidth, levelNumber) {
    const boxW = 216;
    const boxX = canvasWidth - boxW - 24;
    const boxY = 11;
    const boxH = 48;

    const isDual = getConfig(levelNumber).spoolCount === 2;
    const anyEmpty = isDual ? isEmpty(1) || isEmpty(2) : isEmpty(1);
    const anyLow = isDual ? isLow(1) || isLow(2) : isLow(1);

    let borderColor = "rgba(230, 179, 75, 0.45)";
    let bgColor = "rgba(42, 26, 16, 0.92)";
    if (anyEmpty) {
      borderColor = "#ff6b6b";
      bgColor = "rgba(68, 20, 18, 0.94)";
    } else if (anyLow) {
      borderColor = "#ff9f59";
      bgColor = "rgba(56, 28, 12, 0.94)";
    }

    ctx.save();
    ctx.fillStyle = bgColor;
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = anyEmpty || anyLow ? 2 : 1.4;
    ctx.stroke();

    if (isDual) {
      drawGaugeRow(ctx, {
        x: boxX + 12,
        y: boxY + 14,
        width: boxW - 24,
        label: "SPOOL 1",
        spoolId: 1
      });
      drawGaugeRow(ctx, {
        x: boxX + 12,
        y: boxY + 33,
        width: boxW - 24,
        label: "SPOOL 2",
        spoolId: 2
      });
    } else {
      const spool = getSpool(1);
      const pct = Math.round(getRatio(1) * 100);
      const labelText = isEmpty(1)
        ? "SPOOL EMPTY!"
        : isLow(1)
          ? "LOW THREAD!"
          : "SPOOL THREAD";

      ctx.fillStyle = isEmpty(1) ? "#ff8e83" : isLow(1) ? "#ffbe7d" : "#cbb49b";
      ctx.font = "bold 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(labelText, boxX + 12, boxY + 17);

      ctx.fillStyle = isEmpty(1) ? "#ff8e83" : "#f7cf73";
      ctx.font = "bold 12px Consolas, monospace";
      ctx.textAlign = "right";
      ctx.fillText(`${spool.remaining}/${spool.max} (${pct}%)`, boxX + boxW - 12, boxY + 18);

      const barX = boxX + 12;
      const barY = boxY + 28;
      const barW = boxW - 24;
      const barH = 10;

      ctx.fillStyle = "rgba(18, 10, 5, 0.9)";
      roundRectPath(ctx, barX, barY, barW, barH, 5);
      ctx.fill();

      const ratio = getRatio(1);
      if (ratio > 0) {
        ctx.fillStyle = isEmpty(1) ? "#ff6b6b" : isLow(1) ? "#ff8c3a" : "#d96b27";
        roundRectPath(ctx, barX, barY, Math.max(6, barW * ratio), barH, 5);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  return {
    LEVEL_CONFIG,
    getConfig,
    resetForLevel,
    getSpool,
    getRatio,
    isEmpty,
    isLow,
    canWind,
    hasDepletedGameOver,
    consumeThread,
    isRequiredSpoolDepleted,
    markDepletedGameOver,
    getSnapshot,
    drawHud
  };
})();
