import { clearSessionCookie, jsonResponse, readJson } from "../_shared/http.js";
import { getSession } from "../_shared/auth.js";

const SESSION_TTL_SECONDS = 8 * 60 * 60;

export async function onRequestGet(context) {
  const session = await getSession(context.request, context.env);
  return jsonResponse({ authenticated: Boolean(session) }, session ? 200 : 401);
}

export async function onRequestPost(context) {
  if (!context.env.WEBSITE_KV) {
    return jsonResponse({ error: "Binding KV WEBSITE_KV belum dikonfigurasi." }, 500);
  }
  const payload = await readJson(context.request);
  if (!payload) return jsonResponse({ error: "Payload JSON tidak valid." }, 400);
  const { username, password } = payload;
  if (
    !context.env.ADMIN_USERNAME ||
    !context.env.ADMIN_PASSWORD ||
    username !== context.env.ADMIN_USERNAME ||
    password !== context.env.ADMIN_PASSWORD
  ) {
    return jsonResponse({ error: "Username atau password salah." }, 401);
  }

  const token = crypto.randomUUID();
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  await context.env.WEBSITE_KV.put(
    `session:${token}`,
    JSON.stringify({ authenticated: true, expiresAt }),
    { expirationTtl: SESSION_TTL_SECONDS }
  );

  return new Response(JSON.stringify({ authenticated: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": `admin_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}`
    }
  });
}

export async function onRequestDelete(context) {
  const token = context.request.headers.get("Cookie")?.match(/(?:^|;\s*)admin_session=([^;]+)/)?.[1];
  if (token && context.env.WEBSITE_KV) {
    await context.env.WEBSITE_KV.delete(`session:${decodeURIComponent(token)}`);
  }
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
      "Set-Cookie": clearSessionCookie()
    }
  });
}
