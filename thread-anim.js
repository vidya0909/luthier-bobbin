/**
 * thread-anim.js
 * --------------
 * Phase 7: Thread-Winding Animation Controller & Renderer.
 *
 * Responsibilities:
 * - Manage animation state (start, stop, reset, color selection, progress).
 * - Animate thread wrapping around the bobbin(s) with smooth phase progression.
 * - Draw the connected thread running from supply spool -> brass eyelet -> bobbin.
 * - Avoid unnecessary allocations/work; pairs with RhythmGame's idle-aware RAF loop.
 *
 * No pattern matching, scoring, or timer gameplay mechanics are implemented here.
 */

const ThreadAnimation = (() => {
  const THREAD_COLORS = Object.freeze({
    orange: { label: "Burnt Orange", base: "#d96b27", highlight: "#ffab66" },
    gold: { label: "Golden Amber", base: "#c88a2b", highlight: "#f7cf73" },
    crimson: { label: "Crimson Rose", base: "#b84a39", highlight: "#ef8a7a" },
    sage: { label: "Workshop Sage", base: "#5e7d5a", highlight: "#9bc496" },
    cream: { label: "Ivory Cream", base: "#c4ad8b", highlight: "#fdf3e7" }
  });

  const WIND_SPEED_RAD = 5.4; // Smooth wrap speed (radians / sec)
  const FILL_RATE = 0.14;     // Progress fill rate (0 -> 1 over ~7 seconds, then loops)

  const state = {
    running: false,
    phase: 0,
    progress: 0.15, // Small initial thread wrap on bobbin at rest
    colorKey: "orange"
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
    state.phase = 0;
    state.progress = 0;
  }

  function setColor(key) {
    if (THREAD_COLORS[key]) {
      state.colorKey = key;
    }
  }

  function isRunning() {
    return state.running;
  }

  function getSnapshot() {
    return {
      running: state.running,
      phase: state.phase,
      progress: state.progress,
      colorKey: state.colorKey,
      color: getColorSpec()
    };
  }

  /**
   * Advances winding phase and wrap fill smoothly using frame deltaTime.
   */
  function update(deltaTime) {
    if (!state.running) return;

    state.phase += WIND_SPEED_RAD * deltaTime;
    state.progress += FILL_RATE * deltaTime;

    // Loop smoothly once a bobbin spool cycle completes
    if (state.progress > 1) {
      state.progress -= 1;
    }
  }

  /**
   * Draws a small brass tension guide eyelet mounted on the workbench.
   */
  function drawGuideEyelet(ctx, x, y, benchTopY) {
    // Support post
    ctx.strokeStyle = "#8c5c1c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, benchTopY + 2);
    ctx.lineTo(x, y + 5);
    ctx.stroke();

    // Brass base collar
    ctx.fillStyle = "#c9923d";
    ctx.beginPath();
    ctx.ellipse(x, benchTopY + 2, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brass eyelet ring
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
    spoolX,
    spoolY,
    eyeletX,
    eyeletY,
    bobbinCenterX,
    bobbinBottomY,
    bobbinWidth,
    bobbinHeight,
    benchTopY,
    phaseOffset,
    colorSpec,
    fromRight = false
  }) {
    const flangeH = 11;
    const coreW = Math.round(bobbinWidth * 0.72);
    const coreH = bobbinHeight - flangeH * 2;
    const coreX = bobbinCenterX - coreW / 2;
    const coreY = bobbinBottomY - bobbinHeight + flangeH;

    // 1. Level-wind traverse position: moves smoothly up & down along the bobbin barrel
    const localPhase = state.phase + phaseOffset;
    const traverse = 0.5 + 0.5 * Math.sin(localPhase * 0.45);
    const feedY = coreY + 6 + traverse * (coreH - 12);
    const feedEdgeX = fromRight ? coreX + coreW : coreX;

    // Subtle tension vibration while winding is running
    const tensionDip = state.running ? Math.sin(localPhase * 2.2) * 2.2 : 3.5;

    // 2. Brass tension guide eyelet
    drawGuideEyelet(ctx, eyeletX, eyeletY, benchTopY);

    // 3. Connected thread: Supply Spool -> Brass Eyelet -> Bobbin Barrel
    ctx.save();
    ctx.strokeStyle = colorSpec.highlight;
    ctx.lineWidth = 2.1;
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

    // 4. Animated wrapping strands sweeping across the front of the bobbin barrel
    ctx.beginPath();
    ctx.rect(coreX, coreY, coreW, coreH);
    ctx.clip();

    const activeStrands = 5;
    for (let i = 0; i < activeStrands; i++) {
      // Normalized 0..1 sweep across the front face of the cylinder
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

    // Bright contact bead where the incoming thread wraps onto the bobbin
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
  function draw(ctx, levelNumber, benchTopY = 344) {
    const colorSpec = getColorSpec();

    if (levelNumber === 2) {
      // Bobbin 1 fed from Left Rack Supply Spool (x=295)
      drawAnimatedRig(ctx, {
        spoolX: 295,
        spoolY: 322,
        eyeletX: 332,
        eyeletY: 274,
        bobbinCenterX: 385,
        bobbinBottomY: benchTopY - 16,
        bobbinWidth: 70,
        bobbinHeight: 68,
        benchTopY,
        phaseOffset: 0,
        colorSpec,
        fromRight: false
      });

      // Bobbin 2 fed from Right Supply Spool (x=642)
      drawAnimatedRig(ctx, {
        spoolX: 642,
        spoolY: 320,
        eyeletX: 622,
        eyeletY: 274,
        bobbinCenterX: 575,
        bobbinBottomY: benchTopY - 16,
        bobbinWidth: 70,
        bobbinHeight: 68,
        benchTopY,
        phaseOffset: Math.PI * 0.75,
        colorSpec,
        fromRight: true
      });
      return;
    }

    // Level 1: Central Bobbin (x=480) fed from Left Rack Supply Spool (x=295)
    drawAnimatedRig(ctx, {
      spoolX: 295,
      spoolY: 322,
      eyeletX: 372,
      eyeletY: 274,
      bobbinCenterX: 480,
      bobbinBottomY: benchTopY - 16,
      bobbinWidth: 76,
      bobbinHeight: 70,
      benchTopY,
      phaseOffset: 0,
      colorSpec,
      fromRight: false
    });
  }

  return {
    THREAD_COLORS,
    start,
    stop,
    reset,
    setColor,
    isRunning,
    getSnapshot,
    update,
    draw
  };
})();
