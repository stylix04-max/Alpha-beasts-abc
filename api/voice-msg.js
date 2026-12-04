// Personalised AZoomal voice message: records once after payment, saves to Blob, then always serves the saved copy.
let blob = null; try { blob = require("@vercel/blob"); } catch (e) { blob = null; }
const WHO = {A:"Apex",B:"Bonnie",C:"Clyde",D:"Dusky",E:"Easy E",F:"Frisk",G:"Gotti",H:"Hendrix",I:"Indy",J:"Juice",K:"Kingston",L:"Lucky",M:"Magic Monkey",O:"Otto",P:"Percy",Q:"Queen Quilla",R:"Referee Rhino",S:"Security Shark",T:"Twinkle Toes",U:"Umbrellabird",V:"Vance",W:"Wilber",X:"Xander",Y:"Yareli",Z:"Zachary"};
const BYE = {A:"Chin up, tail up, never give up!",B:"Keep shining, sugar!",C:"Stay speedy, kid!",D:"You're a real diamond!",E:"Relax and have a ball, kiddo!",F:"I knew you'd be brilliant. I always know.",G:"I can see you from all the way up here, and you're amazing!",H:"Yee-haw!",I:"Don't panic... you're doing great!",J:"Yip-yip-AWOOOOO!",K:"Keep bouncing, champ!",L:"And that's not luck, babe. That's all you.",M:"Abracadabra, alakazoo... a magic wish, just for you!",O:"I checked the rule book. You're officially wonderful!",P:"Let's go, let's go, let's go-o-o!",Q:"Royal hugs from your Queen!",R:"And remember, I'm always right... and I say you're brilliant!",S:"Rules are rules, and today's rule is: have fun!",T:"Big, quiet hugs... ROAR! Oops, sorry.",U:"Don't worry, I've got you covered!",V:"Sssimply ssssuper!",W:"You can't see me... but I can see you're brilliant!",X:"I see everything... and I see a superstar!",Y:"And I'm the boss, so that's official!",Z:"Right, everyone, listen up: you're brilliant!"};
const ORD = n => ["","first","second","third","fourth","fifth","sixth","seventh","eighth","ninth","tenth","eleventh","twelfth"][n] || "";
function script(name, ch, occ, age){
  const hi = `Hello ${name}! It's ${WHO[ch]}, from New Rainbow Land.`;
  const mid = {
    birthday: `I heard it's your ${age ? ORD(age) + " " : ""}birthday today. Happy birthday! The whole of New Rainbow Land is cheering for you.`,
    welldone: "I heard you've been working really, really hard, and I'm so proud of you. Well done, superstar!",
    goodnight: "It's nearly bedtime, so snuggle up nice and cosy. All the AZoomals are going to sleep too. Sweet dreams!",
    christmas: "Merry Christmas! I hope Santa brings you everything on your list. Have a magical day!"
  }[occ];
  return `${hi} ${mid} ${BYE[ch]}`;
}
module.exports = async (req, res) => {
  const sid = String((req.query && req.query.session_id) || "");
  const skey = process.env.STRIPE_SECRET_KEY;
  if (!skey || !/^cs_[A-Za-z0-9_]+$/.test(sid)) return res.status(400).json({ error: "bad session" });
  const store = !!(blob && process.env.BLOB_READ_WRITE_TOKEN), file = "voicemsg/" + sid + ".mp3";
  if (store) { try { const f = await blob.head(file); return res.redirect(302, f.url); } catch (e) {} }
  const s = await (await fetch("https://api.stripe.com/v1/checkout/sessions/" + sid, { headers: { Authorization: "Bearer " + skey } })).json();
  const md = s.metadata || {};
  if (s.payment_status !== "paid" || md.kind !== "voice") return res.status(402).json({ error: "not paid" });
  const ch = WHO[md.ch] ? md.ch : "Q";
  const voice = process.env["ELEVEN_VOICE_" + ch] || process.env.ELEVEN_VOICE_ID, key = process.env.ELEVENLABS_API_KEY;
  const text = script(md.name, ch, md.occ, +md.age || 0);
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, { method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: process.env.ELEVEN_MODEL || "eleven_multilingual_v2", voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.35, use_speaker_boost: true } }) });
  if (!r.ok) { console.error("Voice message failed", r.status, await r.text().catch(() => "")); return res.status(502).json({ error: "recording failed" }); }
  const body = Buffer.from(await r.arrayBuffer());
  if (store) { try { const put = await blob.put(file, body, { access: "public", contentType: "audio/mpeg", addRandomSuffix: false, allowOverwrite: true }); return res.redirect(302, put.url); } catch (e) { console.error("Blob save failed", e && e.message); } }
  res.setHeader("Content-Type", "audio/mpeg"); res.status(200).send(body);
};
module.exports.script = script;
