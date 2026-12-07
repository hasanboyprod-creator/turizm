// Oddiy testlar: `npm test`
const assert = require("assert");
const { validateSearch, searchFlights } = require("../lib/flights");
const { normalizePhone } = require("../lib/http");
const { COUNTRIES, getCity } = require("../lib/geo");

const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

// Telefon: aynan 9 raqam
assert.strictEqual(normalizePhone("90 123 45 67"), "901234567");
assert.strictEqual(normalizePhone("+998 (90) 123-45-67"), "901234567");
assert.strictEqual(normalizePhone("90123456"), null);
assert.strictEqual(normalizePhone("9012345678"), null);
assert.strictEqual(normalizePhone(""), null);

// Barcha shaharlar to'g'ri yuklangan
let cities = 0;
for (const c of COUNTRIES) for (const [code] of c.cities) { assert(getCity(code), code); cities++; }

// Validatsiya
assert(!validateSearch({ from: "TAS", to: "TAS", date: day(3), adults: 1 }).ok);
assert(!validateSearch({ from: "TAS", to: "IST", date: day(-5), adults: 1 }).ok);
assert(!validateSearch({ from: "TAS", to: "IST", date: day(5), returnDate: day(2), adults: 1 }).ok);
assert(!validateSearch({ from: "TAS", to: "IST", date: day(5), adults: 1, infants: 2 }).ok);
assert(!validateSearch({ from: "TAS", to: "IST", date: "2026-02-30", adults: 1 }).ok);

// Har qanday shahardan har qanday shaharga reys topilishi
const codes = COUNTRIES.flatMap((c) => c.cities.map((x) => x[0]));
let empty = 0;
for (const cabin of ["economy", "premium", "business", "first"]) {
  for (const a of codes) for (const b of codes) {
    if (a === b) continue;
    const v = validateSearch({ from: a, to: b, date: day(10), returnDate: day(17), adults: 2, children: 1, infants: 1, cabin });
    assert(v.ok, v.errors.join());
    const r = searchFlights(v.params);
    if (!r.offers.length) { empty++; console.log("Bo'sh:", a, b, cabin); }
    for (const o of r.offers) {
      assert(o.fares.lite.total < o.fares.standard.total && o.fares.standard.total < o.fares.flex.total);
      assert(o.inbound);
    }
  }
}
assert.strictEqual(empty, 0, "Reyssiz yo'nalishlar bor");

// Peresadkalar: 0, 1 va 2 ta; peresadka shahri jo'nash/borish shahri bilan bir xil emas
const stopKinds = new Set();
for (const a of codes) for (const b of codes) {
  if (a === b) continue;
  const r = searchFlights(validateSearch({ from: a, to: b, date: day(12), adults: 1 }).params);
  for (const o of r.offers) {
    stopKinds.add(o.stops);
    assert.strictEqual(o.outbound.vias.length, o.stops);
    const seen = new Set([a, b]);
    for (const v of o.outbound.vias) { assert(!seen.has(v.code), `${a}-${b} via ${v.code}`); seen.add(v.code); }
  }
}
assert.deepStrictEqual([...stopKinds].sort(), [0, 1, 2]);

// Deterministiklik (bron paytida narxni qayta tekshirish uchun)
const v = validateSearch({ from: "TAS", to: "CDG", date: day(20), adults: 1, cabin: "economy" });
assert.deepStrictEqual(searchFlights(v.params), searchFlights(v.params));

// Klasslar narxi o'sib borishi
const price = (cabin) => {
  const r = searchFlights(validateSearch({ from: "TAS", to: "DXB", date: day(9), adults: 1, cabin }).params);
  return Math.min(...r.offers.map((o) => o.fares.standard.total));
};
assert(price("economy") < price("premium") && price("premium") < price("business") && price("business") < price("first"));

console.log(`✅ Barcha testlar o'tdi (${COUNTRIES.length} davlat, ${cities} shahar, ${codes.length * (codes.length - 1) * 4} yo'nalish tekshirildi)`);
