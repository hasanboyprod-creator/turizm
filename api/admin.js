// Admin panel API: arizalarni ko'rish, holatini o'zgartirish, CSV eksport
// Himoya: ADMIN_PASSWORD (Vercel > Environment Variables). Sarlavha: X-Admin-Key
const crypto = require("crypto");
const { listRequests, updateRequest, stats, STATUSES } = require("../lib/db");
const { send, readBody, getQuery, methodGuard, rateLimited } = require("../lib/http");

function authorized(req) {
  const expected = process.env.ADMIN_PASSWORD || "";
  const given = String(req.headers["x-admin-key"] || "");
  if (expected.length < 6 || !given) return false;
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function csvCell(v) {
  if (v === null || v === undefined) return "";
  let s = v instanceof Date
    ? v.toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent", hour12: false })
    : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=@\t\r]|^[+\-](?![\d\s])/.test(s)) s = "'" + s; // Excel formula himoyasi (telefon raqamlariga tegmaydi)
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

module.exports = async (req, res) => {
  if (!methodGuard(req, res, ["GET", "PATCH"])) return;
  if (!process.env.ADMIN_PASSWORD) {
    return send(res, 503, { ok: false, error: "ADMIN_PASSWORD o'rnatilmagan. Vercel > Settings > Environment Variables ga qo'shing." });
  }
  if (!authorized(req)) {
    if (rateLimited(req, 8, 10 * 60_000, "admin:")) return send(res, 429, { ok: false, error: "Juda ko'p urinish. 10 daqiqadan so'ng qayta urinib ko'ring." });
    return send(res, 401, { ok: false, error: "Parol noto'g'ri" });
  }

  try {
    if (req.method === "PATCH") {
      const body = await readBody(req);
      const id = parseInt(body && body.id, 10);
      if (!id) return send(res, 400, { ok: false, error: "ID noto'g'ri" });
      if (body.status !== undefined && !STATUSES.includes(body.status)) return send(res, 400, { ok: false, error: "Holat noto'g'ri" });
      const row = await updateRequest(id, { status: body.status, note: body.note });
      if (!row) return send(res, 404, { ok: false, error: "Ariza topilmadi" });
      return send(res, 200, { ok: true, row });
    }

    const q = getQuery(req);
    if (q.action === "stats") return send(res, 200, { ok: true, stats: await stats() });

    if (q.format === "csv") {
      const { rows } = await listRequests({ type: q.type, status: q.status, q: q.q, limit: 500 });
      const cols = ["id", "code", "type", "status", "created_at", "name", "phone", "email", "route", "total", "payment", "lang", "note", "details"];
      const csv = "﻿" + [cols.join(";"), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(";"))].join("\r\n");
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="nvtour-arizalar-${new Date().toISOString().slice(0, 10)}.csv"`);
      res.setHeader("Cache-Control", "no-store");
      return res.end(csv);
    }

    const data = await listRequests({ type: q.type, status: q.status, q: q.q, limit: q.limit || 50, offset: q.offset || 0 });
    send(res, 200, { ok: true, ...data });
  } catch (err) {
    if (err.message === "NO_DB") {
      return send(res, 503, { ok: false, error: "Ma'lumotlar bazasi ulanmagan. Vercel > Storage > Neon (Postgres) ni ulang." });
    }
    console.error("[admin]", err);
    send(res, 500, { ok: false, error: "Server xatosi" });
  }
};
