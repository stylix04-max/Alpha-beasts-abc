// Confirms a name print payment and returns the name to unlock the download.
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const key = process.env.STRIPE_SECRET_KEY;
  const sid = String((req.query && req.query.session_id) || "");
  if (!key || !/^cs_[A-Za-z0-9_]+$/.test(sid)) { res.statusCode = 400; return res.end('{"paid":false}'); }
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions/" + sid, { headers: { Authorization: "Bearer " + key } });
  const j = await r.json();
  const paid = j.payment_status === "paid";
  res.end(JSON.stringify({ paid, name: paid ? (j.metadata && j.metadata.name) || "" : "" }));
};
