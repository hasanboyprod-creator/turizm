// Umumiy yordamchi funksiyalar: javob yuborish, body o'qish, validatsiya, rate-limit

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) { raw = ""; req.destroy(); resolve(null); }
    });
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve(null); }
    });
    req.on("error", () => resolve(null));
  });
}

function getQuery(req) {
  if (req.query && typeof req.query === "object") return req.query;
  const url = new URL(req.url, "http://localhost");
  return Object.fromEntries(url.searchParams.entries());
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (fwd) return String(fwd).split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

// Oddiy rate-limit (serverless instansiya darajasida)
const hits = new Map();
function rateLimited(req, limit = 6, windowMs = 60_000, bucket = "") {
  const ip = bucket + clientIp(req);
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > limit;
}

function clean(value, max = 200) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanMultiline(value, max = 1000) {
  return String(value ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
}

// O'zbekiston raqami: +998 dan keyin aynan 9 ta raqam
function normalizePhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("998")) digits = digits.slice(3);
  return /^\d{9}$/.test(digits) ? digits : null;
}

function formatPhone(d) {
  return `+998 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7, 9)}`;
}

function validName(name) {
  return name.length >= 2 && name.length <= 80 && /^[\p{L}\s'’ʻʼ`.-]+$/u.test(name);
}

function validEmail(email) {
  return !email || (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120);
}

function methodGuard(req, res, allowed) {
  if (req.method === "OPTIONS") { res.statusCode = 204; res.end(); return false; }
  if (!allowed.includes(req.method)) {
    res.setHeader("Allow", allowed.join(", "));
    send(res, 405, { ok: false, error: "Ruxsat etilmagan so'rov turi" });
    return false;
  }
  return true;
}

module.exports = {
  send, readBody, getQuery, clientIp, rateLimited, clean, cleanMultiline,
  normalizePhone, formatPhone, validName, validEmail, methodGuard,
};
