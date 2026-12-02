
const $=s=>document.querySelector(s), app=$('#app');
const API='https://www.googleapis.com/youtube/v3/';
const dec=t=>{const x=document.createElement('textarea');x.innerHTML=String(t??'');return x.value};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BUILTIN_KEY='AIzaSyDSpfndFU6-c1zgqcLOsc8oOQTK5P8d1pk';
localStorage.removeItem('yt_key');
const getKey=()=>BUILTIN_KEY;
function setup(msg){
  app.innerHTML=`<div class="panel"><h2>تعذر التحميل</h2>${msg?`<p class="err">${esc(msg)}</p>`:''}<button id="ks">إعادة المحاولة</button></div>`;
  $('#ks').onclick=()=>home();
}
async function api(path,params){
  const k=getKey(); if(!k) throw new Error('NOKEY');
  const u=new URL(API+path); Object.entries({...params,key:k}).forEach(([a,b])=>u.searchParams.set(a,b));
  const r=await fetch(u); const j=await r.json();
  if(j.error) throw new Error(j.error.message||'خطأ'); return j;
}
function offMsg(){app.innerHTML='<div class="panel"><h2>لا يوجد إنترنت</h2><p>هذه الصفحة تحتاج إنترنت. تقدر تفتح المفضلة أو السجل أو ملفاتك المحفوظة وتشتغل بدون نت.</p><div class="bar"><button data-go="fav">♥ المفضلة</button><button data-go="hist">🕘 السجل</button><button data-go="files">📁 ملفاتي</button></div></div>';app.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>goTab(b.dataset.go))}
function fail(e){ if(!navigator.onLine||/fetch|network/i.test(e.message||'')) return offMsg(); if(e.message==='NOKEY') return setup(); setup('خطأ من قوقل: '+e.message) }
/*FAVHIST*/
const LS=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const favs_=()=>LS('yb_fav',[]), hist_=()=>LS('yb_hist',[]);
const isFav=id=>favs_().some(x=>x.id===id);
window._meta={};
function vcard(it){
  const id=it.id.videoId||it.id; const s=it.snippet;
  const m={id,title:dec(s.title),ch:s.channelTitle,th:(s.thumbnails.medium||s.thumbnails.default).url}; window._meta[id]=m;
  return `<div class="card" data-v="${esc(id)}"><button class="fb ${isFav(id)?'on':''}" data-f="${esc(id)}" title="مفضلة">${isFav(id)?'♥':'♡'}</button><img loading="lazy" src="${esc(m.th)}"><h3>${esc(m.title)}</h3><small>${esc(m.ch)}</small></div>`;
}
function toggleFav(id){
  let f=favs_(); if(f.some(x=>x.id===id)) f=f.filter(x=>x.id!==id); else if(window._meta[id]) f.unshift(window._meta[id]);
  localStorage.setItem('yb_fav',JSON.stringify(f));
  document.querySelectorAll('[data-f="'+id+'"],[data-pf="'+id+'"]').forEach(e=>{const on=isFav(id);e.classList.toggle('on',on);e.textContent=e.hasAttribute('data-pf')?(on?'♥ في المفضلة':'♡ أضف للمفضلة'):(on?'♥':'♡')});
  if((app.querySelector('h2')||{}).textContent==='♥ المفضلة') showFav();
}
function addHist(id){
  const m=window._meta[id]; if(!m) return;
  const h=hist_().filter(x=>x.id!==id); h.unshift(m);
  localStorage.setItem('yb_hist',JSON.stringify(h.slice(0,50)));
}
const asItem=m=>({id:m.id,snippet:{title:m.title,channelTitle:m.ch,thumbnails:{medium:{url:m.th}}}});
function showFav(){
  window._view='fav'; const f=favs_();
  app.innerHTML='<h2>♥ المفضلة</h2>'+(f.length?'<div class="grid">'+f.map(m=>vcard(asItem(m))).join('')+'</div>':'<p class="note">لا توجد فيديوهات في المفضلة. اضغط ♡ على أي فيديو لحفظه.</p>');
  bind(); scrollTo(0,0);
}
function showHist(){
  window._view='hist'; const h=hist_();
  app.innerHTML='<h2>🕘 سجل المشاهدة</h2>'+(h.length?'<div class="bar"><button id="clh">مسح السجل</button></div><br><div class="grid">'+h.map(m=>vcard(asItem(m))).join('')+'</div>':'<p class="note">لم تشاهد أي فيديو بعد.</p>');
  const c=$('#clh'); if(c) c.onclick=()=>{localStorage.removeItem('yb_hist');showHist()};
  bind(); scrollTo(0,0);
}
function ccard(it){const s=it.snippet;return `<div class="ch" data-c="${esc(it.id.channelId)}"><img src="${esc(s.thumbnails.default.url)}"><div><b>${esc(dec(s.title))}</b><br><small class="note">قناة</small></div></div>`}
function bind(){
  app.querySelectorAll('[data-v]').forEach(e=>e.onclick=()=>play(e.dataset.v));
  app.querySelectorAll('[data-c]').forEach(e=>e.onclick=()=>channel(e.dataset.c));
  app.querySelectorAll('[data-f]').forEach(e=>e.onclick=ev=>{ev.stopPropagation();toggleFav(e.dataset.f)});
}
async function search(q){
  if(!getKey()) return setup();
  app.innerHTML='<p class="note">جاري البحث...</p>';
  try{
    const [v,c]=await Promise.all([
      api('search',{part:'snippet',q,type:'video',maxResults:24,safeSearch:'moderate'}),
      api('search',{part:'snippet',q,type:'channel',maxResults:3})]);
    app.innerHTML=(c.items.length?`<h2>قنوات</h2><div class="grid">${c.items.map(ccard).join('')}</div>`:'')+
      `<h2>فيديوهات</h2><div class="grid">${v.items.map(vcard).join('')}</div>`;
    bind();
  }catch(e){fail(e)}
}
async function channel(id){
  try{
    const [c,v]=await Promise.all([api('channels',{part:'snippet',id}),
      api('search',{part:'snippet',channelId:id,type:'video',order:'date',maxResults:24})]);
    app.innerHTML=`<h2>${esc(c.items[0]?.snippet.title)}</h2><div class="grid">${v.items.map(vcard).join('')}</div>`;
    bind(); scrollTo(0,0);
  }catch(e){fail(e)}
}
function play(id){ if(!navigator.onLine){app.querySelector('.player')?.remove();app.insertAdjacentHTML('afterbegin','<div class="panel player"><h2>لا يمكن تشغيل الفيديو بدون إنترنت</h2><p>فيديوهات يوتيوب تحتاج إنترنت. لتشغيل مقاطع بدون نت أضف ملفاتك الخاصة من تبويب 📁 ملفاتي.</p></div>');scrollTo(0,0);return}
  addHist(id);
  const p=document.createElement('div'); p.className='player';
  p.innerHTML=`<div class="frame"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
  p.insertAdjacentHTML('beforeend','<div class="bar"><button data-pf="'+esc(id)+'" class="'+(isFav(id)?'on':'')+'">'+(isFav(id)?'♥ في المفضلة':'♡ أضف للمفضلة')+'</button></div>');
  p.querySelector('[data-pf]').onclick=()=>toggleFav(id);
  app.querySelector('.player')?.remove(); app.prepend(p); scrollTo(0,0);
}
async function home(){
  if(!getKey()) return setup();
  app.innerHTML='<p class="note">جاري التحميل...</p>';
  try{
    const j=await api('videos',{part:'snippet',chart:'mostPopular',maxResults:24,regionCode:'OM'});
    app.innerHTML=`<h2>الأكثر مشاهدة</h2><div class="grid">${j.items.map(vcard).join('')}</div>`;bind();
  }catch(e){fail(e)}
}
$('#f').onsubmit=e=>{e.preventDefault();const q=$('#q').value.trim();q?search(q):home()};
$('#keybtn').style.display='none';

let _mn=null;
function loadJs(u,h){return new Promise((r,j)=>{const e=document.createElement('script');e.src=u;e.integrity=h;e.crossOrigin='anonymous';e.referrerPolicy='no-referrer';e.onload=r;e.onerror=()=>j(new Error('تعذر تحميل المكتبة'));document.head.appendChild(e)})}
async function model(){
  if(_mn) return _mn;
  await loadJs('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js','sha384-vE8hbVJ4lezako5rlvE7bY0BVzWlFhZncPlckrqNwcUQpVtgbENTgZ8TBbnPjZre');
  await loadJs('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js','sha384-oBAqwJ0tv9zzKlbIZyBhhXlEvU/PMrSMqDyOHlEZVC8xWHx4yPySuS7vRikRcYFq');
  _mn=await mobilenet.load({version:1,alpha:1.0}); return _mn;
}
$('#cam').onchange=async e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f) return; if(!/^image\/(jpeg|png|webp|gif|bmp)$/.test(f.type)||f.size>15*1048576){toast('اختر صورة عادية (JPG أو PNG) أصغر من 15 ميجا.');return}
  const url=URL.createObjectURL(f);
  app.innerHTML='<img class="snap" src="'+url+'"><p class="note">جاري تحميل النموذج وتحليل الصورة... (أول مرة قد تستغرق قليلاً)</p>';
  try{
    const img=new Image(); img.src=url; await img.decode();
    const m=await model(); const r=await m.classify(img,5);
    const names=[...new Set(r.map(x=>x.className.split(',')[0].trim()))];
    window._snap='<img class="snap" src="'+url+'"><p>تم التعرف على الصورة. اختر ما تريد البحث عنه:</p><div class="chips">'+
      r.map(x=>'<button data-l="'+esc(x.className.split(',')[0].trim())+'">'+esc(x.className.split(',')[0].trim())+' ('+Math.round(x.probability*100)+'%)</button>').join('')+
      '</div><p class="note">التعرف يقتصر على نحو 1000 نوع من الأشياء الشائعة وقد يخطئ. الكلمات بالإنجليزية.</p>';
    window.showSnap=async l=>{$('#q').value=l;await search(l);app.insertAdjacentHTML('afterbegin',window._snap);app.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>showSnap(b.dataset.l));scrollTo(0,0)};
    showSnap(names[0]);
  }catch(err){app.innerHTML='<div class="panel"><h2>تعذر تحليل الصورة</h2><p class="err">'+esc(err.message||err)+'</p></div>'}
};
$('#gal').onchange=e=>$('#cam').onchange(e);
/*VOICE*/
function toast(m){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=m;t.className='on';clearTimeout(t._h);t._h=setTimeout(()=>t.className='',5000)}
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
$('#mic').onclick=()=>{
  if(!SR) return toast('المتصفح هذا لا يدعم البحث بالصوت. افتح الموقع في Chrome على أندرويد.');
  if(!navigator.onLine) return toast('البحث بالصوت يحتاج إنترنت.');
  if(window._rec){try{window._rec.stop()}catch(e){}return}
  const r=new SR(); window._rec=r; r.lang='ar-OM'; r.interimResults=false; r.maxAlternatives=1; r.continuous=false;
  const mic=$('#mic'); mic.classList.add('rec'); toast('🎤 تكلّم الحين...');
  let got=false;
  r.onresult=ev=>{const t=(ev.results[0]&&ev.results[0][0]&&ev.results[0][0].transcript||'').trim(); if(!t) return; got=true; $('#q').value=t.slice(0,200); toast('بحثت عن: '+t.slice(0,60)); search(t.slice(0,200))};
  r.onerror=ev=>{const m={'not-allowed':'لازم تسمح للمايكروفون من إعدادات المتصفح.','service-not-allowed':'لازم تسمح للمايكروفون من إعدادات المتصفح.','no-speech':'ما سمعت شي. حاول مرة ثانية.','audio-capture':'ما لقيت مايكروفون.','network':'البحث بالصوت يحتاج إنترنت.','language-not-supported':'اللغة غير مدعومة في هذا المتصفح.'}; toast(m[ev.error]||'تعذر البحث بالصوت. اكتب بدلاً من ذلك.')};
  r.onend=()=>{mic.classList.remove('rec');window._rec=null;if(!got&&!$('#toast').textContent.match(/لازم|ما |يحتاج|تعذر|مدعومة/)) toast('ما التقطت كلام. حاول مرة ثانية.')};
  try{r.start()}catch(e){mic.classList.remove('rec');window._rec=null;toast('تعذر تشغيل المايكروفون.')}
};
if(window.top!==window.self){document.body.innerHTML='<p style="padding:20px"><a href="'+location.href+'" target="_top" rel="noopener">افتح الموقع</a></p>'}
/*LOCALFILES*/
const DB=()=>new Promise((res,rej)=>{const r=indexedDB.open('yb_local',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const dbAll=async()=>{const d=await DB();return new Promise((res,rej)=>{const q=d.transaction('files').objectStore('files').getAll();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
const dbPut=async o=>{const d=await DB();return new Promise((res,rej)=>{const t=d.transaction('files','readwrite');t.objectStore('files').add(o);t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})};
const dbDel=async id=>{const d=await DB();return new Promise((res,rej)=>{const t=d.transaction('files','readwrite');t.objectStore('files').delete(id);t.oncomplete=res;t.onerror=()=>rej(t.error)})};
const fmtSize=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
let _lu=null;
async function showFiles(msg){
  window._view='files';
  let list=[]; try{list=await dbAll()}catch(e){msg='تعذر فتح التخزين: '+(e.message||e)}
  app.innerHTML='<h2>📁 ملفاتي</h2><p class="note">أضف مقاطع فيديو أو صوت من جوالك. تنحفظ داخل التطبيق وتشتغل بدون إنترنت.</p>'+
   '<div class="bar"><label class="btn" style="background:#f00;color:#fff;font-weight:600">➕ إضافة ملفات<input type="file" id="lf" accept="video/*,audio/*" multiple hidden></label></div>'+
   (msg?'<p class="'+(/تعذر|لا/.test(msg)?'err':'note')+'">'+esc(msg)+'</p>':'')+
   '<div id="lp"></div>'+(list.length?list.map(f=>'<div class="lf"><div class="n"><b>'+esc(f.name)+'</b><small>'+fmtSize(f.size)+' · '+(f.type.startsWith('audio')?'صوت':'فيديو')+'</small></div><button data-p="'+f.id+'">▶ تشغيل</button><button class="del" data-d="'+f.id+'">حذف</button></div>').join(''):'<p class="note">لا توجد ملفات بعد.</p>');
  $('#lf').onchange=async e=>{
    const fs=[...e.target.files]; e.target.value=''; let ok=0,bad='';
    for(const f of fs){if(!/^(video|audio)\//.test(f.type)){bad='تم تجاهل ملف غير مدعوم: '+f.name;continue}try{await dbPut({name:f.name,type:f.type||'video/mp4',size:f.size,added:Date.now(),blob:f});ok++}catch(err){bad='تعذر حفظ "'+f.name+'" (المساحة ممتلئة أو الملف كبير).';break}}
    try{navigator.storage?.persist?.()}catch(e){}
    showFiles(bad||('تمت إضافة '+ok+' ملف.'));
  };
  app.querySelectorAll('[data-p]').forEach(b=>b.onclick=async()=>{
    const f=list.find(x=>x.id==b.dataset.p); if(_lu) URL.revokeObjectURL(_lu); _lu=URL.createObjectURL(f.blob);
    const tag=f.type.startsWith('audio')?'audio':'video';
    $('#lp').innerHTML='<div class="lp"><'+tag+' controls autoplay playsinline src="'+_lu+'"></'+tag+'><p><b>'+esc(f.name)+'</b></p></div>'; scrollTo(0,0);
  });
  app.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(confirm('حذف هذا الملف من التطبيق؟')){await dbDel(+b.dataset.d);showFiles('تم الحذف.')}});
}
function goTab(t){document.querySelectorAll('#nav button').forEach(x=>x.classList.toggle('on',x.dataset.t===t));
  if(t==='fav') showFav(); else if(t==='hist') showHist(); else if(t==='files') showFiles(); else {window._view='home';$('#q').value='';home()}}
$('#nav').onclick=e=>{const t=e.target.dataset?.t; if(!t) return; goTab(t)};
const offUI=()=>$('#off').classList.toggle('on',!navigator.onLine);
addEventListener('online',offUI);addEventListener('offline',offUI);offUI();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
if(navigator.onLine) home(); else goTab(favs_().length?'fav':'files');
