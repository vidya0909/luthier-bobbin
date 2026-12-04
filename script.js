/**
 * script.js
 * ---------
 * Phase 5: HTML5 Canvas Initialization, Responsive Resizing, Game Loop, and State System.
 *
 * Responsibilities:
 * - Initialize and configure #gameCanvas with HiDPI (devicePixelRatio) scaling.
 * - Manage the requestAnimationFrame loop with separated update(dt) and draw() steps.
 * - Track basic game states: "menu", "playing", "paused", "won", and "gameOver".
 * - Render the Acoustic Workshop Environment (WorkshopEnvironment) and state overlays.
 *
 * Actual gameplay mechanics (winding, combos, timers, tension, audio) belong to future phases.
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

    // Re-render immediately after resizing if the loop is stopped
    if (state.rafId === null) {
      draw();
    }
  }

  /**
   * Initializes the Canvas element, 2D context, resize listener, and state buttons.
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
   * Updates the active game state and syncs the UI state badge & buttons.
   */
  function setState(nextState) {
    if (!VALID_STATES.has(nextState)) return;

    state.gameState = nextState;
    state.elapsedInState = 0;
    syncStateUI();

    if (state.rafId === null) {
      draw();
    }
  }

  /**
   * Returns the current game state string.
   */
  function getState() {
    return state.gameState;
  }

  /**
   * Syncs the optional HTML state badge and preview buttons in index.html.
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
  }

  /**
   * UPDATE STEP (separated from draw):
   * Advances state timing only. No gameplay mechanics are implemented in Phase 5.
   */
  function update(deltaTime) {
    if (state.gameState === GAME_STATES.PAUSED) {
      return;
    }

    state.elapsedInState += deltaTime;
  }

  /**
   * Draws a centered modal card overlay on the canvas for paused / won / gameOver / menu states.
   */
  function drawCenterOverlay(title, subtitle, accentColor, tintColor) {
    const { ctx } = state;

    ctx.save();
    // Dim the workshop background slightly
    ctx.fillStyle = tintColor;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Wooden card panel in center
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
   * Clears the canvas, scales to logical 960x540 space, draws the workshop, and renders state UI.
   */
  function draw() {
    const { canvas, ctx } = state;
    if (!canvas || !ctx) return;

    // Reset transform and clear the full backing buffer
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Scale logical 960x540 coordinates to the responsive backing buffer
    ctx.setTransform(
      canvas.width / LOGICAL_WIDTH,
      0,
      0,
      canvas.height / LOGICAL_HEIGHT,
      0,
      0
    );

    // 1. Render the Phase 4 Acoustic Workshop Environment
    if (typeof WorkshopEnvironment !== "undefined") {
      WorkshopEnvironment.draw(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT, state.currentLevel);
    } else {
      ctx.fillStyle = "#24160e";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // 2. Render level heading cleanly above the central workbench
    const levelLabel = state.levelInfo.title
      ? `Level ${state.currentLevel}: ${state.levelInfo.title}`
      : `Level ${state.currentLevel}`;

    ctx.save();
    ctx.fillStyle = "rgba(253, 243, 231, 0.78)";
    ctx.font = "600 18px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(levelLabel, LOGICAL_WIDTH / 2, 146);
    ctx.restore();

    // 3. Render state-specific visual presentation
    switch (state.gameState) {
      case GAME_STATES.PLAYING: {
        ctx.save();
        ctx.fillStyle = "rgba(230, 179, 75, 0.85)";
        ctx.font = "600 13px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          "Canvas Loop Active (PLAYING) — Press P to Pause",
          LOGICAL_WIDTH / 2,
          170
        );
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
    if (!state.lastTimestamp) {
      state.lastTimestamp = timestamp;
    }

    // Clamp deltaTime to avoid large jumps when switching browser tabs
    const deltaTime = Math.min((timestamp - state.lastTimestamp) / 1000, 0.1);
    state.lastTimestamp = timestamp;

    update(deltaTime);
    draw();

    state.rafId = requestAnimationFrame(gameLoop);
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
   * Stops the animation loop cleanly when leaving the Canvas screen.
   */
  function stopLoop() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.lastTimestamp = 0;
  }

  /**
   * Configures the selected level, enters PLAYING state, resizes, and runs the loop.
   */
  function startLevel(levelNumber = 1, levelInfo = {}) {
    if (!initCanvas()) return;

    state.currentLevel = levelNumber;
    state.levelInfo = levelInfo;
    setState(GAME_STATES.PLAYING);
    resizeCanvas();
    startLoop();
  }

  /**
   * Returns to MENU state and stops the canvas loop.
   */
  function returnToMenu() {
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
    setState,
    getState,
    update,
    draw
  };
})();

// Expose for menu.js and initialize Canvas on load
window.RhythmGame = RhythmGame;
window.renderGamePlaceholder = (levelNumber, levelInfo) =>
  RhythmGame.startLevel(levelNumber, levelInfo);

document.addEventListener("DOMContentLoaded", () => {
  RhythmGame.initCanvas();
  RhythmGame.setState(RhythmGame.GAME_STATES.MENU);
});
