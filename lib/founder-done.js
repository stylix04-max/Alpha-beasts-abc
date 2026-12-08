// Confirms a Founding AZooPal card save, makes it the customer's default card, and emails Mart + the parent (once).
const esc = s => String(s || "").replace(/[<>&"]/g, "");
async function mail(msg, idem){ const key = process.env.RESEND_API_KEY, from = process.env.RESEND_FROM; if (!key || !from) return;
  try { await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": idem }, body: JSON.stringify({ from, ...msg }) }); } catch (e) {} }
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const key = process.env.STRIPE_SECRET_KEY, sid = String((req.query && req.query.session_id) || "");
  if (!key || !/^cs_[A-Za-z0-9_]+$/.test(sid)) { res.statusCode = 400; return res.end('{"ok":false}'); }
  const H = { Authorization: "Bearer " + key };
  const s = await (await fetch("https://api.stripe.com/v1/checkout/sessions/" + sid + "?expand[]=setup_intent&expand[]=customer", { headers: H })).json();
  if (s.status !== "complete" || !s.setup_intent || !s.customer) return res.end('{"ok":false}');
  const pm = s.setup_intent.payment_method, cus = s.customer, child = esc((cus.metadata || {}).child), email = cus.email;
  if (pm) await fetch("https://api.stripe.com/v1/customers/" + cus.id, { method: "POST", headers: { ...H, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ "invoice_settings[default_payment_method]": pm }) });
  if (process.env.OWNER_EMAIL) await mail({ to: [process.env.OWNER_EMAIL], reply_to: email, subject: `⭐ New Founding AZooPal: ${child}`, html: `<p><b>New Founding AZooPal</b> (card saved, nothing charged)</p><p>Child: ${child}<br>Parent: ${esc(cus.name)} &lt;${esc(email)}&gt;</p><p>See them all in Stripe &gt; Customers.</p>` }, "fd-own-" + sid);
  if (email) await mail({ to: [email], subject: `⭐ ${child} is a Founding AZooPal!`, html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#fbf6ec;border-radius:16px;color:#222"><h1 style="margin:0 0 16px;font-size:28px">A<span style="color:#e2553f">Z</span>oomals</h1><p style="font-size:16px;line-height:1.5">Thank you! <b>${child}</b> is now a Founding AZooPal, and Queen Quilla has written their name in the royal book.</p><p style="font-size:16px;line-height:1.5">Nothing has been charged. We'll email you before the first AZooPal box is ready to post, with the price and the date, and you can cancel any time before then just by replying to this email.</p><p style="font-size:16px;line-height:1.5">Founders get a gold Founding AZooPal trading card in their first box. 👑</p></div>` }, "fd-cust-" + sid);
  res.end(JSON.stringify({ ok: true, child }));
};
