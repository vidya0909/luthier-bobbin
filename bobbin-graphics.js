/**
 * bobbin-graphics.js
 * ------------------
 * Phase 6: Reusable 2D Canvas graphics for wooden bobbins, multi-color thread spools,
 * bobbin holder stands, thread winding details, and wooden workbench decorations.
 *
 * Static visual objects only — no movement or thread-winding gameplay mechanics yet.
 */

const BobbinGraphics = (() => {
  /**
   * Helper for rounded rectangles with a fallback for older Canvas implementations.
   */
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
   * Draws detailed wound thread lines, diagonal cross-winding texture, and specular sheen
   * inside a cylindrical thread region.
   */
  function drawThreadWindingDetails(ctx, { x, y, width, height, baseColor, highlightColor, strandColor }) {
    // Cylindrical thread shading
    const bodyGrad = ctx.createLinearGradient(x, y, x + width, y);
    bodyGrad.addColorStop(0, baseColor);
    bodyGrad.addColorStop(0.35, highlightColor);
    bodyGrad.addColorStop(0.75, baseColor);
    bodyGrad.addColorStop(1, "rgba(20, 10, 4, 0.45)");
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, y, width, height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();

    // Horizontal tightly wound thread layers
    ctx.strokeStyle = strandColor || "rgba(255, 244, 220, 0.28)";
    ctx.lineWidth = 1;
    for (let rowY = y + 3; rowY < y + height - 2; rowY += 3.5) {
      ctx.beginPath();
      ctx.moveTo(x, rowY);
      ctx.lineTo(x + width, rowY);
      ctx.stroke();
    }

    // Subtle diagonal cross-winding weave lines for realism
    ctx.strokeStyle = "rgba(42, 20, 8, 0.22)";
    ctx.lineWidth = 1.1;
    for (let offset = -height; offset < width + height; offset += 9) {
      ctx.beginPath();
      ctx.moveTo(x + offset, y);
      ctx.lineTo(x + offset + 12, y + height);
      ctx.stroke();
    }

    // Soft vertical highlight reflection on wound thread
    const sheenGrad = ctx.createLinearGradient(x, y, x + width * 0.45, y);
    sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    sheenGrad.addColorStop(0.5, "rgba(255, 248, 228, 0.22)");
    sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(x + width * 0.12, y, width * 0.36, height);

    ctx.restore();
  }

  /**
   * Reusable multi-color thread spool (supports single hue or multi-band threads).
   * Anchored at (x, bottomY) so it rests cleanly on shelves or workbench surfaces.
   */
  function drawMultiColorSpool(ctx, {
    x,
    bottomY,
    width = 24,
    height = 36,
    colors = ["#d96b27", "#f49756"],
    showTail = false,
    tilt = 0,
    fillRatio = 1
  }) {
    ctx.save();
    if (tilt !== 0) {
      ctx.translate(x + width / 2, bottomY);
      ctx.rotate(tilt);
      ctx.translate(-(x + width / 2), -bottomY);
    }

    const capH = Math.max(4, Math.round(height * 0.14));
    const maxCoreW = width - 6;
    const innerWoodW = Math.max(6, Math.round(maxCoreW * 0.42));
    const clampedFill = Math.max(0, Math.min(1, fillRatio));
    const coreW = clampedFill > 0
      ? Math.round(innerWoodW + (maxCoreW - innerWoodW) * clampedFill)
      : 0;
    const coreX = x + (width - coreW) / 2;
    const coreY = bottomY - height + capH;
    const coreH = height - capH * 2;

    // Cast shadow
    ctx.fillStyle = "rgba(10, 5, 2, 0.38)";
    ctx.fillRect(x + 3, bottomY - height + 2, width, height);

    // Inner wooden spool spindle (revealed as thread depletes / reaches 0)
    ctx.fillStyle = "#5c3318";
    ctx.fillRect(x + (width - innerWoodW) / 2, coreY, innerWoodW, coreH);

    // Multi-color or single-color wound thread bands
    if (coreW > 0) {
      if (colors.length > 2) {
        const bandCount = colors.length;
        const bandH = coreH / bandCount;
        colors.forEach((bandColor, index) => {
          drawThreadWindingDetails(ctx, {
            x: coreX,
            y: coreY + index * bandH,
            width: coreW,
            height: bandH + 0.5,
            baseColor: bandColor,
            highlightColor: "#fff1d6",
            strandColor: "rgba(255, 245, 225, 0.22)"
          });
        });
      } else {
        drawThreadWindingDetails(ctx, {
          x: coreX,
          y: coreY,
          width: coreW,
          height: coreH,
          baseColor: colors[0],
          highlightColor: colors[1] || "#f7cf73"
        });
      }
    }

    // Turned wooden top & bottom spool flanges
    const flangeGrad = ctx.createLinearGradient(x, 0, x + width, 0);
    flangeGrad.addColorStop(0, "#8d552e");
    flangeGrad.addColorStop(0.45, "#d89c4a");
    flangeGrad.addColorStop(1, "#6b3d1e");

    ctx.fillStyle = flangeGrad;
    roundRectPath(ctx, x, bottomY - height, width, capH, 2);
    ctx.fill();
    roundRectPath(ctx, x, bottomY - capH, width, capH, 2);
    ctx.fill();

    // Subtle wooden center bore dot on top flange
    ctx.fillStyle = "#2b160b";
    ctx.beginPath();
    ctx.ellipse(x + width / 2, bottomY - height + 1.5, 3, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Optional loose thread tail resting beside the spool
    if (showTail) {
      ctx.strokeStyle = colors[1] || colors[0];
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(coreX + coreW, bottomY - capH - 6);
      ctx.quadraticCurveTo(x + width + 9, bottomY - 5, x + width + 13, bottomY - 1);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Draws a wooden & brass bobbin holder stand resting on the workbench.
   */
  function drawBobbinHolderStand(ctx, {
    centerX,
    benchTopY,
    label,
    isSelected = false,
    confirmFlash = 0
  }) {
    // Soft ground shadow on workbench
    ctx.fillStyle = "rgba(12, 6, 3, 0.48)";
    ctx.beginPath();
    ctx.ellipse(centerX + 5, benchTopY + 4, 44, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Selection highlight ring around active bobbin stand
    if (isSelected) {
      ctx.save();
      ctx.strokeStyle = "rgba(247, 207, 115, 0.8)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(centerX, benchTopY + 1, 48, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Expanding golden pulse ring when Space / Confirm is pressed
    if (confirmFlash > 0) {
      const t = 1 - confirmFlash / 0.45;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 130, ${0.9 * (1 - t)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(centerX, benchTopY - 48, 44 + t * 24, 52 + t * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Lower turned wooden plinth
    const woodBaseGrad = ctx.createLinearGradient(centerX - 40, benchTopY - 12, centerX + 40, benchTopY);
    woodBaseGrad.addColorStop(0, "#5c3318");
    woodBaseGrad.addColorStop(0.5, "#8a522d");
    woodBaseGrad.addColorStop(1, "#442410");
    ctx.fillStyle = woodBaseGrad;
    roundRectPath(ctx, centerX - 40, benchTopY - 10, 80, 12, 5);
    ctx.fill();

    // Upper brass collar plate with small rivets
    const brassGrad = ctx.createLinearGradient(centerX - 30, benchTopY - 16, centerX + 30, benchTopY - 8);
    brassGrad.addColorStop(0, "#9e6b24");
    brassGrad.addColorStop(0.5, "#f7cf73");
    brassGrad.addColorStop(1, "#8c5c1c");
    ctx.fillStyle = brassGrad;
    roundRectPath(ctx, centerX - 30, benchTopY - 16, 60, 8, 3);
    ctx.fill();

    // Brass mounting rivets
    ctx.fillStyle = "#5c3814";
    ctx.beginPath();
    ctx.arc(centerX - 22, benchTopY - 12, 1.8, 0, Math.PI * 2);
    ctx.arc(centerX + 22, benchTopY - 12, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Vertical wooden spindle shaft
    const spindleGrad = ctx.createLinearGradient(centerX - 7, benchTopY - 94, centerX + 7, benchTopY - 16);
    spindleGrad.addColorStop(0, "#7c4926");
    spindleGrad.addColorStop(0.45, "#c5844e");
    spindleGrad.addColorStop(1, "#5c3318");
    ctx.fillStyle = spindleGrad;
    roundRectPath(ctx, centerX - 7, benchTopY - 94, 14, 78, 4);
    ctx.fill();

    // Top brass finial cap
    ctx.fillStyle = "#f7cf73";
    ctx.beginPath();
    ctx.arc(centerX, benchTopY - 98, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8c5c1c";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (label) {
      ctx.fillStyle = "rgba(253, 243, 231, 0.72)";
      ctx.font = "600 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, centerX, benchTopY + 21);
    }
  }

  /**
   * Draws a detailed wooden bobbin mounted on a spindle or workbench.
   * Supports optional wrapProgress (0..1) and spinPhase for thread-winding animation.
   */
  function drawWoodenBobbin(ctx, {
    centerX,
    bottomY,
    width = 72,
    height = 70,
    threadColor = "#d96b27",
    threadHighlight = "#f7a85d",
    tagText = "",
    wrapProgress = 1,
    spinPhase = 0,
    isSelected = false
  }) {
    const flangeH = 11;
    const maxCoreW = Math.round(width * 0.74);
    const coreH = height - flangeH * 2;
    const coreY = bottomY - height + flangeH;

    // Inner bare wooden spindle barrel (visible when thread is reset/thin)
    const innerW = Math.round(width * 0.36);
    ctx.fillStyle = "#4d2c17";
    ctx.fillRect(centerX - innerW / 2, coreY, innerW, coreH);

    // Wound thread width scales smoothly with wrapProgress (0..1)
    const clampedProgress = Math.max(0, Math.min(1, wrapProgress));
    const coreW = Math.round(innerW + (maxCoreW - innerW) * (0.18 + clampedProgress * 0.82));
    const coreX = centerX - coreW / 2;

    // Soft drop shadow beneath the bobbin flange
    ctx.fillStyle = "rgba(10, 5, 2, 0.42)";
    ctx.beginPath();
    ctx.ellipse(centerX + 2, bottomY + 2, width * 0.48, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wound thread barrel with realistic winding texture
    drawThreadWindingDetails(ctx, {
      x: coreX,
      y: coreY,
      width: coreW,
      height: coreH,
      baseColor: threadColor,
      highlightColor: threadHighlight
    });

    // Subtle curved barrel rim border
    ctx.strokeStyle = "rgba(28, 14, 6, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(coreX, coreY, coreW, coreH);

    // Lathed wooden top and bottom bobbin flanges
    const woodFlangeGrad = ctx.createLinearGradient(centerX - width / 2, 0, centerX + width / 2, 0);
    woodFlangeGrad.addColorStop(0, "#6d3f1f");
    woodFlangeGrad.addColorStop(0.32, "#c6874a");
    woodFlangeGrad.addColorStop(0.65, "#9c6032");
    woodFlangeGrad.addColorStop(1, "#593116");

    // Bottom flange
    ctx.fillStyle = woodFlangeGrad;
    roundRectPath(ctx, centerX - width / 2, bottomY - flangeH, width, flangeH, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(247, 207, 115, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top flange
    ctx.fillStyle = woodFlangeGrad;
    roundRectPath(ctx, centerX - width / 2, bottomY - height, width, flangeH, 5);
    ctx.fill();
    ctx.stroke();

    // Subtle rotating flange notches so bobbin spin is visible during winding
    ctx.strokeStyle = "rgba(255, 224, 160, 0.45)";
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 2; k++) {
      const u = ((spinPhase / (Math.PI * 2)) + k * 0.5) % 1;
      const tickX = centerX - width * 0.42 + (u < 0 ? u + 1 : u) * (width * 0.84);
      ctx.beginPath();
      ctx.moveTo(tickX, bottomY - height + 2);
      ctx.lineTo(tickX, bottomY - height + flangeH - 2);
      ctx.moveTo(tickX, bottomY - flangeH + 2);
      ctx.lineTo(tickX, bottomY - 2);
      ctx.stroke();
    }

    // Brass center bushing ring at the top of the bobbin
    ctx.fillStyle = "#e6b34b";
    roundRectPath(ctx, centerX - 10, bottomY - height - 2, 20, 4, 2);
    ctx.fill();

    // Optional small brass badge tag (e.g. "1" or "2" for Dual Bobbin Challenge)
    if (tagText) {
      const badgeX = centerX - width / 2 + 12;
      const badgeY = bottomY - height / 2;
      ctx.fillStyle = isSelected ? "#f7cf73" : "#1f1108";
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f7cf73";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isSelected ? "#1f1108" : "#f7cf73";
      ctx.font = "bold 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(tagText, badgeX, badgeY + 4);
    }
  }

  /**
   * Draws cozy wooden workbench decorations along the sides and mat area,
   * leaving the central bobbin zone clean and unobstructed.
   */
  function drawWorkbenchDecorations(
    ctx,
    benchX,
    benchW,
    topY,
    animSnapshot = null,
    spoolSnapshot = null
  ) {
    const activeColor = animSnapshot && animSnapshot.color
      ? animSnapshot.color
      : { base: "#d96b27", highlight: "#f7cf73" };
    const spool1Ratio = spoolSnapshot ? spoolSnapshot.spools[1].ratio : 1;
    const spool2Ratio = spoolSnapshot ? spoolSnapshot.spools[2].ratio : 1;

    // 1. Inlaid leather & brass-trimmed workshop mat under the bobbins
    const matX = benchX + 105;
    const matW = benchW - 210;
    const matY = topY - 10;
    const matH = 24;

    ctx.fillStyle = "rgba(32, 18, 10, 0.72)";
    roundRectPath(ctx, matX, matY, matW, matH, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(230, 179, 75, 0.38)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 2. Left workbench mini wooden spool rack with multi-color spools
    const rackX = benchX + 22;
    const rackY = topY + 6;
    ctx.fillStyle = "#4d2c17";
    roundRectPath(ctx, rackX, rackY - 6, 74, 8, 3);
    ctx.fill();
    ctx.strokeStyle = "rgba(247, 207, 115, 0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();

    drawMultiColorSpool(ctx, {
      x: rackX + 5,
      bottomY: rackY - 4,
      width: 18,
      height: 28,
      colors: ["#b84a39", "#e6b34b", "#d96b27"]
    });
    drawMultiColorSpool(ctx, {
      x: rackX + 27,
      bottomY: rackY - 4,
      width: 18,
      height: 32,
      colors: ["#5e7d5a", "#95ba8f"]
    });
    // Rightmost spool on the rack serves as the active supply spool (Spool 1)
    drawMultiColorSpool(ctx, {
      x: rackX + 49,
      bottomY: rackY - 4,
      width: 18,
      height: 28,
      colors: [activeColor.base, activeColor.highlight],
      fillRatio: spool1Ratio
    });

    // 3. Right-side supply spool stand (used for Level 2 second bobbin feed - Spool 2)
    drawMultiColorSpool(ctx, {
      x: benchX + benchW - 113,
      bottomY: topY + 2,
      width: 20,
      height: 30,
      colors: [activeColor.base, activeColor.highlight],
      fillRatio: spool2Ratio
    });

    // 4. Right workbench decorations: beeswax conditioning puck + wooden pincushion
    const waxX = benchX + benchW - 68;
    const waxY = topY + 4;
    ctx.fillStyle = "rgba(10, 5, 2, 0.4)";
    ctx.beginPath();
    ctx.ellipse(waxX + 2, waxY + 2, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const waxGrad = ctx.createRadialGradient(waxX - 4, waxY - 5, 2, waxX, waxY - 3, 15);
    waxGrad.addColorStop(0, "#ffe494");
    waxGrad.addColorStop(1, "#c98b2e");
    ctx.fillStyle = waxGrad;
    ctx.beginPath();
    ctx.ellipse(waxX, waxY - 3, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wooden pin bowl / cushion on far right of workbench
    const pinX = benchX + benchW - 32;
    const pinY = topY + 5;
    ctx.fillStyle = "#5c3318";
    roundRectPath(ctx, pinX - 14, pinY - 6, 28, 8, 4);
    ctx.fill();

    ctx.fillStyle = "#a83e2b";
    ctx.beginPath();
    ctx.arc(pinX, pinY - 6, 11, Math.PI, 0);
    ctx.fill();

    // Two tiny brass sewing pins
    ctx.strokeStyle = "#e8dfd2";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pinX - 4, pinY - 12);
    ctx.lineTo(pinX - 9, pinY - 22);
    ctx.moveTo(pinX + 4, pinY - 13);
    ctx.lineTo(pinX + 8, pinY - 23);
    ctx.stroke();

    ctx.fillStyle = "#f7cf73";
    ctx.beginPath();
    ctx.arc(pinX - 9, pinY - 22, 2.2, 0, Math.PI * 2);
    ctx.arc(pinX + 8, pinY - 23, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws bobbin holder stands and wooden bobbins for Level 1 (1 bobbin)
   * or Level 2 (2 bobbins), synced with ThreadAnimation progress, selection, and color.
   */
  function drawLevelBobbins(ctx, levelNumber, benchTopY, animSnapshot = null) {
    const colorSpec = animSnapshot && animSnapshot.color
      ? animSnapshot.color
      : { base: "#d96b27", highlight: "#f7cf73" };
    const selectedId = animSnapshot ? animSnapshot.selectedBobbin : 1;
    const confirmFlash = animSnapshot ? animSnapshot.confirmFlash || 0 : 0;

    const b1 = animSnapshot && animSnapshot.bobbins
      ? animSnapshot.bobbins[1]
      : { progress: animSnapshot ? animSnapshot.progress : 1, phase: animSnapshot ? animSnapshot.phase : 0 };
    const b2 = animSnapshot && animSnapshot.bobbins
      ? animSnapshot.bobbins[2]
      : { progress: animSnapshot ? animSnapshot.progress : 1, phase: animSnapshot ? -animSnapshot.phase : 0 };

    const isDual =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.isDualBobbin(levelNumber)
        : levelNumber >= 2;
    if (isDual) {
      // Split Left & Right winding lane highlights + center divider on workbench mat
      ctx.save();
      ctx.fillStyle = selectedId === 1 ? "rgba(247, 207, 115, 0.14)" : "rgba(247, 207, 115, 0.03)";
      roundRectPath(ctx, 326, benchTopY - 12, 146, 22, 5);
      ctx.fill();

      ctx.fillStyle = selectedId === 2 ? "rgba(217, 107, 39, 0.18)" : "rgba(217, 107, 39, 0.03)";
      roundRectPath(ctx, 488, benchTopY - 12, 146, 22, 5);
      ctx.fill();

      ctx.strokeStyle = "rgba(247, 207, 115, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(480, benchTopY - 13);
      ctx.lineTo(480, benchTopY + 13);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active bobbin top pointer ("SELECTED" triangle above finial)
      const activeX = selectedId === 2 ? 575 : 385;
      ctx.fillStyle = "#f7cf73";
      ctx.beginPath();
      ctx.moveTo(activeX, benchTopY - 108);
      ctx.lineTo(activeX - 7, benchTopY - 118);
      ctx.lineTo(activeX + 7, benchTopY - 118);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Bobbin 1 (Left lane)
      drawBobbinHolderStand(ctx, {
        centerX: 385,
        benchTopY,
        label: selectedId === 1 ? "BOBBIN 1 (ACTIVE)" : "BOBBIN 1",
        isSelected: selectedId === 1,
        confirmFlash: selectedId === 1 ? confirmFlash : 0
      });
      drawWoodenBobbin(ctx, {
        centerX: 385,
        bottomY: benchTopY - 16,
        width: 70,
        height: 68,
        threadColor: colorSpec.base,
        threadHighlight: colorSpec.highlight,
        tagText: "1",
        wrapProgress: b1.progress,
        spinPhase: b1.phase,
        isSelected: selectedId === 1
      });

      // Bobbin 2 (Right lane)
      drawBobbinHolderStand(ctx, {
        centerX: 575,
        benchTopY,
        label: selectedId === 2 ? "BOBBIN 2 (ACTIVE)" : "BOBBIN 2",
        isSelected: selectedId === 2,
        confirmFlash: selectedId === 2 ? confirmFlash : 0
      });
      drawWoodenBobbin(ctx, {
        centerX: 575,
        bottomY: benchTopY - 16,
        width: 70,
        height: 68,
        threadColor: colorSpec.base,
        threadHighlight: colorSpec.highlight,
        tagText: "2",
        wrapProgress: b2.progress,
        spinPhase: b2.phase,
        isSelected: selectedId === 2
      });
      return;
    }

    // Level 1: Single centered bobbin on stand
    drawBobbinHolderStand(ctx, {
      centerX: 480,
      benchTopY,
      label: "WORKSHOP BOBBIN",
      isSelected: true,
      confirmFlash
    });
    drawWoodenBobbin(ctx, {
      centerX: 480,
      bottomY: benchTopY - 16,
      width: 76,
      height: 70,
      threadColor: colorSpec.base,
      threadHighlight: colorSpec.highlight,
      wrapProgress: b1.progress,
      spinPhase: b1.phase,
      isSelected: true
    });
  }

  return {
    drawThreadWindingDetails,
    drawMultiColorSpool,
    drawBobbinHolderStand,
    drawWoodenBobbin,
    drawWorkbenchDecorations,
    drawLevelBobbins
  };
})();
