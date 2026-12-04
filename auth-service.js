/**
 * auth-service.js
 * ---------------
 * Handles communication with a future authentication backend.
 * Kept separate from form UI logic (auth.js) and game logic (script.js).
 *
 * IMPORTANT:
 * - Never store passwords in plain text in localStorage or hardcoded variables.
 * - Until AUTH_API_BASE_URL points to a real server, this service honestly
 *   reports that no authentication backend is connected yet.
 */

const AuthService = (() => {
  // Set this to your backend server URL when ready (e.g. "https://api.example.com")
  const AUTH_API_BASE_URL = "";

  /**
   * Sends a JSON POST request to an authentication endpoint.
   * @param {string} endpoint - API path such as "/api/auth/login"
   * @param {object} payload - Request body (never logged or saved in plain text)
   */
  async function postAuthRequest(endpoint, payload) {
    if (!AUTH_API_BASE_URL) {
      return {
        connected: false,
        ok: false,
        message:
          "Input format is valid, but no authentication service is connected yet. " +
          "Connect a real backend in auth-service.js to verify or save accounts."
      };
    }

    const response = await fetch(`${AUTH_API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));

    return {
      connected: true,
      ok: response.ok,
      message: data.message || (response.ok ? "Success." : "Authentication request failed."),
      data
    };
  }

  /**
   * Prepares a login request for the backend service.
   */
  function loginUser({ identifier, password }) {
    return postAuthRequest("/api/auth/login", { identifier, password });
  }

  /**
   * Prepares a registration request for the backend service.
   */
  function registerUser({ fullName, email, username, password }) {
    return postAuthRequest("/api/auth/register", {
      fullName,
      email,
      username,
      password
    });
  }

  return {
    loginUser,
    registerUser
  };
})();
