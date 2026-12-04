// AZoomals shop checkout (Stripe). Products:
//   pdf   £4.99  name print download          post  £11.99 name print printed & posted (UK)
//   card  £2.99  personalised birthday card    voice £3.99  personalised voice message from an AZoomal
const PRODUCTS = {
  pdf:   [499,  "AZoomals Name Print", "3-page PDF: name print, colouring-in version and fact cards"],
  post:  [1199, "AZoomals Name Print, printed & posted", "Glossy A4 print posted in a hard-backed envelope (UK), plus the 3-page PDF"],
  card:  [299,  "AZoomals Birthday Card", "Personalised printable birthday card (PDF)"],
  voice: [399,  "AZoomals Voice Message", "A personalised voice message from an AZoomal (MP3)"]
};
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "POST") { res.statusCode = 405; return res.end('{"error":"POST only"}'); }
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) { res.statusCode = 503; return res.end('{"error":"shop not open"}'); }
  const b = typeof req.body === "object" && req.body ? req.body : JSON.parse(req.body || "{}");
  const kind = PRODUCTS[b.kind] ? b.kind : "pdf";
  const letters = kind === "pdf" || kind === "post";
  const name = letters ? String(b.name || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 10)
                       : String(b.name || "").replace(/[^A-Za-z' -]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
  if (!name) { res.statusCode = 400; return res.end('{"error":"name needed"}'); }
  const age = Math.max(0, Math.min(12, parseInt(b.age) || 0));
  const ch = /^[A-MO-Z]$/.test(String(b.ch || "")) ? String(b.ch) : "Q";
  const occ = ["birthday", "welldone", "goodnight", "christmas"].includes(b.occ) ? b.occ : "birthday";
  const [pence, title, desc] = PRODUCTS[kind];
  const page = kind === "card" ? "/card" : kind === "voice" ? "/voice" : "/name";
  const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
  const p = new URLSearchParams({
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "gbp",
    "line_items[0][price_data][unit_amount]": String(pence),
    "line_items[0][price_data][product_data][name]": title + ": " + name,
    "line_items[0][price_data][product_data][description]": desc,
    "metadata[name]": name, "metadata[kind]": kind, "metadata[age]": String(age), "metadata[ch]": ch, "metadata[occ]": occ,
    success_url: origin + page + "?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: origin + page
  });
  if (kind === "post") p.set("shipping_address_collection[allowed_countries][0]", "GB");
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body: p });
  const j = await r.json();
  if (!j.url) { res.statusCode = 502; return res.end(JSON.stringify({ error: (j.error && j.error.message) || "stripe error" })); }
  res.end(JSON.stringify({ url: j.url }));
};
