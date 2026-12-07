// Aviachipta bron qilish: narx serverda qayta hisoblanadi va Telegramga yuboriladi
const { saveRequest, markTelegram, newCode } = require("../lib/db");
const { validateSearch, searchFlights, FARES } = require("../lib/flights");
const { sendTelegram, escapeHtml: e } = require("../lib/telegram");
const {
  send, readBody, methodGuard, rateLimited, clean, cleanMultiline,
  normalizePhone, formatPhone, validName, validEmail, clientIp,
} = require("../lib/http");

const fmtDur = (m) => `${Math.floor(m / 60)}s ${m % 60}d`;
const fmtDate = (d) => d.split("-").reverse().join(".");

function segmentText(title, s) {
  const via = s.vias && s.vias.length
    ? `\n   🔁 ${s.vias.length} ta peresadka:` + s.vias.map((v) => `\n      • ${e(v.name)} (${v.code}) — ${fmtDur(v.layover)} kutish`).join("")
    : "\n   ✅ To'g'ridan-to'g'ri (peresadkasiz)";
  return (
    `${title} <b>${e(s.from.name)} (${s.from.code}) → ${e(s.to.name)} (${s.to.code})</b>\n` +
    `   📅 ${fmtDate(s.departDate)}  🕐 ${s.departTime} → ${s.arriveTime}${s.arriveDate !== s.departDate ? " (+1)" : ""}\n` +
    `   ✈️ ${e(s.flightNo)} · ⏱ ${fmtDur(s.duration)}` + via
  );
}

module.exports = async (req, res) => {
  if (!methodGuard(req, res, ["POST"])) return;
  if (rateLimited(req, 5)) return send(res, 429, { ok: false, error: "Juda ko'p so'rov. Iltimos, bir daqiqadan so'ng urinib ko'ring." });

  const body = await readBody(req);
  if (!body) return send(res, 400, { ok: false, error: "Noto'g'ri ma'lumot" });
  if (body.website) return send(res, 200, { ok: true, code: "NV-000000" }); // honeypot

  const name = clean(body.name, 80);
  const phone = normalizePhone(body.phone);
  const email = clean(body.email, 120);
  const comment = cleanMultiline(body.comment, 500);

  if (!validName(name)) return send(res, 400, { ok: false, field: "name", error: "Ism-familiyani to'g'ri kiriting" });
  if (!phone) return send(res, 400, { ok: false, field: "phone", error: "Telefon raqami 9 ta raqamdan iborat bo'lishi kerak" });
  if (!validEmail(email)) return send(res, 400, { ok: false, field: "email", error: "Email manzil noto'g'ri" });

  const v = validateSearch(body.search || {});
  if (!v.ok) return send(res, 400, { ok: false, error: v.errors[0] });

  const { offers } = searchFlights(v.params);
  const offer = offers.find((o) => o.id === body.offerId);
  if (!offer) return send(res, 409, { ok: false, error: "Tanlangan reys topilmadi. Iltimos, qaytadan qidiring." });

  const fareKey = FARES[body.fare] ? body.fare : "standard";
  const fare = FARES[fareKey];
  const price = offer.fares[fareKey];
  const bagText = fare.baggage ? `${offer.cabin.bag[0]} × ${offer.cabin.bag[1]} kg` : "faqat qo'l yuki";
  const fareNote = [fare.refund ? "qaytariladi" : "qaytarilmaydi", fare.change === "free" ? "bepul almashtirish" : fare.change === "fee" ? "almashtirish to'lov bilan" : "almashtirib bo'lmaydi"].join(", ");
  const lang = ["uz", "ru", "en"].includes(body.lang) ? body.lang : "uz";
  const PAYMENTS = {
    payme: "Payme", click: "Click", uzum: "Uzum Bank", card: "Bank kartasi (Uzcard / Humo / Visa / Mastercard)",
    cash: "Naqd pul (ofisda)", transfer: "Bank o'tkazmasi (yuridik shaxs)",
  };
  const paymentKey = PAYMENTS[body.payment] ? body.payment : "card";
  const payment = PAYMENTS[paymentKey];

  const p = v.params;
  const pax = [`${p.adults} katta`, p.children ? `${p.children} bola` : "", p.infants ? `${p.infants} chaqaloq` : ""].filter(Boolean).join(", ");
  const now = new Date().toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent", hour12: false });
  const ip = clientIp(req);
  const stopsText = (s) => (s.stops ? `${s.stops} peresadka (${s.vias.map((x) => x.code).join(", ")})` : "to'g'ridan-to'g'ri");

  // 1) Bazaga saqlash
  const saved = await saveRequest({
    code: newCode("booking"), type: "booking", name, phone: "+998" + phone, email, lang, ip,
    route: `${p.from.code} → ${p.to.code}${offer.inbound ? " → " + p.from.code : ""}`,
    total: price.total, payment: paymentKey,
    details: {
      from: `${p.from.name} (${p.from.code})`, to: `${p.to.name} (${p.to.code})`,
      departDate: p.date, returnDate: p.returnDate || null,
      airline: offer.airline.name, flightNo: offer.outbound.flightNo,
      outbound: `${offer.outbound.departDate} ${offer.outbound.departTime} → ${offer.outbound.arriveTime}, ${stopsText(offer.outbound)}`,
      inbound: offer.inbound ? `${offer.inbound.departDate} ${offer.inbound.departTime} → ${offer.inbound.arriveTime}, ${stopsText(offer.inbound)}` : null,
      cabin: offer.cabin.label, fare: fare.label, baggage: bagText, passengers: pax,
      adults: p.adults, children: p.children, infants: p.infants,
      paymentMethod: payment, comment: comment || null, offerId: offer.id,
    },
  });
  const code = saved ? saved.code : newCode("booking");

  const msg =
    `🛫 <b>YANGI ACHIPTA BRONI</b>  <code>${code}</code>\n\n` +
    `👤 <b>${e(name)}</b>\n` +
    `📞 <a href="tel:+998${phone}">${formatPhone(phone)}</a>\n` +
    (email ? `✉️ ${e(email)}\n` : "") +
    `\n${segmentText("🛫", offer.outbound)}\n` +
    (offer.inbound ? `\n${segmentText("🛬", offer.inbound)}\n` : "") +
    `\n🏢 ${e(offer.airline.name)}\n` +
    `💺 Klass: <b>${e(offer.cabin.label)}</b> · Tarif: <b>${e(fare.label)}</b>\n` +
    `🧳 ${bagText} · 🎒 ${offer.cabin.hand} kg\n` +
    `📋 ${fareNote}\n` +
    `👥 ${pax}\n` +
    `💰 <b>$${price.total.toLocaleString("en-US")}</b> (taxminiy)\n` +
    `💳 To'lov usuli: <b>${e(payment)}</b>\n` +
    `🌍 Sayt tili: ${lang.toUpperCase()}\n` +
    (comment ? `\n💬 ${e(comment)}\n` : "") +
    `\n🕒 ${now} · 🌐 ${e(ip)}` +
    (saved ? `\n🗄 Bazada: #${saved.id}` : "");

  // 2) Telegramga yuborish
  const delivered = await sendTelegram(msg);
  if (saved) await markTelegram(saved.id, delivered);
  // Bazaga saqlangan bo'lsa — ariza yo'qolmaydi, mijozga muvaffaqiyat ko'rsatiladi
  if (!delivered && !saved) {
    return send(res, 502, { ok: false, error: "So'rovni yuborib bo'lmadi. Iltimos, birozdan so'ng qayta urinib ko'ring yoki Telegram orqali bog'laning." });
  }
  send(res, 200, { ok: true, code, total: price.total });
};
