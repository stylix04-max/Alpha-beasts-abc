// Confirms a name print payment, returns the name to unlock the download, and emails the customer a re-download link
// (plus, for posted orders, emails Mart the address). Emails go through Resend; idempotency keys stop repeats on refresh.
const esc = s => String(s || "").replace(/[<>&"]/g, "");
async function mail(msg, idem){
  const key = process.env.RESEND_API_KEY, from = process.env.RESEND_FROM;
  if (!key || !from) return;
  if (process.env.RESEND_REPLY_TO) msg.reply_to = process.env.RESEND_REPLY_TO;
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": idem }, body: JSON.stringify({ from, ...msg }) });
    if (!r.ok) console.error("Order email failed:", r.status, await r.text());
  } catch (e) { console.error("Order email error:", e); }
}
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const key = process.env.STRIPE_SECRET_KEY;
  const sid = String((req.query && req.query.session_id) || "");
  if (!key || !/^cs_[A-Za-z0-9_]+$/.test(sid)) { res.statusCode = 400; return res.end('{"paid":false}'); }
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions/" + sid, { headers: { Authorization: "Bearer " + key } });
  const j = await r.json();
  const paid = j.payment_status === "paid";
  const md = j.metadata || {}, name = paid ? md.name || "" : "", kind = md.kind || "pdf";
  const WHAT = { pdf: "name print", post: "name print", card: "birthday card", voice: "voice message" }[kind] || "name print";
  const PAGE = { card: "/card", voice: "/voice" }[kind] || "/name";
  if (paid) {
    const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
    const link = origin + PAGE + "?session_id=" + sid;
    const email = j.customer_details && j.customer_details.email;
    const posted = kind === "post" ? `<p style="font-size:16px">📮 Your printed copy will be posted within 3 working days.</p>` : "";
    if (email) await mail({ to: [email], subject: `👑 ${name}'s AZoomals ${WHAT}`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#fbf6ec;border-radius:16px;color:#222"><h1 style="margin:0 0 16px;font-size:28px">A<span style="color:#e2553f">Z</span>oomals</h1><p style="font-size:16px;line-height:1.5">Thank you, AZooPal! <b>${esc(name)}</b>'s ${WHAT} is ready.</p>${posted}<p style="text-align:center;margin:26px 0"><a href="${link}" style="background:#2db59b;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Open ${esc(name)}'s ${WHAT}</a></p><p style="font-size:13px;color:#8a7f6a">Keep this email: the button works any time you need another copy.</p></div>`,
      text: `Thank you, AZooPal! ${name}'s ${WHAT} is ready.\n${kind === "post" ? "Your printed copy will be posted within 3 working days.\n" : ""}\nDownload it any time: ${link}` }, "np-" + sid);
    if (kind === "post") {
      const sh = j.shipping_details || (j.collected_information && j.collected_information.shipping_details) || {};
      const a = sh.address || {};
      const addr = [sh.name, a.line1, a.line2, a.city, a.state, a.postal_code].filter(Boolean).map(esc).join("<br>");
      const to = process.env.ORDER_EMAIL || process.env.RESEND_REPLY_TO;
      if (to) await mail({ to: [to], subject: `📮 Post a name print: ${name}`,
        html: `<div style="font-family:Arial,sans-serif;font-size:16px"><p><b>New printed name print to post.</b></p><p>Name: <b>${esc(name)}</b></p><p>Post to:<br>${addr}</p><p><a href="${link}">Open the print to download and print it</a></p></div>`,
        text: `New printed name print to post.\nName: ${name}\nPost to: ${addr.replace(/<br>/g, ", ")}\nPrint: ${link}` }, "np-post-" + sid);
    }
  }
  res.end(JSON.stringify({ paid, name, kind, age: +md.age || 0, ch: md.ch || "Q", occ: md.occ || "birthday" }));
};
