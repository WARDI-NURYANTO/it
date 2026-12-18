export const jsonResponse = (value, status = 200) => new Response(
  JSON.stringify(value),
  {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  }
);

export const readJson = async (request) => {
  try {
    return await request.json();
  } catch {
    return null;
  }
};

export const getCookie = (request, name) => {
  const cookies = request.headers.get("Cookie") || "";
  const prefix = `${name}=`;
  const cookie = cookies.split(";").map((item) => item.trim()).find((item) => item.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : "";
};

export const clearSessionCookie = () => (
  "admin_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"
);
