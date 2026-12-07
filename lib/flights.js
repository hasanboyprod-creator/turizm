// Reys takliflarini generatsiya qiluvchi modul.
// Natijalar so'rov parametrlariga qarab deterministik: bir xil so'rov — bir xil natija.
// Bu server tomonida narxni qayta tekshirish imkonini beradi (mijoz narxni o'zgartira olmaydi).

const { getCity, distanceKm } = require("./geo");

const AIRLINES = [
  { name: "Uzbekistan Airways", code: "HY", hub: "TAS" },
  { name: "Turkish Airlines", code: "TK", hub: "IST" },
  { name: "Emirates", code: "EK", hub: "DXB" },
  { name: "Qatar Airways", code: "QR", hub: "DOH" },
  { name: "flydubai", code: "FZ", hub: "DXB" },
  { name: "Air Astana", code: "KC", hub: "ALA" },
  { name: "Lufthansa", code: "LH", hub: "FRA" },
  { name: "Etihad Airways", code: "EY", hub: "AUH" },
  { name: "Pegasus Airlines", code: "PC", hub: "IST" },
  { name: "Korean Air", code: "KE", hub: "ICN" },
  { name: "China Southern", code: "CZ", hub: "CAN" },
  { name: "Air Arabia", code: "G9", hub: "SHJ" },
  { name: "Singapore Airlines", code: "SQ", hub: "SIN" },
];

// Xizmat klasslari
const CABINS = {
  economy: { label: "Ekonom", mult: 1, bag: [1, 23], hand: 8 },
  premium: { label: "Premium ekonom", mult: 1.6, bag: [2, 23], hand: 10 },
  business: { label: "Biznes", mult: 3.1, bag: [2, 32], hand: 14 },
  first: { label: "Birinchi klass", mult: 5.2, bag: [3, 32], hand: 18 },
};

// Tariflar (har bir klass ichida)
const FARES = {
  lite: { label: "Lite", mult: 0.86, baggage: false, change: "none", refund: false },
  standard: { label: "Standart", mult: 1, baggage: true, change: "fee", refund: false },
  flex: { label: "Flex", mult: 1.24, baggage: true, change: "free", refund: true },
};

function farePrice(basePerAdult, fareKey, pax) {
  const f = FARES[fareKey] || FARES.standard;
  const perAdult = Math.round(basePerAdult * f.mult);
  const perChild = Math.round(perAdult * 0.75);
  const perInfant = Math.round(perAdult * 0.1);
  return { perAdult, perChild, perInfant, total: perAdult * pax.adults + perChild * pax.children + perInfant * pax.infants };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n) => String(n).padStart(2, "0");

function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ""))) return false;
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function addMinutes(dateStr, minutesFromMidnight) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCMinutes(d.getUTCMinutes() + minutesFromMidnight);
  return {
    date: d.toISOString().slice(0, 10),
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  };
}

function legMinutes(km) {
  return Math.round((km / 820) * 60 + 35);
}

// Bitta yo'nalish uchun segment yaratadi
function buildSegment(rand, airline, from, to, date, direct) {
  const depMin = Math.floor(rand() * 288) * 5; // 00:00 - 23:55
  const flightNo = `${airline.code} ${100 + Math.floor(rand() * 8800)}`;
  let duration;
  let via = null;
  if (direct) {
    duration = legMinutes(distanceKm(from, to));
  } else {
    via = getCity(airline.hub);
    const layover = 70 + Math.floor(rand() * 48) * 5; // 1s10d - 5s05d
    duration = legMinutes(distanceKm(from, via)) + layover + legMinutes(distanceKm(via, to));
    via = { code: via.code, name: via.name, names: via.names, layover };
  }
  const dep = addMinutes(date, depMin);
  const arr = addMinutes(date, depMin + duration);
  return {
    flightNo,
    from: { code: from.code, name: from.name, names: from.names, countryCode: from.countryCode },
    to: { code: to.code, name: to.name, names: to.names, countryCode: to.countryCode },
    departDate: dep.date,
    departTime: dep.time,
    arriveDate: arr.date,
    arriveTime: arr.time,
    duration,
    stops: direct ? 0 : 1,
    via,
  };
}

function validateSearch(q) {
  const from = getCity(q.from);
  const to = getCity(q.to);
  const errors = [];
  if (!from) errors.push("Jo'nash shahri noto'g'ri");
  if (!to) errors.push("Borish shahri noto'g'ri");
  if (from && to && from.code === to.code) errors.push("Jo'nash va borish shahri bir xil bo'lmasligi kerak");

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const minDate = new Date(today.getTime() - 86400000); // vaqt zonasi farqi uchun 1 kun zaxira
  const maxDate = new Date(today.getTime() + 366 * 86400000);

  if (!isValidDate(q.date)) errors.push("Jo'nash sanasi noto'g'ri");
  else {
    const d = new Date(q.date + "T00:00:00Z");
    if (d < minDate || d > maxDate) errors.push("Jo'nash sanasi bugundan boshlab 1 yil ichida bo'lishi kerak");
  }
  let returnDate = null;
  if (q.returnDate) {
    if (!isValidDate(q.returnDate)) errors.push("Qaytish sanasi noto'g'ri");
    else if (isValidDate(q.date) && q.returnDate < q.date) errors.push("Qaytish sanasi jo'nash sanasidan oldin bo'lmasligi kerak");
    else returnDate = q.returnDate;
  }

  const adults = parseInt(q.adults, 10);
  const children = parseInt(q.children || 0, 10);
  const infants = parseInt(q.infants || 0, 10);
  if (!(adults >= 1 && adults <= 9)) errors.push("Kattalar soni 1 dan 9 gacha bo'lishi kerak");
  if (!(children >= 0 && children <= 8)) errors.push("Bolalar soni noto'g'ri");
  if (!(infants >= 0 && infants <= adults)) errors.push("Chaqaloqlar soni kattalar sonidan oshmasligi kerak");
  if (adults + children > 9) errors.push("Jami yo'lovchilar 9 tadan oshmasligi kerak");

  const cabin = CABINS[q.cabin] ? q.cabin : "economy";

  return {
    ok: errors.length === 0,
    errors,
    params: { from, to, date: q.date, returnDate, adults, children, infants, cabin },
  };
}

function searchFlights(params) {
  const { from, to, date, returnDate, adults, children, infants, cabin } = params;
  const km = distanceKm(from, to);
  const seed = hashString([from.code, to.code, date, returnDate || "-", cabin].join("|"));
  const rand = rng(seed);

  // Aviakompaniyalarni tanlash: hub manzilga to'g'ri keladiganlar birinchi
  const shuffled = AIRLINES
    .map((a) => ({ a, k: rand() + (a.hub === from.code || a.hub === to.code ? -0.6 : 0) }))
    .sort((x, y) => x.k - y.k)
    .map((x) => x.a);

  const offers = [];
  const directAllowed = km < 6500;
  let directCount = 0;
  // 1-bosqich: qulay yo'nalishlar; 2-bosqich (kerak bo'lsa): kamida 3 ta taklif bo'lishi uchun cheklovlar yumshatiladi
  const used = new Set();
  for (const relaxed of [false, true]) {
  if (relaxed && offers.length >= 3) break;
  for (const airline of shuffled) {
    if (offers.length >= 7 || (relaxed && offers.length >= 3)) break;
    if (used.has(airline.code)) continue;
    const hubIsEndpoint = airline.hub === from.code || airline.hub === to.code;
    const hub = getCity(airline.hub);
    const detour = distanceKm(from, hub) + distanceKm(hub, to);
    const detourOk = detour <= km * 1.7 + 900; // juda katta aylanma yo'lni oldini olish
    let direct = directAllowed && (hubIsEndpoint || (km < 2600 && directCount < 2 && rand() > 0.35) || (relaxed && !detourOk));
    if (!direct && (hubIsEndpoint || (!detourOk && !relaxed))) continue;
    used.add(airline.code);
    if (direct) directCount++;

    const outbound = buildSegment(rand, airline, from, to, date, direct);
    const inbound = returnDate ? buildSegment(rand, airline, to, from, returnDate, direct) : null;

    const legPrice = (seg) => {
      const base = 55 + km * 0.072;
      const factor = (seg.stops ? 0.9 : 1.12) * (0.86 + rand() * 0.4);
      return base * CABINS[cabin].mult * factor;
    };
    let perAdult = legPrice(outbound) + (inbound ? legPrice(inbound) * 0.92 : 0);
    perAdult = Math.max(39, Math.round(perAdult));
    const pax = { adults, children, infants };
    const fares = {};
    for (const key of Object.keys(FARES)) fares[key] = farePrice(perAdult, key, pax);

    offers.push({
      id: `${airline.code}-${offers.length + 1}-${seed.toString(36)}`,
      airline: { name: airline.name, code: airline.code },
      cabin: { key: cabin, label: CABINS[cabin].label, bag: CABINS[cabin].bag, hand: CABINS[cabin].hand },
      outbound,
      inbound,
      currency: "USD",
      fares, // lite / standard / flex narxlari
      price: fares.standard,
      seatsLeft: 2 + Math.floor(rand() * 8),
    });
  }
  }

  if (offers.length) {
    const cheapest = offers.reduce((m, o) => (o.price.total < m.price.total ? o : m));
    const totalDur = (o) => o.outbound.duration + (o.inbound ? o.inbound.duration : 0);
    const fastest = offers.reduce((m, o) => (totalDur(o) < totalDur(m) ? o : m));
    cheapest.badge = "cheapest";
    if (fastest !== cheapest) fastest.badge = "fastest";
  }

  offers.sort((a, b) => a.price.total - b.price.total);
  return { distanceKm: Math.round(km), offers };
}

module.exports = { searchFlights, validateSearch, CABINS, FARES };
