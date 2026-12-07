// Tur paketlar, aloqa formasi va obuna — barchasi Telegramga yuboriladi
const { sendTelegram, escapeHtml: e } = require("../lib/telegram");
const { saveRequest, markTelegram } = require("../lib/db");
const {
  send, readBody, methodGuard, rateLimited, clean, cleanMultiline,
  normalizePhone, formatPhone, validName, validEmail, clientIp,
} = require("../lib/http");

const TYPES = {
  tour: "🌴 <b>TUR PAKET ARIZASI</b>",
  contact: "💬 <b>YANGI XABAR</b>",
  subscribe: "📬 <b>YANGI OBUNACHI</b>",
  callback: "📞 <b>QAYTA QO'NG'IROQ SO'ROVI</b>",
};

module.exports = async (req, res) => {
  if (!methodGuard(req, res, ["POST"])) return;
  if (rateLimited(req, 6)) return send(res, 429, { ok: false, error: "Juda ko'p so'rov. Iltimos, bir daqiqadan so'ng urinib ko'ring." });

  const body = await readBody(req);
  if (!body) return send(res, 400, { ok: false, error: "Noto'g'ri ma'lumot" });
  if (body.website) return send(res, 200, { ok: true });

  const type = TYPES[body.type] ? body.type : "contact";
  const name = clean(body.name, 80);
  const email = clean(body.email, 120);
  const message = cleanMultiline(body.message, 1000);
  const tour = clean(body.tour, 120);
  const people = Math.min(20, Math.max(0, parseInt(body.people, 10) || 0));
  const phoneRaw = body.phone;
  const phone = normalizePhone(phoneRaw);

  if (type === "subscribe") {
    if (!email || !validEmail(email)) return send(res, 400, { ok: false, field: "email", error: "Email manzilni to'g'ri kiriting" });
  } else {
    if (!validName(name)) return send(res, 400, { ok: false, field: "name", error: "Ismingizni to'g'ri kiriting" });
    if (!phone) return send(res, 400, { ok: false, field: "phone", error: "Telefon raqami 9 ta raqamdan iborat bo'lishi kerak" });
    if (!validEmail(email)) return send(res, 400, { ok: false, field: "email", error: "Email manzil noto'g'ri" });
  }

  const now = new Date().toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent", hour12: false });
  const ip = clientIp(req);
  const lang = ["uz", "ru", "en"].includes(body.lang) ? body.lang : null;

  // 1) Bazaga saqlash
  const saved = await saveRequest({
    type, name, phone: phone ? "+998" + phone : null, email, lang, ip,
    route: tour || null,
    details: { message: message || null, tour: tour || null, people: people || null },
  });

  const lines = [TYPES[type] + (saved ? `  <code>${saved.code}</code>` : ""), ""];
  if (name) lines.push(`👤 <b>${e(name)}</b>`);
  if (phone) lines.push(`📞 <a href="tel:+998${phone}">${formatPhone(phone)}</a>`);
  if (email) lines.push(`✉️ ${e(email)}`);
  if (tour) lines.push(`🗺 Tur: <b>${e(tour)}</b>`);
  if (people) lines.push(`👥 Kishilar soni: ${people}`);
  if (message) lines.push("", `📝 ${e(message)}`);
  lines.push("", `🕒 ${now} · 🌐 ${e(ip)}` + (saved ? `\n🗄 Bazada: #${saved.id}` : ""));

  // 2) Telegramga yuborish
  const delivered = await sendTelegram(lines.join("\n"));
  if (saved) await markTelegram(saved.id, delivered);
  if (!delivered && !saved) {
    return send(res, 502, { ok: false, error: "Xabarni yuborib bo'lmadi. Iltimos, birozdan so'ng qayta urinib ko'ring." });
  }
  send(res, 200, { ok: true, code: saved ? saved.code : null });
};
