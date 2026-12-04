/**
 * seam-patterns.js
 * ----------------
 * Phase 9: Seam Pattern Generation & Visual Display System.
 *
 * Pattern Data Structure:
 * {
 *   id: number,             // Sequential pattern counter
 *   level: 1 | 2,           // Target workshop level
 *   name: string,           // Human-friendly pattern name
 *   difficulty: string,     // "Easy" (Level 1) or "Medium" (Level 2)
 *   steps: [                // Ordered left-to-right winding instructions
 *     {
 *       index: number,      // 0-based step position
 *       direction: "L"|"R", // "L" = wind left, "R" = wind right
 *       bobbin: 1 | 2,      // Target bobbin (always 1 in Level 1; 1 or 2 in Level 2)
 *       symbol: "←" | "→",  // Arrow indicator
 *       stitch: "/" | "\\", // Thread seam tilt symbol
 *       label: "Left"|"Right"
 *     }
 *   ]
 * }
 *
 * Displays generated patterns clearly on the Canvas without full pattern validation yet.
 */

const SeamPatterns = (() => {
  const DIFFICULTY_RULES = Object.freeze({
    1: {
      difficulty: "Easy",
      minLength: 3,
      maxLength: 5,
      allowedBobbins: [1],
      maxConsecutiveSame: 2,
      names: [
        "Simple Seam",
        "Gentle Alternation",
        "Workshop Stitch",
        "Twin Echo",
        "Balanced Weave"
      ]
    },
    2: {
      difficulty: "Medium",
      minLength: 6,
      maxLength: 8,
      allowedBobbins: [1, 2],
      maxConsecutiveSame: 3,
      names: [
        "Cross-Lane Braid",
        "Dual Bobbin Weave",
        "Acoustic Zigzag",
        "Split Harmony",
        "Master Seam"
      ]
    }
  });

  let patternCounter = 0;
  let currentPattern = null;

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  /**
   * Builds a single normalized step object.
   */
  function createStep(index, direction, bobbin) {
    const isLeft = direction === "L";
    return {
      index,
      direction: isLeft ? "L" : "R",
      bobbin: bobbin === 2 ? 2 : 1,
      symbol: isLeft ? "←" : "→",
      stitch: isLeft ? "\\" : "/",
      label: isLeft ? "Left" : "Right"
    };
  }

  function getDifficultyRules(levelNumber) {
    if (typeof LevelConfig !== "undefined") {
      const cfg = LevelConfig.getLevel(levelNumber);
      const base = DIFFICULTY_RULES[cfg.bobbins === 2 ? 2 : 1];
      return {
        difficulty: cfg.difficulty,
        minLength: cfg.patternLength.min,
        maxLength: cfg.patternLength.max,
        allowedBobbins: cfg.bobbins === 2 ? [1, 2] : [1],
        maxConsecutiveSame: cfg.bobbins === 2 ? 2 : 3,
        minDirectionChanges: cfg.patternComplexity.minDirectionChanges || 1,
        minBobbinSwitches: cfg.patternComplexity.minBobbinSwitches || 0,
        names: base.names
      };
    }
    return DIFFICULTY_RULES[levelNumber] || DIFFICULTY_RULES[1];
  }

  /**
   * Checks whether a generated step list satisfies the level's difficulty rules.
   */
  function fitsDifficultyRules(steps, levelNumber) {
    const rules = getDifficultyRules(levelNumber);
    if (steps.length < rules.minLength || steps.length > rules.maxLength) {
      return false;
    }

    let hasLeft = false;
    let hasRight = false;
    const usedBobbins = new Set();
    let streak = 1;
    let dirChanges = 0;
    let bobbinSwitches = 0;

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (!rules.allowedBobbins.includes(step.bobbin)) return false;

      usedBobbins.add(step.bobbin);
      if (step.direction === "L") hasLeft = true;
      if (step.direction === "R") hasRight = true;

      if (i > 0) {
        const prev = steps[i - 1];
        if (prev.direction !== step.direction) dirChanges++;
        if (prev.bobbin !== step.bobbin) bobbinSwitches++;
        if (prev.direction === step.direction && prev.bobbin === step.bobbin) {
          streak++;
          if (streak > rules.maxConsecutiveSame) return false;
        } else {
          streak = 1;
        }
      }
    }

    // Both left and right directions should appear so patterns aren't trivial
    if (!hasLeft || !hasRight) return false;
    if (dirChanges < (rules.minDirectionChanges || 1)) return false;

    const isDual = rules.allowedBobbins.length === 2;
    if (isDual && (!usedBobbins.has(1) || !usedBobbins.has(2))) {
      return false;
    }
    if (isDual && bobbinSwitches < (rules.minBobbinSwitches || 1)) {
      return false;
    }

    return true;
  }

  /**
   * Generates a new seam pattern matching the level's difficulty rules.
   */
  function generatePattern(levelNumber = 1) {
    const level =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.clampLevelNumber(levelNumber)
        : levelNumber === 2
        ? 2
        : 1;
    const rules = getDifficultyRules(level);
    const isDual = rules.allowedBobbins.length === 2;
    const previousSignature = currentPattern ? getSignature(currentPattern) : "";

    let chosenSteps = null;

    // Retry bounded times until rules pass and pattern differs from the previous one
    for (let attempt = 0; attempt < 35; attempt++) {
      const length = randomInt(rules.minLength, rules.maxLength);
      const candidate = [];

      for (let i = 0; i < length; i++) {
        const dir = Math.random() < 0.5 ? "L" : "R";
        const bobbin = isDual ? (Math.random() < 0.5 ? 1 : 2) : 1;
        candidate.push(createStep(i, dir, bobbin));
      }

      if (fitsDifficultyRules(candidate, level)) {
        const sig = candidate.map((s) => `${s.bobbin}${s.direction}`).join("-");
        if (sig !== previousSignature || attempt === 34) {
          chosenSteps = candidate;
          break;
        }
      }
    }

    // Deterministic fallback if random generation hits edge cases
    if (!chosenSteps) {
      chosenSteps = isDual
        ? [
            createStep(0, "L", 1),
            createStep(1, "R", 2),
            createStep(2, "L", 1),
            createStep(3, "R", 2),
            createStep(4, "L", 2),
            createStep(5, "R", 1)
          ]
          : [
              createStep(0, "L", 1),
              createStep(1, "R", 1),
              createStep(2, "L", 1),
              createStep(3, "R", 1)
            ];
    }

    patternCounter += 1;
    currentPattern = {
      id: patternCounter,
      level,
      name: pickRandom(rules.names),
      difficulty: rules.difficulty,
      steps: chosenSteps
    };

    return getCurrentPattern();
  }

  function getSignature(pattern) {
    if (!pattern || !Array.isArray(pattern.steps)) return "";
    return pattern.steps.map((s) => `${s.bobbin}${s.direction}`).join("-");
  }

  function getCurrentPattern() {
    if (!currentPattern) return null;
    return {
      ...currentPattern,
      steps: currentPattern.steps.map((step) => ({ ...step }))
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
   * Draws a miniature stitched thread direction icon inside a pattern tile.
   */
  function drawStitchIcon(ctx, centerX, centerY, direction, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";

    // Two parallel angled stitch threads matching Left (\) or Right (/) wind
    const dx = direction === "L" ? -6 : 6;
    ctx.beginPath();
    ctx.moveTo(centerX - 4 - dx * 0.5, centerY - 5);
    ctx.lineTo(centerX - 4 + dx * 0.5, centerY + 5);
    ctx.moveTo(centerX + 4 - dx * 0.5, centerY - 5);
    ctx.lineTo(centerX + 4 + dx * 0.5, centerY + 5);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Renders the current seam pattern board and live matching feedback on the Canvas.
   */
  function draw(ctx, canvasWidth, matchState = null) {
    if (!currentPattern) return;

    const steps = currentPattern.steps;
    const isDual =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.isDualBobbin(currentPattern.level)
        : currentPattern.level === 2;
    const tileW = isDual ? 50 : 58;
    const tileH = isDual ? 50 : 46;
    const gap = isDual ? 10 : 14;
    const totalRowW = steps.length * tileW + (steps.length - 1) * gap;
    const boardW = Math.max(380, totalRowW + 44);
    const boardH = isDual ? 88 : 84;
    const boardX = (canvasWidth - boardW) / 2;
    const boardY = 118;

    const currentIndex = matchState ? matchState.currentIndex : 0;
    const isCompleted = Boolean(matchState && matchState.isCompleted);
    const feedbackType = matchState ? matchState.feedbackType : "idle";
    const feedbackFlash = matchState ? matchState.feedbackTimer > 0 : false;

    ctx.save();

    // Board border reflects completed / incorrect / active status
    let boardBorder = "rgba(230, 179, 75, 0.65)";
    if (isCompleted) {
      boardBorder = "#68c97a";
    } else if (feedbackType === "incorrect" && feedbackFlash) {
      boardBorder = "#ff7b6b";
    }

    // Wooden pattern display plaque
    ctx.fillStyle = "rgba(28, 16, 9, 0.92)";
    roundRectPath(ctx, boardX, boardY, boardW, boardH, 12);
    ctx.fill();

    ctx.strokeStyle = boardBorder;
    ctx.lineWidth = isCompleted || (feedbackType === "incorrect" && feedbackFlash) ? 2.4 : 1.8;
    ctx.stroke();

    // Header row inside pattern board
    ctx.fillStyle = isCompleted ? "#8be39a" : "#f7cf73";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(
      `SEAM PATTERN #${currentPattern.id}: ${currentPattern.name.toUpperCase()}`,
      boardX + 14,
      boardY + 18
    );

    ctx.fillStyle = isCompleted ? "#8be39a" : "#cbb49b";
    ctx.font = "600 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "right";
    const rightHeader = isCompleted
      ? "✓ COMPLETED"
      : `${currentPattern.difficulty} • ${currentIndex}/${steps.length} Matched`;
    ctx.fillText(rightHeader, boardX + boardW - 14, boardY + 18);

    const startX = (canvasWidth - totalRowW) / 2;
    const tilesY = boardY + 26;

    // Dashed seam connector line linking tiles left-to-right
    ctx.strokeStyle = isCompleted
      ? "rgba(104, 201, 122, 0.55)"
      : "rgba(247, 207, 115, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(startX + tileW / 2, tilesY + tileH / 2);
    ctx.lineTo(startX + totalRowW - tileW / 2, tilesY + tileH / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw each pattern step tile with completion/next/error visual state
    steps.forEach((step, idx) => {
      const tx = startX + idx * (tileW + gap);
      const isLeft = step.direction === "L";
      const isStepDone = isCompleted || idx < currentIndex;
      const isNextStep = !isCompleted && idx === currentIndex;

      let accent = isLeft ? "#f7cf73" : "#ff9f59";
      let fillBg = isLeft ? "rgba(61, 40, 18, 0.95)" : "rgba(66, 32, 16, 0.95)";

      if (isStepDone) {
        accent = "#68c97a";
        fillBg = "rgba(26, 62, 34, 0.94)";
      } else if (isNextStep && feedbackType === "incorrect" && feedbackFlash) {
        accent = "#ff7b6b";
        fillBg = "rgba(86, 26, 22, 0.95)";
      }

      ctx.fillStyle = fillBg;
      roundRectPath(ctx, tx, tilesY, tileW, tileH, 8);
      ctx.fill();

      ctx.strokeStyle = accent;
      ctx.lineWidth = isNextStep ? 2.5 : 1.5;
      ctx.stroke();

      // Small golden target indicator dot above the current expected step
      if (isNextStep) {
        ctx.fillStyle = "#f7cf73";
        ctx.beginPath();
        ctx.arc(tx + tileW / 2, tilesY - 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // In Level 2, display a small bobbin badge (B1 or B2) at the top of the tile
      if (isDual) {
        const pillColor = isStepDone
          ? "#68c97a"
          : step.bobbin === 1
            ? "#c88a2b"
            : "#d96b27";
        ctx.fillStyle = pillColor;
        roundRectPath(ctx, tx + tileW / 2 - 14, tilesY + 3, 28, 12, 4);
        ctx.fill();

        ctx.fillStyle = "#1a100a";
        ctx.font = "bold 9px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`B${step.bobbin}`, tx + tileW / 2, tilesY + 12);
      }

      // Bold directional arrow
      const arrowY = isDual ? tilesY + 32 : tilesY + 24;
      ctx.fillStyle = accent;
      ctx.font = "bold 20px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(step.symbol, tx + tileW / 2 - 8, arrowY);

      // Completed checkmark or slanted thread stitch icon
      if (isStepDone) {
        ctx.fillStyle = "#a9f2b6";
        ctx.font = "bold 13px 'Segoe UI', sans-serif";
        ctx.fillText("✓", tx + tileW / 2 + 12, arrowY - 1);
      } else {
        drawStitchIcon(ctx, tx + tileW / 2 + 12, arrowY - 6, step.direction, "#fdf3e7");
      }

      // Bottom L / R label for maximum readability
      ctx.fillStyle = "#fdf3e7";
      ctx.font = "600 10px 'Segoe UI', sans-serif";
      ctx.fillText(step.label.toUpperCase(), tx + tileW / 2, tilesY + tileH - 6);
    });

    // Clear status / completion banner right below the pattern plaque
    if (matchState) {
      const bannerY = boardY + boardH + 17;
      let bannerText = matchState.feedbackMessage || "Follow the displayed pattern.";
      let bannerColor = "#f7cf73";

      if (isCompleted) {
        const targetCount =
          typeof ComboSystem !== "undefined"
            ? ComboSystem.getRules(currentPattern.level).targetPatterns
            : null;
        const isFinalWin =
          targetCount !== null &&
          typeof ComboSystem !== "undefined" &&
          ComboSystem.getSnapshot().patternsCompleted >= targetCount;
        bannerText = isFinalWin
          ? `✓ ALL LEVEL ${currentPattern.level} PATTERNS COMPLETE! WORKSHOP MASTERED!`
          : "✓ PATTERN COMPLETE! Press Space or wait for next seam";
        bannerColor = "#8be39a";
      } else if (feedbackType === "incorrect" && feedbackFlash) {
        bannerColor = "#ff968a";
      } else if (feedbackType === "correct" && feedbackFlash) {
        bannerColor = "#8be39a";
      }

      ctx.fillStyle = bannerColor;
      ctx.font = isCompleted ? "bold 13px 'Segoe UI', sans-serif" : "600 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(bannerText, canvasWidth / 2, bannerY);
    }

    ctx.restore();
  }

  return {
    DIFFICULTY_RULES,
    generatePattern,
    fitsDifficultyRules,
    getCurrentPattern,
    draw
  };
})();
