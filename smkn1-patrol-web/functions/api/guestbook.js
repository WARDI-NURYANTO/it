import { getSession } from "../_shared/auth.js";
import { jsonResponse, readJson } from "../_shared/http.js";

const GUESTBOOK_KEY = "guestbook_entries";

const formatGuestDate = (date) => {
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")} WIB`;
};

const getEntries = async (env) => {
  const entries = await env.WEBSITE_KV.get(GUESTBOOK_KEY, "json");
  return Array.isArray(entries) ? entries : [];
};

const saveEntries = (env, entries) => env.WEBSITE_KV.put(GUESTBOOK_KEY, JSON.stringify(entries));

export async function onRequestGet(context) {
  if (!context.env.WEBSITE_KV) {
    return jsonResponse({ error: "Binding KV WEBSITE_KV belum dikonfigurasi." }, 500);
  }
  if (!(await getSession(context.request, context.env))) {
    return jsonResponse({ error: "Sesi admin tidak valid." }, 401);
  }
  return jsonResponse(await getEntries(context.env));
}

export async function onRequestPost(context) {
  if (!context.env.WEBSITE_KV) {
    return jsonResponse({ error: "Binding KV WEBSITE_KV belum dikonfigurasi." }, 500);
  }
  const url = new URL(context.request.url);
  const action = url.searchParams.get("action");
  if (action === "import") {
    if (!(await getSession(context.request, context.env))) {
      return jsonResponse({ error: "Sesi admin tidak valid." }, 401);
    }
    const incoming = await readJson(context.request);
    if (!Array.isArray(incoming)) {
      return jsonResponse({ error: "Data impor tidak valid." }, 400);
    }
    const entries = await getEntries(context.env);
    const seen = new Set(entries.map((item) => Number(item.id)));
    let imported = 0;
    for (const raw of incoming) {
      if (!raw || typeof raw !== "object" || !raw.nama || !raw.pesan) continue;
      const createdAt = raw.createdAt || new Date().toISOString();
      const id = seen.has(Number(raw.id)) ? Date.now() + imported : (Number(raw.id) || Date.now() + imported);
      if (seen.has(id)) continue;
      seen.add(id);
      entries.unshift({
        id,
        nama: String(raw.nama).trim(),
        kontak: String(raw.kontak || "-").trim(),
        keperluan: String(raw.keperluan || "Informasi Umum").trim(),
        pesan: String(raw.pesan).trim(),
        status: ["Baru", "Dibaca", "Selesai"].includes(raw.status) ? raw.status : "Baru",
        createdAt,
        dateLabel: raw.dateLabel || formatGuestDate(new Date(createdAt))
      });
      imported += 1;
    }
    await saveEntries(context.env, entries);
    return jsonResponse({ imported });
  }

  const payload = await readJson(context.request) || {};
  const nama = String(payload.nama || "").trim();
  const pesan = String(payload.pesan || "").trim();
  if (!nama || !pesan) {
    return jsonResponse({ error: "Nama dan pesan wajib diisi." }, 400);
  }
  const now = new Date();
  const entry = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    nama,
    kontak: String(payload.kontak || "").trim(),
    keperluan: String(payload.keperluan || "Informasi Umum").trim(),
    pesan,
    status: "Baru",
    createdAt: now.toISOString(),
    dateLabel: formatGuestDate(now)
  };
  const entries = await getEntries(context.env);
  entries.unshift(entry);
  await saveEntries(context.env, entries);
  return jsonResponse(entry, 201);
}

export async function onRequestPatch(context) {
  if (!context.env.WEBSITE_KV) {
    return jsonResponse({ error: "Binding KV WEBSITE_KV belum dikonfigurasi." }, 500);
  }
  if (!(await getSession(context.request, context.env))) {
    return jsonResponse({ error: "Sesi admin tidak valid." }, 401);
  }
  const payload = await readJson(context.request) || {};
  const { id, status } = payload;
  if (!["Baru", "Dibaca", "Selesai"].includes(status)) {
    return jsonResponse({ error: "Status tidak valid." }, 400);
  }
  const entries = await getEntries(context.env);
  const target = entries.find((item) => Number(item.id) === Number(id));
  if (!target) return jsonResponse({ error: "Pesan tidak ditemukan." }, 404);
  target.status = status;
  await saveEntries(context.env, entries);
  return jsonResponse(target);
}

export async function onRequestDelete(context) {
  if (!context.env.WEBSITE_KV) {
    return jsonResponse({ error: "Binding KV WEBSITE_KV belum dikonfigurasi." }, 500);
  }
  if (!(await getSession(context.request, context.env))) {
    return jsonResponse({ error: "Sesi admin tidak valid." }, 401);
  }
  const url = new URL(context.request.url);
  if (url.searchParams.get("action") === "clear") {
    await context.env.WEBSITE_KV.delete(GUESTBOOK_KEY);
    return jsonResponse({ cleared: true });
  }
  const id = Number(url.searchParams.get("id"));
  if (!id) return jsonResponse({ error: "ID tidak valid." }, 400);
  const entries = await getEntries(context.env);
  await saveEntries(context.env, entries.filter((item) => Number(item.id) !== id));
  return jsonResponse({ deleted: true });
}
