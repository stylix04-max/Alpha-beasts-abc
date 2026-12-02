// Name print checkout: creates a Stripe Checkout session (£4.99). Needs STRIPE_SECRET_KEY in Vercel.
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "POST") { res.statusCode = 405; return res.end('{"error":"POST only"}'); }
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) { res.statusCode = 503; return res.end('{"error":"shop not open"}'); }
  const b = typeof req.body === "object" && req.body ? req.body : JSON.parse(req.body || "{}");
  const name = String(b.name || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 10);
  if (!name) { res.statusCode = 400; return res.end('{"error":"name needed"}'); }
  const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
  const p = new URLSearchParams({
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "gbp",
    "line_items[0][price_data][unit_amount]": String(process.env.NAME_PRINT_PENCE || 499),
    "line_items[0][price_data][product_data][name]": "AZoomals Name Print: " + name,
    "line_items[0][price_data][product_data][description]": "Printable A4 PDF, instant download",
    "metadata[name]": name,
    success_url: origin + "/name?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: origin + "/name"
  });
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body: p });
  const j = await r.json();
  if (!j.url) { res.statusCode = 502; return res.end(JSON.stringify({ error: (j.error && j.error.message) || "stripe error" })); }
  res.end(JSON.stringify({ url: j.url }));
};
