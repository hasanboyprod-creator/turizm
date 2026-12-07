# NvTour — premium sayohat va aviachiptalar sayti

Istalgan davlatning istalgan shahridan dunyoning istalgan shahriga aviachipta bron qilish, tur paketlar va aloqa — barcha arizalar darhol **Telegram botga** keladi.

## Imkoniyatlar

- 🎬 Kirishda brend animatsiyasi (samolyot uchib, "NvTour" yozuvi paydo bo'ladi)
- 🌍 3 til: **O'zbek / Русский / English** (tanlov eslab qolinadi)
- ✈️ 41 davlat, 99 shahar — istalgan shahardan istalgan shaharga qidiruv (shahar, davlat yoki IATA kodi bo'yicha)
- 💺 4 xizmat klassi: **Ekonom, Premium ekonom, Biznes, Birinchi klass**
- 🎫 3 tarif: **Lite** (faqat qo'l yuki), **Standart** (bagaj bilan), **Flex** (bepul almashtirish + qaytarish)
- 🔁 Bir tomonga / borib-qaytish, kattalar / bolalar / chaqaloqlar
- 🔀 Peresadkalar: to'g'ridan-to'g'ri, 1 yoki 2 peresadkali reyslar, kutish vaqti va filtr
- 🌗 Kunduzgi / tungi rejim (tanlov eslab qolinadi)
- 💳 To'lov bo'limi: Payme, Click, Uzum Bank, bank kartasi, naqd, bank o'tkazmasi — mijoz usulni tanlaydi, menejer tasdiqlagach to'lov havolasini yuboradi (karta ma'lumotlari saytda so'ralmaydi)
- 🗄 Barcha arizalar ma'lumotlar bazasiga (PostgreSQL / Neon) yoziladi
- 🛠 Admin panel (`/admin`): arizalar ro'yxati, qidiruv, holatni o'zgartirish, izoh, Excel (CSV) eksport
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
  config.js     ijtimoiy tarmoqlar va to'lov usullari (env orqali)
  admin.js      admin panel API (parol bilan)
lib/            umumiy backend kodi (geo, reyslar, telegram, validatsiya)
  db.js         ma'lumotlar bazasi (Neon Postgres; lokalda PGlite)
public/         frontend (HTML, CSS, JS)
  admin.html    admin panel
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
| `DATABASE_URL` | Neon ulanganda avtomatik qo'shiladi (pastga qarang) |
| `ADMIN_PASSWORD` | `/admin` paneli paroli (kamida 8 belgi) |
| `PAYMENT_METHODS` | ixtiyoriy, masalan `payme,click,card,cash` |

3. **Deployments → Redeploy** — tayyor. Tekshirish: `https://SAYT/api/health`.

### Ma'lumotlar bazasini ulash (Neon)

1. Vercel loyihasi → **Storage → Create Database → Neon (Serverless Postgres)** → loyihaga ulang (Production).
2. `DATABASE_URL` avtomatik qo'shiladi; jadval birinchi so'rovda o'zi yaratiladi.
3. `ADMIN_PASSWORD` ni qo'shing va **Redeploy** qiling.
4. `https://SAYT/admin` — parol bilan kiring.

Baza ulanmagan bo'lsa ham sayt ishlayveradi — arizalar Telegram'ga keladi. Lokalda baza `.data/pglite` papkasida (o'rnatish shart emas).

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
