/**
 * script.js
 * ---------
 * Phase 5–8: HTML5 Canvas Initialization, Responsive Resizing, Idle-Aware Game Loop,
 * Game State System, Thread-Winding Animation, and Control Integration.
 *
 * No pattern matching, scoring, or timer mechanics are implemented yet.
 */

const RhythmGame = (() => {
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  const GAME_STATES = Object.freeze({
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
    WON: "won",
    GAME_OVER: "gameOver"
  });

  const VALID_STATES = new Set(Object.values(GAME_STATES));

  const state = {
    canvas: null,
    ctx: null,
    currentLevel: 1,
    levelInfo: { title: "Guided Workshop" },
    gameState: GAME_STATES.MENU,
    rafId: null,
    lastTimestamp: 0,
    elapsedInState: 0,
    lastControlFeedback: "Ready — use A/D, Arrows, 1/2, Space, R, or click a bobbin.",
    isInitialized: false
  };

  /**
   * Returns true only when continuous animation frames are needed (saves CPU when idle).
   */
  function shouldRunLoop() {
    const animActive =
      typeof ThreadAnimation !== "undefined" &&
      (ThreadAnimation.isRunning() || ThreadAnimation.hasActiveEffect());
    const windHeld =
      typeof InputControls !== "undefined" && InputControls.getHeldWindDirection() !== 0;
    const tabVisible = typeof document === "undefined" || !document.hidden;

    return (
      state.gameState === GAME_STATES.PLAYING &&
      tabVisible &&
      (animActive || windHeld)
    );
  }

  function syncLoopActivity() {
    if (shouldRunLoop()) {
      startLoop();
    } else {
      stopLoop();
      draw();
    }
  }

  /**
   * Resizes the canvas backing buffer to match its responsive CSS size and DPR.
   */
  function resizeCanvas() {
    if (!state.canvas || !state.ctx) return;

    const rect = state.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (rect.width > 0 && rect.height > 0) {
      state.canvas.width = Math.round(rect.width * dpr);
      state.canvas.height = Math.round(rect.height * dpr);
    } else {
      state.canvas.width = LOGICAL_WIDTH * dpr;
      state.canvas.height = LOGICAL_HEIGHT * dpr;
    }

    draw();
  }

  /**
   * Initializes the Canvas element, 2D context, and resize/visibility listeners.
   */
  function initCanvas() {
    if (state.isInitialized) return Boolean(state.canvas && state.ctx);

    state.canvas = document.getElementById("gameCanvas");
    state.ctx = state.canvas ? state.canvas.getContext("2d") : null;

    if (!state.canvas || !state.ctx) {
      return false;
    }

    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", syncLoopActivity);
    resizeCanvas();
    state.isInitialized = true;
    return true;
  }

  function setControlFeedback(message) {
    state.lastControlFeedback = message;
    const feedbackEl = document.getElementById("inputFeedbackText");
    if (feedbackEl) {
      feedbackEl.textContent = message;
    }
  }

  function togglePause() {
    if (state.gameState === GAME_STATES.PLAYING) {
      setState(GAME_STATES.PAUSED);
      setControlFeedback("Paused — press P, Escape, or Space to resume.");
    } else if (state.gameState === GAME_STATES.PAUSED) {
      setState(GAME_STATES.PLAYING);
      setControlFeedback("Resumed workshop view.");
    }
  }

  /**
   * Winds the active bobbin left (-1) on A / Left Arrow / Wind Left button.
   */
  function windLeft(isInitialStep = true) {
    if (state.gameState !== GAME_STATES.PLAYING) return;
    if (typeof ThreadAnimation !== "undefined" && isInitialStep) {
      ThreadAnimation.windStep(-1);
    }
    const activeId =
      typeof ThreadAnimation !== "undefined" ? ThreadAnimation.getSelectedBobbin() : 1;
    setControlFeedback(
      state.currentLevel === 2
        ? `Winding Bobbin ${activeId} Left (←)`
        : "Winding Bobbin Left (←)"
    );
    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Winds the active bobbin right (+1) on D / Right Arrow / Wind Right button.
   */
  function windRight(isInitialStep = true) {
    if (state.gameState !== GAME_STATES.PLAYING) return;
    if (typeof ThreadAnimation !== "undefined" && isInitialStep) {
      ThreadAnimation.windStep(1);
    }
    const activeId =
      typeof ThreadAnimation !== "undefined" ? ThreadAnimation.getSelectedBobbin() : 1;
    setControlFeedback(
      state.currentLevel === 2
        ? `Winding Bobbin ${activeId} Right (→)`
        : "Winding Bobbin Right (→)"
    );
    syncStateUI();
    syncLoopActivity();
  }

  function onWindRelease() {
    syncLoopActivity();
  }

  /**
   * Selects Bobbin 1 or Bobbin 2 (used by keys 1/2 and mouse clicks on canvas).
   */
  function selectBobbin(bobbinNumber) {
    if (typeof ThreadAnimation === "undefined") return;

    if (state.currentLevel !== 2) {
      ThreadAnimation.selectBobbin(1, 1);
      setControlFeedback(
        bobbinNumber === 2
          ? "Level 1 uses 1 central bobbin (Bobbin 1 active)."
          : "Selected Workshop Bobbin."
      );
    } else {
      const selected = ThreadAnimation.selectBobbin(bobbinNumber, 2);
      setControlFeedback(
        selected === 1
          ? "Selected Left Bobbin (Bobbin 1)."
          : "Selected Right Bobbin (Bobbin 2)."
      );
    }

    syncStateUI();
    draw();
  }

  /**
   * Handles Space / Confirm button across playing, paused, won, and gameOver states.
   */
  function confirmAction() {
    if (state.gameState === GAME_STATES.PAUSED) {
      togglePause();
      return;
    }

    if (state.gameState === GAME_STATES.WON || state.gameState === GAME_STATES.GAME_OVER) {
      restartLevel();
      return;
    }

    if (state.gameState === GAME_STATES.PLAYING && typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.triggerConfirm();
      const activeId = ThreadAnimation.getSelectedBobbin();
      setControlFeedback(
        state.currentLevel === 2
          ? `Action confirmed on Bobbin ${activeId}!`
          : "Action confirmed on Workshop Bobbin!"
      );
      syncLoopActivity();
    }
  }

  /**
   * Restarts the current level cleanly (R key or Restart button).
   */
  function restartLevel() {
    if (typeof InputControls !== "undefined") {
      InputControls.clearHeldKeys();
    }
    startLevel(state.currentLevel, state.levelInfo);
    setControlFeedback(`Level ${state.currentLevel} restarted.`);
  }

  /**
   * Returns 1 or 2 if the logical Canvas point (x, y) is over a bobbin, otherwise null.
   */
  function hitTestBobbin(logicalX, logicalY) {
    if (logicalY < 236 || logicalY > 360) return null;

    if (state.currentLevel === 2) {
      if (logicalX >= 338 && logicalX <= 432) return 1;
      if (logicalX >= 528 && logicalX <= 622) return 2;
      return null;
    }

    if (logicalX >= 430 && logicalX <= 530) return 1;
    return null;
  }

  /**
   * Selects a bobbin when clicked directly on the Canvas.
   */
  function handleCanvasClick(logicalX, logicalY) {
    if (state.gameState !== GAME_STATES.PLAYING) return;
    const hitId = hitTestBobbin(logicalX, logicalY);
    if (hitId !== null) {
      selectBobbin(hitId);
    }
  }

  function setState(nextState) {
    if (!VALID_STATES.has(nextState)) return;

    state.gameState = nextState;
    state.elapsedInState = 0;
    syncStateUI();
    syncLoopActivity();
  }

  function getState() {
    return state.gameState;
  }

  function syncStateUI() {
    const badgeEl = document.getElementById("canvasStateBadge");
    if (badgeEl) {
      const labels = {
        menu: "State: MENU",
        playing: "State: PLAYING",
        paused: "State: PAUSED",
        won: "State: WON",
        gameOver: "State: GAME OVER"
      };
      badgeEl.textContent = labels[state.gameState] || `State: ${state.gameState}`;
    }

    document.querySelectorAll("[data-state-btn]").forEach((button) => {
      const btnState = button.getAttribute("data-state-btn");
      button.classList.toggle("is-active-state", btnState === state.gameState);
    });

    const feedbackEl = document.getElementById("inputFeedbackText");
    if (feedbackEl) {
      feedbackEl.textContent = state.lastControlFeedback;
    }

    if (typeof ThreadAnimation !== "undefined") {
      const anim = ThreadAnimation.getSnapshot();
      const animBadge = document.getElementById("animStatusBadge");
      const startBtn = document.getElementById("animStartBtn");
      const stopBtn = document.getElementById("animStopBtn");

      if (animBadge) {
        const pct = Math.round(anim.progress * 100);
        const bobbinTag = state.currentLevel === 2 ? `B${anim.selectedBobbin} ` : "";
        if (state.gameState !== GAME_STATES.PLAYING && anim.running) {
          animBadge.textContent = `${bobbinTag}Winding: Paused (${pct}%)`;
        } else {
          animBadge.textContent = anim.running
            ? `${bobbinTag}Winding: Active (${pct}%)`
            : `${bobbinTag}Winding: Stopped (${pct}%)`;
        }
      }

      if (startBtn) startBtn.disabled = anim.running && state.gameState === GAME_STATES.PLAYING;
      if (stopBtn) stopBtn.disabled = !anim.running;

      document.querySelectorAll("[data-thread-color]").forEach((swatch) => {
        swatch.classList.toggle(
          "is-selected-color",
          swatch.getAttribute("data-thread-color") === anim.colorKey
        );
      });
    }
  }

  function startAnimation() {
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.start();
    }
    if (state.gameState !== GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PLAYING;
    }
    setControlFeedback("Thread-winding animation started.");
    syncStateUI();
    syncLoopActivity();
  }

  function stopAnimation() {
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.stop();
    }
    setControlFeedback("Thread-winding animation stopped.");
    syncStateUI();
    syncLoopActivity();
  }

  function resetAnimation() {
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.reset();
    }
    if (state.gameState !== GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PLAYING;
    }
    setControlFeedback("Thread winding reset to 0%.");
    syncStateUI();
    syncLoopActivity();
  }

  function setThreadColor(colorKey) {
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.setColor(colorKey);
      const spec = ThreadAnimation.getSnapshot().color;
      setControlFeedback(`Thread color changed to ${spec.label}.`);
    }
    syncStateUI();
    draw();
  }

  function update(deltaTime) {
    if (state.gameState !== GAME_STATES.PLAYING) {
      return;
    }

    state.elapsedInState += deltaTime;

    const heldDir =
      typeof InputControls !== "undefined" ? InputControls.getHeldWindDirection() : 0;

    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.update(deltaTime, state.currentLevel, heldDir);
    }
  }

  function drawCenterOverlay(title, subtitle, accentColor, tintColor) {
    const { ctx } = state;

    ctx.save();
    ctx.fillStyle = tintColor;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const cardW = 460;
    const cardH = 156;
    const cardX = (LOGICAL_WIDTH - cardW) / 2;
    const cardY = (LOGICAL_HEIGHT - cardH) / 2;

    ctx.fillStyle = "rgba(38, 22, 13, 0.94)";
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(cardX, cardY, cardW, cardH, 16);
    } else {
      ctx.rect(cardX, cardY, cardW, cardH);
    }
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.font = "bold 30px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(title, LOGICAL_WIDTH / 2, cardY + 62);

    ctx.fillStyle = "#fdf3e7";
    ctx.font = "15px 'Segoe UI', sans-serif";
    ctx.fillText(subtitle, LOGICAL_WIDTH / 2, cardY + 104);
    ctx.restore();
  }

  function draw() {
    const { canvas, ctx } = state;
    if (!canvas || !ctx) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(
      canvas.width / LOGICAL_WIDTH,
      0,
      0,
      canvas.height / LOGICAL_HEIGHT,
      0,
      0
    );

    const animSnapshot =
      typeof ThreadAnimation !== "undefined" ? ThreadAnimation.getSnapshot() : null;

    if (typeof WorkshopEnvironment !== "undefined") {
      WorkshopEnvironment.draw(
        ctx,
        LOGICAL_WIDTH,
        LOGICAL_HEIGHT,
        state.currentLevel,
        animSnapshot
      );
    } else {
      ctx.fillStyle = "#24160e";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.draw(ctx, state.currentLevel, 344);
    }

    const levelLabel = state.levelInfo.title
      ? `Level ${state.currentLevel}: ${state.levelInfo.title}`
      : `Level ${state.currentLevel}`;

    ctx.save();
    ctx.fillStyle = "rgba(253, 243, 231, 0.85)";
    ctx.font = "600 17px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(levelLabel, LOGICAL_WIDTH / 2, 110);
    ctx.restore();

    if (typeof SeamPatterns !== "undefined") {
      SeamPatterns.draw(ctx, LOGICAL_WIDTH);
    }

    switch (state.gameState) {
      case GAME_STATES.PLAYING: {
        ctx.save();
        ctx.fillStyle = "rgba(230, 179, 75, 0.88)";
        ctx.font = "600 12px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        const subText =
          state.currentLevel === 2
            ? `Active: Bobbin ${animSnapshot ? animSnapshot.selectedBobbin : 1} (Press 1/2 or Click Bobbin) • A/D Wind`
            : "A/← Wind Left • D/→ Wind Right • Space Confirm • R Restart";
        ctx.fillText(subText, LOGICAL_WIDTH / 2, 130);
        ctx.restore();
        break;
      }

      case GAME_STATES.PAUSED:
        drawCenterOverlay(
          "PAUSED",
          "Paused — Press Space, P, or Escape to resume",
          "#f7cf73",
          "rgba(18, 10, 5, 0.62)"
        );
        break;

      case GAME_STATES.WON:
        drawCenterOverlay(
          "WORKSHOP COMPLETE",
          "WON state — Press Space or R to restart level",
          "#68c97a",
          "rgba(20, 38, 22, 0.52)"
        );
        break;

      case GAME_STATES.GAME_OVER:
        drawCenterOverlay(
          "GAME OVER",
          "GAME OVER state — Press Space or R to restart level",
          "#ff8e83",
          "rgba(42, 14, 10, 0.58)"
        );
        break;

      case GAME_STATES.MENU:
      default:
        drawCenterOverlay(
          "MAIN MENU STATE",
          "Select a level from the workshop menu to begin",
          "#e6b34b",
          "rgba(18, 10, 5, 0.55)"
        );
        break;
    }
  }

  function gameLoop(timestamp) {
    if (!shouldRunLoop()) {
      state.rafId = null;
      return;
    }

    if (!state.lastTimestamp) {
      state.lastTimestamp = timestamp;
    }

    const deltaTime = Math.min((timestamp - state.lastTimestamp) / 1000, 0.1);
    state.lastTimestamp = timestamp;

    update(deltaTime);
    syncWindingReadout();
    draw();

    state.rafId = requestAnimationFrame(gameLoop);
  }

  function syncWindingReadout() {
    if (typeof ThreadAnimation === "undefined") return;
    const animBadge = document.getElementById("animStatusBadge");
    if (!animBadge) return;

    const anim = ThreadAnimation.getSnapshot();
    const bobbinTag = state.currentLevel === 2 ? `B${anim.selectedBobbin} ` : "";
    animBadge.textContent = `${bobbinTag}Winding: Active (${Math.round(anim.progress * 100)}%)`;
  }

  function startLoop() {
    if (!initCanvas()) return;
    if (state.rafId !== null) return;

    state.lastTimestamp = 0;
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function stopLoop() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.lastTimestamp = 0;
  }

  function startLevel(levelNumber = 1, levelInfo = {}) {
    if (!initCanvas()) return;

    state.currentLevel = levelNumber;
    state.levelInfo = levelInfo;
    state.gameState = GAME_STATES.PLAYING;

    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.reset();
      ThreadAnimation.selectBobbin(1, levelNumber);
      ThreadAnimation.start();
    }

    if (typeof SeamPatterns !== "undefined") {
      SeamPatterns.generatePattern(levelNumber);
    }

    setControlFeedback(
      levelNumber === 2
        ? "Level 2 active — Press 1/2 or click a bobbin, then A/D to wind."
        : "Level 1 active — Press A/D (or Arrows) to wind, Space to confirm."
    );

    resizeCanvas();
    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Generates a fresh seam pattern for the current level and redraws the board.
   */
  function generateNewPattern() {
    if (typeof SeamPatterns === "undefined") return null;
    const pattern = SeamPatterns.generatePattern(state.currentLevel);
    setControlFeedback(
      `New ${pattern.difficulty} pattern #${pattern.id}: ${pattern.name} (${pattern.steps.length} steps).`
    );
    syncStateUI();
    draw();
    return pattern;
  }

  function returnToMenu() {
    if (typeof InputControls !== "undefined") {
      InputControls.clearHeldKeys();
    }
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.stop();
    }
    stopLoop();
    setState(GAME_STATES.MENU);
  }

  return {
    GAME_STATES,
    initCanvas,
    resizeCanvas,
    startLevel,
    restartLevel,
    generateNewPattern,
    returnToMenu,
    togglePause,
    windLeft,
    windRight,
    onWindRelease,
    selectBobbin,
    confirmAction,
    hitTestBobbin,
    handleCanvasClick,
    startLoop,
    stopLoop,
    startAnimation,
    stopAnimation,
    resetAnimation,
    setThreadColor,
    setState,
    getState,
    update,
    draw
  };
})();

window.RhythmGame = RhythmGame;
window.renderGamePlaceholder = (levelNumber, levelInfo) =>
  RhythmGame.startLevel(levelNumber, levelInfo);

document.addEventListener("DOMContentLoaded", () => {
  RhythmGame.initCanvas();
  RhythmGame.setState(RhythmGame.GAME_STATES.MENU);
});
