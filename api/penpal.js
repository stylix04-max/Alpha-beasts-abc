// AZooPal penpal letters and monthly art challenge entries. Nothing is stored: the photo is emailed straight to OWNER_EMAIL
// (via Resend) with the parent's email as reply-to, so children's letters and drawings never sit on a public URL.
module.exports = async (req, res) => {
  if (req.method !== "POST") { res.statusCode = 405; return res.end("POST only"); }
  const b = typeof req.body === "object" && req.body ? req.body : JSON.parse(String(req.body || "{}"));
  const bad = m => { res.statusCode = 400; res.end(m); };
  if (b["bot-field"]) return ok(res);
  const s = (v, n) => String(v || "").trim().slice(0, n).replace(/[<>&"]/g, "");
  const kind = b.kind === "art" ? "art" : "letter", email = s(b.email, 200), name = s(b.name, 80), child = s(b.child, 40), age = s(b.age, 3), to = s(b.to, 40), note = s(b.note, 600);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad("Please enter a valid email address.");
  if (!child) return bad("Please add your child's first name.");
  if (b.consent !== true) return bad("Please tick the box to say you're happy for us to have this.");
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo || ""));
  if (!m) return bad("Please add a photo of the letter or drawing.");
  if (m[2].length > 4.2e6) return bad("That photo is too big. Please try a smaller one.");
  const key = process.env.RESEND_API_KEY, from = process.env.RESEND_FROM, owner = process.env.OWNER_EMAIL;
  if (!key || !from || !owner) { res.statusCode = 503; return res.end("Sorry, this isn't switched on yet."); }
  const what = kind === "art" ? "🎨 Art challenge entry" : "✉️ Penpal letter" + (to ? " to " + to : "");
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: owner, reply_to: email, subject: `${what}: ${child}${age ? ", " + age : ""}`,
      html: `<p><b>${what}</b></p><p>Child: ${child}${age ? " (age " + age + ")" : ""}<br>Parent: ${name} &lt;${email}&gt;<br>Note: ${note || "-"}</p><p>Parent ticked consent. Delete this email once the reply or judging is done.</p>`,
      attachments: [{ filename: `${kind}-${child.replace(/\W+/g, "") || "child"}.${m[1] === "jpeg" ? "jpg" : m[1]}`, content: m[2] }] }) });
  if (!r.ok) { res.statusCode = 502; return res.end("Sorry, that didn't send. Please try again."); }
  return ok(res);
};
function ok(res){ res.setHeader("Content-Type", "application/json"); res.end('{"ok":true}'); }
