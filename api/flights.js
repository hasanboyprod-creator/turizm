const { validateSearch, searchFlights } = require("../lib/flights");
const { send, getQuery, methodGuard } = require("../lib/http");

module.exports = (req, res) => {
  if (!methodGuard(req, res, ["GET"])) return;
  const v = validateSearch(getQuery(req));
  if (!v.ok) return send(res, 400, { ok: false, error: v.errors[0], errors: v.errors });
  const result = searchFlights(v.params);
  send(res, 200, { ok: true, ...result });
};
