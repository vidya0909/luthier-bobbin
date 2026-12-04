/**
 * auth.js
 * -------
 * Beginner-friendly form handling and client-side validation
 * for login.html and register.html.
 */

// Shared validation patterns
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;

/**
 * Displays an error message underneath a specific input field.
 */
function showFieldError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(errorId);
  if (!input || !errorEl) return;

  input.classList.add("input-error");
  input.setAttribute("aria-invalid", "true");
  errorEl.textContent = message;
  errorEl.classList.add("visible");
}

/**
 * Clears the error message for a specific input field.
 */
function clearFieldError(inputId, errorId) {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(errorId);
  if (!input || !errorEl) return;

  input.classList.remove("input-error");
  input.removeAttribute("aria-invalid");
  errorEl.textContent = "";
  errorEl.classList.remove("visible");
}

/**
 * Shows or hides the top form banner ("error" or "notice").
 */
function setFormMessage(message, type) {
  const banner = document.getElementById("formMessage");
  if (!banner) return;

  banner.className = "form-message";
  if (!message) {
    banner.textContent = "";
    return;
  }

  banner.textContent = message;
  banner.classList.add("visible", type);
}

/**
 * Enables all Show / Hide password buttons on the current page.
 */
function setupPasswordToggles() {
  const toggleButtons = document.querySelectorAll(".toggle-password-btn");

  toggleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const targetId = button.getAttribute("data-target");
      const passwordInput = document.getElementById(targetId);
      if (!passwordInput) return;

      const isHidden = passwordInput.type === "password";
      passwordInput.type = isHidden ? "text" : "password";
      button.textContent = isHidden ? "Hide" : "Show";
      button.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
      button.setAttribute("aria-pressed", String(isHidden));
    });
  });
}

/**
 * Clears a field's error state automatically while the user types.
 */
function attachLiveErrorClear(pairs) {
  pairs.forEach(([inputId, errorId]) => {
    const input = document.getElementById(inputId);
    if (!input) return;

    input.addEventListener("input", () => {
      clearFieldError(inputId, errorId);
    });
  });
}

/**
 * Validates the Login form inputs and returns true if all fields are valid.
 */
function validateLoginForm() {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  let isValid = true;

  clearFieldError("loginEmail", "loginEmailError");
  clearFieldError("loginPassword", "loginPasswordError");

  if (!email) {
    showFieldError("loginEmail", "loginEmailError", "Please enter your email address.");
    isValid = false;
  } else if (!EMAIL_PATTERN.test(email)) {
    showFieldError("loginEmail", "loginEmailError", "Please enter a valid email address.");
    isValid = false;
  }

  if (!password) {
    showFieldError("loginPassword", "loginPasswordError", "Please enter your password.");
    isValid = false;
  }

  return isValid;
}

/**
 * Validates the Registration form inputs and returns true if all fields are valid.
 */
function validateRegisterForm() {
  const fullName = document.getElementById("fullName").value.trim();
  const email = document.getElementById("email").value.trim();
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("registerPassword").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  let isValid = true;

  const fieldPairs = [
    ["fullName", "fullNameError"],
    ["email", "emailError"],
    ["username", "usernameError"],
    ["registerPassword", "registerPasswordError"],
    ["confirmPassword", "confirmPasswordError"]
  ];
  fieldPairs.forEach(([inputId, errorId]) => clearFieldError(inputId, errorId));

  if (fullName.length < 2) {
    showFieldError("fullName", "fullNameError", "Full name must be at least 2 characters.");
    isValid = false;
  }

  if (!EMAIL_PATTERN.test(email)) {
    showFieldError("email", "emailError", "Please enter a valid email address.");
    isValid = false;
  }

  if (!USERNAME_PATTERN.test(username)) {
    showFieldError(
      "username",
      "usernameError",
      "Username must be 3-20 characters using only letters, numbers, or _."
    );
    isValid = false;
  }

  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    showFieldError(
      "registerPassword",
      "registerPasswordError",
      "Password must be at least 8 characters and include a letter and a number."
    );
    isValid = false;
  }

  if (!confirmPassword) {
    showFieldError(
      "confirmPassword",
      "confirmPasswordError",
      "Please confirm your password."
    );
    isValid = false;
  } else if (confirmPassword !== password) {
    showFieldError(
      "confirmPassword",
      "confirmPasswordError",
      "Passwords do not match."
    );
    isValid = false;
  }

  return isValid;
}

/**
 * Connects a form's live error clearing, validation, and submission flow.
 */
function bindAuthForm({
  formId,
  submitBtnId,
  fieldPairs,
  validateFn,
  submitFn,
  errorBannerText,
  onSuccess
}) {
  const form = document.getElementById(formId);
  if (!form) return;

  attachLiveErrorClear(fieldPairs);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setFormMessage("", "");

    if (!validateFn()) {
      setFormMessage(errorBannerText, "error");
      return;
    }

    const submitBtn = document.getElementById(submitBtnId);
    submitBtn.disabled = true;

    try {
      const result = await submitFn();
      if (!result.connected) {
        setFormMessage(result.message, "notice");
      } else if (!result.ok) {
        setFormMessage(result.message, "error");
      } else if (onSuccess) {
        onSuccess(result);
      }
    } catch (error) {
      setFormMessage("Unable to reach the authentication service right now.", "error");
    } finally {
      submitBtn.disabled = false;
    }
  });
}

/**
 * Updates login.html UI if a demo user is already logged in.
 */
function syncExistingSessionView() {
  const loginForm = document.getElementById("loginForm");
  const sessionPanel = document.getElementById("activeSessionPanel");
  const logoutBtn = document.getElementById("loginPageLogoutBtn");
  if (!loginForm || !sessionPanel || !logoutBtn) return;

  const session = AuthService.getSession();
  if (session) {
    loginForm.hidden = true;
    sessionPanel.hidden = false;
    setFormMessage(
      `Welcome, ${session.displayName} (${session.email})! You are signed in (Demo Mode).`,
      "success"
    );
  }

  logoutBtn.addEventListener("click", () => {
    AuthService.logoutUser();
    sessionPanel.hidden = true;
    loginForm.hidden = false;
    loginForm.reset();
    setFormMessage("You have logged out of the demo session.", "notice");
  });
}

/**
 * Initializes whichever auth form exists on the current page.
 */
function initAuthPage() {
  setupPasswordToggles();
  syncExistingSessionView();

  bindAuthForm({
    formId: "loginForm",
    submitBtnId: "loginSubmitBtn",
    fieldPairs: [
      ["loginEmail", "loginEmailError"],
      ["loginPassword", "loginPasswordError"]
    ],
    validateFn: validateLoginForm,
    errorBannerText: "Please fix the highlighted fields before logging in.",
    submitFn: () =>
      AuthService.loginUser({
        email: document.getElementById("loginEmail").value.trim(),
        password: document.getElementById("loginPassword").value
      }),
    onSuccess: (result) => {
      setFormMessage(
        `${result.message} Redirecting to the Rhythm Game Menu...`,
        "success"
      );
      setTimeout(() => {
        window.location.href = "index.html";
      }, 900);
    }
  });

  bindAuthForm({
    formId: "registerForm",
    submitBtnId: "registerSubmitBtn",
    fieldPairs: [
      ["fullName", "fullNameError"],
      ["email", "emailError"],
      ["username", "usernameError"],
      ["registerPassword", "registerPasswordError"],
      ["confirmPassword", "confirmPasswordError"]
    ],
    validateFn: validateRegisterForm,
    errorBannerText: "Please fix the highlighted fields before registering.",
    submitFn: () =>
      AuthService.registerUser({
        fullName: document.getElementById("fullName").value.trim(),
        email: document.getElementById("email").value.trim(),
        username: document.getElementById("username").value.trim(),
        password: document.getElementById("registerPassword").value
      })
  });
}

document.addEventListener("DOMContentLoaded", initAuthPage);
