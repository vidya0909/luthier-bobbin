/**
 * auth-service.js
 * ---------------
 * Handles demo authentication state and keeps authentication logic
 * completely separate from game logic (script.js).
 *
 * SECURITY DISCLAIMER:
 * This is a FRONTEND-ONLY DEMONSTRATION for Phase 2 learning.
 * - Hardcoding credentials in frontend JavaScript is NOT secure authentication.
 * - In a real application, credentials must be verified on a secure backend server.
 * - Passwords are NEVER stored in localStorage.
 */

const AuthService = (() => {
  // Key used in localStorage to remember the active demo session (no password stored)
  const DEMO_SESSION_KEY = "rhythm_demo_session";

  // Fixed demo-only test credentials
  const DEMO_CREDENTIALS = {
    email: "player@rhythm.com",
    password: "Rhythm123",
    displayName: "Player"
  };

  /**
   * Checks entered email and password against the fixed demo credentials.
   * Returns a result object indicating whether login succeeded.
   */
  async function loginUser({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase();

    if (
      normalizedEmail === DEMO_CREDENTIALS.email &&
      password === DEMO_CREDENTIALS.password
    ) {
      // Save only non-sensitive session info (NEVER save the password)
      const session = {
        loggedIn: true,
        email: DEMO_CREDENTIALS.email,
        displayName: DEMO_CREDENTIALS.displayName,
        mode: "demo",
        loginTime: new Date().toISOString()
      };

      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));

      return {
        connected: true,
        ok: true,
        user: session,
        message: `Welcome, ${session.displayName}! Demo login successful.`
      };
    }

    return {
      connected: true,
      ok: false,
      message: "Incorrect email or password. Please check the demo credentials and try again."
    };
  }

  /**
   * Returns the current demo session object if logged in, or null otherwise.
   */
  function getSession() {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.loggedIn === true && typeof parsed.email === "string") {
        return parsed;
      }
      return null;
    } catch (error) {
      // Clear corrupted session data if localStorage was edited manually
      localStorage.removeItem(DEMO_SESSION_KEY);
      return null;
    }
  }

  /**
   * Returns true if a demo session is currently active.
   */
  function isLoggedIn() {
    return getSession() !== null;
  }

  /**
   * Logs the user out by removing the demo session from localStorage.
   */
  function logoutUser() {
    localStorage.removeItem(DEMO_SESSION_KEY);
  }

  /**
   * Registration remains disabled in frontend-only demo mode (no backend/database).
   */
  async function registerUser() {
    return {
      connected: false,
      ok: false,
      message:
        "Registration input is valid, but no backend database is connected in this demo. " +
        "Please use the demo account on the Login page to enter the game."
    };
  }

  return {
    loginUser,
    registerUser,
    getSession,
    isLoggedIn,
    logoutUser
  };
})();
