(function () {
  function showMessage(el, text) {
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
  }

  window.initAuthPage = function () {
    document.body.classList.add("auth-active-mode");

    const form = document.getElementById("auth-signin-form");
    const emailInput = document.getElementById("auth-email");
    const passwordInput = document.getElementById("auth-password");
    const togglePwBtn = document.getElementById("auth-toggle-pw");
    const forgotBtn = document.getElementById("auth-forgot-btn");
    const googleBtn = document.getElementById("auth-google-btn");
    const appleBtn = document.getElementById("auth-apple-btn");
    const guestBtn = document.getElementById("auth-guest-btn");
    const registerBtn = document.getElementById("auth-register-btn");
    const errorBox = document.getElementById("auth-error");
    const successBox = document.getElementById("auth-success");

    togglePwBtn?.addEventListener("click", () => {
      const isHidden = passwordInput.type === "password";
      passwordInput.type = isHidden ? "text" : "password";
      togglePwBtn.textContent = isHidden ? "Hide" : "Show";
    });

    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      showMessage(errorBox, "");
      showMessage(successBox, "");

      const email = emailInput.value.trim();
      const password = passwordInput.value;

      if (!email || !password) {
        showMessage(errorBox, "Please enter both your email address and password.");
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showMessage(errorBox, "Please enter a valid email address.");
        return;
      }

      showMessage(
        successBox,
        `Ready to sign in as ${email}. Connect FastAPI /api/auth/login next.`
      );
    });

    forgotBtn?.addEventListener("click", () => {
      showMessage(errorBox, "");
      showMessage(
        successBox,
        "Password reset (OTP / email link) will be wired in the next step."
      );
    });

    googleBtn?.addEventListener("click", () => {
      showMessage(errorBox, "");
      showMessage(
        successBox,
        "Continue with Google OAuth will be wired to FastAPI /auth/google next."
      );
    });

    appleBtn?.addEventListener("click", () => {
      showMessage(errorBox, "");
      showMessage(
        successBox,
        "Continue with Apple Sign In will be wired to FastAPI /auth/apple next."
      );
    });

    guestBtn?.addEventListener("click", () => {
      document.body.classList.remove("auth-active-mode");
      if (typeof window.navigateTo === "function") {
        window.navigateTo("guest");
      }
    });

    registerBtn?.addEventListener("click", () => {
      showMessage(errorBox, "");
      showMessage(
        successBox,
        "Sign Up / Register form will be added next inside frontend/auth/."
      );
    });
  };
})();