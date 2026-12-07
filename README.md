# NvTour — premium sayohat va aviachiptalar sayti

Istalgan davlatning istalgan shahridan dunyoning istalgan shahriga aviachipta bron qilish, tur paketlar va aloqa — barcha arizalar darhol **Telegram botga** keladi.

## Imkoniyatlar

- 🎬 Kirishda brend animatsiyasi (samolyot uchib, "NvTour" yozuvi paydo bo'ladi)
- 🌍 3 til: **O'zbek / Русский / English** (tanlov eslab qolinadi)
- ✈️ 41 davlat, 99 shahar — istalgan shahardan istalgan shaharga qidiruv (shahar, davlat yoki IATA kodi bo'yicha)
- 💺 4 xizmat klassi: **Ekonom, Premium ekonom, Biznes, Birinchi klass**
- 🎫 3 tarif: **Lite** (faqat qo'l yuki), **Standart** (bagaj bilan), **Flex** (bepul almashtirish + qaytarish)
- 🔁 Bir tomonga / borib-qaytish, kattalar / bolalar / chaqaloqlar
- 📱 Telefonga to'liq moslashgan; telefon raqami `+998` + aynan **9 ta raqam**
- 📨 Har bir bron, tur arizasi, aloqa xabari va obuna — Telegram botga
- 🔒 Narx serverda qayta hisoblanadi (mijoz o'zgartira olmaydi), spam himoyasi, rate-limit
- 📸 Instagram va Telegram kanal — bitta sozlama bilan qo'shiladi

## Tuzilma

```
api/            Vercel serverless funksiyalar (backend)
  flights.js    reys qidiruvi
  booking.js    chipta broni → Telegram
  lead.js       tur arizasi / aloqa / obuna → Telegram
  locations.js  davlat va shaharlar ro'yxati
  config.js     ijtimoiy tarmoqlar (env orqali)
lib/            umumiy backend kodi (geo, reyslar, telegram, validatsiya)
public/         frontend (HTML, CSS, JS)
  js/config.js  ← Instagram / Telegram kanal shu yerda
  js/i18n.js    ← tarjimalar, tur paketlar va narxlar shu yerda
server.js       lokal ishga tushirish uchun
```

## Lokal ishga tushirish

```bash
cp .env.example .env      # TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID ni yozing
npm run dev               # http://localhost:3000
npm test                  # testlar
```

Hech qanday `npm install` kerak emas — loyiha tashqi kutubxonalarsiz ishlaydi (Node 18+).

## Vercel'ga joylash

1. [vercel.com/new](https://vercel.com/new) → GitHub repozitoriyni tanlang → **Deploy** (sozlamalar `vercel.json` da tayyor).
2. **Settings → Environment Variables** ga qo'shing:

| Nomi | Qiymati |
|---|---|
| `TELEGRAM_BOT_TOKEN` | @BotFather bergan token |
| `TELEGRAM_CHAT_ID` | xabar boradigan chat ID (bir nechta bo'lsa vergul bilan) |
| `INSTAGRAM_URL` | ixtiyoriy, masalan `https://instagram.com/nvtour` |
| `TELEGRAM_CHANNEL_URL` | ixtiyoriy, masalan `https://t.me/nvtour` |
| `CONTACT_PHONE` | ixtiyoriy, masalan `+998 90 123 45 67` |
| `CONTACT_EMAIL` | ixtiyoriy |

3. **Deployments → Redeploy** — tayyor. Tekshirish: `https://SAYT/api/health`.

### Chat ID ni qanday olish mumkin

Botga Telegram'da `/start` yozing, so'ng brauzerda oching:
`https://api.telegram.org/bot<TOKEN>/getUpdates` → `"chat":{"id": 123456789 ...}` — shu raqam.
Guruhga yuborish uchun botni guruhga qo'shing va guruhda biror xabar yozing (guruh ID `-100...` bilan boshlanadi).

## Instagram va Telegram kanal qo'shish

Ikki usul (ikkalasi ham ishlaydi):

- **Kodsiz:** Vercel'da `INSTAGRAM_URL` va `TELEGRAM_CHANNEL_URL` ni qo'shib, Redeploy qiling.
- **Kod orqali:** `public/js/config.js` faylida `instagram` va `telegramChannel` ni to'ldiring.

Bo'sh qoldirilgan havolalar saytda ko'rinmaydi; qo'shilganda header menyusi, aloqa bo'limi va footerda avtomatik chiqadi.

## Muhim

- `.env` fayli GitHub'ga yuklanmaydi — bot tokeni faqat Vercel sozlamalarida saqlanadi.
- Ko'rsatilgan narxlar taxminiy: mijoz bron qilgach, menejer aniq narxni tasdiqlaydi (bu saytda ham yozilgan).
