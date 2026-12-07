// Lokal ishga tushirish uchun server: `npm run dev` → http://localhost:3000
// Vercel'da bu fayl ishlatilmaydi — u yerda /api papkasi serverless funksiyalar sifatida ishlaydi.
const http = require("http");
const fs = require("fs");
const path = require("path");

// .env faylni yuklash
const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const PUBLIC = path.join(__dirname, "public");
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".txt": "text/plain",
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    const name = url.pathname.slice(5).replace(/[^a-z0-9-]/gi, "");
    const file = path.join(__dirname, "api", name + ".js");
    if (!fs.existsSync(file)) { res.statusCode = 404; return res.end('{"ok":false}'); }
    try { return await require(file)(req, res); }
    catch (err) { console.error(err); res.statusCode = 500; return res.end('{"ok":false}'); }
  }
  let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  if (p.endsWith("/")) p += "index.html";
  let file = path.join(PUBLIC, p);
  if (!file.startsWith(PUBLIC)) { res.statusCode = 403; return res.end(); }
  if ((!fs.existsSync(file) || fs.statSync(file).isDirectory()) && fs.existsSync(file + ".html")) file += ".html";
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC, "404.html");
  res.statusCode = file.endsWith("404.html") && !p.endsWith("404.html") ? 404 : 200;
  res.setHeader("Content-Type", MIME[path.extname(file)] || "application/octet-stream");
  fs.createReadStream(file).pipe(res);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`NvTour → http://localhost:${PORT}`));
