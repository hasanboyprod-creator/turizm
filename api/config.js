// Ijtimoiy tarmoqlar va kontaktlar. Vercel > Settings > Environment Variables orqali o'zgartiriladi.
const { send, methodGuard } = require("../lib/http");

module.exports = (req, res) => {
  if (!methodGuard(req, res, ["GET"])) return;
  send(res, 200, {
    ok: true,
    instagram: process.env.INSTAGRAM_URL || "",
    telegramChannel: process.env.TELEGRAM_CHANNEL_URL || "",
    phone: process.env.CONTACT_PHONE || "",
    email: process.env.CONTACT_EMAIL || "",
    // masalan: PAYMENT_METHODS=payme,click,card,cash
    payments: String(process.env.PAYMENT_METHODS || "").split(",").map((s) => s.trim()).filter(Boolean),
  });
};
