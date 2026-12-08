// Confirms an AZooPal box / stamp book / extra letter payment. Emails Mart the order (child's name + address)
// and the customer a thank-you. Idempotency keys stop repeat emails if the page is refreshed.
const esc = s => String(s || "").replace(/[<>&"]/g, "");
async function mail(msg, idem){
  const key = process.env.RESEND_API_KEY, from = process.env.RESEND_FROM;
  if (!key || !from) return;
  try { await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": idem }, body: JSON.stringify({ from, ...msg }) }); } catch (e) {}
}
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const key = process.env.STRIPE_SECRET_KEY, sid = String((req.query && req.query.session_id) || "");
  if (!key || !/^cs_[A-Za-z0-9_]+$/.test(sid)) { res.statusCode = 400; return res.end('{"paid":false}'); }
  const j = await (await fetch("https://api.stripe.com/v1/checkout/sessions/" + sid, { headers: { Authorization: "Bearer " + key } })).json();
  const paid = j.payment_status === "paid" || j.status === "complete";
  if (!paid) return res.end('{"paid":false}');
  const kind = (j.metadata || {}).kind || "box";
  const child = esc(((j.custom_fields || []).find(f => f.key === "child") || {}).text?.value || "");
  const WHAT = { box: "AZooPal Box subscription", stampbook: "Premium AZooPal Stamp Book", letter: "extra penpal letter" }[kind] || "order";
  const sh = (j.collected_information && j.collected_information.shipping_details) || j.shipping_details || {};
  const a = sh.address || {}, addr = [sh.name, a.line1, a.line2, a.city, a.state, a.postal_code].filter(Boolean).map(esc).join("<br>");
  const email = j.customer_details && j.customer_details.email, owner = process.env.OWNER_EMAIL;
  if (owner) await mail({ to: [owner], reply_to: email || undefined, subject: `🎉 New ${WHAT}${child ? ": " + child : ""}`,
    html: `<p><b>New ${WHAT}</b></p><p>Child: ${child || "-"}<br>Email: ${esc(email)}</p><p>Post to:<br>${addr || "-"}</p>` }, "box-own-" + sid);
  if (email) await mail({ to: [email], subject: `👑 Welcome to the AZooPals${child ? ", " + child : ""}!`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#fbf6ec;border-radius:16px;color:#222"><h1 style="margin:0 0 16px;font-size:28px">A<span style="color:#e2553f">Z</span>oomals</h1><p style="font-size:16px;line-height:1.5">Thank you! Your ${WHAT} is confirmed${child ? ` for <b>${child}</b>` : ""}.</p><p style="font-size:16px;line-height:1.5">${kind === "box" ? "Your first box is on its way from New Rainbow Land. Look out for the seagull!" : kind === "stampbook" ? "Your stamp book will be posted within 3 working days." : "Send your extra letter on the website, and look for the reply in your next box."}</p></div>` }, "box-cust-" + sid);
  res.end(JSON.stringify({ paid: true, kind, child }));
};
