// One function for all AZooPal box payments (Vercel Hobby allows max 12 functions).
// /api/azoopal?a=box-checkout | box-paid | founder | founder-done
const H = { "box-checkout": require("../lib/box-checkout.js"), "box-paid": require("../lib/box-paid.js"), "founder": require("../lib/founder.js"), "founder-done": require("../lib/founder-done.js") };
module.exports = (req, res) => {
  const h = H[String((req.query && req.query.a) || "")];
  if (!h) { res.statusCode = 404; return res.end('{"error":"unknown action"}'); }
  return h(req, res);
};
