/**
 * script.js
 * ---------
 * Draws static placeholder previews on the HTML5 Canvas for Phase 3.
 * Actual gameplay mechanics (winding, combos, timers, audio) will be added in Phase 4.
 * Kept completely separate from authentication (auth-service.js, auth-guard.js).
 */

const canvas = document.getElementById("gameCanvas");
const ctx = canvas ? canvas.getContext("2d") : null;

/**
 * Draws a decorative wooden bobbin icon on the canvas for placeholder previews.
 */
function drawPlaceholderBobbin(centerX, centerY, threadColor) {
  if (!ctx) return;

  // Top & bottom wooden spool caps
  ctx.fillStyle = "#e6b34b";
  ctx.fillRect(centerX - 28, centerY - 30, 56, 10);
  ctx.fillRect(centerX - 28, centerY + 20, 56, 10);

  // Wound thread core
  ctx.fillStyle = threadColor;
  ctx.fillRect(centerX - 20, centerY - 20, 40, 40);

  // Thread wrap lines
  ctx.strokeStyle = "#f7cf73";
  ctx.lineWidth = 2;
  for (let offset = -12; offset <= 12; offset += 8) {
    ctx.beginPath();
    ctx.moveTo(centerX - 20, centerY + offset);
    ctx.lineTo(centerX + 20, centerY + offset);
    ctx.stroke();
  }
}

/**
 * Renders a static Level 1 or Level 2 placeholder screen onto the canvas.
 */
function renderGamePlaceholder(levelNumber = 1, levelInfo = {}) {
  if (!canvas || !ctx) return;

  const width = canvas.width;
  const height = canvas.height;

  // Warm wooden workbench background
  ctx.fillStyle = "#24160e";
  ctx.fillRect(0, 0, width, height);

  // Subtle dashed seam lane preview
  ctx.save();
  ctx.strokeStyle = "rgba(230, 179, 75, 0.35)";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);

  if (levelNumber === 2) {
    // Split workshop divider + two bobbin lanes
    ctx.beginPath();
    ctx.moveTo(width / 2, 40);
    ctx.lineTo(width / 2, height - 40);
    ctx.stroke();

    drawPlaceholderBobbin(width * 0.28, height * 0.42, "#c88a2b");
    drawPlaceholderBobbin(width * 0.72, height * 0.42, "#d96b27");
  } else {
    // Single centered bobbin lane
    ctx.beginPath();
    ctx.moveTo(120, height * 0.42);
    ctx.lineTo(width - 120, height * 0.42);
    ctx.stroke();

    drawPlaceholderBobbin(width / 2, height * 0.42, "#d96b27");
  }
  ctx.restore();

  // Placeholder title and status text
  const heading = levelInfo.title
    ? `Level ${levelNumber}: ${levelInfo.title}`
    : "RHYTHM";

  ctx.fillStyle = "#f7cf73";
  ctx.font = "bold 30px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(heading, width / 2, height * 0.68);

  ctx.fillStyle = "#fdf3e7";
  ctx.font = "18px 'Segoe UI', sans-serif";
  ctx.fillText(
    "Placeholder Game Screen — Ready for Phase 4 Gameplay",
    width / 2,
    height * 0.77
  );

  ctx.fillStyle = "#cbb49b";
  ctx.font = "14px 'Segoe UI', sans-serif";
  ctx.fillText(
    levelNumber === 2
      ? "Preview: Dual Bobbins & Split Workshop Lanes"
      : "Preview: Single Guided Workshop Bobbin",
    width / 2,
    height * 0.84
  );
}

// Expose to menu.js and draw initial default preview
window.renderGamePlaceholder = renderGamePlaceholder;
renderGamePlaceholder(1, { title: "Guided Workshop" });
