// School visit orders: Stripe Checkout with the child's name, class and school saved on the order.
const ITEMS = { book: ["AZoomals: Arrival Day (signed)", 899], print: ["Name print (A4)", 500], cards: ["Origimals card pack", 400], colour: ["Colouring book", 499], bundle: ["Bundle: book, name print and card pack", 1500] };
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "POST") { res.statusCode = 405; return res.end('{"error":"POST only"}'); }
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) { res.statusCode = 503; return res.end('{"error":"shop not open"}'); }
  const b = typeof req.body === "object" && req.body ? req.body : JSON.parse(req.body || "{}");
  const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
  const child = clean(b.child, 40), cls = clean(b.cls, 30), school = clean(b.school, 60);
  if (!child || !cls || !school) { res.statusCode = 400; return res.end('{"error":"details needed"}'); }
  const p = new URLSearchParams({ mode: "payment", "metadata[child]": child, "metadata[class]": cls, "metadata[school]": school, "metadata[azoopal]": b.pal ? "yes" : "no", "payment_intent_data[description]": `${school} · ${cls} · ${child}` });
  let i = 0;
  for (const [k, [name, pence]] of Object.entries(ITEMS)) {
    const n = Math.max(0, Math.min(9, parseInt((b.q || {})[k]) || 0));
    if (!n) continue;
    p.set(`line_items[${i}][quantity]`, String(n));
    p.set(`line_items[${i}][price_data][currency]`, "gbp");
    p.set(`line_items[${i}][price_data][unit_amount]`, String(pence));
    p.set(`line_items[${i}][price_data][product_data][name]`, name);
    i++;
  }
  if (!i) { res.statusCode = 400; return res.end('{"error":"nothing ordered"}'); }
  const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
  p.set("success_url", origin + "/school?paid=1");
  p.set("cancel_url", origin + "/school");
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body: p });
  const j = await r.json();
  if (!j.url) { res.statusCode = 502; return res.end(JSON.stringify({ error: (j.error && j.error.message) || "stripe error" })); }
  res.end(JSON.stringify({ url: j.url }));
};
