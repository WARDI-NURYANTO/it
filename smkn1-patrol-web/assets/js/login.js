import {
  signInAdminWithGoogle,
  watchAdminAuthState
} from "./firebase-client.js";

const googleLoginBtn = document.getElementById("googleLoginBtn");
const loginError = document.getElementById("loginError");
const themeButtons = document.querySelectorAll("[data-theme-toggle]");

const applyTheme = (theme) => {
  const isDark = theme === "dark";
  if (isDark) document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
  themeButtons.forEach((button) => {
    button.textContent = isDark ? "☀️" : "🌙";
    button.setAttribute("aria-label", isDark ? "Gunakan tema terang" : "Gunakan tema gelap");
  });
};

applyTheme(localStorage.getItem("smkn1patrol_theme") || "light");
themeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const nextTheme = document.documentElement.hasAttribute("data-theme") ? "light" : "dark";
    localStorage.setItem("smkn1patrol_theme", nextTheme);
    applyTheme(nextTheme);
  });
});

watchAdminAuthState(({ ready, isAdmin }) => {
  if (ready && isAdmin) {
    window.location.replace("admin.html");
  }
});

if (googleLoginBtn) {
  googleLoginBtn.addEventListener("click", async () => {
    loginError.textContent = "";
    googleLoginBtn.disabled = true;
    const originalText = googleLoginBtn.textContent;
    googleLoginBtn.textContent = "Memeriksa akun Google...";
    try {
      await signInAdminWithGoogle();
      window.location.href = "admin.html";
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Login gagal.";
      if (msg.includes("popup-closed-by-user")) {
        loginError.textContent = "Login dibatalkan.";
      } else {
        loginError.textContent = msg;
      }
      googleLoginBtn.disabled = false;
      googleLoginBtn.textContent = originalText;
    }
  });
}
