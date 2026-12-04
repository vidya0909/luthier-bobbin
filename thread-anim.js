/**
 * thread-anim.js
 * --------------
 * Phase 7–8: Thread-Winding Animation & Interactive Bobbin State.
 *
 * Responsibilities:
 * - Manage animation state (start, stop, reset, color selection).
 * - Track per-bobbin phase, fill progress, directional winding (left/right),
 *   bobbin selection (1 / 2 in Level 2), and confirm flash visual feedback.
 * - Draw connected supply threads and smooth wrapping strands on the Canvas.
 *
 * No pattern matching, scoring, or timer mechanics are implemented here.
 */

const ThreadAnimation = (() => {
  const THREAD_COLORS = Object.freeze({
    orange: { label: "Burnt Orange", base: "#d96b27", highlight: "#ffab66" },
    gold: { label: "Golden Amber", base: "#c88a2b", highlight: "#f7cf73" },
    crimson: { label: "Crimson Rose", base: "#b84a39", highlight: "#ef8a7a" },
    sage: { label: "Workshop Sage", base: "#5e7d5a", highlight: "#9bc496" },
    cream: { label: "Ivory Cream", base: "#c4ad8b", highlight: "#fdf3e7" }
  });

  const WIND_SPEED_RAD = 5.4;
  const MANUAL_SPEED_RAD = 7.2;
  const FILL_RATE = 0.14;
  const MANUAL_FILL_RATE = 0.22;

  const state = {
    running: false,
    selectedBobbin: 1,
    direction: 1, // -1 = wind left, +1 = wind right
    colorKey: "orange",
    confirmFlash: 0, // seconds remaining for Space/Confirm golden pulse
    bobbins: {
      1: { phase: 0, progress: 0.15 },
      2: { phase: 0, progress: 0.15 }
    }
  };

  function getColorSpec(key = state.colorKey) {
    return THREAD_COLORS[key] || THREAD_COLORS.orange;
  }

  function start() {
    state.running = true;
  }

  function stop() {
    state.running = false;
  }

  function reset() {
    state.running = false;
    state.direction = 1;
    state.selectedBobbin = 1;
    state.confirmFlash = 0;
    state.bobbins[1] = { phase: 0, progress: 0 };
    state.bobbins[2] = { phase: 0, progress: 0 };
  }

  function setColor(key) {
    if (THREAD_COLORS[key]) {
      state.colorKey = key;
    }
  }

  function isDualLevel(levelNumber) {
    return typeof LevelConfig !== "undefined"
      ? LevelConfig.isDualBobbin(levelNumber)
      : levelNumber >= 2;
  }

  function selectBobbin(bobbinNumber, levelNumber = 1) {
    if (!isDualLevel(levelNumber)) {
      state.selectedBobbin = 1;
      return 1;
    }
    state.selectedBobbin = bobbinNumber === 2 ? 2 : 1;
    return state.selectedBobbin;
  }

  function getSelectedBobbin() {
    return state.selectedBobbin;
  }

  /**
   * Advances a single bobbin's phase and progress in the given direction (-1 left, +1 right).
   */
  function advanceBobbin(bobbinId, direction, radDelta, fillDelta) {
    const target = state.bobbins[bobbinId];
    if (!target) return;

    target.phase += direction * radDelta;
    target.progress += fillDelta;
    if (target.progress > 1) {
      target.progress -= 1;
    } else if (target.progress < 0) {
      target.progress += 1;
    }
  }

  /**
   * Immediate discrete wind step on key press or button click (-1 left, +1 right).
   */
  function windStep(direction) {
    const dir = direction < 0 ? -1 : 1;
    state.direction = dir;
    advanceBobbin(state.selectedBobbin, dir, 0.55, 0.03);
  }

  /**
   * Triggers a brief golden confirmation ring flash around the active bobbin.
   */
  function triggerConfirm() {
    state.confirmFlash = 0.45;
  }

  function isRunning() {
    return state.running;
  }

  function hasActiveEffect() {
    return state.confirmFlash > 0;
  }

  function getSnapshot() {
    return {
      running: state.running,
      selectedBobbin: state.selectedBobbin,
      direction: state.direction,
      confirmFlash: state.confirmFlash,
      phase: state.bobbins[state.selectedBobbin].phase,
      progress: state.bobbins[state.selectedBobbin].progress,
      bobbins: {
        1: { ...state.bobbins[1] },
        2: { ...state.bobbins[2] }
      },
      colorKey: state.colorKey,
      color: getColorSpec()
    };
  }

  /**
   * Advances auto-winding, held manual winding (A/D/Arrows), and confirm flash timer.
   */
  function update(deltaTime, levelNumber = 1, manualDirection = 0) {
    if (state.confirmFlash > 0) {
      state.confirmFlash = Math.max(0, state.confirmFlash - deltaTime);
    }

    const speedMult =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.getLevel(levelNumber).windingSpeed
        : 1;

    if (manualDirection !== 0) {
      const dir = manualDirection < 0 ? -1 : 1;
      state.direction = dir;
      advanceBobbin(
        state.selectedBobbin,
        dir,
        MANUAL_SPEED_RAD * speedMult * deltaTime,
        MANUAL_FILL_RATE * speedMult * deltaTime
      );
      return;
    }

    if (!state.running) return;

    advanceBobbin(
      1,
      state.direction,
      WIND_SPEED_RAD * speedMult * deltaTime,
      FILL_RATE * speedMult * deltaTime
    );
    if (isDualLevel(levelNumber)) {
      advanceBobbin(
        2,
        state.direction,
        WIND_SPEED_RAD * speedMult * deltaTime,
        FILL_RATE * speedMult * deltaTime
      );
    }
  }

  /**
   * Draws a small brass tension guide eyelet mounted on the workbench.
   */
  function drawGuideEyelet(ctx, x, y, benchTopY) {
    ctx.strokeStyle = "#8c5c1c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, benchTopY + 2);
    ctx.lineTo(x, y + 5);
    ctx.stroke();

    ctx.fillStyle = "#c9923d";
    ctx.beginPath();
    ctx.ellipse(x, benchTopY + 2, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#f7cf73";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  /**
   * Draws the connected thread path from supply spool -> eyelet -> animated wrap on bobbin.
   */
  function drawAnimatedRig(ctx, {
    bobbinId,
    spoolX,
    spoolY,
    eyeletX,
    eyeletY,
    bobbinCenterX,
    bobbinBottomY,
    bobbinWidth,
    bobbinHeight,
    benchTopY,
    colorSpec,
    fromRight = false,
    isActiveRig = true,
    tensionStatus = "normal"
  }) {
    const flangeH = 11;
    const coreW = Math.round(bobbinWidth * 0.72);
    const coreH = bobbinHeight - flangeH * 2;
    const coreX = bobbinCenterX - coreW / 2;
    const coreY = bobbinBottomY - bobbinHeight + flangeH;

    const bobbinState = state.bobbins[bobbinId] || state.bobbins[1];
    const localPhase = bobbinState.phase;
    const traverse = 0.5 + 0.5 * Math.sin(localPhase * 0.45);
    const feedY = coreY + 6 + traverse * (coreH - 12);
    const feedEdgeX = fromRight ? coreX + coreW : coreX;

    let tensionDip = state.running ? Math.sin(localPhase * 2.2) * 2.2 : 3.5;
    let threadStroke = colorSpec.highlight;
    if (tensionStatus === "critical") {
      tensionDip = 0; // Taut over-strained string
      threadStroke = "#ff6b6b";
    } else if (tensionStatus === "warning") {
      tensionDip = 0.6;
      threadStroke = "#ffae52";
    }

    drawGuideEyelet(ctx, eyeletX, eyeletY, benchTopY);

    ctx.save();
    ctx.strokeStyle = threadStroke;
    ctx.lineWidth = isActiveRig ? 2.3 : 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(spoolX, spoolY);
    ctx.quadraticCurveTo(
      (spoolX + eyeletX) / 2,
      Math.max(spoolY, eyeletY) + 10 + tensionDip,
      eyeletX,
      eyeletY
    );
    ctx.quadraticCurveTo(
      (eyeletX + feedEdgeX) / 2,
      (eyeletY + feedY) / 2 + tensionDip * 0.6,
      feedEdgeX,
      feedY
    );
    ctx.stroke();

    // Animated wrapping strands clipped cleanly inside the bobbin barrel
    ctx.beginPath();
    ctx.rect(coreX, coreY, coreW, coreH);
    ctx.clip();

    const activeStrands = 5;
    for (let i = 0; i < activeStrands; i++) {
      const cycle = ((localPhase / (Math.PI * 2)) + i / activeStrands) % 1;
      const u = cycle < 0 ? cycle + 1 : cycle;
      const startX = fromRight ? coreX + coreW * (1 - u) : coreX + coreW * u;
      const endX = fromRight ? startX - 14 : startX + 14;
      const strandY = coreY + 4 + ((i + traverse * 1.5) / activeStrands) * (coreH - 8);

      ctx.strokeStyle = i === 0 ? "#fff4dc" : colorSpec.highlight;
      ctx.globalAlpha = i === 0 ? 0.85 : 0.42;
      ctx.lineWidth = i === 0 ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(startX, strandY - 2);
      ctx.lineTo(endX, strandY + 2);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#fff6e0";
    ctx.beginPath();
    ctx.arc(feedEdgeX + (fromRight ? -4 : 4), feedY, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Renders the thread-winding animation for Level 1 or Level 2 inside the 960x540 area.
   */
  function draw(ctx, levelNumber, benchTopY = 344, tensionSnapshot = null) {
    const colorSpec = getColorSpec();
    const tensionStatus = tensionSnapshot ? tensionSnapshot.status : "normal";

    if (isDualLevel(levelNumber)) {
      drawAnimatedRig(ctx, {
        bobbinId: 1,
        spoolX: 295,
        spoolY: 322,
        eyeletX: 332,
        eyeletY: 274,
        bobbinCenterX: 385,
        bobbinBottomY: benchTopY - 16,
        bobbinWidth: 70,
        bobbinHeight: 68,
        benchTopY,
        colorSpec,
        fromRight: false,
        isActiveRig: state.selectedBobbin === 1,
        tensionStatus
      });

      drawAnimatedRig(ctx, {
        bobbinId: 2,
        spoolX: 642,
        spoolY: 320,
        eyeletX: 622,
        eyeletY: 274,
        bobbinCenterX: 575,
        bobbinBottomY: benchTopY - 16,
        bobbinWidth: 70,
        bobbinHeight: 68,
        benchTopY,
        colorSpec,
        fromRight: true,
        isActiveRig: state.selectedBobbin === 2,
        tensionStatus
      });
      return;
    }

    drawAnimatedRig(ctx, {
      bobbinId: 1,
      spoolX: 295,
      spoolY: 322,
      eyeletX: 372,
      eyeletY: 274,
      bobbinCenterX: 480,
      bobbinBottomY: benchTopY - 16,
      bobbinWidth: 76,
      bobbinHeight: 70,
      benchTopY,
      colorSpec,
      fromRight: false,
      isActiveRig: true,
      tensionStatus
    });
  }

  return {
    THREAD_COLORS,
    start,
    stop,
    reset,
    setColor,
    selectBobbin,
    getSelectedBobbin,
    windStep,
    triggerConfirm,
    isRunning,
    hasActiveEffect,
    getSnapshot,
    update,
    draw
  };
})();
