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
    autoNextTimer: 0,
    lastControlFeedback: "Ready — use A/D, Arrows, 1/2, Space, R, or click a bobbin.",
    rewardRecordedForRun: false,
    isInitialized: false
  };

  function getLevelCfg(levelNumber = state.currentLevel) {
    if (typeof LevelConfig !== "undefined") {
      return LevelConfig.getLevel(levelNumber);
    }
    const isL2 = levelNumber === 2;
    return {
      level: isL2 ? 2 : 1,
      name: isL2 ? "Dual Bobbin Challenge" : "Guided Workshop",
      difficulty: isL2 ? "Medium" : "Easy",
      bobbins: isL2 ? 2 : 1,
      autoNextDelay: isL2 ? 0.85 : 1.0,
      patternsToComplete: isL2 ? 5 : 4
    };
  }

  function isDualBobbinLevel(levelNumber = state.currentLevel) {
    return getLevelCfg(levelNumber).bobbins === 2;
  }

  const fxState = {
    successPulseTimer: 0,
    errorShakeTimer: 0,
    comboBurstTimer: 0,
    comboBurstLabel: ""
  };

  /**
   * Returns true only when continuous animation frames are needed (saves CPU when idle).
   */
  function shouldRunLoop() {
    const animActive =
      typeof ThreadAnimation !== "undefined" &&
      (ThreadAnimation.isRunning() || ThreadAnimation.hasActiveEffect());
    const matchFeedbackActive =
      typeof PatternMatcher !== "undefined" && PatternMatcher.hasActiveFeedback();
    const milestoneActive =
      typeof ComboSystem !== "undefined" && ComboSystem.hasActiveMilestone();
    const fxActive =
      fxState.successPulseTimer > 0 ||
      fxState.errorShakeTimer > 0 ||
      fxState.comboBurstTimer > 0;
    const timerActive = typeof GameTimer !== "undefined" && GameTimer.isRunning();
    const windHeld =
      typeof InputControls !== "undefined" && InputControls.getHeldWindDirection() !== 0;
    const autoNextActive = state.autoNextTimer > 0;
    const tabVisible = typeof document === "undefined" || !document.hidden;

    return (
      state.gameState === GAME_STATES.PLAYING &&
      tabVisible &&
      (animActive ||
        matchFeedbackActive ||
        milestoneActive ||
        fxActive ||
        timerActive ||
        windHeld ||
        autoNextActive)
    );
  }

  function syncLoopActivity() {
    draw();
    if (shouldRunLoop()) {
      startLoop();
    } else {
      stopLoop();
    }
  }

  /**
   * Resizes the canvas backing buffer to match its responsive CSS size and DPR.
   */
  function resizeCanvas() {
    if (!state.canvas || !state.ctx) return;

    const rect = state.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const targetW = rect.width > 0 && rect.height > 0 ? Math.round(rect.width * dpr) : LOGICAL_WIDTH * dpr;
    const targetH = rect.width > 0 && rect.height > 0 ? Math.round(rect.height * dpr) : LOGICAL_HEIGHT * dpr;

    if (state.canvas.width !== targetW || state.canvas.height !== targetH) {
      state.canvas.width = targetW;
      state.canvas.height = targetH;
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
   * Shared handler for left ("L") and right ("R") winding inputs + pattern matching.
   */
  function performWind(directionCode, isInitialStep = true) {
    if (state.gameState !== GAME_STATES.PLAYING) return;

    const activeId =
      typeof ThreadAnimation !== "undefined" ? ThreadAnimation.getSelectedBobbin() : 1;

    if (typeof PatternMatcher !== "undefined" && PatternMatcher.isCompleted()) {
      if (isInitialStep) {
        const lockedResult = PatternMatcher.submitInput({
          direction: directionCode,
          bobbin: activeId
        });
        setControlFeedback(lockedResult.message);
        syncStateUI();
        syncLoopActivity();
      }
      return;
    }

    // Prevent further winding if tension reached the critical limit
    if (typeof TensionSystem !== "undefined" && !TensionSystem.canWind()) {
      if (isInitialStep) {
        setControlFeedback(
          "CRITICAL TENSION (100%)! Winding locked — press Space or Release Tension."
        );
        syncStateUI();
        syncLoopActivity();
      }
      return;
    }

    // Prevent winding if the active spool is empty
    if (typeof SpoolManager !== "undefined" && !SpoolManager.canWind(activeId)) {
      if (isInitialStep) {
        const matchSnapshot =
          typeof PatternMatcher !== "undefined" ? PatternMatcher.getSnapshot() : null;
        if (SpoolManager.isRequiredSpoolDepleted(matchSnapshot)) {
          SpoolManager.markDepletedGameOver();
          if (typeof ThreadAnimation !== "undefined") {
            ThreadAnimation.stop();
          }
          setControlFeedback(`Spool ${activeId} is empty! Required spool depleted — Game Over.`);
          setState(GAME_STATES.GAME_OVER);
          return;
        }
        setControlFeedback(
          `Spool ${activeId} is empty! Switch to the other bobbin to finish.`
        );
        syncStateUI();
        syncLoopActivity();
      }
      return;
    }

    if (isInitialStep) {
      if (typeof ThreadAnimation !== "undefined") {
        ThreadAnimation.windStep(directionCode === "L" ? -1 : 1);
      }

      let message = "";
      if (typeof PatternMatcher !== "undefined") {
        const matchResult = PatternMatcher.submitInput({
          direction: directionCode,
          bobbin: activeId
        });
        message = matchResult.message;

        // Update String Tension based on pattern match outcome
        let criticalTensionFailure = false;
        if (typeof TensionSystem !== "undefined") {
          if (matchResult.status === "incorrect") {
            fxState.errorShakeTimer = 0.32;
            if (typeof SoundFX !== "undefined") {
              SoundFX.unlock();
              SoundFX.playWindIncorrect();
            }
            const tSnap = TensionSystem.applyMistake();
            if (tSnap.criticalFailure) {
              criticalTensionFailure = true;
            } else if (tSnap.isCritical) {
              message += " ⛔ CRITICAL TENSION (100%)! Winding locked — press Space or Release Tension.";
            } else if (tSnap.isWarning) {
              message += ` ⚠ High tension (${tSnap.tension}%)!`;
            }
          } else if (matchResult.status === "correct" || matchResult.status === "completed") {
            TensionSystem.applyCorrectStep(matchResult.status === "completed");
            if (matchResult.status === "correct" && typeof SoundFX !== "undefined") {
              SoundFX.unlock();
              SoundFX.playWindCorrect();
            }
          }
        }

        // Update Combo, Score, and Balanced Bonus Time
        let levelCompleted = false;
        if (typeof ComboSystem !== "undefined") {
          if (matchResult.status === "completed") {
            fxState.successPulseTimer = 0.55;
            if (typeof SoundFX !== "undefined") {
              SoundFX.unlock();
              SoundFX.playPatternComplete();
            }
            const comboRes = ComboSystem.onPatternCompleted(
              state.currentLevel,
              matchResult.total,
              (seconds) =>
                typeof GameTimer !== "undefined" ? GameTimer.addBonusTime(seconds) : seconds
            );
            if (comboRes.isMilestone) {
              fxState.comboBurstTimer = 0.85;
              fxState.comboBurstLabel = `${comboRes.currentCombo}x COMBO!`;
              if (typeof SoundFX !== "undefined") {
                SoundFX.playComboMilestone(comboRes.currentCombo);
              }
            }
            message += ` +${comboRes.pointsAwarded} pts (Combo ${comboRes.currentCombo}x)`;
            if (comboRes.bonusGranted > 0) {
              message += ` +${comboRes.bonusGranted}s Bonus Time!`;
            } else if (comboRes.bonusCapReached) {
              message += " (Max bonus time reached)";
            }

            if (comboRes.levelCompleted) {
              levelCompleted = true;
            } else {
              state.autoNextTimer = getLevelCfg().autoNextDelay || 0.85;
            }
          } else if (matchResult.status === "incorrect") {
            const mistakeCombo = ComboSystem.onMistake();
            if (mistakeCombo.previousCombo > 0) {
              message += " Combo reset to 0x!";
            }
          }
        }

        if (criticalTensionFailure) {
          state.autoNextTimer = 0;
          if (typeof ThreadAnimation !== "undefined") {
            ThreadAnimation.stop();
          }
          setControlFeedback("String snapped! Critical tension failure — Game Over.");
          setState(GAME_STATES.GAME_OVER);
          return;
        }

        if (levelCompleted) {
          state.autoNextTimer = 0;
          if (typeof ThreadAnimation !== "undefined") {
            ThreadAnimation.stop();
          }
          const targetCount =
            typeof ComboSystem !== "undefined"
              ? ComboSystem.getRules(state.currentLevel).targetPatterns
              : 4;
          setControlFeedback(
            `Level ${state.currentLevel} Complete! All ${targetCount} seam patterns mastered!`
          );
          setState(GAME_STATES.WON);
          return;
        }
      } else {
        const arrow = directionCode === "L" ? "Left (←)" : "Right (→)";
        message = isDualBobbinLevel()
          ? `Winding Bobbin ${activeId} ${arrow}`
          : `Winding Bobbin ${arrow}`;
      }

      if (typeof SpoolManager !== "undefined") {
        const spoolResult = SpoolManager.consumeThread(activeId);
        const matchSnapshot =
          typeof PatternMatcher !== "undefined" ? PatternMatcher.getSnapshot() : null;

        if (spoolResult.empty && SpoolManager.isRequiredSpoolDepleted(matchSnapshot)) {
          SpoolManager.markDepletedGameOver();
          if (typeof ThreadAnimation !== "undefined") {
            ThreadAnimation.stop();
          }
          setControlFeedback(`Out of thread! Required Spool ${activeId} depleted — Game Over.`);
          setState(GAME_STATES.GAME_OVER);
          return;
        }

        if (spoolResult.low) {
          message += ` ⚠ Low thread on Spool ${activeId} (${spoolResult.remaining} left)!`;
        } else if (spoolResult.empty) {
          message += ` (Spool ${activeId} is now empty!)`;
        }
      }

      setControlFeedback(message);
    }

    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Winds the active bobbin left (-1) on A / Left Arrow / Wind Left button.
   */
  function windLeft(isInitialStep = true) {
    performWind("L", isInitialStep);
  }

  /**
   * Winds the active bobbin right (+1) on D / Right Arrow / Wind Right button.
   */
  function windRight(isInitialStep = true) {
    performWind("R", isInitialStep);
  }

  function onWindRelease() {
    syncLoopActivity();
  }

  /**
   * Selects Bobbin 1 or Bobbin 2 (used by keys 1/2 and mouse clicks on canvas).
   */
  function selectBobbin(bobbinNumber) {
    if (state.gameState !== GAME_STATES.PLAYING) return;
    if (typeof ThreadAnimation === "undefined") return;

    if (!isDualBobbinLevel()) {
      ThreadAnimation.selectBobbin(1, 1);
      setControlFeedback(
        bobbinNumber === 2
          ? "Level 1 uses 1 central bobbin (Bobbin 1 active)."
          : "Selected Workshop Bobbin."
      );
    } else {
      const selected = ThreadAnimation.selectBobbin(bobbinNumber, state.currentLevel);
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
      // Recovery rule: Space releases tension when high/critical
      if (
        typeof TensionSystem !== "undefined" &&
        (TensionSystem.isCritical() || TensionSystem.isWarning())
      ) {
        recoverTension();
        ThreadAnimation.triggerConfirm();
        syncLoopActivity();
        return;
      }

      if (typeof PatternMatcher !== "undefined" && PatternMatcher.isCompleted()) {
        generateNewPattern();
        ThreadAnimation.triggerConfirm();
        syncLoopActivity();
        return;
      }

      ThreadAnimation.triggerConfirm();
      const activeId = ThreadAnimation.getSelectedBobbin();
      setControlFeedback(
        isDualBobbinLevel()
          ? `Action confirmed on Bobbin ${activeId}!`
          : "Action confirmed on Workshop Bobbin!"
      );
      syncLoopActivity();
    }
  }

  /**
   * Explicit recovery mechanism to reduce built-up string tension and unlock winding.
   */
  function recoverTension() {
    if (state.gameState !== GAME_STATES.PLAYING || typeof TensionSystem === "undefined") {
      return null;
    }

    const res = TensionSystem.recover();
    if (res.unlockedCritical) {
      setControlFeedback(`Tension released (${res.tension}%). Winding unlocked!`);
    } else if (res.recovered) {
      setControlFeedback(`String tension reduced to ${res.tension}%.`);
    } else {
      setControlFeedback("String tension is already 0%.");
    }

    syncStateUI();
    syncLoopActivity();
    return res;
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

    if (isDualBobbinLevel()) {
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
    const prevState = state.gameState;

    state.gameState = nextState;
    state.elapsedInState = 0;

    if (nextState === GAME_STATES.WON && prevState !== GAME_STATES.WON) {
      if (!state.rewardRecordedForRun && typeof ProgressManager !== "undefined") {
        state.rewardRecordedForRun = true;
        const cSnap = typeof ComboSystem !== "undefined" ? ComboSystem.getSnapshot() : null;
        ProgressManager.recordLevelCompletion(
          state.currentLevel,
          cSnap ? cSnap.score : 0,
          cSnap ? cSnap.highestCombo : 0
        );
        if (typeof window !== "undefined" && typeof window.renderLevelSelection === "function") {
          window.renderLevelSelection();
        }
      }
      if (state.currentLevel === 10) {
        fxState.comboBurstTimer = 1.4;
        fxState.comboBurstLabel = "ALL 10 LEVELS MASTERED!";
      }
      if (typeof SoundFX !== "undefined") {
        SoundFX.playVictory();
      }
    } else if (nextState === GAME_STATES.GAME_OVER && prevState !== GAME_STATES.GAME_OVER) {
      if (typeof SoundFX !== "undefined") {
        SoundFX.playGameOver();
      }
    }

    if (typeof GameTimer !== "undefined") {
      if (nextState === GAME_STATES.PAUSED) {
        GameTimer.pause();
      } else if (nextState === GAME_STATES.PLAYING) {
        if (GameTimer.hasTimedOut()) {
          GameTimer.startForLevel(state.currentLevel);
        } else {
          GameTimer.resume();
        }
        if (typeof SpoolManager !== "undefined" && SpoolManager.hasDepletedGameOver()) {
          SpoolManager.resetForLevel(state.currentLevel);
        }
        if (typeof TensionSystem !== "undefined" && TensionSystem.hasCriticalFailure()) {
          TensionSystem.resetForLevel(state.currentLevel);
        }
      } else {
        state.autoNextTimer = 0;
        if (typeof ThreadAnimation !== "undefined") {
          ThreadAnimation.stop();
        }
        GameTimer.stop();
      }
    }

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
        const bobbinTag = isDualBobbinLevel() ? `B${anim.selectedBobbin} ` : "";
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

    const releaseBtn = document.getElementById("releaseTensionBtn");
    if (releaseBtn && typeof TensionSystem !== "undefined") {
      releaseBtn.disabled =
        state.gameState !== GAME_STATES.PLAYING || TensionSystem.getTension() <= 0;
    }

    syncHudBar();
    syncResultOverlay();
  }

  /**
   * Keeps the responsive HTML Workshop Scoreboard & HUD bar synced with all game systems.
   */
  function syncHudBar() {
    const levelEl = document.getElementById("hudLevel");
    const timeEl = document.getElementById("hudTime");
    const scoreEl = document.getElementById("hudScore");
    const comboEl = document.getElementById("hudCombo");
    const bestEl = document.getElementById("hudBestCombo");
    const spoolEl = document.getElementById("hudSpool");
    const tensionEl = document.getElementById("hudTension");
    const tensionFillEl = document.getElementById("hudTensionFill");
    const patternEl = document.getElementById("hudPattern");
    const objectiveEl = document.getElementById("hudObjective");
    const objectiveBadgeEl = document.getElementById("hudObjectiveBadge");
    const bobbinCell = document.getElementById("hudBobbinCell");
    const bobbinEl = document.getElementById("hudBobbin");
    const pauseBtn = document.getElementById("hudPauseBtn");

    if (levelEl) {
      const cfg = getLevelCfg();
      levelEl.textContent = `Lv ${cfg.level} • ${cfg.name} (${cfg.difficulty})`;
    }

    if (timeEl && typeof GameTimer !== "undefined") {
      const t = GameTimer.getSnapshot();
      timeEl.textContent = t.formatted;
      timeEl.classList.toggle("is-warning", t.warningLevel === "low");
      timeEl.classList.toggle("is-critical", t.warningLevel === "critical");
    }

    if (typeof ComboSystem !== "undefined") {
      const c = ComboSystem.getSnapshot();
      if (scoreEl) scoreEl.textContent = String(c.score);
      if (comboEl) comboEl.textContent = `${c.currentCombo}x`;
      if (bestEl) bestEl.textContent = `${c.highestCombo}x`;
      const target = c.targetPatterns || getLevelCfg().patternsToComplete;
      if (objectiveEl) objectiveEl.textContent = `${c.patternsCompleted} / ${target}`;
      if (objectiveBadgeEl) {
        objectiveBadgeEl.textContent = `Objective: ${c.patternsCompleted} / ${target} Seams`;
      }
    }

    if (spoolEl && typeof SpoolManager !== "undefined") {
      const s = SpoolManager.getSnapshot();
      if (isDualBobbinLevel()) {
        spoolEl.textContent = `S1:${s.spools[1].remaining} • S2:${s.spools[2].remaining}`;
        const anyEmpty = s.spools[1].empty || s.spools[2].empty;
        const anyLow = s.spools[1].low || s.spools[2].low;
        spoolEl.classList.toggle("is-critical", anyEmpty);
        spoolEl.classList.toggle("is-warning", !anyEmpty && anyLow);
      } else {
        spoolEl.textContent = `${s.spools[1].remaining}/${s.spools[1].max}`;
        spoolEl.classList.toggle("is-critical", s.spools[1].empty);
        spoolEl.classList.toggle("is-warning", !s.spools[1].empty && s.spools[1].low);
      }
    }

    if (typeof TensionSystem !== "undefined") {
      const ten = TensionSystem.getSnapshot();
      if (tensionEl) {
        tensionEl.textContent = `${ten.tension}%`;
        tensionEl.classList.toggle("is-warning", ten.isWarning);
        tensionEl.classList.toggle("is-critical", ten.isCritical);
      }
      if (tensionFillEl) {
        tensionFillEl.style.width = `${ten.tension}%`;
        tensionFillEl.className = `hud-meter-fill is-${ten.status}`;
      }
    }

    if (patternEl && typeof SeamPatterns !== "undefined") {
      const pat = SeamPatterns.getCurrentPattern();
      const m = typeof PatternMatcher !== "undefined" ? PatternMatcher.getSnapshot() : null;
      if (pat) {
        const isDualPat = isDualBobbinLevel(pat.level);
        const arrows = pat.steps
          .map((st) => (isDualPat ? `B${st.bobbin}${st.symbol}` : st.symbol))
          .join(" ");
        const progress = m
          ? m.isCompleted
            ? "✓ Done"
            : `${m.currentIndex}/${pat.steps.length}`
          : `0/${pat.steps.length}`;
        patternEl.textContent = `#${pat.id}: ${arrows} (${progress})`;
      }
    }

    if (bobbinCell) {
      bobbinCell.hidden = !isDualBobbinLevel();
    }
    if (bobbinEl && typeof ThreadAnimation !== "undefined") {
      const activeBobbin = ThreadAnimation.getSelectedBobbin();
      bobbinEl.textContent = activeBobbin === 2 ? "Bobbin 2 (Right)" : "Bobbin 1 (Left)";
    }

    if (pauseBtn) {
      const isPaused = state.gameState === GAME_STATES.PAUSED;
      pauseBtn.textContent = isPaused ? "Resume" : "Pause";
      pauseBtn.disabled =
        state.gameState !== GAME_STATES.PLAYING && state.gameState !== GAME_STATES.PAUSED;
    }
  }

  /**
   * Shows or hides the Level Completion / Game Over summary card inside .canvas-frame.
   */
  function syncResultOverlay() {
    const overlay = document.getElementById("levelResultOverlay");
    if (!overlay) return;

    const isWon = state.gameState === GAME_STATES.WON;
    const isGameOver = state.gameState === GAME_STATES.GAME_OVER;

    if (!isWon && !isGameOver) {
      overlay.hidden = true;
      return;
    }

    overlay.hidden = false;

    const card = document.getElementById("resultCard");
    const badge = document.getElementById("resultBadge");
    const title = document.getElementById("resultTitle");
    const subtitle = document.getElementById("resultSubtitle");
    const scoreEl = document.getElementById("resultScore");
    const seamsEl = document.getElementById("resultSeams");
    const bestEl = document.getElementById("resultBestCombo");
    const timeEl = document.getElementById("resultTimeLeft");
    const retryBtn = document.getElementById("resultRetryBtn");
    const nextLevelBtn = document.getElementById("resultNextLevelBtn");
    const totalLevels = typeof LevelConfig !== "undefined" ? LevelConfig.TOTAL_LEVELS : 10;
    const isFinalVictory = isWon && state.currentLevel >= totalLevels;

    if (card) {
      card.classList.toggle("is-win", isWon);
      card.classList.toggle("is-gameover", isGameOver);
      card.classList.toggle("is-final-victory", isFinalVictory);
    }

    const comboSnap = typeof ComboSystem !== "undefined" ? ComboSystem.getSnapshot() : null;
    const timerSnap = typeof GameTimer !== "undefined" ? GameTimer.getSnapshot() : null;

    if (badge) {
      badge.textContent = isFinalVictory
        ? "ALL 10 LEVELS MASTERED!"
        : isWon
        ? `LEVEL ${state.currentLevel} COMPLETE`
        : "GAME OVER";
    }
    if (title) {
      title.textContent = isFinalVictory
        ? "Grand Master Luthier!"
        : isWon
        ? "Workshop Mastered!"
        : "Workshop Interrupted";
    }
    if (subtitle) {
      if (isFinalVictory) {
        subtitle.textContent =
          "Congratulations! You completed all 10 acoustic workshop challenges!";
      } else if (isWon) {
        const count = comboSnap ? comboSnap.patternsCompleted : getLevelCfg().patternsToComplete;
        const nextUnlockText =
          state.currentLevel < totalLevels
            ? ` Level ${state.currentLevel + 1} is now unlocked!`
            : "";
        subtitle.textContent = `You completed all ${count} seam patterns!${nextUnlockText}`;
      } else if (typeof TensionSystem !== "undefined" && TensionSystem.hasCriticalFailure()) {
        subtitle.textContent = "String snapped under critical tension!";
      } else if (typeof SpoolManager !== "undefined" && SpoolManager.hasDepletedGameOver()) {
        subtitle.textContent = "Your required thread spool ran empty.";
      } else if (typeof GameTimer !== "undefined" && GameTimer.hasTimedOut()) {
        subtitle.textContent = "Time ran out before the patterns were finished.";
      } else {
        subtitle.textContent = "Try again to complete the workshop patterns.";
      }
    }

    if (scoreEl) scoreEl.textContent = comboSnap ? String(comboSnap.score) : "0";
    if (seamsEl) {
      const target = comboSnap && comboSnap.targetPatterns ? ` / ${comboSnap.targetPatterns}` : "";
      seamsEl.textContent = comboSnap ? `${comboSnap.patternsCompleted}${target}` : "0";
    }
    if (bestEl) bestEl.textContent = comboSnap ? `${comboSnap.highestCombo}x` : "0x";
    if (timeEl) timeEl.textContent = timerSnap ? timerSnap.formatted : "0:00";
    if (retryBtn) retryBtn.textContent = isWon ? "Replay Level" : "Retry Level";
    if (nextLevelBtn) {
      const canAdvance =
        isWon &&
        state.currentLevel < totalLevels &&
        (typeof ProgressManager === "undefined" ||
          ProgressManager.isLevelUnlocked(state.currentLevel + 1));
      nextLevelBtn.hidden = !canAdvance;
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

    let heldDir =
      typeof InputControls !== "undefined" ? InputControls.getHeldWindDirection() : 0;

    if (heldDir !== 0) {
      const activeId =
        typeof ThreadAnimation !== "undefined" ? ThreadAnimation.getSelectedBobbin() : 1;
      const lockedByCompletion =
        typeof PatternMatcher !== "undefined" && PatternMatcher.isCompleted();
      const emptySpool =
        typeof SpoolManager !== "undefined" && !SpoolManager.canWind(activeId);
      const criticalTension =
        typeof TensionSystem !== "undefined" && !TensionSystem.canWind();
      if (lockedByCompletion || emptySpool || criticalTension) {
        heldDir = 0;
      }
    }

    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.update(deltaTime, state.currentLevel, heldDir);
    }
    if (typeof PatternMatcher !== "undefined") {
      PatternMatcher.update(deltaTime);
    }
    if (typeof TensionSystem !== "undefined") {
      TensionSystem.update(deltaTime);
    }
    if (typeof ComboSystem !== "undefined") {
      ComboSystem.update(deltaTime);
    }
    if (fxState.successPulseTimer > 0) {
      fxState.successPulseTimer = Math.max(0, fxState.successPulseTimer - deltaTime);
    }
    if (fxState.errorShakeTimer > 0) {
      fxState.errorShakeTimer = Math.max(0, fxState.errorShakeTimer - deltaTime);
    }
    if (fxState.comboBurstTimer > 0) {
      fxState.comboBurstTimer = Math.max(0, fxState.comboBurstTimer - deltaTime);
    }
    if (state.autoNextTimer > 0) {
      state.autoNextTimer = Math.max(0, state.autoNextTimer - deltaTime);
      if (state.autoNextTimer === 0 && state.gameState === GAME_STATES.PLAYING) {
        generateNewPattern();
      }
    }
    if (typeof GameTimer !== "undefined") {
      const timedOut = GameTimer.update(deltaTime);
      if (timedOut) {
        if (typeof ThreadAnimation !== "undefined") {
          ThreadAnimation.stop();
        }
        setControlFeedback("Time's up! Game Over — press Space or R to restart.");
        setState(GAME_STATES.GAME_OVER);
      }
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

    const scaleX = canvas.width / LOGICAL_WIDTH;
    const scaleY = canvas.height / LOGICAL_HEIGHT;
    const shakeX =
      state.gameState === GAME_STATES.PLAYING && fxState.errorShakeTimer > 0
        ? Math.sin(fxState.errorShakeTimer * 55) * 4.5 * (fxState.errorShakeTimer / 0.32)
        : 0;

    ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, 0);

    const animSnapshot =
      typeof ThreadAnimation !== "undefined" ? ThreadAnimation.getSnapshot() : null;
    const spoolSnapshot =
      typeof SpoolManager !== "undefined" ? SpoolManager.getSnapshot() : null;
    const tensionSnapshot =
      typeof TensionSystem !== "undefined" ? TensionSystem.getSnapshot() : null;

    if (typeof WorkshopEnvironment !== "undefined") {
      WorkshopEnvironment.draw(
        ctx,
        LOGICAL_WIDTH,
        LOGICAL_HEIGHT,
        state.currentLevel,
        animSnapshot,
        spoolSnapshot
      );
    } else {
      ctx.fillStyle = "#24160e";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.draw(ctx, state.currentLevel, 344, tensionSnapshot);
    }

    const showMilestoneBanner =
      typeof ComboSystem !== "undefined" && ComboSystem.hasActiveMilestone();

    if (showMilestoneBanner && typeof ComboSystem !== "undefined") {
      const cSnap = ComboSystem.getSnapshot();
      if (cSnap && cSnap.milestoneText) {
        ctx.save();
        ctx.fillStyle = "#f7cf73";
        ctx.font = "bold 16px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(cSnap.milestoneText, LOGICAL_WIDTH / 2, 52);
        ctx.restore();
      }
    }

    const matchSnapshot =
      typeof PatternMatcher !== "undefined" ? PatternMatcher.getSnapshot() : null;

    if (typeof SeamPatterns !== "undefined") {
      SeamPatterns.draw(ctx, LOGICAL_WIDTH, matchSnapshot);
    }

    drawWorkshopFx(ctx);

    switch (state.gameState) {
      case GAME_STATES.PLAYING:
        break;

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

      case GAME_STATES.GAME_OVER: {
        let gameOverMsg = "GAME OVER state — Press Space or R to restart level";
        if (typeof TensionSystem !== "undefined" && TensionSystem.hasCriticalFailure()) {
          gameOverMsg = "String snapped under critical tension! Press Space or R to restart";
        } else if (typeof SpoolManager !== "undefined" && SpoolManager.hasDepletedGameOver()) {
          gameOverMsg = "Out of thread! Required spool depleted — Press Space or R to restart";
        } else if (typeof GameTimer !== "undefined" && GameTimer.hasTimedOut()) {
          gameOverMsg = "Time's up! Press Space or R to restart level";
        }
        drawCenterOverlay(
          "GAME OVER",
          gameOverMsg,
          "#ff8e83",
          "rgba(42, 14, 10, 0.58)"
        );
        break;
      }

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

  function drawWorkshopFx(ctx) {
    if (fxState.successPulseTimer > 0) {
      const progress = 1 - fxState.successPulseTimer / 0.55;
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.strokeStyle = `rgba(104, 201, 122, ${(alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = 4 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.56, 70 + progress * 95, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (fxState.errorShakeTimer > 0) {
      const alpha = (fxState.errorShakeTimer / 0.32) * 0.16;
      ctx.save();
      ctx.fillStyle = `rgba(217, 79, 61, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.restore();
    }

    if (fxState.comboBurstTimer > 0) {
      const progress = 1 - fxState.comboBurstTimer / 0.85;
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI * 2 * i) / 6 + progress * 0.6;
        const dist = 28 + progress * 68;
        const px = LOGICAL_WIDTH / 2 + Math.cos(angle) * dist;
        const py = 128 + Math.sin(angle) * (dist * 0.45) - progress * 18;
        ctx.fillStyle = `rgba(247, 207, 115, ${(alpha * 0.9).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, 3.5 * (1 - progress * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      if (fxState.comboBurstLabel) {
        ctx.fillStyle = `rgba(247, 207, 115, ${alpha.toFixed(3)})`;
        ctx.font = "bold 20px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(fxState.comboBurstLabel, LOGICAL_WIDTH / 2, 118 - progress * 22);
      }
      ctx.restore();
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

    if (shouldRunLoop()) {
      state.rafId = requestAnimationFrame(gameLoop);
    } else {
      state.rafId = null;
    }
  }

  function syncWindingReadout() {
    if (typeof ThreadAnimation !== "undefined") {
      const animBadge = document.getElementById("animStatusBadge");
      if (animBadge) {
        const anim = ThreadAnimation.getSnapshot();
        const bobbinTag = isDualBobbinLevel() ? `B${anim.selectedBobbin} ` : "";
        animBadge.textContent = `${bobbinTag}Winding: Active (${Math.round(anim.progress * 100)}%)`;
      }
    }
    syncHudBar();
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
    const targetLevel =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.clampLevelNumber(levelNumber)
        : levelNumber;
    if (typeof ProgressManager !== "undefined" && !ProgressManager.isLevelUnlocked(targetLevel)) {
      return false;
    }
    if (!initCanvas()) return false;
    stopLoop();

    const cfg = getLevelCfg(targetLevel);
    state.currentLevel = targetLevel;
    state.levelInfo = levelInfo && levelInfo.title ? levelInfo : { title: cfg.name };
    state.gameState = GAME_STATES.PLAYING;
    state.autoNextTimer = 0;
    state.rewardRecordedForRun = false;
    fxState.successPulseTimer = 0;
    fxState.errorShakeTimer = 0;
    fxState.comboBurstTimer = 0;
    fxState.comboBurstLabel = "";

    if (typeof GameTimer !== "undefined") {
      GameTimer.startForLevel(levelNumber);
    }

    if (typeof SpoolManager !== "undefined") {
      SpoolManager.resetForLevel(levelNumber);
    }

    if (typeof TensionSystem !== "undefined") {
      TensionSystem.resetForLevel(levelNumber);
    }

    if (typeof ComboSystem !== "undefined") {
      ComboSystem.resetForLevel(levelNumber);
    }

    if (typeof ThreadAnimation !== "undefined") {
      ThreadAnimation.reset();
      ThreadAnimation.selectBobbin(1, levelNumber);
      ThreadAnimation.start();
    }

    if (typeof SeamPatterns !== "undefined") {
      const pattern = SeamPatterns.generatePattern(levelNumber);
      if (typeof PatternMatcher !== "undefined") {
        PatternMatcher.setPattern(pattern);
      }
    }

    setControlFeedback(
      isDualBobbinLevel(targetLevel)
        ? `Level ${targetLevel}: ${cfg.name} — Select Bobbin 1/2 and follow the displayed pattern.`
        : `Level 1: ${cfg.name} — Follow the displayed pattern using A/← and D/→.`
    );

    resizeCanvas();
    syncStateUI();
    syncLoopActivity();
  }

  /**
   * Generates a fresh seam pattern for the current level and resets pattern input tracking.
   */
  function generateNewPattern() {
    state.autoNextTimer = 0;
    if (typeof SeamPatterns === "undefined") return null;
    const pattern = SeamPatterns.generatePattern(state.currentLevel);
    if (typeof PatternMatcher !== "undefined") {
      PatternMatcher.setPattern(pattern);
      if (
        typeof SpoolManager !== "undefined" &&
        SpoolManager.isRequiredSpoolDepleted(PatternMatcher.getSnapshot())
      ) {
        SpoolManager.markDepletedGameOver();
        if (typeof ThreadAnimation !== "undefined") {
          ThreadAnimation.stop();
        }
        setControlFeedback("Required spool is empty! Out of thread — Game Over.");
        setState(GAME_STATES.GAME_OVER);
        return pattern;
      }
    }
    setControlFeedback(
      `New ${pattern.difficulty} pattern #${pattern.id}: ${pattern.name} (${pattern.steps.length} steps).`
    );
    syncStateUI();
    draw();
    return pattern;
  }

  function returnToMenu() {
    state.autoNextTimer = 0;
    if (typeof InputControls !== "undefined") {
      InputControls.clearHeldKeys();
    }
    if (typeof GameTimer !== "undefined") {
      GameTimer.stop();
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
    recoverTension,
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
    getCurrentLevel: () => state.currentLevel,
    getFxState: () => ({ ...fxState }),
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
