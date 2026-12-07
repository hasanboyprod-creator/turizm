// Ma'lumotlar bazasi (PostgreSQL)
// - Vercel'da: Neon Postgres (DATABASE_URL yoki POSTGRES_URL — Vercel > Storage > Neon ulanganda avtomatik qo'shiladi)
// - Lokal kompyuterda: o'rnatilgan PGlite (.data/ papkasida), hech narsa sozlash shart emas
// Baza ishlamasa ham sayt to'xtamaydi: arizalar baribir Telegramga yuboriladi.

const crypto = require("crypto");
const path = require("path");

const STATUSES = ["new", "in_progress", "confirmed", "paid", "done", "cancelled"];
const TYPES = ["booking", "tour", "contact", "subscribe", "callback"];
const CODE_PREFIX = { booking: "NV", tour: "TR", contact: "MS", subscribe: "SB", callback: "CB" };

let clientPromise = null;
let schemaPromise = null;

function connectionString() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
}

async function createClient() {
  const url = connectionString();
  if (url) {
    const { neon } = require("@neondatabase/serverless");
    const sql = neon(url);
    return { kind: "neon", query: (text, params = []) => sql.query(text, params) };
  }
  if (process.env.VERCEL) return null; // Vercel'da baza ulanmagan
  try {
    const { PGlite } = require("@electric-sql/pglite");
    const dir = process.env.PGLITE_DIR || path.join(__dirname, "..", ".data", "pglite");
    require("fs").mkdirSync(dir, { recursive: true });
    const db = new PGlite(dir);
    await db.waitReady;
    return { kind: "pglite", query: async (text, params = []) => (await db.query(text, params)).rows };
  } catch (err) {
    console.error("[db] Lokal baza ishga tushmadi:", err.message);
    return null;
  }
}

async function getClient() {
  if (!clientPromise) clientPromise = createClient().catch((e) => { console.error("[db]", e.message); return null; });
  const client = await clientPromise;
  if (!client) return null;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await client.query(`CREATE TABLE IF NOT EXISTS requests (
        id BIGSERIAL PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new',
        name TEXT,
        phone TEXT,
        email TEXT,
        route TEXT,
        total NUMERIC(12, 2),
        payment TEXT,
        lang TEXT,
        ip TEXT,
        details JSONB NOT NULL DEFAULT '{}'::jsonb,
        note TEXT,
        telegram_sent BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
      await client.query("CREATE INDEX IF NOT EXISTS requests_created_idx ON requests (created_at DESC)");
      await client.query("CREATE INDEX IF NOT EXISTS requests_type_status_idx ON requests (type, status)");
    })().catch((e) => { schemaPromise = null; throw e; });
  }
  await schemaPromise;
  return client;
}

function newCode(type) {
  return `${CODE_PREFIX[type] || "NV"}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

// Arizani saqlaydi. Xato bo'lsa null qaytaradi (sayt ishlashda davom etadi).
async function saveRequest(r) {
  try {
    const db = await getClient();
    if (!db) return null;
    const code = r.code || newCode(r.type);
    const rows = await db.query(
      `INSERT INTO requests (code, type, name, phone, email, route, total, payment, lang, ip, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)
       RETURNING id, code`,
      [code, r.type, r.name || null, r.phone || null, r.email || null, r.route || null,
        r.total ?? null, r.payment || null, r.lang || null, r.ip || null, JSON.stringify(r.details || {})]
    );
    return rows[0];
  } catch (err) {
    console.error("[db] Saqlashda xato:", err.message);
    return null;
  }
}

async function markTelegram(id, sent) {
  try {
    const db = await getClient();
    if (db && id) await db.query("UPDATE requests SET telegram_sent = $2 WHERE id = $1", [id, !!sent]);
  } catch (err) {
    console.error("[db]", err.message);
  }
}

async function listRequests({ type, status, q, limit = 50, offset = 0 } = {}) {
  const db = await getClient();
  if (!db) throw new Error("NO_DB");
  const where = [];
  const params = [];
  if (TYPES.includes(type)) { params.push(type); where.push(`type = $${params.length}`); }
  if (STATUSES.includes(status)) { params.push(status); where.push(`status = $${params.length}`); }
  if (q) {
    params.push(`%${String(q).slice(0, 80).replace(/[%_\\]/g, "\\$&")}%`);
    const p = `$${params.length}`;
    where.push(`(name ILIKE ${p} OR phone ILIKE ${p} OR email ILIKE ${p} OR code ILIKE ${p} OR route ILIKE ${p})`);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const lim = Math.min(500, Math.max(1, parseInt(limit, 10) || 50));
  const off = Math.max(0, parseInt(offset, 10) || 0);
  const rows = await db.query(
    `SELECT id, code, type, status, name, phone, email, route, total, payment, lang, details, note, telegram_sent, created_at, updated_at
     FROM requests ${w} ORDER BY created_at DESC, id DESC LIMIT ${lim} OFFSET ${off}`,
    params
  );
  const count = await db.query(`SELECT count(*)::int AS n FROM requests ${w}`, params);
  return { rows, total: count[0].n };
}

async function updateRequest(id, { status, note }) {
  const db = await getClient();
  if (!db) throw new Error("NO_DB");
  const sets = [];
  const params = [id];
  if (status !== undefined) {
    if (!STATUSES.includes(status)) throw new Error("BAD_STATUS");
    params.push(status); sets.push(`status = $${params.length}`);
  }
  if (note !== undefined) { params.push(String(note).slice(0, 2000)); sets.push(`note = $${params.length}`); }
  if (!sets.length) throw new Error("NOTHING");
  const rows = await db.query(`UPDATE requests SET ${sets.join(", ")}, updated_at = now() WHERE id = $1 RETURNING id, status, note, updated_at`, params);
  return rows[0] || null;
}

async function stats() {
  const db = await getClient();
  if (!db) throw new Error("NO_DB");
  const byType = await db.query("SELECT type, count(*)::int AS n FROM requests GROUP BY type");
  const byStatus = await db.query("SELECT status, count(*)::int AS n FROM requests GROUP BY status");
  const sums = await db.query(`SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE created_at > now() - interval '1 day')::int AS today,
      COALESCE(sum(total) FILTER (WHERE type = 'booking' AND status <> 'cancelled'), 0)::float AS booking_sum,
      COALESCE(sum(total) FILTER (WHERE status = 'paid' OR status = 'done'), 0)::float AS paid_sum
    FROM requests`);
  return {
    ...sums[0],
    byType: Object.fromEntries(byType.map((r) => [r.type, r.n])),
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.n])),
  };
}

async function dbInfo() {
  try {
    const db = await getClient();
    return db ? db.kind : null;
  } catch {
    return null;
  }
}

module.exports = { saveRequest, markTelegram, listRequests, updateRequest, stats, dbInfo, newCode, STATUSES, TYPES };
