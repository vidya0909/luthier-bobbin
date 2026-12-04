/**
 * pattern-matcher.js
 * ------------------
 * Phase 10: Seam Pattern Matching System.
 *
 * Responsibilities:
 * - Store the required pattern sequence for the active level.
 * - Record player winding inputs (direction + bobbin).
 * - Compare each input against the next expected step in the sequence.
 * - Provide clear correct / incorrect / completed feedback.
 * - Reset the current input sequence automatically on an incorrect input.
 * - Lock further pattern inputs once the pattern is completed.
 *
 * No scoring or timer mechanics are implemented yet.
 */

const PatternMatcher = (() => {
  const state = {
    patternId: null,
    level: 1,
    requiredSequence: [],
    recordedInputs: [],
    currentIndex: 0,
    isCompleted: false,
    feedbackType: "idle", // "idle" | "correct" | "incorrect" | "completed" | "locked"
    feedbackMessage: "",
    feedbackTimer: 0
  };

  /**
   * Loads a generated pattern sequence and resets recorded player inputs.
   */
  function setPattern(pattern) {
    if (!pattern || !Array.isArray(pattern.steps)) {
      state.patternId = null;
      state.level = 1;
      state.requiredSequence = [];
    } else {
      state.patternId = pattern.id;
      state.level = pattern.level;
      state.requiredSequence = pattern.steps.map((step) => ({ ...step }));
    }

    state.recordedInputs = [];
    state.currentIndex = 0;
    state.isCompleted = false;
    state.feedbackType = "idle";
    state.feedbackMessage = state.requiredSequence.length
      ? `Follow the ${state.requiredSequence.length}-step pattern.`
      : "";
    state.feedbackTimer = 0;
  }

  /**
   * Resets only the player's current input progress on the active pattern.
   */
  function resetInputs(reasonMessage = "Input sequence reset. Start from Step 1.") {
    state.recordedInputs = [];
    state.currentIndex = 0;
    state.isCompleted = false;
    state.feedbackType = "idle";
    state.feedbackMessage = reasonMessage;
    state.feedbackTimer = 0;
  }

  /**
   * Records and compares a player winding input against the required sequence.
   * Prevents extra inputs once the pattern is marked completed.
   */
  function submitInput({ direction, bobbin = 1 }) {
    if (!state.requiredSequence.length) {
      return { status: "empty", matched: false, message: "No active pattern loaded." };
    }

    // Lock extra inputs after pattern completion
    if (state.isCompleted) {
      state.feedbackType = "locked";
      state.feedbackMessage =
        "Pattern already completed! Press Space or New Pattern to continue.";
      state.feedbackTimer = 0.8;
      return {
        status: "locked",
        matched: false,
        completed: true,
        message: state.feedbackMessage
      };
    }

    const isDual =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.isDualBobbin(state.level)
        : state.level === 2;
    const normalizedDir = direction === "L" ? "L" : "R";
    const normalizedBobbin = isDual ? (bobbin === 2 ? 2 : 1) : 1;
    const expected = state.requiredSequence[state.currentIndex];

    const isMatch =
      expected &&
      normalizedDir === expected.direction &&
      normalizedBobbin === expected.bobbin;

    if (isMatch) {
      state.recordedInputs.push({
        index: state.currentIndex,
        direction: normalizedDir,
        bobbin: normalizedBobbin
      });
      state.currentIndex += 1;

      if (state.currentIndex >= state.requiredSequence.length) {
        state.isCompleted = true;
        state.feedbackType = "completed";
        state.feedbackMessage =
          "Pattern Complete! Press Space or click New Pattern for the next seam.";
        state.feedbackTimer = 1.4;

        return {
          status: "completed",
          matched: true,
          completed: true,
          progress: state.currentIndex,
          total: state.requiredSequence.length,
          message: state.feedbackMessage
        };
      }

      state.feedbackType = "correct";
      state.feedbackMessage = `Good! Step ${state.currentIndex}/${state.requiredSequence.length} matched (${expected.symbol} ${expected.label}${isDual ? ` on B${expected.bobbin}` : ""}).`;
      state.feedbackTimer = 0.65;

      return {
        status: "correct",
        matched: true,
        completed: false,
        progress: state.currentIndex,
        total: state.requiredSequence.length,
        message: state.feedbackMessage
      };
    }

    // Incorrect input: reset the current input sequence back to step 0
    const wrongBobbin =
      isDual &&
      expected &&
      normalizedDir === expected.direction &&
      normalizedBobbin !== expected.bobbin;

    const expectedLabel = expected
      ? `${expected.symbol} ${expected.label}${isDual ? ` on B${expected.bobbin}` : ""}`
      : "";

    state.recordedInputs = [];
    state.currentIndex = 0;
    state.feedbackType = "incorrect";
    state.feedbackMessage = wrongBobbin
      ? `Wrong bobbin! Expected B${expected.bobbin} (${expected.symbol} ${expected.label}). Sequence reset.`
      : `Incorrect input! Expected ${expectedLabel}. Sequence reset to Step 1.`;
    state.feedbackTimer = 0.9;

    return {
      status: "incorrect",
      matched: false,
      completed: false,
      reset: true,
      progress: 0,
      total: state.requiredSequence.length,
      message: state.feedbackMessage
    };
  }

  /**
   * Advances feedback highlight timer smoothly.
   */
  function update(deltaTime) {
    if (state.feedbackTimer > 0) {
      state.feedbackTimer = Math.max(0, state.feedbackTimer - deltaTime);
    }
  }

  function hasActiveFeedback() {
    return state.feedbackTimer > 0;
  }

  function isCompleted() {
    return state.isCompleted;
  }

  function getSnapshot() {
    return {
      patternId: state.patternId,
      level: state.level,
      requiredSequence: state.requiredSequence.map((s) => ({ ...s })),
      recordedInputs: state.recordedInputs.map((r) => ({ ...r })),
      currentIndex: state.currentIndex,
      totalSteps: state.requiredSequence.length,
      isCompleted: state.isCompleted,
      feedbackType: state.feedbackType,
      feedbackMessage: state.feedbackMessage,
      feedbackTimer: state.feedbackTimer
    };
  }

  return {
    setPattern,
    resetInputs,
    submitInput,
    update,
    hasActiveFeedback,
    isCompleted,
    getSnapshot
  };
})();
