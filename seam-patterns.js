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

  /**
   * Checks whether a generated step list satisfies the level's difficulty rules.
   */
  function fitsDifficultyRules(steps, levelNumber) {
    const rules = DIFFICULTY_RULES[levelNumber] || DIFFICULTY_RULES[1];
    if (steps.length < rules.minLength || steps.length > rules.maxLength) {
      return false;
    }

    let hasLeft = false;
    let hasRight = false;
    const usedBobbins = new Set();
    let streak = 1;

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (!rules.allowedBobbins.includes(step.bobbin)) return false;

      usedBobbins.add(step.bobbin);
      if (step.direction === "L") hasLeft = true;
      if (step.direction === "R") hasRight = true;

      if (i > 0) {
        const prev = steps[i - 1];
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

    // Level 2 must require both Bobbin 1 and Bobbin 2
    if (levelNumber === 2 && (!usedBobbins.has(1) || !usedBobbins.has(2))) {
      return false;
    }

    return true;
  }

  /**
   * Generates a new seam pattern matching the level's difficulty rules.
   */
  function generatePattern(levelNumber = 1) {
    const level = levelNumber === 2 ? 2 : 1;
    const rules = DIFFICULTY_RULES[level];
    const previousSignature = currentPattern ? getSignature(currentPattern) : "";

    let chosenSteps = null;

    // Retry bounded times until rules pass and pattern differs from the previous one
    for (let attempt = 0; attempt < 25; attempt++) {
      const length = randomInt(rules.minLength, rules.maxLength);
      const candidate = [];

      for (let i = 0; i < length; i++) {
        const dir = Math.random() < 0.5 ? "L" : "R";
        const bobbin = level === 2 ? (Math.random() < 0.5 ? 1 : 2) : 1;
        candidate.push(createStep(i, dir, bobbin));
      }

      if (fitsDifficultyRules(candidate, level)) {
        const sig = candidate.map((s) => `${s.bobbin}${s.direction}`).join("-");
        if (sig !== previousSignature || attempt === 24) {
          chosenSteps = candidate;
          break;
        }
      }
    }

    // Deterministic fallback if random generation hits edge cases
    if (!chosenSteps) {
      chosenSteps =
        level === 2
          ? [
              createStep(0, "L", 1),
              createStep(1, "R", 1),
              createStep(2, "L", 2),
              createStep(3, "R", 2),
              createStep(4, "L", 1),
              createStep(5, "R", 2)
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
   * Renders the current seam pattern board clearly in the upper-center workshop space.
   */
  function draw(ctx, canvasWidth) {
    if (!currentPattern) return;

    const steps = currentPattern.steps;
    const isDual = currentPattern.level === 2;
    const tileW = isDual ? 50 : 58;
    const tileH = isDual ? 50 : 46;
    const gap = isDual ? 10 : 14;
    const totalRowW = steps.length * tileW + (steps.length - 1) * gap;
    const boardW = Math.max(360, totalRowW + 44);
    const boardH = isDual ? 86 : 82;
    const boardX = (canvasWidth - boardW) / 2;
    const boardY = 144;

    ctx.save();

    // Wooden pattern display plaque
    ctx.fillStyle = "rgba(28, 16, 9, 0.9)";
    roundRectPath(ctx, boardX, boardY, boardW, boardH, 12);
    ctx.fill();

    ctx.strokeStyle = "rgba(230, 179, 75, 0.65)";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Header row inside pattern board
    ctx.fillStyle = "#f7cf73";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(
      `SEAM PATTERN #${currentPattern.id}: ${currentPattern.name.toUpperCase()}`,
      boardX + 14,
      boardY + 18
    );

    ctx.fillStyle = "#cbb49b";
    ctx.font = "600 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(
      `${currentPattern.difficulty} • ${steps.length} Steps`,
      boardX + boardW - 14,
      boardY + 18
    );

    const startX = (canvasWidth - totalRowW) / 2;
    const tilesY = boardY + 26;

    // Dashed seam connector line linking tiles left-to-right
    ctx.strokeStyle = "rgba(247, 207, 115, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(startX + tileW / 2, tilesY + tileH / 2);
    ctx.lineTo(startX + totalRowW - tileW / 2, tilesY + tileH / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw each pattern step tile
    steps.forEach((step, idx) => {
      const tx = startX + idx * (tileW + gap);
      const isLeft = step.direction === "L";
      const accent = isLeft ? "#f7cf73" : "#ff9f59";
      const fillBg = isLeft ? "rgba(61, 40, 18, 0.95)" : "rgba(66, 32, 16, 0.95)";

      ctx.fillStyle = fillBg;
      roundRectPath(ctx, tx, tilesY, tileW, tileH, 8);
      ctx.fill();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // In Level 2, display a small bobbin badge (B1 or B2) at the top of the tile
      if (isDual) {
        const pillColor = step.bobbin === 1 ? "#c88a2b" : "#d96b27";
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

      // Thread stitch slant symbol beside arrow
      drawStitchIcon(ctx, tx + tileW / 2 + 12, arrowY - 6, step.direction, "#fdf3e7");

      // Bottom L / R label for maximum readability
      ctx.fillStyle = "#fdf3e7";
      ctx.font = "600 10px 'Segoe UI', sans-serif";
      ctx.fillText(step.label.toUpperCase(), tx + tileW / 2, tilesY + tileH - 6);
    });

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
