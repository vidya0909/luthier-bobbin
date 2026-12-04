/**
 * workshop-bg.js
 * --------------
 * Draws the 2D Acoustic Thread-Winding Workshop environment on the HTML5 Canvas.
 * Uses only procedural Canvas shapes, gradients, and subtle shadows (no external images).
 *
 * Layout zones (960 x 540 base resolution):
 * - Top (0..74)      : Reserved HUD beam + hanging workshop lamps
 * - Left & Right     : Wooden shelves, colorful thread spools, tools, hanging threads
 * - Center (215..745): Clear play space + main wooden workbench + empty spool stands
 * - Bottom (425..540): Wooden workshop floor and workbench shadows
 */

const WorkshopEnvironment = (() => {
  const PALETTE = {
    hudBeamDark: "#180e08",
    hudBeamLight: "#2a180e",
    wallDark: "#24150d",
    wallMid: "#341f13",
    wallLight: "#432818",
    floorDark: "#1b0f09",
    floorLight: "#2b1910",
    benchTop: "#6d4124",
    benchTopLight: "#8a5430",
    benchEdge: "#4c2b16",
    benchShadow: "rgba(10, 5, 2, 0.55)",
    brass: "#e6b34b",
    brassBright: "#f7cf73",
    orange: "#d96b27",
    beige: "#e6d2b5",
    cream: "#fdf3e7"
  };

  /**
   * Draws a rounded rectangle path cleanly (with fallback for older browsers).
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
   * Draws wooden planks with subtle grain lines inside a rectangular region.
   */
  function drawWoodPlanks(ctx, { x, y, width, height, plankSize, horizontal, colors }) {
    const count = Math.ceil((horizontal ? height : width) / plankSize);

    for (let i = 0; i < count; i++) {
      const shade = colors[i % colors.length];
      ctx.fillStyle = shade;

      if (horizontal) {
        const py = y + i * plankSize;
        const ph = Math.min(plankSize, y + height - py);
        ctx.fillRect(x, py, width, ph);

        // Plank seam
        ctx.fillStyle = "rgba(12, 6, 3, 0.45)";
        ctx.fillRect(x, py + ph - 1.5, width, 1.5);

        // Subtle grain line
        ctx.strokeStyle = "rgba(247, 207, 115, 0.045)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 12, py + ph * 0.45);
        ctx.bezierCurveTo(
          x + width * 0.35,
          py + ph * 0.3,
          x + width * 0.65,
          py + ph * 0.65,
          x + width - 12,
          py + ph * 0.48
        );
        ctx.stroke();
      } else {
        const px = x + i * plankSize;
        const pw = Math.min(plankSize, x + width - px);
        ctx.fillRect(px, y, pw, height);

        // Vertical plank seam
        ctx.fillStyle = "rgba(12, 6, 3, 0.42)";
        ctx.fillRect(px + pw - 1.5, y, 1.5, height);

        // Subtle vertical wood grain
        ctx.strokeStyle = "rgba(247, 207, 115, 0.04)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + pw * 0.48, y + 8);
        ctx.bezierCurveTo(
          px + pw * 0.32,
          y + height * 0.35,
          px + pw * 0.68,
          y + height * 0.65,
          px + pw * 0.5,
          y + height - 8
        );
        ctx.stroke();
      }
    }
  }

  /**
   * Draws the top wooden beam that houses the Game HUD (timer, level info, future score).
   */
  function drawReservedHudArea(ctx, width) {
    const beamGrad = ctx.createLinearGradient(0, 0, 0, 72);
    beamGrad.addColorStop(0, PALETTE.hudBeamDark);
    beamGrad.addColorStop(1, PALETTE.hudBeamLight);

    ctx.fillStyle = beamGrad;
    ctx.fillRect(0, 0, width, 72);

    // Golden brass trim separating HUD area from workshop wall
    ctx.fillStyle = "rgba(230, 179, 75, 0.42)";
    ctx.fillRect(0, 70, width, 2);

    if (typeof GameTimer === "undefined") {
      ctx.save();
      ctx.strokeStyle = "rgba(247, 207, 115, 0.16)";
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, 24, 14, width - 48, 44, 10);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Draws a warm workshop pendant lamp with a soft golden light cone.
   */
  function drawHangingLamp(ctx, x, ceilingY, dropHeight) {
    const lampY = ceilingY + dropHeight;

    // Warm radial glow + soft light cone
    const coneGrad = ctx.createRadialGradient(x, lampY + 12, 8, x, lampY + 150, 210);
    coneGrad.addColorStop(0, "rgba(255, 210, 115, 0.32)");
    coneGrad.addColorStop(0.45, "rgba(217, 107, 39, 0.12)");
    coneGrad.addColorStop(1, "rgba(217, 107, 39, 0)");

    ctx.save();
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(x - 18, lampY + 8);
    ctx.lineTo(x + 18, lampY + 8);
    ctx.lineTo(x + 170, lampY + 310);
    ctx.lineTo(x - 170, lampY + 310);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Cord
    ctx.strokeStyle = "#160d07";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, ceilingY);
    ctx.lineTo(x, lampY - 12);
    ctx.stroke();

    // Glowing bulb
    ctx.fillStyle = "#ffe89e";
    ctx.beginPath();
    ctx.arc(x, lampY + 8, 9, 0, Math.PI * 2);
    ctx.fill();

    // Brass shade
    const shadeGrad = ctx.createLinearGradient(x - 26, lampY - 14, x + 26, lampY + 8);
    shadeGrad.addColorStop(0, "#7a4e2d");
    shadeGrad.addColorStop(0.5, PALETTE.brass);
    shadeGrad.addColorStop(1, "#5c391f");

    ctx.fillStyle = shadeGrad;
    ctx.beginPath();
    ctx.moveTo(x - 8, lampY - 14);
    ctx.lineTo(x + 8, lampY - 14);
    ctx.lineTo(x + 28, lampY + 8);
    ctx.lineTo(x - 28, lampY + 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 28, lampY + 8);
    ctx.lineTo(x + 28, lampY + 8);
    ctx.stroke();
  }

  /**
   * Draws a wooden wall shelf with brackets and a row of thread spools
   * using BobbinGraphics.drawMultiColorSpool().
   */
  function drawWallShelf(ctx, x, y, width, spools) {
    // Drop shadow under shelf
    ctx.fillStyle = "rgba(10, 5, 2, 0.45)";
    ctx.fillRect(x + 4, y + 10, width, 10);

    // Wooden brackets
    ctx.fillStyle = "#3a2113";
    ctx.fillRect(x + 14, y + 10, 10, 22);
    ctx.fillRect(x + width - 24, y + 10, 10, 22);

    // Shelf board
    const shelfGrad = ctx.createLinearGradient(x, y, x, y + 11);
    shelfGrad.addColorStop(0, "#7c4b2a");
    shelfGrad.addColorStop(1, "#4e2d18");
    ctx.fillStyle = shelfGrad;
    roundRectPath(ctx, x, y, width, 11, 3);
    ctx.fill();

    // Top warm edge highlight
    ctx.fillStyle = "rgba(247, 207, 115, 0.28)";
    ctx.fillRect(x + 2, y, width - 4, 2);

    // Place spools along the shelf via reusable BobbinGraphics
    let cursorX = x + 12;
    spools.forEach((spool) => {
      if (typeof BobbinGraphics !== "undefined") {
        BobbinGraphics.drawMultiColorSpool(ctx, {
          x: cursorX,
          bottomY: y,
          width: spool.w || 22,
          height: spool.h || 34,
          colors: spool.colors || [spool.color, spool.highlight],
          showTail: Boolean(spool.showTail)
        });
      }
      cursorX += (spool.w || 22) + 8;
    });
  }

  /**
   * Draws decorative hanging threads with soft glowing ends.
   */
  function drawHangingThreads(ctx, threads) {
    threads.forEach(({ x, startY, length, color, curve }) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.quadraticCurveTo(x + curve, startY + length * 0.55, x, startY + length);
      ctx.stroke();

      // Tiny glowing droplet at thread tip
      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(x, startY + length, 2.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /**
   * Draws hanging workshop tools (shears on the left, wooden awl & gauge on the right).
   */
  function drawWorkshopTools(ctx) {
    // Left side: Brass shears hanging from a wooden peg
    const lx = 78;
    const ly = 325;
    ctx.fillStyle = "#c9923d";
    ctx.beginPath();
    ctx.arc(lx, ly - 10, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#d9cfc2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx - 4, ly);
    ctx.lineTo(lx + 10, ly + 40);
    ctx.moveTo(lx + 4, ly);
    ctx.lineTo(lx - 10, ly + 40);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(lx - 7, ly - 2, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lx + 7, ly - 2, 7, 0, Math.PI * 2);
    ctx.stroke();

    // Left ruler/gauge hanging beside shears
    ctx.fillStyle = "#8a5430";
    roundRectPath(ctx, 130, 315, 16, 68, 3);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 1;
    for (let tick = 325; tick <= 375; tick += 10) {
      ctx.beginPath();
      ctx.moveTo(130, tick);
      ctx.lineTo(137, tick);
      ctx.stroke();
    }

    // Right side: Wooden awl + coiled golden thread loop
    const rx = 826;
    const ry = 318;
    ctx.fillStyle = "#c9923d";
    ctx.beginPath();
    ctx.arc(rx, ry - 8, 4, 0, Math.PI * 2);
    ctx.fill();

    // Awl handle & tip
    ctx.fillStyle = "#a35022";
    roundRectPath(ctx, rx - 6, ry, 12, 26, 5);
    ctx.fill();
    ctx.strokeStyle = "#d9cfc2";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(rx, ry + 26);
    ctx.lineTo(rx, ry + 56);
    ctx.stroke();

    // Coiled golden thread hanging on right peg
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(884, 344, 13, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.ellipse(887, 347, 11, 22, 0.08, 0, Math.PI * 2);
    ctx.stroke();
  }

  /**
   * Draws the central wooden workbench, legs, decorations, and level-specific bobbins.
   */
  function drawWorkbench(ctx, levelNumber, animSnapshot = null, spoolSnapshot = null) {
    const benchX = 215;
    const benchW = 530;
    const topY = 342;

    // Shadow on floor beneath the workbench
    ctx.fillStyle = PALETTE.benchShadow;
    ctx.beginPath();
    ctx.ellipse(480, 482, 275, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Workbench legs
    ctx.fillStyle = "#381f11";
    ctx.fillRect(benchX + 26, topY + 34, 26, 108);
    ctx.fillRect(benchX + benchW - 52, topY + 34, 26, 108);

    // Horizontal lower support beam
    ctx.fillStyle = "#2d180d";
    ctx.fillRect(benchX + 52, topY + 108, benchW - 104, 14);

    // Workbench front apron
    const apronGrad = ctx.createLinearGradient(0, topY + 20, 0, topY + 46);
    apronGrad.addColorStop(0, "#4c2b16");
    apronGrad.addColorStop(1, "#331c0e");
    ctx.fillStyle = apronGrad;
    roundRectPath(ctx, benchX + 10, topY + 18, benchW - 20, 28, 4);
    ctx.fill();

    // Perspective wooden tabletop
    const topGrad = ctx.createLinearGradient(0, topY - 16, 0, topY + 22);
    topGrad.addColorStop(0, PALETTE.benchTopLight);
    topGrad.addColorStop(0.7, PALETTE.benchTop);
    topGrad.addColorStop(1, PALETTE.benchEdge);

    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(benchX + 24, topY - 16);
    ctx.lineTo(benchX + benchW - 24, topY - 16);
    ctx.lineTo(benchX + benchW, topY + 20);
    ctx.lineTo(benchX, topY + 20);
    ctx.closePath();
    ctx.fill();

    // Warm golden edge highlight on workbench lip
    ctx.strokeStyle = "rgba(247, 207, 115, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(benchX + 2, topY + 19);
    ctx.lineTo(benchX + benchW - 2, topY + 19);
    ctx.stroke();

    // Decorative brass plaque on workbench apron
    ctx.fillStyle = "rgba(230, 179, 75, 0.16)";
    ctx.strokeStyle = "rgba(230, 179, 75, 0.5)";
    ctx.lineWidth = 1;
    roundRectPath(ctx, 355, topY + 24, 250, 18, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.brassBright;
    ctx.font = "600 11px Georgia, serif";
    ctx.textAlign = "center";
    const isDual =
      typeof LevelConfig !== "undefined"
        ? LevelConfig.isDualBobbin(levelNumber)
        : levelNumber >= 2;
    const plaqueText = isDual
      ? `LEVEL ${levelNumber}  •  DUAL BOBBINS (2)`
      : "LEVEL 1  •  GUIDED WORKSHOP (1 BOBBIN)";
    ctx.fillText(plaqueText, 480, topY + 37);

    // Draw workbench decorations, stands, and bobbins via BobbinGraphics
    if (typeof BobbinGraphics !== "undefined") {
      BobbinGraphics.drawWorkbenchDecorations(ctx, benchX, benchW, topY, animSnapshot, spoolSnapshot);
      BobbinGraphics.drawLevelBobbins(ctx, levelNumber, topY + 2, animSnapshot);
    }
  }

  /**
   * Adds subtle magical golden dust motes and edge vignetting for a cozy feel.
   */
  function drawMagicalAtmosphere(ctx, width, height) {
    const motes = [
      { x: 230, y: 155, r: 2.2, a: 0.48 },
      { x: 278, y: 192, r: 1.6, a: 0.38 },
      { x: 315, y: 145, r: 1.8, a: 0.34 },
      { x: 480, y: 125, r: 2.0, a: 0.25 },
      { x: 660, y: 165, r: 2.3, a: 0.45 },
      { x: 705, y: 205, r: 1.7, a: 0.36 },
      { x: 742, y: 150, r: 1.5, a: 0.32 }
    ];

    motes.forEach(({ x, y, r, a }) => {
      ctx.fillStyle = `rgba(255, 224, 140, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Soft side & bottom vignette to frame the central play zone
    const vignette = ctx.createRadialGradient(
      width / 2,
      height * 0.48,
      width * 0.22,
      width / 2,
      height * 0.5,
      width * 0.65
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(12, 6, 3, 0.42)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 72, width, height - 72);
  }

  function drawLevelAtmosphere(ctx, width, height, levelNumber) {
    const lvl = Math.max(1, Math.min(10, Math.floor(Number(levelNumber) || 1)));
    ctx.save();

    if (lvl === 1) {
      // Calm beginner workshop: soft centered amber spotlight
      const glow = ctx.createRadialGradient(width / 2, 290, 20, width / 2, 290, 170);
      glow.addColorStop(0, "rgba(247, 207, 115, 0.09)");
      glow.addColorStop(1, "rgba(247, 207, 115, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(260, 140, 440, 250);
    } else if (lvl === 2) {
      // Dual-bobbin lane accents
      ctx.fillStyle = "rgba(230, 179, 75, 0.06)";
      ctx.fillRect(320, 220, 130, 120);
      ctx.fillStyle = "rgba(217, 107, 39, 0.06)";
      ctx.fillRect(510, 220, 130, 120);
    } else if (lvl === 3) {
      // Decorative braided thread garland under top beam
      ctx.strokeStyle = "#d96b27";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = 210; x <= 750; x += 60) {
        ctx.moveTo(x, 76);
        ctx.quadraticCurveTo(x + 30, 96, x + 60, 76);
      }
      ctx.stroke();
    } else if (lvl === 4) {
      // Speed challenge brass chevrons along upper beam
      ctx.strokeStyle = "rgba(247, 207, 115, 0.45)";
      ctx.lineWidth = 2;
      for (let x = 250; x <= 700; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 82);
        ctx.lineTo(x + 8, 88);
        ctx.lineTo(x, 94);
        ctx.stroke();
      }
    } else if (lvl === 5) {
      // Pattern expert inlaid geometric ruler ticks
      ctx.strokeStyle = "rgba(230, 179, 75, 0.35)";
      ctx.lineWidth = 1.5;
      for (let x = 230; x <= 730; x += 25) {
        ctx.beginPath();
        ctx.moveTo(x, 342);
        ctx.lineTo(x, x % 50 === 0 ? 352 : 347);
        ctx.stroke();
      }
    } else if (lvl === 6) {
      // Tension control brass dial ornament on back wall
      ctx.strokeStyle = "rgba(230, 179, 75, 0.42)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(width / 2, 162, 22, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(width / 2, 162);
      ctx.lineTo(width / 2 + 12, 148);
      ctx.stroke();
    } else if (lvl === 7) {
      // Rapid winding golden motion-streak arcs
      ctx.strokeStyle = "rgba(247, 207, 115, 0.28)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(385, 292, 54 + i * 10, -0.5, 0.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(575, 292, 54 + i * 10, Math.PI - 0.5, Math.PI + 0.5);
        ctx.stroke();
      }
    } else if (lvl === 8) {
      // Precision workshop subtle bench grid lines
      ctx.strokeStyle = "rgba(253, 243, 231, 0.14)";
      ctx.lineWidth = 1;
      for (let x = 260; x <= 700; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 344);
        ctx.lineTo(x, 378);
        ctx.stroke();
      }
    } else if (lvl === 9) {
      // Master artisan diamond crest & warm lantern halos
      ctx.strokeStyle = "rgba(247, 207, 115, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2, 140);
      ctx.lineTo(width / 2 + 20, 160);
      ctx.lineTo(width / 2, 180);
      ctx.lineTo(width / 2 - 20, 160);
      ctx.closePath();
      ctx.stroke();
    } else if (lvl === 10) {
      // Ultimate rhythm challenge: radiant golden halo & premium border filigree
      const halo = ctx.createRadialGradient(width / 2, 250, 30, width / 2, 250, 290);
      halo.addColorStop(0, "rgba(247, 207, 115, 0.14)");
      halo.addColorStop(1, "rgba(247, 207, 115, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(190, 76, 580, 340);

      ctx.strokeStyle = "rgba(247, 207, 115, 0.65)";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(10, 76, width - 20, height - 86);
    }

    ctx.restore();
  }

  /**
   * Main render function for the Phase 4 workshop background.
   */
  function draw(ctx, width, height, levelNumber = 1, animSnapshot = null, spoolSnapshot = null) {
    // 1. Wooden workshop back wall
    drawWoodPlanks(ctx, {
      x: 0,
      y: 72,
      width,
      height: 356,
      plankSize: 48,
      horizontal: false,
      colors: [PALETTE.wallDark, PALETTE.wallMid, PALETTE.wallLight, PALETTE.wallMid]
    });

    // 2. Wooden floor at bottom
    drawWoodPlanks(ctx, {
      x: 0,
      y: 428,
      width,
      height: height - 428,
      plankSize: 24,
      horizontal: true,
      colors: [PALETTE.floorDark, PALETTE.floorLight, "#24140c"]
    });

    // Subtle baseboard molding between wall and floor
    ctx.fillStyle = "#160c07";
    ctx.fillRect(0, 424, width, 6);

    // 3. Top reserved HUD beam
    drawReservedHudArea(ctx, width);

    // 4. Warm workshop pendant lamps
    drawHangingLamp(ctx, 250, 72, 34);
    drawHangingLamp(ctx, 710, 72, 34);

    // 5. Left shelves & multi-color thread spools
    drawWallShelf(ctx, 28, 178, 162, [
      { colors: ["#d96b27", "#f49756"], h: 36 },
      { colors: ["#c9923d", "#f7cf73"], h: 30 },
      { colors: ["#b84a39", "#e6b34b", "#d96b27"], h: 38 },
      { colors: ["#c4ad8b", "#f3e6d0"], h: 28 },
      { colors: ["#5e7d5a", "#8fb38a"], h: 34, showTail: true }
    ]);

    drawWallShelf(ctx, 28, 272, 162, [
      { colors: ["#c4ad8b", "#f3e6d0"], h: 34 },
      { colors: ["#d96b27", "#f49756"], h: 32 },
      { colors: ["#688596", "#c9923d", "#b84a39"], h: 36 },
      { colors: ["#c9923d", "#f7cf73"], h: 29 }
    ]);

    // 6. Right shelves & multi-color thread spools
    drawWallShelf(ctx, 770, 178, 162, [
      { colors: ["#5e7d5a", "#8fb38a"], h: 32 },
      { colors: ["#c9923d", "#f7cf73"], h: 38 },
      { colors: ["#d96b27", "#e6b34b", "#5e7d5a"], h: 30 },
      { colors: ["#c4ad8b", "#f3e6d0"], h: 36 },
      { colors: ["#b84a39", "#e27a68"], h: 33, showTail: true }
    ]);

    drawWallShelf(ctx, 770, 272, 162, [
      { colors: ["#c9923d", "#f7cf73"], h: 35 },
      { colors: ["#b84a39", "#e27a68"], h: 29 },
      { colors: ["#d96b27", "#f49756"], h: 37 },
      { colors: ["#688596", "#99b9cc"], h: 31 }
    ]);

    // 7. Hanging threads & workshop tools on left and right sides
    drawHangingThreads(ctx, [
      { x: 48, startY: 189, length: 42, color: PALETTE.brassBright, curve: 8 },
      { x: 162, startY: 189, length: 54, color: PALETTE.orange, curve: -9 },
      { x: 794, startY: 189, length: 48, color: PALETTE.beige, curve: 7 },
      { x: 904, startY: 189, length: 38, color: PALETTE.brassBright, curve: -8 }
    ]);
    drawWorkshopTools(ctx);

    // 8. Level-specific workshop atmosphere & central wooden workbench
    drawLevelAtmosphere(ctx, width, height, levelNumber);
    drawWorkbench(ctx, levelNumber, animSnapshot, spoolSnapshot);

    // 9. Cozy magical motes & subtle framing shadow
    drawMagicalAtmosphere(ctx, width, height);
  }

  return { draw };
})();
