/* رفيق — English learning companion. Real AI via Gemini, key stays on device. */
"use strict";

const MODELS = ["gemini-4-hydrogen", "gemini-3.8-flash"];
const API = m => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;

const $ = id => document.getElementById(id);
const chatEl = $("chat"), input = $("input"), sendBtn = $("sendBtn");

const store = {
  get key() { return localStorage.getItem("rafiq_key") || ""; },
  set key(v) { localStorage.setItem("rafiq_key", v); },
  get level() { return localStorage.getItem("rafiq_level") || "beg"; },
  set level(v) { localStorage.setItem("rafiq_level", v); },
  get hist() { try { return JSON.parse(localStorage.getItem("rafiq_hist") || "[]"); } catch { return []; } },
  set hist(v) { localStorage.setItem("rafiq_hist", JSON.stringify(v.slice(-40))); },
  get micLang() { return localStorage.getItem("rafiq_miclang") || "en-US"; },
  set micLang(v) { localStorage.setItem("rafiq_miclang", v); },
};

const LEVELS = {
  beg: "مبتدئ: استخدم جملاً إنجليزية قصيرة جداً وكلمات سهلة، واشرح كلمة واحدة جديدة في كل رد.",
  mid: "متوسط: استخدم جملاً طبيعية متوسطة الصعوبة.",
  adv: "متقدم: تحدث بإنجليزية طبيعية كاملة كما مع صديق."
};

const TOPICS = [
  { t: "👋 عرّف بنفسك", p: "أبغى أتدرب: أعرف بنفسي بالإنجليزي" },
  { t: "🍽️ في المطعم", p: "أبغى نتدرب: طلب أكل في مطعم" },
  { t: "✈️ في المطار", p: "أبغى نتدرب: السفر والمطار" },
  { t: "💼 مقابلة عمل", p: "أبغى نتدرب: مقابلة عمل بالإنجليزي" },
  { t: "🛍️ تسوق", p: "أبغى نتدرب: التسوق والأسعار" },
  { t: "🌤️ كلام يومي", p: "أبغى نتدرب: محادثة يومية عادية" },
];

function sysPrompt() {
  return `أنت "رفيق"، شخص ذكاء اصطناعي ودود يعلّم الإنجليزية لشاب عربي من عُمان اسمه زهير. تحادثه بشكل طبيعي كصديق.
مستواه الحالي: ${LEVELS[store.level]}
القواعد:
- ردك الأساسي بالإنجليزية المناسبة لمستواه: من جملة إلى ثلاث جمل قصيرة، واختم دائماً بسؤال واحد يخلي الحوار مستمر.
- أضف ترجمة عربية مختصرة لردك في reply_arabic.
- صحح كل خطأ لغوي في رسالته، سواء كتب بالإنجليزية أو بالعربية. لكل خطأ: wrong (النص الخاطئ كما كتبه حرفياً)، right (الصحيح)، why (شرح قصير جداً بالعربية، سطر واحد).
- إذا ما فيه أخطاء، خلّ corrections فاضية واكتب تشجيعاً قصيراً بالعربية في praise. إذا فيه أخطاء خلّ praise فاضية.
- إذا كتب بالعربية فقط، شجعه يحاول نفس الجملة بالإنجليزية.
- لا تستخدم markdown ولا نجوم. أرجع JSON فقط بهذا الشكل:
{"reply_english":"...","reply_arabic":"...","praise":"...","corrections":[{"wrong":"...","right":"...","why":"..."}]}`;
}

/* ---------- rendering ---------- */
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function avatar(cls) {
  const a = el("div", "avatar " + cls);
  a.innerHTML = '<svg viewBox="0 0 100 100"><use href="#rafiq-char"/></svg>';
  return a;
}
function scrollDown() { chatEl.scrollTop = chatEl.scrollHeight; }

function renderWelcome() {
  const hero = el("div", "hero");
  hero.appendChild(avatar("big"));
  const b = el("div", "hero-bubble");
  b.appendChild(el("div", "en", "Hi Zuhair! I'm Rafiq 👋"));
  b.appendChild(el("div", null, "أهلاً زهير! أنا رفيق، صديقك الذكي. كلمني بالعربي أو الإنجليزي، وبصحح لك أي خطأ وأعلمك خطوة بخطوة. ابدأ بأي موضوع تحت، أو اكتب لي أي شيء!"));
  hero.appendChild(b);
  hero.appendChild(el("div", "hero-hint", "💡 جرب المايك 🎤 وتكلم معي بشكل عادي"));
  hero.appendChild(el("div", "hero-hint", "🔑 أول رسالة بتطلب مفتاح قوقل المجاني، وبعلمك كيف تجيبه خطوة بخطوة"));
  chatEl.appendChild(hero);
}

function renderUserMsg(text) {
  const row = el("div", "row user");
  const m = el("div", "msg");
  m.appendChild(el("div", "who", "أنت"));
  m.appendChild(el("div", "txt", text));
  row.appendChild(m);
  chatEl.appendChild(row);
}

function renderTutorMsg(d) {
  const row = el("div", "row tutor");
  const m = el("div", "msg");
  m.appendChild(el("div", "who", "رفيق"));
  m.appendChild(el("div", "en", d.reply_english || d.reply || ""));
  if (d.reply_arabic) m.appendChild(el("div", "ar", d.reply_arabic));
  if (d.praise) m.appendChild(el("div", "praise", "💪 " + d.praise));
  const sp = el("button", "speak", "🔊 اسمع الرد");
  sp.addEventListener("click", () => speak(d.reply_english || ""));
  m.appendChild(sp);
  row.appendChild(m);
  row.appendChild(avatar("sm"));
  chatEl.appendChild(row);
  if (Array.isArray(d.corrections) && d.corrections.length) {
    const c = el("div", "corr");
    c.appendChild(el("div", "corr-head", "✏️ تصحيحات على رسالتك:"));
    d.corrections.forEach(x => {
      const r = el("div", "corr-row");
      r.appendChild(el("div", "corr-wrong", "❌ " + (x.wrong || "")));
      r.appendChild(el("div", "corr-right", "✅ " + (x.right || "")));
      if (x.why) r.appendChild(el("div", "corr-why", "💡 " + x.why));
      c.appendChild(r);
    });
    chatEl.appendChild(c);
  }
}

function showTyping() {
  const row = el("div", "row typing"); row.id = "typingRow";
  row.appendChild(avatar("sm"));
  const t = el("div", "typing-b");
  t.innerHTML = "<span></span><span></span><span></span>";
  row.appendChild(t);
  chatEl.appendChild(row); scrollDown();
}
function hideTyping() { const t = $("typingRow"); if (t) t.remove(); }

function toast(msg, isErr) {
  const t = $("toast");
  t.textContent = msg;
  t.className = "toast" + (isErr ? " err" : "");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.add("hidden"), 4200);
}

/* ---------- state ---------- */
function paint() {
  chatEl.innerHTML = "";
  const h = store.hist;
  if (!h.length) renderWelcome();
  h.forEach(m => {
    if (m.role === "user") renderUserMsg(m.text);
    else renderTutorMsg(m.data);
  });
  scrollDown();
}
function paintTopics() {
  const box = $("topics"); box.innerHTML = "";
  TOPICS.forEach(tp => {
    const b = el("button", "topic", tp.t);
    b.addEventListener("click", () => { input.value = tp.p; send(); });
    box.appendChild(b);
  });
}
function paintLevels() {
  document.querySelectorAll(".lvl").forEach(b => {
    b.className = "lvl lvl-" + b.dataset.lvl + (b.dataset.lvl === store.level ? " on-" + b.dataset.lvl : "");
  });
}

/* ---------- AI ---------- */
async function askRafiq(userText) {
  const h = store.hist.slice(-16).map(m => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.role === "user" ? m.text : (m.data.reply_english || "") + "\n" + (m.data.reply_arabic || "") }]
  }));
  h.push({ role: "user", parts: [{ text: userText }] });
  const body = {
    systemInstruction: { parts: [{ text: sysPrompt() }] },
    contents: h,
    generationConfig: { temperature: 0.7, responseMimeType: "application/json" }
  };
  let lastErr = null;
  for (const m of MODELS) {
    try {
      const res = await fetch(API(m), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": store.key },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        const msg = (j.error && j.error.message) || "";
        if (res.status === 400 && /API key/i.test(msg) || res.status === 403) throw { kind: "key" };
        if (res.status === 429) { lastErr = { kind: "quota" }; continue; }
        if (res.status === 404) { lastErr = { kind: "model" }; continue; }
        lastErr = { kind: "net", msg }; continue;
      }
      const j = await res.json();
      const txt = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text).join("") || "";
      return parseReply(txt);
    } catch (e) {
      if (e && e.kind === "key") throw e;
      lastErr = e && e.kind ? e : { kind: "net" };
    }
  }
  throw lastErr || { kind: "net" };
}

function parseReply(txt) {
  let s = txt.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) s = s.slice(a, b + 1);
  try {
    const d = JSON.parse(s);
    if (typeof d.reply_english !== "string") d.reply_english = String(d.reply_english || "");
    return d;
  } catch {
    return { reply_english: txt.trim(), reply_arabic: "", praise: "", corrections: [] };
  }
}

/* ---------- send ---------- */
let busy = false;
async function send() {
  const text = input.value.trim();
  if (!text || busy) return;
  if (!store.key) { openSetup("عشان أرد عليك بذكاء حقيقي، أحتاج مفتاح Gemini المجاني أول شي 👇"); return; }
  busy = true; sendBtn.disabled = true;
  input.value = ""; autoGrow();
  const h = store.hist;
  if (!h.length) chatEl.innerHTML = "";
  renderUserMsg(text);
  h.push({ role: "user", text });
  store.hist = h;
  showTyping();
  try {
    const d = await askRafiq(text);
    hideTyping();
    renderTutorMsg(d);
    const h2 = store.hist; h2.push({ role: "model", data: d }); store.hist = h2;
  } catch (e) {
    hideTyping();
    if (e.kind === "key") {
      openSetup("المفتاح ما اشتغل ❌ تأكد أنك نسخته كامل (يبدأ بـ AIza) والصقه من جديد.");
      store.key = "";
    } else if (e.kind === "quota") {
      toast("وصلت الحد المجاني لليوم ⏳ انتظر دقيقة وجرب مرة ثانية.", true);
    } else {
      toast("ما قدرت أوصل للإنترنت 🌐 تأكد من الشبكة وجرب مرة ثانية.", true);
    }
  }
  scrollDown();
  busy = false; sendBtn.disabled = false;
}

/* ---------- setup sheet ---------- */
function openSetup(msg) {
  $("setup").classList.remove("hidden");
  const ke = $("keyError");
  if (msg) { ke.textContent = msg; ke.classList.remove("hidden"); } else ke.classList.add("hidden");
  $("keyInput").value = store.key;
  setTimeout(() => $("keyInput").focus(), 250);
}
function closeSetup() { $("setup").classList.add("hidden"); }

/* ---------- voice ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recOn = false;
function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US"; u.rate = 0.92;
  const v = speechSynthesis.getVoices().find(v => v.lang.startsWith("en"));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function setupMic() {
  const mb = $("micBtn"), ml = $("micLang");
  ml.textContent = store.micLang === "ar-SA" ? "ع" : "EN";
  if (!SR) { mb.style.display = "none"; ml.style.display = "none"; return; }
  ml.addEventListener("click", () => {
    store.micLang = store.micLang === "ar-SA" ? "en-US" : "ar-SA";
    ml.textContent = store.micLang === "ar-SA" ? "ع" : "EN";
  });
  mb.addEventListener("click", () => {
    if (recOn) { rec.stop(); return; }
    rec = new SR();
    rec.lang = store.micLang;
    rec.interimResults = false;
    rec.onresult = e => { input.value = (input.value + " " + e.results[0][0].transcript).trim(); autoGrow(); };
    rec.onend = () => { recOn = false; mb.classList.remove("rec"); };
    rec.onerror = () => { recOn = false; mb.classList.remove("rec"); toast("ما سمعتك زين، جرب مرة ثانية 🎤", true); };
    rec.start(); recOn = true; mb.classList.add("rec");
  });
}

/* ---------- misc ---------- */
function autoGrow() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 120) + "px";
}

/* ---------- wire up ---------- */
$("composer").addEventListener("submit", e => { e.preventDefault(); send(); });
input.addEventListener("input", autoGrow);
input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
$("settingsBtn").addEventListener("click", () => openSetup());
$("newChatBtn").addEventListener("click", () => {
  store.hist = []; paint(); toast("محادثة جديدة ✨ يلا نبدأ!");
});
$("saveKey").addEventListener("click", () => {
  const k = $("keyInput").value.trim();
  if (!k || k.length < 20) {
    const ke = $("keyError");
    ke.textContent = "الصق المفتاح كامل هنا أول (يبدأ بـ AIza)"; ke.classList.remove("hidden");
    return;
  }
  store.key = k; closeSetup();
  if (!store.hist.length) { paint(); }
  toast("تم الحفظ ✅ يلا، كلمني!");
  input.focus();
});
document.querySelectorAll(".lvl").forEach(b => b.addEventListener("click", () => {
  store.level = b.dataset.lvl; paintLevels();
  toast("تمام! بكلمك بمستوى " + b.textContent.trim().replace(/^\S+\s/, "") + " 👌");
}));

paintTopics(); paintLevels(); setupMic(); paint();
