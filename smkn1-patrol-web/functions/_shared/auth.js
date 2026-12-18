import { getCookie } from "./http.js";

export const getSession = async (request, env) => {
  if (!env.WEBSITE_KV) return null;
  const token = getCookie(request, "admin_session");
  if (!token) return null;
  const session = await env.WEBSITE_KV.get(`session:${token}`, "json");
  if (!session || session.expiresAt <= Date.now()) {
    if (session) await env.WEBSITE_KV.delete(`session:${token}`);
    return null;
  }
  return session;
};

export const requireSession = async (request, env) => {
  const session = await getSession(request, env);
  return session ? null : new Response("Unauthorized", {
    status: 401,
    headers: { "Cache-Control": "no-store" }
  });
};
