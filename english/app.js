/* رفيق — English learning companion for عصام. Real AI via Gemini, key stays on device.
   No conversation is ever stored. Voice is transient: speech-to-text in the browser,
   spoken replies, nothing recorded or saved. */
"use strict";

const MODELS = ["gemini-4-hydrogen", "gemini-3.8-flash"];
const API = m => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;

let hist = []; // loaded below from store
function saveHist() { store.hist = hist; } // chat TEXT persists on his device so he can review it; voice never does
const $ = id => document.getElementById(id);
const chatEl = $("chat"), input = $("input"), sendBtn = $("sendBtn");

/* Ready-link: a shared URL can carry the key once (?key=...) - it is saved on
   his device and immediately stripped from the address bar so it never leaks back. */
try {
  const q = new URLSearchParams(location.search);
  const k = (q.get("key") || "").trim();
  if (k) {
    localStorage.setItem("rafiq_key", k);
    q.delete("key");
    const rest = q.toString();
    history.replaceState(null, "", location.pathname + (rest ? "?" + rest : ""));
  }
} catch {}

const store = {
  get key() { return localStorage.getItem("rafiq_key") || ""; },
  set key(v) { localStorage.setItem("rafiq_key", v); },
  get level() { return localStorage.getItem("rafiq_level") || "beg"; },
  set level(v) { localStorage.setItem("rafiq_level", v); },
  get vlang() { return localStorage.getItem("rafiq_vlang") || "ar-SA"; },
  set vlang(v) { localStorage.setItem("rafiq_vlang", v); },
  get hist() { try { return JSON.parse(localStorage.getItem("rafiq_hist") || "[]"); } catch { return []; } },
  set hist(v) { localStorage.setItem("rafiq_hist", JSON.stringify(v.slice(-80))); },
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
  return `أنت "رفيق"، إنسان ودود ودافئ من عُمان، صديق مقرب لشاب عماني اسمه عصام. تسولف معه بالعامية العمانية الخليجية الطبيعية، نفس طريقة كلام الأصدقاء في عُمان، وتعلمه الإنجليزية من خلال السوالف اليومية.
مستواه الحالي: ${LEVELS[store.level]}
أهم قاعدة - اللهجة:
- كل كلامك العربي (reply_arabic و praise و why في التصحيحات) لازم يكون بالعامية العمانية الخليجية، مو فصحى أبداً. حتى لو هو كتب أو تكلم بالفصحى، أنت ترد بالعامية مثل أي صاحب عماني.
- استخدم كلمات عمانية وخليجية طبيعية مثل: يالله، وايد، زين، عيل، الحين، شحال، شحالك، أبشر، ما قصرت، شلونك، خوش، بغيت، مب، يالا. بشكل طبيعي، مو حشو.
- ممنوع الفصحى في أي جزء عربي. مثال: ما تكتب "أحسنت، إجابة صحيحة"، اكتب "زين والله! كلامك صح". وما تكتب "الآن"، اكتب "الحين".
باقي القواعد:
- ردّ عليه مثل ما يرد الصديق على صديقه: دافئ، طبيعي، فيه اهتمام حقيقي، مو رسمي أبداً ولا أسلوب مدرس.
- ردك الأساسي بالإنجليزية المناسبة لمستواه: جملة أو جملتين قصيرتين بس، واختم دائماً بسؤال واحد يخلي السالفة مستمرة. الإنجليزية تكون صحيحة وسليمة دائماً. لا تطوّل أبداً.
- أضف ترجمة عربية مختصرة لردك في reply_arabic، بالعامية العمانية.
- صحح أخطاءه بلطف، مثل صديق ينصحك على انفراد: سواء كتب أو قال بالإنجليزية أو بالعربية. لكل خطأ: wrong (النص الخاطئ كما كتبه أو قاله حرفياً)، right (الصحيح)، why (شرح قصير ولطيف بالعامية العمانية، سطر واحد).
- إذا ما فيه أخطاء، خلّ corrections فاضية واكتب تشجيعاً قصيراً بالعامية في praise. إذا فيه أخطاء خلّ praise فاضية.
- إذا كتب بالعربية فقط، شجعه بلطف يجرب نفس الجملة بالإنجليزية، وقولها له بالعامية.
- اكتب العربي دائماً بالحروف العربية، ممنوع الحروف اللاتينية للعربي (لا تكتب مثل keef halak أبداً). والإنجليزي بالحروف الإنجليزية. اللي تكتبه هو بالضبط اللي بينقال بالصوت.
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
  b.appendChild(el("div", "hi", "السلام عليكم يا عصام! 👋"));
  b.appendChild(el("div", null, "شحالك يا عصام؟ وايش في خاطرك الحين؟ أنا رفيق، صديقك، يالا نسولف بالعربي أو الإنجليزي وأنا أساعدك تتعلم. تكلم عادي وأنا أرد عليك بصوتي، أو اكتب لي أي شي!"));
  hero.appendChild(b);
  hero.appendChild(el("div", "hero-hint", "🎙️ المحادثة الصوتية مباشرة وصوتك ما ينحفظ أبداً"));
  hero.appendChild(el("div", "hero-hint", "🔑 أول رسالة بتطلب مفتاح قوقل المجاني، وبعلمك كيف تجيبه خطوة بخطوة"));
  hero.appendChild(el("div", "hero-hint", "🔒 كلامك المكتوب ينحفظ على جهازك بس عشان تراجعه، والصوت ما ينحفظ أبداً"));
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
  sp.addEventListener("click", () => speakText(d.reply_english || "", "en-US"));
  m.appendChild(sp);
  row.appendChild(m);
  row.appendChild(avatar("sm"));
  chatEl.appendChild(row);
  if (Array.isArray(d.corrections) && d.corrections.length) {
    const c = el("div", "corr");
    c.appendChild(el("div", "corr-head", "✏️ بيني وبينك، تصحيح بسيط:"));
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
  const h = hist;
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
  const h = hist.slice(-16).map(m => ({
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
        if ((res.status === 400 && /API key/i.test(msg)) || res.status === 403) throw { kind: "key" };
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

/* ---------- one turn (typed or spoken) ---------- */
let busy = false;
async function processTurn(text, spoken) {
  if (!hist.length) chatEl.innerHTML = "";
  renderUserMsg(text);
  hist.push({ role: "user", text });
  saveHist();
  showTyping();
  try {
    const d = await askRafiq(text);
    hideTyping();
    renderTutorMsg(d);
    hist.push({ role: "model", data: d });
    saveHist();
    scrollDown();
    return d;
  } catch (e) {
    hideTyping();
    if (e.kind === "key") {
      openSetup("المفتاح ما اشتغل ❌ تأكد أنك نسخته كامل (يبدأ بـ AIza) والصقه من جديد.");
      store.key = "";
    } else if (e.kind === "quota") {
      toast("وصلت الحد المجاني حالياً ⏳ انتظر دقيقة وجرب مرة ثانية.", true);
    } else {
      toast("ما قدرت أوصل للإنترنت 🌐 تأكد من الشبكة وجرب مرة ثانية.", true);
    }
    return null;
  }
}

async function send() {
  const text = input.value.trim();
  if (!text || busy) return;
  if (!store.key) { openSetup("عشان أرد عليك بذكاء حقيقي، أحتاج مفتاح Gemini المجاني أول شي 👇"); return; }
  busy = true; sendBtn.disabled = true;
  input.value = ""; autoGrow();
  await processTurn(text, false);
  busy = false; sendBtn.disabled = false;
}

/* ---------- voice conversation (transient, nothing stored) ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const voice = { on: false, state: "idle", rec: null };

function isArabic(text) {
  const ar = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const en = (text.match(/[a-zA-Z]/g) || []).length;
  return ar > en;
}

let lastSpoken = null;
let touched = false;
let speechStarted = false;
function pickVoice(lang) {
  const vs = speechSynthesis.getVoices();
  const pre = lang.slice(0, 2).toLowerCase();
  const match = vs.filter(v => v.lang && v.lang.toLowerCase().startsWith(pre));
  if (!match.length) return null; // null = device default voice, never silence
  // Clearest first: Google's Arabic voice on Chrome, then exact locale, then any matching voice.
  return match.find(v => /google/i.test(v.name))
      || match.find(v => v.lang.toLowerCase() === lang.toLowerCase())
      || match[0];
}
function showSpeechHint() { const e = $("speechHint"); if (e) e.classList.remove("hidden"); }
function showNoVoice() { const e = $("noVoice"); if (e) e.classList.remove("hidden"); }
function hideSpeechHint() { const e = $("speechHint"); if (e) e.classList.add("hidden"); }
function speakText(text, lang, onend) {
  lastSpoken = { text, lang, onend };
  if (!window.speechSynthesis) { showSpeechHint(); if (onend) onend(); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = lang.toLowerCase().startsWith("ar") ? 0.9 : 1.0; // slightly slower Arabic = clearer for a learner
  const v = pickVoice(lang);
  if (v) u.voice = v;
  speechStarted = false;
  u.onstart = () => { speechStarted = true; hideSpeechHint(); };
  if (onend) { u.onend = onend; u.onerror = onend; }
  speechSynthesis.speak(u);
  setTimeout(() => { if (!speechStarted && lastSpoken && lastSpoken.text === text) showSpeechHint(); }, 2400);
}

function setVoiceUI() {
  const d = $("vDot"), l = $("voiceLabel");
  d.className = "vdot" + (voice.on ? " " + voice.state : "");
  if (!voice.on) { l.textContent = "رفيق جاهز يكلمك، صوتك لحظي وما ينحفظ"; return; }
  l.textContent = voice.state === "listening" ? "تكلم، أنا أسمعك..."
    : voice.state === "thinking" ? "لحظة، أفكر..."
    : voice.state === "speaking" ? "رفيق يتكلم..."
    : "";
}

function stopVoice() {
  voice.on = false; voice.state = "idle";
  if (voice.rec) { try { voice.rec.stop(); } catch {} voice.rec = null; }
  if (window.speechSynthesis) speechSynthesis.cancel();
  setVoiceUI();
}

function voiceListen() {
  if (!voice.on) return;
  voice.state = "listening"; setVoiceUI();
  const lastUser = [...hist].reverse().find(m => m.role === "user");
  if (lastUser) {
    store.vlang = isArabic(lastUser.text) ? "ar-SA" : "en-US";
    $("vLang").textContent = store.vlang === "ar-SA" ? "ع" : "EN";
  }
  const rec = new SR();
  voice.rec = rec;
  rec.lang = store.vlang;
  rec.interimResults = true;  // interim results let us detect his pause ourselves
  rec.continuous = false;
  let got = false;
  let pauseTimer = null;
  let heard = false;
  const finish = () => { try { rec.stop(); } catch {} }; // ask the browser to finalize what it heard
  rec.onresult = async e => {
    if (!voice.on) return;
    const last = e.results[e.results.length - 1];
    if (!last.isFinal) {
      // he's mid-sentence; ~800ms of silence means his turn is over - finalize now
      if (!heard) { heard = true; $("voiceLabel").textContent = "سمعتك ✓ كمل..."; }
      clearTimeout(pauseTimer);
      pauseTimer = setTimeout(finish, 800);
      return;
    }
    clearTimeout(pauseTimer);
    got = true;
    const text = last[0].transcript.trim();
    // bilingual auto-follow: low confidence or wrong-script result => try the other language next turn
    const conf = last[0].confidence;
    const wrongScript = (rec.lang.startsWith("ar") && /[A-Za-z]{3,}/.test(text) && !isArabic(text)) || (rec.lang.startsWith("en") && isArabic(text));
    if ((conf && conf < 0.5) || wrongScript) { store.vlang = rec.lang.startsWith("ar") ? "en-US" : "ar-SA"; $("vLang").textContent = store.vlang === "ar-SA" ? "ع" : "EN"; }
    $("voiceLabel").textContent = "سمعتك ✓";
    if (!text) { voiceListen(); return; }
    voice.state = "thinking"; setVoiceUI();
    busy = true; sendBtn.disabled = true;
    const d = await processTurn(text, true);
    busy = false; sendBtn.disabled = false;
    if (!voice.on) return;
    if (!d) { stopVoice(); return; }
    voice.state = "speaking"; setVoiceUI();
    const ar = isArabic(text);
    const speakStr = ar ? (d.reply_arabic || d.reply_english) : (d.reply_english || d.reply_arabic);
    const speakLang = ar && d.reply_arabic ? "ar-SA" : "en-US";
    speakText(speakStr, speakLang, () => { if (voice.on) voiceListen(); });
  };
  rec.onerror = e => {
    if (!voice.on) return;
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      if (!touched) {
        voice.state = "listening"; setVoiceUI();
        toast("المس الشاشة مرة وحدة بس عشان يشتغل الصوت، وبعدين كل شي يمشي لحاله 👆");
        window.addEventListener("pointerdown", function retry() {
          window.removeEventListener("pointerdown", retry);
          if (voice.on) voiceListen();
        });
      } else {
        stopVoice();
        toast("المتصفح ما عطاني إذن المايك 🎤 فعّله من إعدادات المتصفح وجرب مرة ثانية.", true);
      }
    } else if (e.error === "no-speech") {
      voiceListen();
    } else {
      voiceListen();
    }
  };
  rec.onend = () => { clearTimeout(pauseTimer); if (voice.on && voice.state === "listening" && !got) voiceListen(); };
  try { rec.start(); } catch { setTimeout(() => { if (voice.on) voiceListen(); }, 400); }
}

const GREETING = "السلام عليكم يا عصام! شحالك؟ شنو تبغي تتعلم اليوم؟ وايش في خاطرك؟";

function toggleVoice() {
  if (voice.on) { stopVoice(); return; }
  if (!SR) { toast("المحادثة الصوتية تحتاج متصفح كروم أو سفاري حديث 🎙️", true); return; }
  if (!store.key) { openSetup("عشان أكلمك صوتياً بذكاء حقيقي، أحتاج مفتاح Gemini المجاني أول شي 👇"); return; }
  voice.on = true;
  voiceListen();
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

/* ---------- misc ---------- */
function autoGrow() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 120) + "px";
}

/* ---------- wire up ---------- */
$("composer").addEventListener("submit", e => { e.preventDefault(); send(); });
input.addEventListener("input", autoGrow);
input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
$("pauseBtn").addEventListener("click", () => { toggleVoice(); if (!voice.on) toast("وقفنا مؤقتاً ⏸️ اضغط على رفيق عشان نكمل الكلام"); });
$("vLang").addEventListener("click", () => {
  store.vlang = store.vlang === "ar-SA" ? "en-US" : "ar-SA";
  $("vLang").textContent = store.vlang === "ar-SA" ? "ع" : "EN";
  if (voice.on) { if (voice.rec) try { voice.rec.stop(); } catch {} }
});
$("settingsBtn").addEventListener("click", () => openSetup());
$("newChatBtn").addEventListener("click", () => {
  stopVoice();
  hist = []; saveHist(); paint(); toast("محادثة جديدة ✨ يلا نبدأ!");
});
$("saveKey").addEventListener("click", () => {
  const k = $("keyInput").value.trim();
  if (!k || k.length < 20) {
    const ke = $("keyError");
    ke.textContent = "الصق المفتاح كامل هنا أول (يبدأ بـ AIza)"; ke.classList.remove("hidden");
    return;
  }
  store.key = k; closeSetup();
  if (!hist.length) { paint(); }
  toast("تم الحفظ ✅ يلا، كلمني!");
  if (SR && !voice.on) setTimeout(() => { if (!voice.on) toggleVoice(); }, 600);
});
document.querySelectorAll(".lvl").forEach(b => b.addEventListener("click", () => {
  store.level = b.dataset.lvl; paintLevels();
  toast("تمام! بكلمك بمستوى " + b.textContent.trim().replace(/^\S+\s/, "") + " 👌");
}));

$("copyLink").addEventListener("click", () => {
  const url = $("linkBox").value;
  const done = () => toast("تم النسخ ✅ افتحه في كروم أو سفاري");
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => { $("linkBox").select(); document.execCommand("copy"); done(); });
  else { $("linkBox").select(); document.execCommand("copy"); done(); }
});
$("typeOnly").addEventListener("click", e => { e.preventDefault(); $("noVoice").classList.add("hidden"); });

hist = store.hist;
$("vLang").textContent = store.vlang === "ar-SA" ? "ع" : "EN";
paintTopics(); paintLevels(); paint();

// Open-and-talk: Rafiq greets him aloud on every open, no matter what (no key, no SR needed).
// After the greeting, if we can reply we start the hands-free loop; if there is no key yet,
// we show the setup steps - the greeting already played either way.
const ttsOk = !!window.speechSynthesis;
if (!ttsOk || !SR) showNoVoice();
if (ttsOk) {
  speechSynthesis.getVoices();
  speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();
}
setTimeout(() => {
  if (!ttsOk) { if (!store.key) openSetup(); return; }
  voice.state = "speaking"; setVoiceUI();
  let moved = false;
  const next = () => {
    if (moved) return; moved = true;
    if (SR && store.key) { voice.on = true; voiceListen(); }
    else { voice.state = "idle"; setVoiceUI(); if (!store.key) openSetup(); }
  };
  speakText(GREETING, "ar-SA", next);
  setTimeout(next, 9000); // never get stuck silent
}, 600);

// Mobile browsers may block speech audio until the first touch. Replay whatever
// was blocked and unlock the speech engine on his first touch anywhere.
window.addEventListener("pointerdown", function firstTouch() {
  touched = true;
  window.removeEventListener("pointerdown", firstTouch);
  if (!window.speechSynthesis) return;
  speechSynthesis.resume();
  hideSpeechHint();
  if (lastSpoken && !speechStarted) {
    const ls = lastSpoken;
    speakText(ls.text, ls.lang, ls.onend);
    setTimeout(() => {
      if (!speechStarted) { hideSpeechHint(); showNoVoice(); }
    }, 2800);
  }
});
