// Founding AZooPals: saves a parent's card with Stripe (Checkout "setup" mode). NOTHING is charged now.
// Each founder becomes a Stripe Customer tagged founder=1, so the list lives in Stripe > Customers.
// At launch their saved card can start the AZooPal box subscription.
const S = (path, key, body, method = "POST") => fetch("https://api.stripe.com/v1/" + path, { method, headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body: body ? new URLSearchParams(body) : undefined }).then(r => r.json());
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "POST") { res.statusCode = 405; return res.end('{"error":"POST only"}'); }
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) { res.statusCode = 503; return res.end('{"error":"Not open yet"}'); }
  const b = typeof req.body === "object" && req.body ? req.body : JSON.parse(req.body || "{}");
  if (b["bot-field"]) return res.end('{"error":"ok"}');
  const email = String(b.email || "").trim().slice(0, 200), child = String(b.child || "").replace(/[^A-Za-z' -]/g, "").trim().slice(0, 30), name = String(b.name || "").replace(/[<>]/g, "").trim().slice(0, 80);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { res.statusCode = 400; return res.end('{"error":"Please enter a valid email address."}'); }
  if (!child) { res.statusCode = 400; return res.end('{"error":"Please add your child\'s first name."}'); }
  const cus = await S("customers", key, { email, name, "metadata[founder]": "1", "metadata[child]": child, description: "Founding AZooPal: " + child });
  if (!cus.id) { res.statusCode = 502; return res.end(JSON.stringify({ error: (cus.error && cus.error.message) || "stripe error" })); }
  const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
  const s = await S("checkout/sessions", key, { mode: "setup", currency: "gbp", "payment_method_types[0]": "card", customer: cus.id,
    "metadata[child]": child, "custom_text[submit][message]": "Nothing is charged today. Your card is only charged when your first AZooPal box is ready to post, and we'll email you first.",
    success_url: origin + "/?founder={CHECKOUT_SESSION_ID}#founders", cancel_url: origin + "/#founders" });
  if (!s.url) { res.statusCode = 502; return res.end(JSON.stringify({ error: (s.error && s.error.message) || "stripe error" })); }
  res.end(JSON.stringify({ url: s.url }));
};
