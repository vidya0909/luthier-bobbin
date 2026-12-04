/**
 * controls.js
 * -----------
 * Phase 8: Keyboard and Mouse Controls for Rhythm.
 *
 * Keyboard Controls (active when not typing in an input field):
 * - A / ArrowLeft  : Wind left
 * - D / ArrowRight : Wind right
 * - Space          : Confirm an action
 * - 1              : Select left bobbin in Level 2
 * - 2              : Select right bobbin in Level 2
 * - R              : Restart the current level
 * - P / Escape     : Toggle Pause / Resume
 *
 * Mouse Controls:
 * - Click bobbins directly on #gameCanvas to select them.
 * - Click Wind Left, Wind Right, Confirm, Restart, and existing menu/state buttons.
 */

const InputControls = (() => {
  const heldKeys = {
    left: false,
    right: false
  };

  let isInitialized = false;

  /**
   * Prevents game keyboard controls from firing while the user is typing
   * inside an input, textarea, select, or contentEditable element.
   */
  function isTypingInInput(event) {
    const target = (event && event.target) || document.activeElement;
    if (!target) return false;

    const tag = target.tagName ? target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      return true;
    }

    return Boolean(target.isContentEditable);
  }

  /**
   * Returns true if the game canvas screen is currently visible.
   */
  function isGameScreenActive() {
    const gameScreen = document.getElementById("gamePlaceholderScreen");
    return Boolean(gameScreen && !gameScreen.hidden);
  }

  /**
   * Returns true if the Level Selection screen is currently visible.
   */
  function isLevelSelectActive() {
    const levelScreen = document.getElementById("levelSelectScreen");
    return Boolean(levelScreen && !levelScreen.hidden);
  }

  /**
   * Returns -1 (left held), +1 (right held), or 0 (neither/both held).
   */
  function getHeldWindDirection() {
    if (heldKeys.left && !heldKeys.right) return -1;
    if (heldKeys.right && !heldKeys.left) return 1;
    return 0;
  }

  function clearHeldKeys() {
    heldKeys.left = false;
    heldKeys.right = false;
  }

  /**
   * Converts mouse client coordinates to logical 960x540 Canvas coordinates.
   */
  function getCanvasLogicalPoint(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    return {
      x: ((event.clientX - rect.left) / rect.width) * 960,
      y: ((event.clientY - rect.top) / rect.height) * 540
    };
  }

  /**
   * Handles keyboard presses for gameplay/preview screens.
   */
  function handleKeyDown(event) {
    if (isTypingInInput(event)) return;
    if (typeof AuthService !== "undefined" && !AuthService.isLoggedIn()) return;
    if (typeof window.RhythmGame === "undefined") return;

    const key = event.key;
    const lower = key.toLowerCase();

    // Allow Space on Level Selection to confirm the highlighted level (unless a button is focused)
    if (isLevelSelectActive() && (key === " " || event.code === "Space")) {
      const activeTag = document.activeElement && document.activeElement.tagName
        ? document.activeElement.tagName.toUpperCase()
        : "";
      if (activeTag !== "BUTTON" && activeTag !== "A") {
        event.preventDefault();
        const selectedCard = document.querySelector(".level-card.is-selected");
        const levelNum = selectedCard ? Number(selectedCard.getAttribute("data-level")) : 1;
        if (typeof window.openLevelPlaceholder === "function") {
          window.openLevelPlaceholder(levelNum);
        }
      }
      return;
    }

    if (!isGameScreenActive()) return;

    if (lower === "a" || key === "ArrowLeft") {
      event.preventDefault();
      const firstPress = !heldKeys.left;
      heldKeys.left = true;
      window.RhythmGame.windLeft(firstPress);
      return;
    }

    if (lower === "d" || key === "ArrowRight") {
      event.preventDefault();
      const firstPress = !heldKeys.right;
      heldKeys.right = true;
      window.RhythmGame.windRight(firstPress);
      return;
    }

    if (key === " " || event.code === "Space") {
      const activeTag = document.activeElement && document.activeElement.tagName
        ? document.activeElement.tagName.toUpperCase()
        : "";
      if (activeTag === "BUTTON" || activeTag === "A") {
        // Let focused buttons handle Space natively without double-triggering
        return;
      }
      event.preventDefault();
      window.RhythmGame.confirmAction();
      return;
    }

    if (key === "1") {
      window.RhythmGame.selectBobbin(1);
      return;
    }

    if (key === "2") {
      window.RhythmGame.selectBobbin(2);
      return;
    }

    if (lower === "r") {
      event.preventDefault();
      window.RhythmGame.restartLevel();
      return;
    }

    if (lower === "t") {
      event.preventDefault();
      window.RhythmGame.recoverTension();
      return;
    }

    if (lower === "p" || key === "Escape") {
      window.RhythmGame.togglePause();
    }
  }

  /**
   * Releases held directional winding keys on keyup.
   */
  function handleKeyUp(event) {
    const key = event.key;
    const lower = key.toLowerCase();

    if (lower === "a" || key === "ArrowLeft") {
      heldKeys.left = false;
      if (window.RhythmGame) window.RhythmGame.onWindRelease();
    } else if (lower === "d" || key === "ArrowRight") {
      heldKeys.right = false;
      if (window.RhythmGame) window.RhythmGame.onWindRelease();
    }
  }

  /**
   * Attaches global keyboard and canvas/button mouse listeners once.
   */
  function init() {
    if (isInitialized) return;

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", () => {
      clearHeldKeys();
      if (window.RhythmGame) window.RhythmGame.onWindRelease();
    });

    const canvas = document.getElementById("gameCanvas");
    if (canvas) {
      canvas.addEventListener("click", (event) => {
        if (!isGameScreenActive() || !window.RhythmGame) return;
        const pt = getCanvasLogicalPoint(canvas, event);
        if (pt) {
          window.RhythmGame.handleCanvasClick(pt.x, pt.y);
        }
      });

      canvas.addEventListener("mousemove", (event) => {
        if (!isGameScreenActive() || !window.RhythmGame) return;
        const pt = getCanvasLogicalPoint(canvas, event);
        const overBobbin = pt ? window.RhythmGame.hitTestBobbin(pt.x, pt.y) !== null : false;
        canvas.style.cursor = overBobbin ? "pointer" : "default";
      });
    }

    // Bind clickable game control buttons
    const windLeftBtn = document.getElementById("windLeftBtn");
    const windRightBtn = document.getElementById("windRightBtn");
    const confirmBtn = document.getElementById("confirmActionBtn");
    const restartBtn = document.getElementById("restartLevelBtn");
    const newPatternBtn = document.getElementById("newPatternBtn");
    const releaseTensionBtn = document.getElementById("releaseTensionBtn");
    const resultRetryBtn = document.getElementById("resultRetryBtn");
    const hudPauseBtn = document.getElementById("hudPauseBtn");
    const hudRestartBtn = document.getElementById("hudRestartBtn");

    if (windLeftBtn) {
      windLeftBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.windLeft(true);
      });
    }
    if (windRightBtn) {
      windRightBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.windRight(true);
      });
    }
    if (confirmBtn) {
      confirmBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.confirmAction();
      });
    }
    if (restartBtn) {
      restartBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.restartLevel();
      });
    }
    if (newPatternBtn) {
      newPatternBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.generateNewPattern();
      });
    }
    if (releaseTensionBtn) {
      releaseTensionBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.recoverTension();
      });
    }
    if (resultRetryBtn) {
      resultRetryBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.restartLevel();
      });
    }
    if (hudPauseBtn) {
      hudPauseBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.togglePause();
      });
    }
    if (hudRestartBtn) {
      hudRestartBtn.addEventListener("click", () => {
        if (window.RhythmGame) window.RhythmGame.restartLevel();
      });
    }

    isInitialized = true;
  }

  return {
    init,
    isTypingInInput,
    getHeldWindDirection,
    clearHeldKeys,
    handleKeyDown,
    handleKeyUp
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  InputControls.init();
});
