/**
 * script.js
 * ---------
 * Coordinates rendering on #gameCanvas for Level 1 and Level 2.
 * Delegates the 2D workshop scene drawing to WorkshopEnvironment (workshop-bg.js).
 * Actual gameplay mechanics (winding, combos, timers, audio) are reserved for future phases.
 */

const canvas = document.getElementById("gameCanvas");
const ctx = canvas ? canvas.getContext("2d") : null;

/**
 * Renders the Acoustic Workshop Environment background for the selected level.
 */
function renderGamePlaceholder(levelNumber = 1, levelInfo = {}) {
  if (!canvas || !ctx) return;

  // Draw the full 2D workshop environment with clear central play space
  if (typeof WorkshopEnvironment !== "undefined") {
    WorkshopEnvironment.draw(ctx, canvas.width, canvas.height, levelNumber);
  } else {
    ctx.fillStyle = "#24160e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Subtle calm status label inside the clear central area (non-intrusive)
  const levelLabel = levelInfo.title
    ? `Level ${levelNumber}: ${levelInfo.title}`
    : `Level ${levelNumber}`;

  ctx.save();
  ctx.fillStyle = "rgba(253, 243, 231, 0.72)";
  ctx.font = "600 18px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(levelLabel, canvas.width / 2, 148);

  ctx.fillStyle = "rgba(203, 180, 155, 0.65)";
  ctx.font = "13px 'Segoe UI', sans-serif";
  ctx.fillText(
    "Acoustic Workshop Ready — Bobbins & seam mechanics coming in the next phase",
    canvas.width / 2,
    172
  );
  ctx.restore();
}

// Expose to menu.js and draw initial Level 1 workshop background
window.renderGamePlaceholder = renderGamePlaceholder;
renderGamePlaceholder(1, { title: "Guided Workshop" });
