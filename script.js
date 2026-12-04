/**
 * script.js
 * ---------
 * Phase 5–7: HTML5 Canvas Initialization, Responsive Resizing, Idle-Aware Game Loop,
 * Game State System, and Thread-Winding Animation Integration.
 *
 * Responsibilities:
 * - Initialize and configure #gameCanvas with HiDPI (devicePixelRatio) scaling.
 * - Manage the requestAnimationFrame loop (runs only while actively animating to save CPU).
 * - Separate update(dt) and draw() steps cleanly.
 * - Track basic game states: "menu", "playing", "paused", "won", and "gameOver".
 * - Coordinate WorkshopEnvironment, BobbinGraphics, and ThreadAnimation.
 *
 * No pattern matching, scoring, or timer mechanics are implemented yet.
 */

const RhythmGame = (() => {
  // Logical 16:9 coordinate space used by all Canvas drawing calls
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  // Supported game states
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
    isInitialized: false
  };

  /**
   * Returns true only when continuous animation frames are actually needed.
   * Stops the loop automatically when stopped, paused, ended, or tab-hidden to avoid CPU waste.
   */
  function shouldRunLoop() {
    const animActive = typeof ThreadAnimation !== "undefined" && ThreadAnimation.isRunning();
    const tabVisible = typeof document === "undefined" || !document.hidden;
    return state.gameState === GAME_STATES.PLAYING && animActive && tabVisible;
  }

  /**
   * Starts or stops the requestAnimationFrame loop based on current activity.
   */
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
   * Drawing coordinates stay fixed at 960 x 540 via ctx.setTransform().
   */
  function resizeCanvas() {
    if (!state.canvas || !state.ctx) return;

    const rect = state.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (rect.width > 0 && rect.height > 0) {
      state.canvas.width = Math.round(rect.width * dpr);
      state.canvas.height = Math.round(rect.height * dpr);
    } else {
      // Fallback when the canvas screen is currently hidden (display: none)
      state.canvas.width = LOGICAL_WIDTH * dpr;
      state.canvas.height = LOGICAL_HEIGHT * dpr;
    }

    // Re-render immediately after resizing so changing canvas dimensions never flashes blank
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
    window.addEventListener("keydown", handleStateShortcuts);
    document.addEventListener("visibilitychange", syncLoopActivity);
    resizeCanvas();
    state.isInitialized = true;
    return true;
  }

  /**
   * Allows toggling Pause/Resume with P or Escape while on the playing/paused canvas.
   */
  function handleStateShortcuts(event) {
    const gameScreen = document.getElementById("gamePlaceholderScreen");
    if (!gameScreen || gameScreen.hidden) return;

    if (event.key === "p" || event.key === "P" || event.key === "Escape") {
      if (state.gameState === GAME_STATES.PLAYING) {
        setState(GAME_STATES.PAUSED);
      } else if (state.gameState === GAME_STATES.PAUSED) {
        setState(GAME_STATES.PLAYING);
      }
    }
  }

  /**
   * Updates the active game state and syncs the UI state badge & loop activity.
   */
  function setState(nextState) {
    if (!VALID_STATES.has(nextState)) return;

    state.gameState = nextState;
    state.elapsedInState = 0;
    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Returns the current game state string.
   */
  function getState() {
    return state.gameState;
  }

  /**
   * Syncs the HTML state badge, animation controls, and active color swatch.
   */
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

    if (typeof ThreadAnimation !== "undefined") {
      const anim = ThreadAnimation.getSnapshot();
      const animBadge = document.getElementById("animStatusBadge");
      const startBtn = document.getElementById("animStartBtn");
      const stopBtn = document.getElementById("animStopBtn");

      if (animBadge) {
        const pct = Math.round(anim.progress * 100);
        if (state.gameState !== GAME_STATES.PLAYING && anim.running) {
          animBadge.textContent = `Winding: Paused (${pct}%)`;
        } else {
          animBadge.textContent = anim.running
            ? `Winding: Active (${pct}%)`
            : `Winding: Stopped (${pct}%)`;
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

  /**
   * Starts the thread-winding test animation and ensures PLAYING state.
   */
  function startAnimation() {
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.start();
    }
    if (state.gameState !== GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PLAYING;
    }
    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Stops the thread-winding animation and halts RAF to keep CPU at idle.
   */
  function stopAnimation() {
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.stop();
    }
    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Resets thread winding back to 0% and stops the animation cleanly.
   */
  function resetAnimation() {
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.reset();
    }
    if (state.gameState !== GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PLAYING;
    }
    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Changes the active thread color and immediately re-renders.
   */
  function setThreadColor(colorKey) {
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.setColor(colorKey);
    }
    syncStateUI();
    draw();
  }

  /**
   * UPDATE STEP (separated from draw):
   * Advances state timing and thread-winding animation when PLAYING.
   */
  function update(deltaTime) {
    if (state.gameState !== GAME_STATES.PLAYING) {
      return;
    }

    state.elapsedInState += deltaTime;

    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.update(deltaTime);
    }
  }

  /**
   * Draws a centered modal card overlay on the canvas for paused / won / gameOver / menu states.
   */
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

  /**
   * DRAW STEP (separated from update):
   * Scales to logical 960x540 space, draws workshop + bobbins + animated thread, and overlays.
   */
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

    // 1. Render the Acoustic Workshop Environment + Bobbins & Spools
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

    // 2. Render connected supply thread & wrapping animation on top of the bobbins
    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.draw(ctx, state.currentLevel, 344);
    }

    // 3. Render level heading cleanly above the central workbench
    const levelLabel = state.levelInfo.title
      ? `Level ${state.currentLevel}: ${state.levelInfo.title}`
      : `Level ${state.currentLevel}`;

    ctx.save();
    ctx.fillStyle = "rgba(253, 243, 231, 0.82)";
    ctx.font = "600 18px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(levelLabel, LOGICAL_WIDTH / 2, 146);
    ctx.restore();

    // 4. Render state-specific visual presentation
    switch (state.gameState) {
      case GAME_STATES.PLAYING: {
        ctx.save();
        ctx.fillStyle = "rgba(230, 179, 75, 0.88)";
        ctx.font = "600 13px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        const subText = animSnapshot && animSnapshot.running
          ? "Thread Winding Animation Active — Use Start / Stop / Reset below"
          : "Thread Winding Paused/Stopped — Click Start to animate";
        ctx.fillText(subText, LOGICAL_WIDTH / 2, 170);
        ctx.restore();
        break;
      }

      case GAME_STATES.PAUSED:
        drawCenterOverlay(
          "PAUSED",
          "Game loop paused — Click Playing or press P to resume",
          "#f7cf73",
          "rgba(18, 10, 5, 0.62)"
        );
        break;

      case GAME_STATES.WON:
        drawCenterOverlay(
          "WORKSHOP COMPLETE",
          "WON state preview — Victory screen ready for future gameplay",
          "#68c97a",
          "rgba(20, 38, 22, 0.52)"
        );
        break;

      case GAME_STATES.GAME_OVER:
        drawCenterOverlay(
          "GAME OVER",
          "GAME OVER state preview — Retry flow ready for future gameplay",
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

  /**
   * Main requestAnimationFrame loop coordinating update() and draw().
   */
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

  /**
   * Updates only the lightweight winding percentage text during animation frames.
   */
  function syncWindingReadout() {
    if (typeof ThreadAnimation === "undefined") return;
    const animBadge = document.getElementById("animStatusBadge");
    if (!animBadge) return;

    const anim = ThreadAnimation.getSnapshot();
    animBadge.textContent = `Winding: Active (${Math.round(anim.progress * 100)}%)`;
  }

  /**
   * Starts the animation loop if it is not already running.
   */
  function startLoop() {
    if (!initCanvas()) return;
    if (state.rafId !== null) return;

    state.lastTimestamp = 0;
    state.rafId = requestAnimationFrame(gameLoop);
  }

  /**
   * Stops the animation loop cleanly to avoid idle CPU usage.
   */
  function stopLoop() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.lastTimestamp = 0;
  }

  /**
   * Configures the selected level, starts the test winding animation, and renders.
   */
  function startLevel(levelNumber = 1, levelInfo = {}) {
    if (!initCanvas()) return;

    state.currentLevel = levelNumber;
    state.levelInfo = levelInfo;
    state.gameState = GAME_STATES.PLAYING;

    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.reset();
      ThreadAnimation.start();
    }

    resizeCanvas();
    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Returns to MENU state and stops both the thread animation and RAF loop.
   */
  function returnToMenu() {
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
    returnToMenu,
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
