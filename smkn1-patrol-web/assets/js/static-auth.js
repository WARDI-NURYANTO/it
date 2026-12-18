(() => {
  const request = async (url, options = {}) => {
    try {
      const response = await fetch(url, {
        credentials: "same-origin",
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {})
        }
      });
      if (!response.ok) return null;
      if (response.status === 204) return true;
      return response.json();
    } catch (error) {
      console.error("Gagal terhubung ke API autentikasi:", error);
      return null;
    }
  };

  const login = async (username, password) => {
    const result = await request("/api/auth", {
      method: "POST",
      body: JSON.stringify({ username, password })
    });
    return Boolean(result?.authenticated);
  };

  const verifyPassword = async (password) => {
    const result = await request("/api/auth/verify", {
      method: "POST",
      body: JSON.stringify({ password })
    });
    return Boolean(result?.verified);
  };

  const isAuthenticated = async () => {
    const result = await request("/api/auth");
    return Boolean(result?.authenticated);
  };

  const logout = async () => {
    await request("/api/auth", { method: "DELETE" });
  };

  window.StaticAdminAuth = { login, verifyPassword, isAuthenticated, logout };
})();
