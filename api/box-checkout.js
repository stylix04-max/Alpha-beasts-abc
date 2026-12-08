// AZooPal box checkout (Stripe). Hidden until launch: set BOX_OPEN=1 in Vercel to switch on.
// Prices live here, so changing one is a one-line edit.
const ITEMS = {
  box:       { pence: 1299, name: "AZooPal Box (monthly)", desc: "Monthly AZooPal box with 4 personalised AZooMail letters, trading cards, stickers, poster, puzzles and a monthly surprise. Cancel any time.", sub: true, ship: true },
  stampbook: { pence: 999,  name: "Premium AZooPal Stamp Book", desc: "Hard-backed stamp book with a page for every AZoomal, A to Z.", ship: true },
  letter:    { pence: 199,  name: "Extra AZooPal penpal letter", desc: "One extra letter to an AZoomal, with the reply in your next box." }
};
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "POST") { res.statusCode = 405; return res.end('{"error":"POST only"}'); }
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || process.env.BOX_OPEN !== "1") { res.statusCode = 503; return res.end('{"error":"The AZooPal box opens with Book 1. Join the list to hear first!"}'); }
  const b = typeof req.body === "object" && req.body ? req.body : JSON.parse(req.body || "{}");
  const kind = ITEMS[b.kind] ? b.kind : "box", it = ITEMS[kind];
  const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
  const p = new URLSearchParams({
    mode: it.sub ? "subscription" : "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "gbp",
    "line_items[0][price_data][unit_amount]": String(it.pence),
    "line_items[0][price_data][product_data][name]": it.name,
    "line_items[0][price_data][product_data][description]": it.desc,
    "metadata[kind]": kind,
    "custom_fields[0][key]": "child", "custom_fields[0][type]": "text",
    "custom_fields[0][label][type]": "custom", "custom_fields[0][label][custom]": "Child's first name (for their letters)",
    "custom_fields[0][text][maximum_length]": "30",
    success_url: origin + "/?box_session={CHECKOUT_SESSION_ID}#azoomail",
    cancel_url: origin + "/#azoomail"
  });
  if (it.sub) { p.set("line_items[0][price_data][recurring][interval]", "month"); p.set("subscription_data[metadata][kind]", kind); }
  if (it.ship) p.set("shipping_address_collection[allowed_countries][0]", "GB");
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body: p });
  const j = await r.json();
  if (!j.url) { res.statusCode = 502; return res.end(JSON.stringify({ error: (j.error && j.error.message) || "stripe error" })); }
  res.end(JSON.stringify({ url: j.url }));
};
