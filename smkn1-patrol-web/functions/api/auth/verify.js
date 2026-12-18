import { getSession } from "../../_shared/auth.js";
import { jsonResponse, readJson } from "../../_shared/http.js";

export async function onRequestPost(context) {
  if (!(await getSession(context.request, context.env))) {
    return jsonResponse({ error: "Sesi admin tidak valid." }, 401);
  }
  const payload = await readJson(context.request);
  if (!payload) return jsonResponse({ error: "Payload JSON tidak valid." }, 400);
  const { password } = payload;
  if (!context.env.ADMIN_PASSWORD || password !== context.env.ADMIN_PASSWORD) {
    return jsonResponse({ error: "Password admin salah." }, 401);
  }
  return jsonResponse({ verified: true });
}
