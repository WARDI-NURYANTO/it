import express from "express";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_DATA } from "./smkn1-patrol-web/functions/_shared/default-data.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATIC_DIR = path.join(__dirname, "smkn1-patrol-web");

const PORT = 3000;
const HOST = "0.0.0.0";
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const DATA_KEY = "website_data";
const GUESTBOOK_KEY = "guestbook_entries";

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "smk0171";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Azzura06";

// MOCKED Cloudflare KV — in-memory store (resets on container restart)
const kvStore = new Map();

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "5mb" }));

const getCookie = (req, name) => {
  const cookies = req.headers.cookie || "";
  const prefix = `${name}=`;
  const match = cookies
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));
  return match ? decodeURIComponent(match.slice(prefix.length)) : "";
};

const isSecureRequest = (req) =>
  req.secure || req.headers["x-forwarded-proto"] === "https";

const buildSessionCookie = (req, token, maxAgeSeconds) => {
  const sameSite = isSecureRequest(req) ? "SameSite=None; Secure" : "SameSite=Lax";
  return `admin_session=${token}; Path=/; HttpOnly; ${sameSite}; Max-Age=${maxAgeSeconds}`;
};

const getSession = (req) => {
  const token = getCookie(req, "admin_session");
  if (!token) return null;
  const session = kvStore.get(`session:${token}`);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) kvStore.delete(`session:${token}`);
    return null;
  }
  return session;
};

const requireAuth = (req, res, next) => {
  if (!getSession(req)) {
    res.set("Cache-Control", "no-store");
    return res.status(401).json({ error: "Sesi admin tidak valid." });
  }
  return next();
};

const formatGuestDate = (date) => {
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")} WIB`;
};

const getGuestbookEntries = () => {
  const entries = kvStore.get(GUESTBOOK_KEY);
  return Array.isArray(entries) ? entries : [];
};

const saveGuestbookEntries = (entries) => {
  kvStore.set(GUESTBOOK_KEY, entries);
};

// Auth routes
app.get("/api/auth", (req, res) => {
  res.set("Cache-Control", "no-store");
  const session = getSession(req);
  return res.status(session ? 200 : 401).json({ authenticated: Boolean(session) });
});

app.post("/api/auth", (req, res) => {
  res.set("Cache-Control", "no-store");
  const { username, password } = req.body || {};
  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Username atau password salah." });
  }

  const token = crypto.randomUUID();
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  kvStore.set(`session:${token}`, { authenticated: true, expiresAt });

  res.set("Set-Cookie", buildSessionCookie(req, token, SESSION_TTL_SECONDS));
  return res.status(200).json({ authenticated: true });
});

app.delete("/api/auth", (req, res) => {
  res.set("Cache-Control", "no-store");
  const token = getCookie(req, "admin_session");
  if (token) {
    kvStore.delete(`session:${token}`);
  }
  res.set("Set-Cookie", buildSessionCookie(req, "", 0));
  return res.status(204).end();
});

app.post("/api/auth/verify", requireAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  const { password } = req.body || {};
  if (password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Password admin salah." });
  }
  return res.json({ verified: true });
});

// Site data routes
app.get("/api/data", (_req, res) => {
  res.set("Cache-Control", "no-store");
  const saved = kvStore.get(DATA_KEY);
  return res.json(saved || structuredClone(DEFAULT_DATA));
});

app.put("/api/data", requireAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  const data = req.body;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return res.status(400).json({ error: "Data tidak valid." });
  }
  kvStore.set(DATA_KEY, data);
  return res.json({ saved: true });
});

app.delete("/api/data", requireAuth, (_req, res) => {
  res.set("Cache-Control", "no-store");
  kvStore.delete(DATA_KEY);
  return res.json({ reset: true, data: structuredClone(DEFAULT_DATA) });
});

// Guestbook routes
app.get("/api/guestbook", requireAuth, (_req, res) => {
  res.set("Cache-Control", "no-store");
  return res.json(getGuestbookEntries());
});

app.post("/api/guestbook", (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.query.action === "import") {
    if (!getSession(req)) {
      return res.status(401).json({ error: "Sesi admin tidak valid." });
    }
    const incoming = req.body;
    if (!Array.isArray(incoming)) {
      return res.status(400).json({ error: "Data impor tidak valid." });
    }
    const entries = [...getGuestbookEntries()];
    const seen = new Set(entries.map((item) => Number(item.id)));
    let imported = 0;
    for (const raw of incoming) {
      if (!raw || typeof raw !== "object" || !raw.nama || !raw.pesan) continue;
      const createdAt = raw.createdAt || new Date().toISOString();
      const id = seen.has(Number(raw.id))
        ? Date.now() + imported
        : (Number(raw.id) || Date.now() + imported);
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
    saveGuestbookEntries(entries);
    return res.json({ imported });
  }

  const payload = req.body || {};
  const nama = String(payload.nama || "").trim();
  const pesan = String(payload.pesan || "").trim();
  if (!nama || !pesan) {
    return res.status(400).json({ error: "Nama dan pesan wajib diisi." });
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
  const entries = [...getGuestbookEntries()];
  entries.unshift(entry);
  saveGuestbookEntries(entries);
  return res.status(201).json(entry);
});

app.patch("/api/guestbook", requireAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  const { id, status } = req.body || {};
  if (!["Baru", "Dibaca", "Selesai"].includes(status)) {
    return res.status(400).json({ error: "Status tidak valid." });
  }
  const entries = [...getGuestbookEntries()];
  const target = entries.find((item) => Number(item.id) === Number(id));
  if (!target) {
    return res.status(404).json({ error: "Pesan tidak ditemukan." });
  }
  target.status = status;
  saveGuestbookEntries(entries);
  return res.json(target);
});

app.delete("/api/guestbook", requireAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.query.action === "clear") {
    kvStore.delete(GUESTBOOK_KEY);
    return res.json({ cleared: true });
  }
  const id = Number(req.query.id);
  if (!id) {
    return res.status(400).json({ error: "ID tidak valid." });
  }
  const entries = getGuestbookEntries();
  saveGuestbookEntries(entries.filter((item) => Number(item.id) !== id));
  return res.json({ deleted: true });
});

// Optional fallback for legacy script tag referenced in HTML
app.get("/data/school-data.js", (_req, res) => {
  res.type("application/javascript").send("");
});

app.use(express.static(STATIC_DIR));

app.listen(PORT, HOST, () => {
  console.log(`SMKN 1 Patrol server listening on http://${HOST}:${PORT}`);
});
