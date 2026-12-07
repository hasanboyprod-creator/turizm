/*
 * NvTour sozlamalari
 * ------------------------------------------------------------------
 * Instagram akkaunt va Telegram kanalni shu yerga yozing — saytda
 * avtomatik paydo bo'ladi. Bo'sh qoldirilgan havolalar ko'rinmaydi.
 *
 * Kodni o'zgartirmasdan ham qo'shish mumkin: Vercel > Settings >
 * Environment Variables ga INSTAGRAM_URL va TELEGRAM_CHANNEL_URL
 * qo'shing (ular shu fayldagi qiymatlardan ustun turadi).
 */
window.NVTOUR_CONFIG = {
  instagram: "https://www.instagram.com/nabievone/",
  telegramChannel: "",    // masalan: "https://t.me/nvtour"
  telegramBot: "https://t.me/nvtour_bot",
  phone: "",              // masalan: "+998 90 123 45 67"
  email: "",              // masalan: "info@nvtour.uz"

  // Saytda ko'rsatiladigan to'lov usullari (keraksizini o'chirib qo'ying)
  payments: ["payme", "click", "uzum", "card", "cash", "transfer"],
};
