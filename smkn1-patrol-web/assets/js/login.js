(async () => {
  const loginForm = document.getElementById("loginForm");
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

  if (await window.StaticAdminAuth?.isAuthenticated()) {
    window.location.replace("admin.html");
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    loginError.textContent = "";
    if (!(await window.StaticAdminAuth?.login(username, password))) {
      loginError.textContent = "Username atau password salah.";
      return;
    }
    window.location.href = "admin.html";
  });
})();
