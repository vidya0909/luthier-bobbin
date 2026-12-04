/**
 * auth-guard.js
 * -------------
 * Protects the Game Menu page (index.html) so users who are not logged in
 * cannot access it. Kept separate from game logic (script.js).
 */

(() => {
  // Hide page content immediately until session check passes
  document.documentElement.style.visibility = "hidden";

  if (typeof AuthService === "undefined" || !AuthService.isLoggedIn()) {
    window.location.replace("login.html");
    return;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const session = AuthService.getSession();
    if (!session) {
      window.location.replace("login.html");
      return;
    }

    // Show the protected game menu now that the demo session is verified
    document.documentElement.style.visibility = "visible";

    const welcomeEl = document.getElementById("welcomeMessage");
    if (welcomeEl) {
      welcomeEl.textContent = `Welcome, ${session.displayName} (${session.email})!`;
    }

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        AuthService.logoutUser();
        window.location.replace("login.html");
      });
    }
  });
})();
