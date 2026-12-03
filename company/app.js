'use strict';
/* ---------- helpers ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'style') e.style.cssText = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat(9).forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return e;
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('co.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('co.' + k, JSON.stringify(v)); } catch {} },
};
const project = Object.assign({ text: '', topic: '', name: '', dist: '', days: '', income: '', jobs: [], done: [] }, store.get('project', {}));
const saveProject = () => store.set('project', project);
const btn = (label, onclick, cls) => h('button', { type: 'button', class: 'btn ' + (cls || ''), onclick }, label);
function chips(options, value, onchange) {
  const wrap = h('div', { class: 'row' });
  const draw = v => { wrap.replaceChildren(...options.map(o => btn(o.label, () => { onchange(o.value); draw(o.value); }, 'small' + (o.value === v ? ' sel' : '')))); };
  draw(value); return wrap;
}
function field(label, input) { return h('label', { class: 'field' }, label, input); }
function text(label, value, oninput, area) {
  const i = area ? h('textarea', { rows: area }) : h('input', { type: 'text', autocomplete: 'off' });
  i.value = value || ''; i.addEventListener('input', () => oninput(i.value));
  return { el: field(label, i), input: i };
}
function toast(msg) { const t = h('div', { class: 'note', role: 'status' }, msg); document.querySelector('#app').append(t); setTimeout(() => t.remove(), 2500); }
function copyBtn(get, label) {
  return btn(label || 'انسخ', async () => {
    try { await navigator.clipboard.writeText(get()); toast('تم النسخ'); }
    catch { const t = h('textarea'); t.value = get(); document.body.append(t); t.select(); try { document.execCommand('copy'); toast('تم النسخ'); } catch { toast('تعذر النسخ'); } t.remove(); }
  }, 'small');
}
function download(name, mime, content) {
  const blob = content instanceof Blob ? content : new Blob(['\ufeff' + content], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function note(title, body) { return h('div', { class: 'note' }, h('b', {}, title), body); }
function facts(items) { return h('div', { class: 'facts' }, items.map(([a, b]) => h('div', {}, h('span', {}, a), h('b', {}, b)))); }
const num = v => { const n = parseFloat(String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.')); return Number.isFinite(n) ? n : 0; };

/* voice (speech to text, runs in the browser; availability depends on the browser) */
function micButton(target) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const msg = h('p', { class: 'sub' });
  let rec = null, on = false;
  const b = btn('🎤 تكلم', () => {
    if (!SR) { msg.textContent = 'متصفحك لا يدعم تحويل الصوت إلى نص. جرب Chrome على أندرويد أو الكمبيوتر.'; return; }
    if (on && rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = false;
    rec.onresult = e => { let t = ''; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript + ' '; if (t) { target.value = (target.value ? target.value + ' ' : '') + t.trim(); target.dispatchEvent(new Event('input')); } };
    rec.onerror = e => { on = false; b.classList.remove('sel'); msg.textContent = (e.error === 'not-allowed' || e.error === 'service-not-allowed') ? 'الميكروفون ممنوع. اسمح له من إعدادات المتصفح.' : 'خطأ في الميكروفون: ' + e.error; };
    rec.onend = () => { on = false; b.classList.remove('sel'); b.textContent = '🎤 تكلم'; };
    try { rec.start(); on = true; b.classList.add('sel'); b.textContent = '⏹ إيقاف'; msg.textContent = 'أسمعك. تكلم بالعربي.'; } catch { msg.textContent = 'تعذر تشغيل الميكروفون.'; }
  }, 'small');
  return h('div', {}, b, msg);
}
function voiceText(label, value, oninput, rows) {
  const t = text(label, value, oninput, rows || 3);
  return { el: h('div', {}, t.el, micButton(t.input)), input: t.input };
}

/* ---------- Excel ---------- */
const COLS = ['A', 'B', 'C', 'D', 'E', 'F'], ROWS = 10;
const REF = '[A-F](?:10|[1-9])';
function calc(src) {
  const t = src.replace(/\s+/g, ''); let i = 0;
  const expr = () => { let v = term(); while (t[i] === '+' || t[i] === '-') { const o = t[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const term = () => { let v = fac(); while (t[i] === '*' || t[i] === '/') { const o = t[i++]; const r = fac(); v = o === '*' ? v * r : v / r; } return v; };
  const fac = () => {
    if (t[i] === '-') { i++; return -fac(); }
    if (t[i] === '+') { i++; return fac(); }
    if (t[i] === '(') { i++; const v = expr(); if (t[i] !== ')') throw 0; i++; return v; }
    const m = /^\d*\.?\d+/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]);
  };
  try { const v = expr(); return i === t.length ? v : null; } catch { return null; }
}
function evalCell(raw, get) {
  const t = raw.trim(); if (!t.startsWith('=')) return t;
  let f = t.slice(1).toUpperCase();
  const range = (a, b) => { const out = []; const c1 = a.charCodeAt(0), c2 = b.charCodeAt(0), r1 = +a.slice(1), r2 = +b.slice(1);
    for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) out.push(get(String.fromCharCode(c) + r)); return out; };
  f = f.replace(new RegExp(`(SUM|AVERAGE|MAX|MIN|COUNT)\\((${REF}):(${REF})\\)`, 'g'), (_m, fn, a, b) => {
    const v = range(a, b); if (!v.length) return '0';
    if (fn === 'SUM') return String(v.reduce((x, y) => x + y, 0));
    if (fn === 'AVERAGE') return String(v.reduce((x, y) => x + y, 0) / v.length);
    if (fn === 'COUNT') return String(v.length);
    return String(fn === 'MAX' ? Math.max(...v) : Math.min(...v));
  });
  f = f.replace(new RegExp(REF, 'g'), id => String(get(id)));
  if (!/^[0-9+\-*/().\s]+$/.test(f)) return '#خطأ';
  const r = calc(f); return r === null || !Number.isFinite(r) ? '#خطأ' : String(Math.round(r * 1e6) / 1e6);
}
function toolExcel() {
  const cells = store.get('sheet', { A1: 'البند', B1: 'السعر', C1: 'الكمية', D1: 'الإجمالي', A2: 'قلم', B2: '2', C2: '5', D2: '=B2*C2', A3: 'دفتر', B3: '3', C3: '4', D3: '=B3*C3', A5: 'المجموع', D5: '=SUM(D2:D4)' });
  const stack = new Set();
  const val = (id) => { if (stack.has(id)) return '#حلقة'; stack.add(id); const r = evalCell(cells[id] || '', k => { const v = parseFloat(val(k)); return Number.isFinite(v) ? v : 0; }); stack.delete(id); return r; };
  const inputs = {};
  const grid = h('div', { class: 'grid' }, h('span'), COLS.map(c => h('b', {}, c)));
  for (let r = 1; r <= ROWS; r++) {
    grid.append(h('b', {}, r));
    for (const c of COLS) {
      const id = c + r; const i = h('input', { 'aria-label': id, dir: 'auto', autocomplete: 'off' });
      i.value = val(id); inputs[id] = i;
      i.addEventListener('focus', () => { i.value = cells[id] || ''; });
      i.addEventListener('input', () => { cells[id] = i.value; store.set('sheet', cells); });
      i.addEventListener('blur', () => { refresh(); });
      grid.append(i);
    }
  }
  const refresh = () => { for (const id in inputs) if (document.activeElement !== inputs[id]) inputs[id].value = val(id); };
  const csv = () => { const lines = []; for (let r = 1; r <= ROWS; r++) lines.push(COLS.map(c => '"' + String(val(c + r)).replace(/"/g, '""') + '"').join(',')); return lines.join('\r\n'); };
  const clear = () => { for (const k in cells) delete cells[k]; store.set('sheet', cells); for (const id in inputs) inputs[id].value = ''; };
  return h('div', {},
    h('h2', {}, 'جدول حسابات'),
    h('p', {}, 'اكتب أرقاما أو معادلات مثل =B2*C2 أو =SUM(D2:D4). المعادلات المدعومة: + - * / و SUM و AVERAGE و MAX و MIN و COUNT. اضغط على الخلية لترى معادلتها.'),
    h('div', { class: 'sheet' }, grid),
    h('div', { class: 'row' }, btn('نزّل CSV (يفتح في إكسل)', () => download('جدول.csv', 'text/csv', csv()), 'primary small'), copyBtn(csv, 'انسخ'), btn('امسح الجدول', () => { if (confirm('تمسح كل الخلايا؟')) clear(); }, 'small')),
    h('p', { class: 'sub' }, 'الجدول يُحفظ على جهازك فقط. ملف CSV يفتح في إكسل وجداول جوجل وليس ملف xlsx.'));
}

/* ---------- Word ---------- */
function toolWord() {
  const st = store.get('word', { type: 'letter', to: '', from: '', date: '', body: '' }); if (!st.body && project.topic) st.body = project.topic; if (!st.from && project.name) st.from = project.name;
  const types = [{ value: 'letter', label: 'خطاب رسمي' }, { value: 'leave', label: 'طلب إجازة' }, { value: 'resign', label: 'استقالة' }, { value: 'report', label: 'تقرير قصير' }];
  const out = h('div', { class: 'paper pre' });
  const make = () => {
    const t = st.to || 'الجهة المحترمة', f = st.from || 'مقدم الطلب', d = st.date || new Date().toLocaleDateString('ar-OM-u-nu-latn');
    if (st.type === 'leave') return `التاريخ: ${d}\n\nالسيد/ ${t}\nتحية طيبة وبعد،\n\nأتقدم بطلب إجازة ${st.body || '(المدة والسبب)'}.\nأرجو التكرم بالموافقة.\n\nمع الشكر والتقدير،\n${f}`;
    if (st.type === 'resign') return `التاريخ: ${d}\n\nالسيد/ ${t}\nتحية طيبة وبعد،\n\nأتقدم باستقالتي من عملي${st.body ? ' (' + st.body + ')' : ''}، وأشكركم على الفرصة التي أتيحت لي.\n\nمع خالص التقدير،\n${f}`;
    if (st.type === 'report') return `تقرير\nالتاريخ: ${d}\nإعداد: ${f}\nإلى: ${t}\n\nالملخص:\n${st.body || '(اكتب الملخص)'}\n\nالتوصيات:\n- \n- `;
    return `التاريخ: ${d}\n\nالسيد/ ${t}\nتحية طيبة وبعد،\n\n${st.body || 'اكتب موضوع الخطاب هنا.'}\n\nوتفضلوا بقبول فائق الاحترام والتقدير،\n${f}`;
  };
  const upd = () => { out.textContent = make(); store.set('word', st); };
  const body = voiceText('الموضوع أو التفاصيل', st.body, v => { st.body = v; upd(); }, 4);
  const doc = () => '<html dir="rtl" lang="ar"><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;font-size:14pt;line-height:1.8">' + make().replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>') + '</body></html>';
  upd();
  return h('div', {},
    h('h2', {}, 'مستندات جاهزة'),
    chips(types, st.type, v => { st.type = v; upd(); }),
    text('إلى', st.to, v => { st.to = v; upd(); }).el,
    text('من', st.from, v => { st.from = v; upd(); }).el,
    text('التاريخ (اختياري)', st.date, v => { st.date = v; upd(); }).el,
    body.el, out,
    h('div', { class: 'row' }, btn('نزّل ملف Word', () => download('مستند.doc', 'application/msword', doc()), 'primary small'), copyBtn(make), btn('اطبع أو احفظ PDF', () => printHtml(h('div', { class: 'pre' }, make())), 'small')),
    h('p', { class: 'sub' }, 'القوالب جاهزة تتبدل بما تكتبه. الملف بصيغة doc يفتح في Word ومعظم البرامج.'));
}
function printHtml(node) {
  const root = document.getElementById('print-root'); root.replaceChildren(node);
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); root.replaceChildren(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(() => window.print(), 50);
}

/* ---------- Designer: CV + poster + photo colors ---------- */
let customPal = store.get('pal', null);
const cvInit = { name: '', title: '', phone: '', email: '', summary: '', exp: '', edu: '', skills: '' };
const lines = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
function toolCV() {
  const cv = Object.assign({}, cvInit, store.get('cv', {})); if (!cv.name && project.name) cv.name = project.name;
  const prev = h('div', { class: 'paper' });
  const sec = (title, s) => s && lines(s).length ? [h('h4', {}, title), h('ul', {}, lines(s).map(x => h('li', {}, x)))] : [];
  const build = () => h('div', {}, h('h3', {}, cv.name || 'اسمك هنا'), cv.title && h('p', { class: 'sub' }, cv.title), (cv.phone || cv.email) && h('p', { class: 'sub', dir: 'auto' }, [cv.phone, cv.email].filter(Boolean).join(' | ')),
    cv.summary && [h('h4', {}, 'نبذة'), h('p', {}, cv.summary)], sec('الخبرات', cv.exp), sec('الدراسة', cv.edu), sec('المهارات', cv.skills));
  const upd = () => { prev.replaceChildren(build()); store.set('cv', cv); };
  const f = (label, k, rows) => text(label, cv[k], v => { cv[k] = v; upd(); }, rows).el;
  upd();
  const plain = () => [cv.name, cv.title, [cv.phone, cv.email].filter(Boolean).join(' | '), cv.summary && '\nنبذة\n' + cv.summary, cv.exp && '\nالخبرات\n' + lines(cv.exp).map(x => '- ' + x).join('\n'), cv.edu && '\nالدراسة\n' + lines(cv.edu).map(x => '- ' + x).join('\n'), cv.skills && '\nالمهارات\n' + lines(cv.skills).map(x => '- ' + x).join('\n')].filter(Boolean).join('\n');
  return h('div', {}, h('h2', {}, 'السيرة الذاتية'),
    h('p', {}, 'الخبرات والدراسة والمهارات: كل سطر عنصر. الاحتفاظ بالبيانات على جهازك فقط.'),
    f('الاسم', 'name'), f('المسمى الوظيفي', 'title'), f('الجوال', 'phone'), f('البريد', 'email'), f('نبذة', 'summary', 3), f('الخبرات', 'exp', 4), f('الدراسة', 'edu', 3), f('المهارات', 'skills', 3),
    prev,
    h('div', { class: 'row' }, btn('اطبع أو احفظ PDF', () => printHtml(build()), 'primary small'), copyBtn(plain, 'انسخ النص'), btn('امسح البيانات', () => { if (confirm('تمسح بيانات السيرة؟')) { Object.assign(cv, cvInit); store.set('cv', cv); show('design'); } }, 'small')),
    h('p', { class: 'sub' }, 'زر الطباعة يفتح نافذة الطباعة، اختر "حفظ كـ PDF".'));
}
const PALS = [{ v: 'teal', l: 'أخضر', bg: '#1f6f5c', fg: '#ffffff' }, { v: 'navy', l: 'كحلي', bg: '#16264a', fg: '#ffffff' }, { v: 'sand', l: 'رملي', bg: '#f1e3cf', fg: '#3b2f20' }, { v: 'red', l: 'أحمر', bg: '#b3262e', fg: '#ffffff' }, { v: 'dark', l: 'أسود', bg: '#1b1b1d', fg: '#f5f5f5' }];
function toolPoster() {
  const st = { title: project.topic || 'عنوان التصميم', sub: 'سطر فرعي يوضح الفكرة', pal: customPal ? 'photo' : 'teal', shape: 'post' };
  const SH = { post: [1080, 1080], story: [1080, 1920], card: [1600, 900] };
  const cv = h('canvas', { class: 'poster' });
  const pals = () => customPal ? [...PALS, { v: 'photo', l: 'من الصورة', bg: customPal.bg, fg: customPal.fg }] : PALS;
  const wrap = (ctx, t, w) => { const words = t.split(/\s+/), ls = []; let l = ''; for (const wd of words) { const n = l ? l + ' ' + wd : wd; if (ctx.measureText(n).width > w && l) { ls.push(l); l = wd; } else l = n; } if (l) ls.push(l); return ls; };
  const draw = () => {
    const [W, H] = SH[st.shape]; cv.width = W; cv.height = H; const ctx = cv.getContext('2d'); const p = pals().find(x => x.v === st.pal) || PALS[0];
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = p.fg; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ts = Math.round(W * 0.085); ctx.font = `bold ${ts}px sans-serif`; const tl = wrap(ctx, st.title, W * 0.8);
    const ss = Math.round(W * 0.042); const th = tl.length * ts * 1.3; const total = th + 60 + ss * 1.5; let y = (H - total) / 2 + ts * 0.65;
    tl.forEach(l => { ctx.fillText(l, W / 2, y); y += ts * 1.3; });
    ctx.fillRect(W / 2 - 60, y - ts * 0.3 + 10, 120, 8); y += 60;
    ctx.globalAlpha = .9; ctx.font = `${ss}px sans-serif`; wrap(ctx, st.sub, W * 0.8).forEach(l => { ctx.fillText(l, W / 2, y); y += ss * 1.5; }); ctx.globalAlpha = 1;
  };
  const palRow = h('div'); const drawPals = () => palRow.replaceChildren(chips(pals().map(x => ({ value: x.v, label: x.l })), st.pal, v => { st.pal = v; draw(); }));
  drawPals(); draw();
  return h('div', {}, h('h2', {}, 'مصمم البوستات'),
    text('العنوان', st.title, v => { st.title = v; draw(); }).el, text('السطر الفرعي', st.sub, v => { st.sub = v; draw(); }).el,
    h('p', { class: 'sub' }, 'اللون'), palRow, h('p', { class: 'sub' }, 'الشكل'),
    chips([{ value: 'post', label: 'بوست مربع' }, { value: 'story', label: 'ستوري' }, { value: 'card', label: 'بطاقة' }], 'post', v => { st.shape = v; draw(); }),
    cv, h('div', { class: 'row' }, btn('نزّل الصورة PNG', () => cv.toBlob(b => download('تصميم.png', 'image/png', b), 'image/png'), 'primary small')),
    h('p', { class: 'sub' }, 'تصميم بسيط: خلفية بلون وكتابة. ليس برنامج رسم، ولا يعيد رسم صور.'));
}
function analyze(img) {
  const W = 48, H = Math.max(1, Math.round(48 * img.height / img.width)); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data; const bk = new Map(); let lum = 0, n = 0, sat = 0;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; lum += .299 * r + .587 * g + .114 * b; n++; sat += Math.max(r, g, b) - Math.min(r, g, b); const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5); const e = bk.get(k) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += r; e.g += g; e.b += b; bk.set(k, e); }
  const sorted = [...bk.values()].sort((a, b) => b.n - a.n).map(e => [e.r / e.n, e.g / e.n, e.b / e.n]); const picked = [];
  for (const c of sorted) { if (picked.every(p => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]) > 90)) picked.push(c); if (picked.length === 5) break; }
  const hx = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const colors = picked.map(hx); const main = picked[0];
  return { colors, bg: colors[0], fg: (.299 * main[0] + .587 * main[1] + .114 * main[2]) > 150 ? '#1f1f1f' : '#ffffff', brightness: lum / n, sat: sat / n };
}
function toolPhoto() {
  const out = h('div'); const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
  file.addEventListener('change', () => {
    const f = file.files[0]; if (!f) return; const url = URL.createObjectURL(f); const img = new Image();
    img.onerror = () => out.replaceChildren(note('تعذر فتح الصورة', 'جرب صورة ثانية.'));
    img.onload = () => { const a = analyze(img); customPal = { bg: a.bg, fg: a.fg }; store.set('pal', customPal);
      const mood = `${a.brightness > 150 ? 'فاتح' : a.brightness < 90 ? 'غامق' : 'متوسط الإضاءة'}، ${a.sat > 70 ? 'ألوان قوية' : 'ألوان هادئة'}`;
      out.replaceChildren(h('img', { class: 'shot', src: url, alt: 'صورتك' }), facts([['الطابع', mood], ['اللون الأساسي', a.bg]]), h('div', { class: 'swatches' }, a.colors.map(c => h('span', { style: 'background:' + c }, c))), h('div', { class: 'row' }, copyBtn(() => a.colors.join(' '), 'انسخ الألوان')), note('تم', 'طُبّقت الألوان كخيار "من الصورة" في مصمم البوستات (افتح قسم التصميم من جديد).')); };
    img.src = url;
  });
  return h('div', {}, h('h2', {}, 'صوّر وخذ الألوان'), h('p', {}, 'صوّر تصميما أعجبك وتطلع ألوانه الأساسية وطابعه (فاتح أو غامق). الصورة تبقى على جهازك ولا تُرفع.'), file, btn('📷 صوّر أو اختر صورة', () => file.click(), 'primary'), out,
    note('كم قريب من الشبه؟', 'الأداة تستخرج الألوان والطابع فقط. لا تفهم شكل التصميم ولا تعيد رسمه.'));
}

/* ---------- Social ---------- */
function toolSocial() {
  const st = { topic: project.topic || '', tone: 'fun', tags: '' }; const out = h('div');
  const caps = t => ({ fun: [`${t} 😄 وش رأيكم؟ اكتبوا لي بالتعليقات!`, `جديد اليوم: ${t}. جربوه وقولوا لي.`, `${t}... تتوقعون وش صار؟ 👀`], motiv: [`${t}. كل خطوة تقربك من هدفك، ابدأ الحين 💪`, `لا تنتظر الوقت المثالي. ${t}، وابدأ اليوم.`, `${t}. قليل كل يوم أفضل من كثير مرة وحدة.`], pro: [`يسعدنا أن نقدم لكم: ${t}. للمزيد تابعونا.`, `${t}. نشارككم اليوم هذه الفكرة، وننتظر آراءكم.`, `${t}. تعرفوا على التفاصيل في المنشور.`] }[st.tone]);
  const upd = () => { const hs = st.tags.split(/[\s,،]+/).filter(Boolean).map(x => x.startsWith('#') ? x : '#' + x).join(' '); out.replaceChildren(...caps(st.topic || 'موضوع البوست').map(c => { const full = hs ? c + '\n' + hs : c; return h('div', { class: 'paper pre' }, full, h('div', { class: 'row' }, copyBtn(() => full))); })); };
  upd();
  return h('div', {}, h('h2', {}, 'مولد الكابشنات'), voiceText('موضوع البوست', st.topic, v => { st.topic = v; upd(); }, 2).el, chips([{ value: 'fun', label: 'مرح' }, { value: 'motiv', label: 'تحفيزي' }, { value: 'pro', label: 'رسمي' }], 'fun', v => { st.tone = v; upd(); }), text('هاشتاقات (افصلها بمسافة)', '', v => { st.tags = v; upd(); }).el, out,
    h('p', { class: 'sub' }, 'هذه قوالب جاهزة يتبدل فيها الموضوع، وليست كتابة بالذكاء الاصطناعي.'));
}

/* ---------- Coach ---------- */
function toolCoach() {
  const st = { dist: ['5', '10', '21', '42'].includes(project.dist) ? project.dist : '10', level: 'beg' }; const out = h('div');
  const upd = () => {
    const T = +st.dist, weeks = T === 5 ? 8 : T === 10 ? 10 : T === 21 ? 12 : 16;
    const start = st.level === 'beg' ? Math.max(2, Math.round(T * .35)) : st.level === 'mid' ? Math.max(3, Math.round(T * .5)) : Math.max(4, Math.round(T * .6));
    const days = st.level === 'beg' ? 3 : st.level === 'mid' ? 4 : 5;
    const rows = []; for (let w = 1; w <= weeks; w++) { let long = start + (T * .95 - start) * (Math.min(w, weeks - 2) / (weeks - 2)); if (w % 4 === 0 && w < weeks - 1) long *= .8; if (w === weeks - 1) long = T * .6; if (w === weeks) long = T * .4; long = Math.round(long * 2) / 2; const easy = Math.max(2, Math.round(long * .5)); rows.push(`الأسبوع ${w}: ${days - 1} أيام جري خفيف (${easy} كم) + جري طويل ${long} كم${w === weeks ? ' - أسبوع السباق، والسباق في آخره' : w === weeks - 1 ? ' - تخفيف' : w % 4 === 0 ? ' - أسبوع راحة' : ''}`); }
    const t = rows.join('\n'); out.replaceChildren(facts([['المدة', weeks + ' أسبوعا'], ['أيام الجري', days + ' في الأسبوع'], ['الجري الطويل', `من ${start} إلى ${Math.round(T * .95)} كم`]]), h('div', { class: 'paper pre' }, t), h('div', { class: 'row' }, copyBtn(() => t, 'انسخ الخطة'), btn('نزّل نصا', () => download('خطة-جري.txt', 'text/plain', t), 'small')));
  };
  upd();
  return h('div', {}, h('h2', {}, 'مولد خطة التدريب'), h('p', { class: 'sub' }, 'المسافة (كم)'), chips(['5', '10', '21', '42'].map(x => ({ value: x, label: x })), st.dist, v => { st.dist = v; upd(); }), h('p', { class: 'sub' }, 'المستوى'), chips([{ value: 'beg', label: 'مبتدئ' }, { value: 'mid', label: 'متوسط' }, { value: 'adv', label: 'متقدم' }], 'beg', v => { st.level = v; upd(); }), out,
    note('تنبيه', 'خطة عامة بسيطة وليست طبية ولا مصممة لحالتك. إذا عندك إصابة أو مرض أو ألم، استشر طبيبا، وخفف الحمل إذا شعرت بتعب غير طبيعي.'));
}

/* ---------- Writer ---------- */
function toolWriter() {
  const st = { k: 'req', to: '', me: project.name || '', b: project.topic || '' }; const out = h('div', { class: 'paper pre' });
  const M = { req: (t, m, b) => `السلام عليكم ${t || 'المحترم'}،\n\nأتواصل معكم بخصوص: ${b || 'الموضوع'}.\nأرجو التكرم بإفادتي في أقرب فرصة.\n\nشاكرا لكم،\n${m}`, thx: (t, m, b) => `السلام عليكم ${t || ''}،\n\nأشكرك جزيل الشكر على ${b || 'مساعدتك'}، وأقدر وقتك وجهدك.\n\nمع خالص التقدير،\n${m}`, fu: (t, m, b) => `السلام عليكم ${t || ''}،\n\nأتابع معكم بخصوص: ${b || 'الموضوع السابق'}. هل من مستجدات؟\n\nمع الشكر،\n${m}`, en: (t, m, b) => `Dear ${t || 'Sir or Madam'},\n\nI am writing regarding: ${b || '(topic)'}.\nI would appreciate your reply at your earliest convenience.\n\nBest regards,\n${m}` };
  const make = () => M[st.k](st.to, st.me, st.b); const upd = () => { out.textContent = make(); }; upd();
  return h('div', {}, h('h2', {}, 'نماذج الرسائل'), chips([{ value: 'req', label: 'طلب' }, { value: 'thx', label: 'شكر' }, { value: 'fu', label: 'متابعة' }, { value: 'en', label: 'إنجليزي (قالب)' }], 'req', v => { st.k = v; upd(); }),
    text('إلى', '', v => { st.to = v; upd(); }).el, text('اسمك', st.me, v => { st.me = v; upd(); }).el, voiceText('الموضوع', st.b, v => { st.b = v; upd(); }, 2).el, out, h('div', { class: 'row' }, copyBtn(make, 'انسخ الرسالة')),
    h('p', { class: 'sub' }, 'قوالب جاهزة فقط. التطبيق لا يترجم ولا يكتب بالذكاء الاصطناعي.'));
}

/* ---------- Accountant ---------- */
function toolAcc() {
  const st = { income: '', rows: store.get('budget', [{ n: 'إيجار', v: '' }, { n: 'طعام', v: '' }, { n: 'مواصلات', v: '' }, { n: 'فواتير', v: '' }]) }; st.income = store.get('income', '') || project.income || '';
  const res = h('div'); const list = h('div');
  const upd = () => { store.set('budget', st.rows); store.set('income', st.income); const inc = num(st.income), sp = st.rows.reduce((a, r) => a + num(r.v), 0), left = inc - sp; res.replaceChildren(facts([['المصروفات', String(Math.round(sp * 100) / 100)], ['المتبقي', String(Math.round(left * 100) / 100)], ['نسبة المتبقي', inc > 0 ? Math.round(left / inc * 100) + '٪' : 'أدخل الدخل']]), inc > 0 ? h('p', {}, `قاعدة شائعة: 50٪ للأساسيات و30٪ للرغبات و20٪ للادخار. المبلغ المقترح للادخار: ${Math.round(inc * .2 * 100) / 100}`) : null, inc > 0 && left < 0 ? note('تنبيه', 'مصروفاتك أكبر من دخلك.') : null); };
  const draw = () => list.replaceChildren(...st.rows.map((r, i) => h('div', { class: 'two' }, text('البند', r.n, v => { r.n = v; upd(); }).el, text('المبلغ', r.v, v => { r.v = v; upd(); }).el)));
  draw(); upd();
  const csv = () => ['الدخل,' + num(st.income), ...st.rows.map(r => `"${r.n.replace(/"/g, '""')}",${num(r.v)}`)].join('\r\n');
  return h('div', {}, h('h2', {}, 'حاسبة الميزانية'), text('الدخل الشهري', st.income, v => { st.income = v; upd(); }).el, list, h('div', { class: 'row' }, btn('أضف بندا', () => { st.rows.push({ n: '', v: '' }); draw(); }, 'small')), res, h('div', { class: 'row' }, btn('نزّل CSV', () => download('ميزانية.csv', 'text/csv', csv()), 'small primary')),
    h('p', { class: 'sub' }, 'الأرقام تُحفظ على جهازك فقط. هذه حاسبة بسيطة وليست استشارة مالية.'));
}

/* ---------- Travel ---------- */
const PACK = ['جواز السفر أو الهوية', 'التذاكر والحجوزات', 'شاحن الجوال وبطارية متنقلة', 'أدوية شخصية', 'ملابس حسب الطقس', 'محول كهرباء إذا لزم', 'نسخة من الحجوزات (صورة)', 'محفظة وبطاقات وبعض النقد'];
function toolTravel() {
  const st = { days: project.days || '5', ppl: '1', fl: '', ht: '', dl: '' }; const res = h('div');
  const upd = () => { const D = num(st.days), P = Math.max(1, num(st.ppl)), total = num(st.fl) * P + num(st.ht) * Math.max(0, D - 1) + num(st.dl) * D * P; res.replaceChildren(facts([['الإجمالي', String(Math.round(total))], ['للشخص', String(Math.round(total / P))], ['ليالي الفندق', String(Math.max(0, D - 1))]]), h('p', { class: 'sub' }, 'الحساب تقديري ويفترض غرفة واحدة، وعدد الليالي هو الأيام ناقص واحد.')); };
  upd(); const done = store.get('pack', []);
  const list = h('div'); const drawList = () => list.replaceChildren(...PACK.map(x => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: done.includes(x) ? true : false, onchange: e => { const i = done.indexOf(x); if (e.target.checked && i < 0) done.push(x); if (!e.target.checked && i >= 0) done.splice(i, 1); store.set('pack', done); drawList(); } }), h('span', { class: done.includes(x) ? 'done' : '' }, x))));
  drawList();
  return h('div', {}, h('h2', {}, 'ميزانية السفر وقائمة التجهيز'), text('عدد الأيام', st.days, v => { st.days = v; upd(); }).el, text('عدد المسافرين', '1', v => { st.ppl = v; upd(); }).el, text('سعر التذكرة للشخص', '', v => { st.fl = v; upd(); }).el, text('سعر الفندق لليلة (للغرفة)', '', v => { st.ht = v; upd(); }).el, text('مصروف يومي للشخص', '', v => { st.dl = v; upd(); }).el, res, h('h2', {}, 'قائمة التجهيز'), list,
    h('p', { class: 'sub' }, 'لا يبحث التطبيق عن رحلات ولا يحجز.'));
}

/* ---------- Career ---------- */
const QS = { gen: ['حدثني عن نفسك.', 'لماذا تريد هذه الوظيفة؟', 'ما نقاط قوتك وضعفك؟', 'حدثني عن موقف صعب وكيف تعاملت معه.', 'أين ترى نفسك بعد خمس سنوات؟', 'ما توقعاتك للراتب؟', 'هل لديك أسئلة لنا؟'], tech: ['اشرح مشروعا تفتخر به وما دورك فيه.', 'كيف تتعلم أداة جديدة بسرعة؟', 'كيف تتعامل مع خطأ وجدته في عملك بعد التسليم؟', 'كيف تقدّر وقت إنجاز مهمة؟'], sales: ['كيف تتعامل مع عميل غاضب؟', 'كيف أقنعت عميلا متردد؟', 'كيف تحقق هدفا شهريا؟'] };
const CVCHK = ['اسمك وبيانات التواصل واضحة وصحيحة', 'نبذة قصيرة (سطرين إلى ثلاثة)', 'الخبرات من الأحدث للأقدم، ومع كل واحدة إنجاز بالأرقام', 'المهارات المطلوبة في الوظيفة موجودة', 'صفحة واحدة أو صفحتان', 'لا أخطاء إملائية', 'بدون صورة شخصية إلا إذا طُلبت'];
function toolCareer() {
  const st = { k: 'gen', i: 0 }; const q = h('div', { class: 'paper' });
  const upd = () => { const l = QS[st.k]; q.replaceChildren(h('h4', {}, `سؤال ${st.i % l.length + 1} من ${l.length}`), h('p', {}, l[st.i % l.length])); }; upd();
  const done = store.get('cvchk', []); const list = h('div'); const dl = () => list.replaceChildren(...CVCHK.map(x => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: done.includes(x) ? true : false, onchange: e => { const i = done.indexOf(x); if (e.target.checked && i < 0) done.push(x); if (!e.target.checked && i >= 0) done.splice(i, 1); store.set('cvchk', done); dl(); } }), h('span', { class: done.includes(x) ? 'done' : '' }, x)))); dl();
  return h('div', {}, h('h2', {}, 'تدرب على المقابلة'), chips([{ value: 'gen', label: 'عامة' }, { value: 'tech', label: 'تقنية' }, { value: 'sales', label: 'مبيعات' }], 'gen', v => { st.k = v; st.i = 0; upd(); }), q, h('div', { class: 'row' }, btn('السؤال التالي', () => { st.i++; upd(); }, 'primary')), h('p', {}, 'نصيحة: أجب بطريقة STAR: الموقف، المهمة، ما فعلته، النتيجة.'), h('h2', {}, 'قائمة مراجعة السيرة'), list,
    h('p', { class: 'sub' }, 'أسئلة وقوائم عامة جاهزة، وليست تقييما لسيرتك.'));
}

/* ---------- Tech ---------- */
const KB = [{ k: 'pc', t: 'الكمبيوتر بطيء', s: ['أعد التشغيل، ثم افتح مدير المهام وشوف أي برنامج ياكل المعالج أو الذاكرة.', 'احذف البرامج التي لا تستعملها وافرغ مساحة القرص (اترك 15 بالمئة على الأقل).', 'افحص الفيروسات ببرنامج الحماية الموجود.', 'إذا القرص قديم (HDD) فتبديله بـ SSD يفرق كثيرا.'] },
  { k: 'pc', t: 'الكمبيوتر لا يشتغل', s: ['تأكد من الشاحن والكيبل والمقبس، وجرب مقبسا ثانيا.', 'افصل كل الأجهزة الخارجية وجرب التشغيل.', 'في اللابتوب: اضغط زر التشغيل 15 ثانية مع فصل الشاحن، ثم أعد التوصيل.', 'إذا في أصوات صفير أو شاشة سوداء، اذكرها للفني.'] },
  { k: 'pc', t: 'ما في إنترنت', s: ['أعد تشغيل الراوتر 30 ثانية وانتظر دقيقتين.', 'جرب جهازا ثانيا على نفس الشبكة لتعرف هل المشكلة في الجهاز أو الشبكة.', 'انسَ الشبكة في الجهاز وأعد الاتصال.', 'إذا كل الأجهزة ما تتصل، اتصل بمزود الخدمة.'] },
  { k: 'car', t: 'السيارة لا تدور', s: ['إذا الأضواء ضعيفة أو تسمع طقطقة: البطارية على الأغلب ضعيفة. جرب توصيل كيبلات من سيارة ثانية.', 'إذا الأضواء قوية والمحرك لا يدور: قد يكون المارش. جرب وضع Park أو Neutral.', 'تأكد أن في بنزين.', 'إذا ما اشتغلت، لا تكرر المحاولة كثيرا واطلب سطحة.'] },
  { k: 'car', t: 'لمبة فحص المحرك', s: ['لمبة ثابتة: السيارة تتحمل، افحصها قريبا بجهاز OBD (الورشة أو جهاز رخيص).', 'لمبة تومض: لا تكمل القيادة بسرعة، اقصد ورشة بأسرع وقت.', 'تأكد أن غطاء خزان البنزين مقفل جيدا.'] },
  { k: 'car', t: 'حرارة المحرك مرتفعة', s: ['أوقف السيارة في مكان آمن وأطفئ المحرك.', 'لا تفتح غطاء الردياتير وهو ساخن أبدا.', 'انتظر حتى يبرد وافحص مستوى ماء الردياتير.', 'إذا يتكرر، افحص المروحة وتسرب الماء في الورشة.'] },
  { k: 'car', t: 'صوت في الفرامل', s: ['صرير خفيف: غالبا تلبس في الفحمات.', 'صوت حديد على حديد أو اهتزاز في الدواسة: لا تؤجل، افحص الفرامل فورا.', 'إذا لمبة الفرامل مضاءة أوقف القيادة وافحص مستوى الزيت.'] }];
function toolTech() {
  const out = h('div', { class: 'paper' }); const show1 = i => { const it = KB[i]; out.replaceChildren(h('h4', {}, it.t), h('ol', {}, it.s.map(x => h('li', {}, x)))); }; show1(0);
  return h('div', {}, h('h2', {}, 'قائمة فحص أولية'), h('p', {}, 'اختر العطل لتظهر خطوات الفحص الأولى. قائمة عامة جاهزة، وليست تشخيصا لحالتك بالضبط.'), chips(KB.map((x, i) => ({ value: i, label: (x.k === 'car' ? 'سيارة: ' : 'كمبيوتر: ') + x.t })), 0, show1), out,
    note('سلامة', 'في السيارات لا تعمل تحت سيارة مرفوعة بجاك فقط، ولا تلمس أسلاك الكهرباء. إذا الحالة خطرة اطلب مختصا. التطبيق لا يقرأ الصور ولا يشخص الأعطال.'));
}

/* ---------- Admin (device notes) ---------- */
function toolAdmin() {
  const items = store.get('tasks', []); const list = h('div');
  const draw = () => { store.set('tasks', items); list.replaceChildren(...items.map((t, i) => h('div', { class: 'check' }, h('input', { type: 'checkbox', checked: t.d ? true : false, onchange: e => { t.d = e.target.checked; draw(); } }), h('span', { class: t.d ? 'done' : '', style: 'flex:1' }, t.t), btn('حذف', () => { items.splice(i, 1); draw(); }, 'small')))); if (!items.length) list.replaceChildren(h('p', { class: 'sub' }, 'لا توجد مهام.')); };
  draw(); const t = voiceText('مهمة جديدة', '', () => {}, 2);
  return h('div', {}, h('h2', {}, 'الإدارة: قائمة مهامك'), t.el, h('div', { class: 'row' }, btn('أضف المهمة', () => { const v = t.input.value.trim(); if (v) { items.push({ t: v, d: false }); t.input.value = ''; draw(); } }, 'primary')), list, facts([['المهام المتبقية', String(items.filter(x => !x.d).length)], ['المنجزة', String(items.filter(x => x.d).length)]]),
    h('p', { class: 'sub' }, 'المهام تُحفظ على جهازك فقط، ولا تُرسل لأحد.'));
}

/* ---------- Manager (keyword router) ---------- */
const EMPS = [
  { id: 'excel', n: 'خالد', r: 'موظف إكسل', d: 'جداول ومعادلات', tool: toolExcel, re: /اكسل|إكسل|excel|جدول|معادل|حساب/i },
  { id: 'word', n: 'سارة', r: 'موظفة وورد', d: 'خطابات وطلبات وتقارير', tool: toolWord, re: /وورد|word|خطاب|تقرير|استقال|اجازة|إجازة/i },
  { id: 'design', n: 'ليلى', r: 'مصممة', d: 'سيرة ذاتية وPDF وبوستات وألوان الصور', tool: () => h('div', {}, toolCV(), toolPoster(), toolPhoto()), re: /تصميم|بوست|pdf|سيرة|cv|شعار|بطاقة/i },
  { id: 'social', n: 'نورة', r: 'مديرة السوشال ميديا', d: 'كابشنات وهاشتاقات', tool: toolSocial, re: /انستقرام|تويتر|كابشن|سوشال|هاشتاق|بوست/i },
  { id: 'coach', n: 'سالم', r: 'مدرب الجري', d: 'خطط تدريب 5 و10 و21 و42 كم', tool: toolCoach, re: /جري|ماراثون|تدريب|سباق/ },
  { id: 'writer', n: 'هدى', r: 'كاتبة', d: 'نماذج رسائل وإيميلات', tool: toolWriter, re: /ترجم|ايميل|إيميل|رسالة/ },
  { id: 'acc', n: 'عمر', r: 'المحاسب', d: 'ميزانية ومصاريف', tool: toolAcc, re: /ميزانية|مصاريف|فواتير|محاسب|راتب/ },
  { id: 'travel', n: 'ريم', r: 'مخططة السفر', d: 'ميزانية سفر وقائمة تجهيز', tool: toolTravel, re: /سفر|رحلة|فندق|حجز/ },
  { id: 'career', n: 'فهد', r: 'مستشار وظيفي', d: 'مقابلات ومراجعة السيرة', tool: toolCareer, re: /مقابلة|وظيفة|دراسة|جامعة/ },
  { id: 'tech', n: 'ماجد', r: 'دعم فني', d: 'فحص أولي لأعطال الكمبيوتر والسيارات', tool: toolTech, re: /عطل|سيارة|كمبيوتر|لابتوب|لمبة|محرك|انترنت|إنترنت/ },
];
function digits(t) { return t.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }
function parseCommand(raw) {
  const t = digits(raw); const f = {};
  let m = /اسمي\s+([^\s،,.]+(?:\s[^\s،,.]+)?)/.exec(t); if (m) f.name = m[1];
  m = /(5|10|21|42)\s*(كم|k|كيلو)/i.exec(t); if (m) f.dist = m[1];
  m = /(\d+)\s*(ايام|أيام|يوم)/.exec(t); if (m) f.days = m[1];
  m = /(?:راتب|دخل|راتبي)\D{0,8}(\d+)/.exec(t); if (m) f.income = m[1];
  const jobs = EMPS.filter(e => e.re.test(raw)).map(e => e.id);
  if (project.pal && !jobs.includes('design')) jobs.push('design');
  return { jobs, f };
}
function managerPanel() {
  const out = h('div'); const imgOut = h('div');
  const t = voiceText('أمر المدير (اكتب أو قل ما تحتاجه)', project.text, v => { project.text = v; }, 4);
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
  file.addEventListener('change', () => { const f = file.files[0]; if (!f) return; const url = URL.createObjectURL(f); const img = new Image(); img.onerror = () => imgOut.replaceChildren(note('تعذر فتح الصورة', 'جرب صورة ثانية.')); img.onload = () => { const a = analyze(img); project.pal = { bg: a.bg, fg: a.fg, colors: a.colors }; customPal = { bg: a.bg, fg: a.fg }; store.set('pal', customPal); saveProject(); drawImg(url); }; img.src = url; });
  const drawImg = url => imgOut.replaceChildren(...[url ? h('img', { class: 'shot', src: url, alt: 'صورة الأمر' }) : null, project.pal ? h('div', { class: 'swatches' }, project.pal.colors.map(c => h('span', { style: 'background:' + c }, c))) : null, project.pal ? h('p', { class: 'sub' }, 'المدير أخذ ألوان الصورة وسيعطيها للمصممة.') : null].filter(Boolean));
  const board = () => {
    const { jobs, f } = parseCommand(project.text || ''); Object.assign(project, { topic: (project.text || '').trim().slice(0, 90), name: f.name || project.name, dist: f.dist || '', days: f.days || '', income: f.income || '', jobs, done: [] }); saveProject();
    drawBoard();
  };
  const drawBoard = () => {
    if (!project.text.trim() && !project.pal) { out.replaceChildren(note('اكتب أمرا أولا', 'مثال: اعمل لي بوست عن ماراثون الجري وخطة تدريب 10 كم.')); return; }
    if (!project.jobs.length) { out.replaceChildren(note('ما عرفت القسم', 'اذكر كلمات مثل: إكسل، خطاب، سيرة، بوست، تدريب جري، ميزانية، سفر، مقابلة، عطل. أو اختر الموظف من الهيكل.')); return; }
    const detail = { excel: 'يجهز جدولا لحساباتك', word: 'يجهز مستندا بموضوع الأمر', design: project.pal ? 'يصمم بألوان صورتك' : 'يجهز التصميم أو السيرة', social: 'يجهز كابشنات بموضوع الأمر', coach: project.dist ? 'يجهز خطة ' + project.dist + ' كم' : 'يجهز خطة تدريب', writer: 'يجهز رسالة بموضوع الأمر', acc: project.income ? 'يبدأ ميزانية بدخل ' + project.income : 'يجهز ميزانية', travel: project.days ? 'ميزانية رحلة ' + project.days + ' أيام' : 'ميزانية رحلة', career: 'يجهز أسئلة مقابلة وقائمة سيرة', tech: 'يعطيك خطوات الفحص الأولى' };
    out.replaceChildren(h('h2', {}, 'توزيع المدير'), h('p', { class: 'sub' }, 'المدير قرأ أمرك ووزعه على ' + project.jobs.length + ' قسم. كل قسم يفتح ومعه معلومات الأمر جاهزة، والكل يقرأ نفس ملف المشروع.'),
      facts([['الموضوع', project.topic || '-'], ['الاسم', project.name || '-'], ['ألوان الصورة', project.pal ? project.pal.bg : '-']]),
      ...project.jobs.map((id, n) => { const e = EMPS.find(x => x.id === id); const dn = project.done.includes(id); return h('div', { class: 'paper' }, h('h3', {}, `${n + 1}. ${e.n} - ${e.r}`), h('p', { class: dn ? 'done' : '' }, detail[id] || e.d), h('div', { class: 'row' }, btn('افتح مكتبه', () => show(id), 'small primary'), btn(dn ? 'تراجع' : 'تم', () => { const i = project.done.indexOf(id); if (i >= 0) project.done.splice(i, 1); else project.done.push(id); saveProject(); drawBoard(); }, 'small'))); }),
      h('p', { class: 'sub' }, `أنجزت ${project.done.length} من ${project.jobs.length}.`));
  };
  drawImg(null); if (project.jobs.length) drawBoard();
  return h('div', {}, h('h2', {}, 'أعطِ المدير أمرك'), t.el, h('div', { class: 'row' }, btn('📷 أضف صورة', () => file.click(), 'small')), file, imgOut,
    h('div', { class: 'row' }, btn('وزّع المهام', board, 'primary'), btn('أمر جديد', () => { Object.assign(project, { text: '', topic: '', dist: '', days: '', income: '', jobs: [], done: [], pal: null }); saveProject(); show('org'); }, 'small')), out,
    h('p', { class: 'sub' }, 'المدير يقرأ الكلمات المفتاحية ويستخرج الاسم والمسافة والأيام والراتب إن ذكرتها، ويأخذ ألوان الصورة. هذا ليس ذكاء اصطناعي: لا يفهم الجمل ولا محتوى الصورة.'));
}
function toolManager() { return managerPanel(); }

/* ---------- Views ---------- */
const app = document.getElementById('app');
function show(view) {
  window.scrollTo(0, 0); location.hash = view === 'org' ? '' : view;
  const emp = EMPS.find(e => e.id === view || (view === 'design' && e.id === 'design'));
  let body;
  if (view === 'org') body = org();
  else if (view === 'mgr') body = toolManager();
  else if (view === 'admin') body = toolAdmin();
  else if (emp) body = h('div', {}, h('h1', {}, emp.n + ' - ' + emp.r), h('p', { class: 'sub' }, emp.d), project.jobs.includes(emp.id) ? note('أمر المدير', [project.topic, project.pal ? ' (مع ألوان صورتك)' : '']) : null, emp.tool());
  else body = org();
  app.replaceChildren(...[header(), view !== 'org' ? h('div', { class: 'topbar' }, btn('← الهيكل', () => show('org'), 'small')) : null, body, footer()].filter(Boolean));
}
function header() { return h('div', { class: 'hero' }, h('img', { src: 'hero.svg', alt: 'شخص أسود يحمل أدوات عملية' }), h('div', {}, h('h1', {}, 'ديوان'), h('p', { class: 'sub' }, 'شركتك في جيبك: أدوات مجانية تعمل على جوالك بدون إنترنت. بياناتك تبقى على جهازك.'))); }
function footer() {
  return h('div', { class: 'foot' }, note('ما هذا التطبيق وما ليس هو', 'الموظفون هنا أدوات برمجية جاهزة، وليسوا ذكاء اصطناعي ولا أشخاصا. كل شيء يعمل داخل متصفحك، لا حسابات ولا رفع بيانات ولا اتصال بخادم. الحفظ على جهازك فقط، وإذا مسحت بيانات المتصفح تختفي.'),
    installBtn());
}
let deferred = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; const b = document.getElementById('inst'); if (b) b.classList.remove('hidden'); });
function installBtn() { const b = h('button', { id: 'inst', type: 'button', class: 'btn primary ' + (deferred ? '' : 'hidden'), onclick: async () => { if (deferred) { deferred.prompt(); deferred = null; b.classList.add('hidden'); } } }, 'ثبّت التطبيق على جوالك'); return h('div', {}, b, h('p', { class: 'sub' }, 'للتثبيت: في Chrome اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية". في آيفون: زر المشاركة ثم "إضافة إلى الشاشة الرئيسية".')); }
function org() {
  return h('div', {}, managerPanel(), h('h2', {}, 'هيكل الشركة'),
    h('div', { class: 'org' },
      h('button', { type: 'button', class: 'node top', onclick: () => show('mgr') }, h('b', {}, 'المدير'), h('span', {}, 'يستلم أمرك ويوزعه')),
      h('div', { class: 'vline' }),
      h('button', { type: 'button', class: 'node', onclick: () => show('admin') }, h('b', {}, 'الإدارة'), h('span', {}, 'قائمة مهامك')),
      h('div', { class: 'vline' }),
      h('div', { class: 'node dept' }, h('b', {}, 'قسم الموظفين'), h('div', { class: 'emps' }, EMPS.map(e => h('button', { type: 'button', class: 'node', onclick: () => show(e.id) }, h('b', {}, e.n), h('span', {}, e.r)))))));
}
show(EMPS.some(e => '#' + e.id === location.hash) || ['#mgr', '#admin'].includes(location.hash) ? location.hash.slice(1) : 'org');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
