import { getSession } from "../_shared/auth.js";
import { jsonResponse, readJson } from "../_shared/http.js";
import { DEFAULT_DATA } from "../_shared/default-data.js";

const DATA_KEY = "website_data";

export async function onRequestGet(context) {
  if (!context.env.WEBSITE_KV) {
    return jsonResponse({ error: "Binding KV WEBSITE_KV belum dikonfigurasi." }, 500);
  }
  const saved = await context.env.WEBSITE_KV.get(DATA_KEY, "json");
  return jsonResponse(saved || DEFAULT_DATA);
}

export async function onRequestPut(context) {
  if (!(await getSession(context.request, context.env))) {
    return jsonResponse({ error: "Sesi admin tidak valid." }, 401);
  }
  const data = await readJson(context.request);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return jsonResponse({ error: "Data tidak valid." }, 400);
  }
  await context.env.WEBSITE_KV.put(DATA_KEY, JSON.stringify(data));
  return jsonResponse({ saved: true });
}

export async function onRequestDelete(context) {
  if (!(await getSession(context.request, context.env))) {
    return jsonResponse({ error: "Sesi admin tidak valid." }, 401);
  }
  await context.env.WEBSITE_KV.delete(DATA_KEY);
  return jsonResponse({ reset: true, data: DEFAULT_DATA });
}
