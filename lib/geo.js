// Davlatlar va shaharlar ma'lumotlari: [IATA, o'zbekcha, ruscha, inglizcha, kenglik, uzunlik]
// Davlat nomlari rus/ingliz tillarida brauzerda avtomatik (Intl.DisplayNames) chiqadi.
// Yangi davlat/shahar qo'shish uchun shu ro'yxatga yozing.

const COUNTRIES = [
  { code: "UZ", name: "O'zbekiston", cities: [
    ["TAS", "Toshkent", "Ташкент", "Tashkent", 41.2575, 69.2812], ["SKD", "Samarqand", "Самарканд", "Samarkand", 39.7, 66.98], ["BHK", "Buxoro", "Бухара", "Bukhara", 39.775, 64.483],
    ["NMA", "Namangan", "Наманган", "Namangan", 40.98, 71.55], ["FEG", "Farg'ona", "Фергана", "Fergana", 40.36, 71.75], ["AZN", "Andijon", "Андижан", "Andijan", 40.73, 72.29],
    ["UGC", "Urganch", "Ургенч", "Urgench", 41.58, 60.64], ["NCU", "Nukus", "Нукус", "Nukus", 42.49, 59.62], ["KSQ", "Qarshi", "Карши", "Karshi", 38.83, 65.92],
    ["TMJ", "Termiz", "Термез", "Termez", 37.29, 67.31], ["NVI", "Navoiy", "Навои", "Navoi", 40.12, 65.17],
  ]},
  { code: "TR", name: "Turkiya", cities: [
    ["IST", "Istanbul", "Стамбул", "Istanbul", 41.01, 28.97], ["AYT", "Antalya", "Анталья", "Antalya", 36.9, 30.8], ["ESB", "Anqara", "Анкара", "Ankara", 39.93, 32.85],
    ["ADB", "Izmir", "Измир", "Izmir", 38.42, 27.14], ["BJV", "Bodrum", "Бодрум", "Bodrum", 37.03, 27.43],
  ]},
  { code: "AE", name: "BAA", cities: [
    ["DXB", "Dubay", "Дубай", "Dubai", 25.2, 55.27], ["AUH", "Abu-Dabi", "Абу-Даби", "Abu Dhabi", 24.45, 54.38], ["SHJ", "Sharja", "Шарджа", "Sharjah", 25.35, 55.42],
  ]},
  { code: "RU", name: "Rossiya", cities: [
    ["SVO", "Moskva", "Москва", "Moscow", 55.75, 37.62], ["LED", "Sankt-Peterburg", "Санкт-Петербург", "Saint Petersburg", 59.93, 30.34], ["KZN", "Qozon", "Казань", "Kazan", 55.79, 49.12],
    ["AER", "Sochi", "Сочи", "Sochi", 43.6, 39.73], ["OVB", "Novosibirsk", "Новосибирск", "Novosibirsk", 55.03, 82.92], ["SVX", "Yekaterinburg", "Екатеринбург", "Yekaterinburg", 56.84, 60.6],
  ]},
  { code: "KZ", name: "Qozog'iston", cities: [
    ["ALA", "Olmaota", "Алматы", "Almaty", 43.24, 76.89], ["NQZ", "Astana", "Астана", "Astana", 51.17, 71.45], ["CIT", "Shimkent", "Шымкент", "Shymkent", 42.32, 69.59],
  ]},
  { code: "KG", name: "Qirg'iziston", cities: [["FRU", "Bishkek", "Бишкек", "Bishkek", 42.87, 74.59], ["OSS", "O'sh", "Ош", "Osh", 40.53, 72.8]] },
  { code: "TJ", name: "Tojikiston", cities: [["DYU", "Dushanbe", "Душанбе", "Dushanbe", 38.56, 68.78], ["LBD", "Xo'jand", "Худжанд", "Khujand", 40.28, 69.62]] },
  { code: "TM", name: "Turkmaniston", cities: [["ASB", "Ashxobod", "Ашхабад", "Ashgabat", 37.96, 58.33]] },
  { code: "AZ", name: "Ozarbayjon", cities: [["GYD", "Boku", "Баку", "Baku", 40.41, 49.87]] },
  { code: "GE", name: "Gruziya", cities: [["TBS", "Tbilisi", "Тбилиси", "Tbilisi", 41.72, 44.79], ["BUS", "Batumi", "Батуми", "Batumi", 41.64, 41.64], ["KUT", "Kutaisi", "Кутаиси", "Kutaisi", 42.27, 42.7]] },
  { code: "EG", name: "Misr", cities: [["CAI", "Qohira", "Каир", "Cairo", 30.04, 31.24], ["SSH", "Sharm-ash-Shayx", "Шарм-эш-Шейх", "Sharm El Sheikh", 27.92, 34.33], ["HRG", "Xurgada", "Хургада", "Hurghada", 27.26, 33.81]] },
  { code: "SA", name: "Saudiya Arabistoni", cities: [["JED", "Jidda", "Джидда", "Jeddah", 21.49, 39.19], ["MED", "Madina", "Медина", "Medina", 24.47, 39.61], ["RUH", "Ar-Riyod", "Эр-Рияд", "Riyadh", 24.71, 46.68]] },
  { code: "QA", name: "Qatar", cities: [["DOH", "Doha", "Доха", "Doha", 25.29, 51.53]] },
  { code: "FR", name: "Fransiya", cities: [["CDG", "Parij", "Париж", "Paris", 48.86, 2.35], ["NCE", "Nitstsa", "Ницца", "Nice", 43.7, 7.27], ["LYS", "Lion", "Лион", "Lyon", 45.76, 4.84]] },
  { code: "IT", name: "Italiya", cities: [["FCO", "Rim", "Рим", "Rome", 41.9, 12.5], ["MXP", "Milan", "Милан", "Milan", 45.46, 9.19], ["VCE", "Venetsiya", "Венеция", "Venice", 45.44, 12.32]] },
  { code: "ES", name: "Ispaniya", cities: [["MAD", "Madrid", "Мадрид", "Madrid", 40.42, -3.7], ["BCN", "Barselona", "Барселона", "Barcelona", 41.39, 2.17]] },
  { code: "GB", name: "Buyuk Britaniya", cities: [["LHR", "London", "Лондон", "London", 51.51, -0.13], ["MAN", "Manchester", "Манчестер", "Manchester", 53.48, -2.24], ["EDI", "Edinburg", "Эдинбург", "Edinburgh", 55.95, -3.19]] },
  { code: "DE", name: "Germaniya", cities: [["BER", "Berlin", "Берлин", "Berlin", 52.52, 13.4], ["FRA", "Frankfurt", "Франкфурт", "Frankfurt", 50.11, 8.68], ["MUC", "Myunxen", "Мюнхен", "Munich", 48.14, 11.58]] },
  { code: "CH", name: "Shveytsariya", cities: [["ZRH", "Syurix", "Цюрих", "Zurich", 47.37, 8.54], ["GVA", "Jeneva", "Женева", "Geneva", 46.2, 6.14]] },
  { code: "NL", name: "Niderlandiya", cities: [["AMS", "Amsterdam", "Амстердам", "Amsterdam", 52.37, 4.9]] },
  { code: "CZ", name: "Chexiya", cities: [["PRG", "Praga", "Прага", "Prague", 50.08, 14.44]] },
  { code: "AT", name: "Avstriya", cities: [["VIE", "Vena", "Вена", "Vienna", 48.21, 16.37]] },
  { code: "GR", name: "Gretsiya", cities: [["ATH", "Afina", "Афины", "Athens", 37.98, 23.73], ["JTR", "Santorini", "Санторини", "Santorini", 36.39, 25.46]] },
  { code: "TH", name: "Tailand", cities: [["BKK", "Bangkok", "Бангкок", "Bangkok", 13.76, 100.5], ["HKT", "Puket", "Пхукет", "Phuket", 7.88, 98.39]] },
  { code: "MY", name: "Malayziya", cities: [["KUL", "Kuala-Lumpur", "Куала-Лумпур", "Kuala Lumpur", 3.14, 101.69]] },
  { code: "ID", name: "Indoneziya", cities: [["DPS", "Bali", "Бали", "Bali", -8.65, 115.22], ["CGK", "Jakarta", "Джакарта", "Jakarta", -6.2, 106.85]] },
  { code: "MV", name: "Maldiv orollari", cities: [["MLE", "Male", "Мале", "Malé", 4.18, 73.51]] },
  { code: "LK", name: "Shri-Lanka", cities: [["CMB", "Kolombo", "Коломбо", "Colombo", 6.93, 79.86]] },
  { code: "IN", name: "Hindiston", cities: [["DEL", "Dehli", "Дели", "Delhi", 28.61, 77.21], ["BOM", "Mumbay", "Мумбаи", "Mumbai", 19.08, 72.88], ["GOI", "Goa", "Гоа", "Goa", 15.38, 73.83]] },
  { code: "CN", name: "Xitoy", cities: [
    ["PEK", "Pekin", "Пекин", "Beijing", 39.9, 116.4], ["PVG", "Shanxay", "Шанхай", "Shanghai", 31.23, 121.47], ["CAN", "Guanchjou", "Гуанчжоу", "Guangzhou", 23.13, 113.26], ["URC", "Urumchi", "Урумчи", "Urumqi", 43.83, 87.62],
  ]},
  { code: "JP", name: "Yaponiya", cities: [["HND", "Tokio", "Токио", "Tokyo", 35.68, 139.69], ["KIX", "Osaka", "Осака", "Osaka", 34.69, 135.5]] },
  { code: "KR", name: "Janubiy Koreya", cities: [["ICN", "Seul", "Сеул", "Seoul", 37.57, 126.98], ["PUS", "Pusan", "Пусан", "Busan", 35.18, 129.08]] },
  { code: "VN", name: "Vyetnam", cities: [["HAN", "Xanoy", "Ханой", "Hanoi", 21.03, 105.85], ["SGN", "Xoshimin", "Хошимин", "Ho Chi Minh City", 10.82, 106.63]] },
  { code: "SG", name: "Singapur", cities: [["SIN", "Singapur", "Сингапур", "Singapore", 1.35, 103.82]] },
  { code: "US", name: "AQSH", cities: [
    ["JFK", "Nyu-York", "Нью-Йорк", "New York", 40.71, -74.0], ["LAX", "Los-Anjeles", "Лос-Анджелес", "Los Angeles", 34.05, -118.24], ["MIA", "Mayami", "Майами", "Miami", 25.76, -80.19],
    ["ORD", "Chikago", "Чикаго", "Chicago", 41.88, -87.63], ["LAS", "Las-Vegas", "Лас-Вегас", "Las Vegas", 36.17, -115.14],
  ]},
  { code: "CA", name: "Kanada", cities: [["YYZ", "Toronto", "Торонто", "Toronto", 43.65, -79.38], ["YVR", "Vankuver", "Ванкувер", "Vancouver", 49.28, -123.12]] },
  { code: "MX", name: "Meksika", cities: [["CUN", "Kankun", "Канкун", "Cancún", 21.16, -86.85]] },
  { code: "BR", name: "Braziliya", cities: [["GIG", "Rio-de-Janeyro", "Рио-де-Жанейро", "Rio de Janeiro", -22.91, -43.17]] },
  { code: "MA", name: "Marokash", cities: [["RAK", "Marrakesh", "Марракеш", "Marrakesh", 31.63, -7.99]] },
  { code: "ZA", name: "Janubiy Afrika", cities: [["CPT", "Keyptaun", "Кейптаун", "Cape Town", -33.92, 18.42]] },
  { code: "AU", name: "Avstraliya", cities: [["SYD", "Sidney", "Сидней", "Sydney", -33.87, 151.21], ["MEL", "Melburn", "Мельбурн", "Melbourne", -37.81, 144.96]] },
];

const CITY_INDEX = new Map();
for (const c of COUNTRIES) {
  for (const [code, name, ru, en, lat, lon] of c.cities) {
    CITY_INDEX.set(code, { code, name, names: { uz: name, ru, en }, lat, lon, country: c.name, countryCode: c.code });
  }
}

function getCity(code) {
  return CITY_INDEX.get(String(code || "").toUpperCase()) || null;
}

function distanceKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function publicList() {
  return COUNTRIES.map((c) => ({
    code: c.code,
    name: c.name,
    cities: c.cities.map(([code, uz, ru, en]) => ({ code, uz, ru, en })),
  }));
}

module.exports = { COUNTRIES, getCity, distanceKm, publicList };
