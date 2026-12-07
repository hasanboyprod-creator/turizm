const { publicList } = require("../lib/geo");
const { send, methodGuard } = require("../lib/http");

module.exports = (req, res) => {
  if (!methodGuard(req, res, ["GET"])) return;
  res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify({ ok: true, countries: publicList() }));
};
