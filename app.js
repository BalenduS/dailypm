/* Daily PM. Two designs (Dial and Deck) over one set of data.
   Scores and saved questions live in Supabase; drafts, settings and offline copies in localStorage.
   calendar.html shares the same storage keys, so keep their shapes. */
const API = "https://uzflymfutbjfkdcutsif.supabase.co/functions/v1/dailypm-scores";
const HAND = 10; // Deck splits a quiz into hands of ten
const $app = document.getElementById("app"), $dial = document.getElementById("dial"), $sheet = document.getElementById("sheet");
const root = document.documentElement, one = s => $app.querySelector(s), all = s => [...$app.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion:reduce)");
const store = {
  get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch{ return null; } },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} },
  del(k){ try{ localStorage.removeItem(k); }catch{} }
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const todayIST = () => new Date(Date.now()+5.5*3600e3).toISOString().slice(0,10);
const say = (d,o) => new Date(d+"T00:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC",...o});
const deck = () => root.dataset.design === "deck";
const plural = (n,w) => `${n} ${w}${n===1?"":"s"}`;

const I = {
  x:'<path d="M6 6l12 12M18 6L6 18"/>', back:'<path d="M15 5l-7 7 7 7"/>', next:'<path d="M9 5l7 7-7 7"/>', tick:'<path d="M5 12.500l4.500 4.500L19 7"/>',
  cog:'<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- colours of the Deck ---------- */
const INK = "#111113", TONE = {
  "Metrics":["#1f5ce0","#fff"], "Estimation":["#ffc933",INK], "Execution":["#ff9ec2",INK], "Product Sense":["#ff7a57",INK], "AI Product":["#bba8ff",INK],
  "Strategy":["#6fd6ae",INK], "Behavioural":["#86cbff",INK], "Experimentation":["#d8ee6a",INK], "Technology":["#2b2f45","#fff"], "Growth":["#ffb98c",INK], "Current Events":["#fff",INK]
};
const tone = t => { const [c,k] = TONE[t] || TONE.Growth; return `--c:${c};--k:${k};--veil:${k==="#fff"?"#000":"#fff"}`; };
const COVERS = ["#ff6a45","#ffc933","#86cbff","#bba8ff","#6fd6ae","#ff9ec2","#d8ee6a"];

/* ---------- data ---------- */
let index = {quizzes:[]}, attempts = [], marks = new Set(), pending = store.get("dpm:pending") || {};
let quiz = null, st = null;
const cache = {};
const api = body => fetch(API, body ? {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)} : {cache:"no-store"});
async function loadScores(){
  try{
    const r = await api(); if(!r.ok) throw 0; const d = await r.json();
    attempts = d.attempts||[]; marks = new Set((d.bookmarks||[]).map(b=>b.question_id));
    store.set("dpm:attempts",attempts); store.set("dpm:bookmarks",[...marks]);
  }catch{ attempts = store.get("dpm:attempts")||[]; marks = new Set(store.get("dpm:bookmarks")||[]); }
}
async function loadIndex(){
  try{ const r = await fetch("quizzes/index.json?t="+Date.now(),{cache:"no-store"}); if(!r.ok) throw 0; index = await r.json(); store.set("dpm:index",index); }
  catch{ index = store.get("dpm:index") || index; }
}
async function getQuiz(d){
  if(cache[d]) return cache[d];
  try{ const r = await fetch(`quizzes/${d}.json?t=${Date.now()}`,{cache:"no-store"}); if(r.ok) return cache[d] = await r.json(); }catch{}
  return null;
}
async function saveScore(p){
  try{ const r = await api(p); if(r.ok || r.status===409){ delete pending[p.quiz_date]; store.set("dpm:pending",pending); return true; } }catch{}
  pending[p.quiz_date] = p; store.set("dpm:pending",pending); return false;
}
async function syncPending(){
  pending = store.get("dpm:pending") || {}; let sent = false;
  for(const p of Object.values(pending)) sent = await saveScore(p) || sent;
  if(sent) await loadScores();
}
const doneOf = d => attempts.find(a=>a.quiz_date===d) || pending[d];
const everyDone = () => [...attempts, ...Object.values(pending).filter(p=>!attempts.some(a=>a.quiz_date===p.quiz_date))];
const draftOf = d => { const s = store.get("dpm:draft:"+d); return s && Object.keys(s.answers||{}).length ? s : null; };
const saveDraft = () => store.set("dpm:draft:"+quiz.date,st);
function streak(){
  const x = new Date(todayIST()+"T00:00:00Z"), key = () => x.toISOString().slice(0,10); let n = 0;
  if(!doneOf(key())) x.setUTCDate(x.getUTCDate()-1);
  while(doneOf(key())){ n++; x.setUTCDate(x.getUTCDate()-1); }
  return n;
}
function topics(){
  const t = {};
  everyDone().forEach(a=>Object.entries(a.topic_scores||{}).forEach(([k,v])=>{ const x = t[k] ||= {name:k,right:0,total:0}; x.right += v.correct; x.total += v.total; }));
  return Object.values(t).filter(x=>x.total>=5).sort((a,b)=>a.right/a.total-b.right/b.total);
}
function minutes(count){ // typical time, from past quizzes
  const p = everyDone().filter(a=>a.duration_seconds>60).map(a=>a.duration_seconds/a.total).sort((a,b)=>a-b);
  return Math.max(1,Math.round((p.length ? p[p.length>>1] : 34)*count/60));
}

/* ---------- small parts ---------- */
let toastEl;
function toast(m){ toastEl?.remove(); const t = toastEl = document.createElement("div"); t.className = "toast"; t.setAttribute("role","status"); t.textContent = m; document.body.append(t); setTimeout(()=>t.remove(),3000); }
const saveBtn = id => { const on = marks.has(id); return `<button class="save" data-save="${id}" aria-pressed="${on}" aria-label="Save question"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.300L6 20V5a1 1 0 0 1 1-1z"/></svg></button>`; };
async function toggleSave(id){
  const flip = on => { on ? marks.add(id) : marks.delete(id); store.set("dpm:bookmarks",[...marks]); document.querySelectorAll(`[data-save="${id}"]`).forEach(b=>b.setAttribute("aria-pressed",on)); };
  const on = !marks.has(id); flip(on);
  try{ const r = await api({action:"bookmark",question_id:id,on}); if(!r.ok) throw 0; toast(on?"Saved":"Removed from saved"); }
  catch{ flip(!on); toast("Couldn't update. Check your connection."); }
}
document.addEventListener("click", e=>{ const b = e.target.closest("[data-save]"); if(b) toggleSave(b.dataset.save); });
function sheet(html, wire){
  $sheet.innerHTML = html; if(!$sheet.open) $sheet.showModal();
  $sheet.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$sheet.close()); wire?.($sheet);
}
$sheet.addEventListener("click", e=>{ if(e.target===$sheet){ const r = $sheet.getBoundingClientRect(); if(e.clientY<r.top || e.clientY>r.bottom || e.clientX<r.left || e.clientX>r.right) $sheet.close(); } });
function countUp(el,to){
  if(!el || calm.matches) return; const t0 = performance.now(); el.textContent = 0;
  (function f(t){ const p = Math.min(1,Math.max(0,(t-t0)/900)); el.textContent = Math.round(to*(1-(1-p)**3)); if(p<1 && el.isConnected) requestAnimationFrame(f); })(t0);
}
const backBar = (right="") => `<div class="bar"><button class="icon" data-go="" aria-label="Back to today">${ic("back")}</button>${right}</div>`;
const go = h => { if(location.hash.replace(/^#/,"")===h) route(); else location.hash = h; };
$app.addEventListener("click", e=>{ const b = e.target.closest("[data-go]"); if(b) go(b.dataset.go); });

/* ---------- the dial ---------- */
let ticks = [];
function paintDial(n, cls, stagger){
  if(ticks.length!==n){
    $dial.innerHTML = `<svg viewBox="0 0 200 200" width="300" height="300">${Array.from({length:n},(_,k)=>`<g transform="rotate(${k*360/n} 100 100)"><line x1="100" y1="7" x2="100" y2="23" style="transform-origin:100px 7px"/></g>`).join("")}</svg>`;
    ticks = [...$dial.querySelectorAll("line")];
  }
  ticks.forEach((l,k)=>{ const c = cls(k); l.style.setProperty("--t",stagger?`${.35+k*.025}s`:"0s"); l.setAttribute("class",c); l.style.transform = c==="no" ? "scaleY(.4)" : ""; });
}
function placeDial(move){
  const s = one(".dial-slot"), was = $dial.classList.contains("off");
  if(!s){ $dial.classList.add("off"); return; }
  const r = s.getBoundingClientRect(), w = r.width;
  $dial.classList.toggle("snap", was || !move);
  $dial.classList.toggle("mini", w<100);
  $dial.style.transform = `translate(${r.left+scrollX}px,${r.top+scrollY}px) scale(${w/300})`;
  $dial.classList.remove("off");
}
addEventListener("resize", ()=>placeDial(false));
const flagsOf = (q,a) => q.questions.map(x=>(a.answers||{})[x.id]===x.answer);

/* ---------- today ---------- */
function renderHome(){
  const q = index.quizzes[0];
  if(!q){ $app.innerHTML = `<div class="home"><div class="empty"><h2>Can't load the quizzes</h2><p class="muted">Check your connection, then reopen the app.</p></div></div>`; return; }
  const a = doneOf(q.date), dr = !a && draftOf(q.date), n = dr ? Object.keys(dr.answers).length : 0, now = q.date===todayIST(), D = deck(), s = streak();
  const hands = Math.ceil(q.count/HAND), left = q.count-n;
  const date = say(q.date,{weekday:"long",day:"numeric",month:"long"});
  const notes = [now ? "" : "Today's quiz arrives by 8 in the morning", s>1 ? `${s}-day streak` : ""].filter(Boolean).join(". ");
  const act = a ? "See your result" : D ? (n ? `Carry on, ${left} left` : q.count>HAND ? `Deal the first ${HAND}` : "Deal the cards") : n ? "Resume" : "Start";
  const c = +q.date.slice(8)%COVERS.length, col = k => COVERS[(c+k)%COVERS.length];
  const answered = new Set(Object.keys(dr?.answers||{}).map(id=>+id.slice(-2)-1));
  $app.innerHTML = `<div class="home">
    <header><div><h1>${now?"Today":"Latest"}</h1><div class="small muted">${date}</div></div><button class="icon" data-go="/settings" aria-label="Settings">${ic("cog")}</button></header>
    ${D ? `<div class="fan">
        <i style="background:${col(3)};--x:11px;--y:-22px;--r:10deg"></i><i style="background:${col(2)};--x:-10px;--y:-14px;--r:-6deg"></i><i style="background:${col(1)};--x:9px;--y:-9px;--r:5deg"></i>
        <button class="cover" id="cover" style="background:${col(0)};color:${INK};--x:0px;--y:0px;--r:0deg"><span style="display:flex;justify-content:space-between;align-items:flex-start"><span class="day num">${+q.date.slice(8)}</span><span class="small num" style="font-weight:600">${a?`${a.score} of ${a.total}`:plural(q.count,"card")}</span></span><span class="t">${esc(q.theme)}</span></button></div>
      <div class="stack end rise">
        ${a ? "" : `<div class="hands" role="img" aria-label="${n} of ${q.count} answered" style="flex:none">${handBars(i=>answered.has(i),q.count)}</div>`}
        <p class="small muted" style="text-align:center">${notes || (a ? `Done in ${Math.max(1,Math.round(a.duration_seconds/60))} min` : n ? `${plural(left,"card")} left, about ${plural(minutes(left),"minute")}` : hands>1 ? `${hands} hands of ${HAND}, about ${minutes(HAND)} minutes each` : `About ${minutes(q.count)} minutes`)}</p>
        <button class="pill" id="start">${act}</button>
        <div class="two">${tile("/all","Quizzes",`${everyDone().length} of ${index.quizzes.length}`)}${tile("cal","Calendar","By date")}${tile("/dump","Saved",plural(marks.size,"card"))}</div>
      </div>`
    : `<div class="dial-slot"><div class="big num" id="n">${a?a.score:n||q.count}</div><div class="small muted">${a?`of ${a.total}`:n?`of ${q.count} answered`:`questions, ${minutes(q.count)} min`}</div></div>
      <div class="rise"><h2 class="theme">${esc(q.theme)}</h2>${notes?`<p class="small muted note">${notes}</p>`:""}</div>
      <button class="pill rise" id="start" style="--d:.06s">${act}</button>
      <div class="group end rise" style="--d:.12s">${row("/all","All quizzes",`${everyDone().length} of ${index.quizzes.length} done`)}${row("cal","Calendar","")}${row("/dump","Saved questions",marks.size||"")}</div>`}
  </div>`;
  const start = () => { const cv = one("#cover"); if(cv && !a && !calm.matches){ cv.classList.add("fly"); setTimeout(()=>go("/q/"+q.date),240); } else go("/q/"+q.date); };
  one("#start").onclick = start; if(D) one("#cover").onclick = start;
  all("[data-cal]").forEach(b=>b.onclick=()=>location.href="calendar.html");
  if(!D){
    paintDial(q.count, k => a ? (k<a.score?"ok":"idle") : n ? (answered.has(k)?"on":"idle") : "");
    if(a) getQuiz(q.date).then(z=>{ if(z && one("#start") && !deck()){ const f = flagsOf(z,a); paintDial(f.length,k=>f[k]?"ok":"no"); } });
  }
}
const link = h => h==="cal" ? "data-cal" : `data-go="${h}"`;
const row = (h,t,v) => `<button class="row" ${link(h)}><span>${t}</span><span class="v num">${v}${ic("next")}</span></button>`;
const tile = (h,t,v) => `<button class="tile" ${link(h)}><b>${t}</b><span class="num">${v}</span></button>`;
function handBars(has,count){
  return Array.from({length:Math.ceil(count/HAND)},(_,h)=>{ const size = Math.min(HAND,count-h*HAND); let k = 0; for(let i=0;i<size;i++) if(has(h*HAND+i)) k++; return `<i style="--p:${k/size*100}%"></i>`; }).join("");
}

/* ---------- quiz ---------- */
const isAns = q => st.answers[q.id]!==undefined;
const count = () => Object.keys(st.answers).length;
const isRight = q => st.answers[q.id]===q.answer;
const tally = qs => `${qs.filter(isRight).length} of ${qs.filter(isAns).length} right`;
/* The options. Your first pick is final: it locks them and opens the answer underneath. */
function optsHTML(q){
  const k = st.answers[q.id];
  if(k===undefined) return `<div class="opts">${q.options.map((o,j)=>`<button class="opt" data-k="${j}">${esc(o)}</button>`).join("")}</div>`;
  const ok = k===q.answer;
  return `<div class="opts done">${q.options.map((o,j)=>{ const c = j===q.answer?"ok":j===k?"no":""; return `<div class="opt ${c}"><span>${esc(o)}${c==="no"?` <span class="miss small">Your pick</span>`:""}</span>${c?ic(c==="ok"?"tick":"x"):""}</div>`; }).join("")}</div>
    <div class="fb"><h3 class="${ok?"hit":"miss"}">${ok?"Right":"Not this time"}</h3>${whyHTML(q,k)}</div>`;
}
const lenOf = q => { const n = q.question.length+q.options.join("").length; return n>560?"len3":n>330?"len2":""; };
function renderQuiz(){
  const D = deck(); cards.clear();
  $app.innerHTML = `<div class="quiz">
    <header><button class="icon" data-go="" aria-label="Close, your answers are saved">${ic("x")}</button>
      ${D ? `<div class="hands" id="hands">${handBars(()=>false,quiz.questions.length)}</div><div class="small muted num" id="c"></div>` : `<div class="c small muted num" id="c"></div><div class="dial-slot"></div>`}</header>
    <div class="${D?"stage":"scroll"}" id="body"></div>
    <footer><button class="icon" id="prev" aria-label="Previous question">${ic("back")}</button><button class="pill" id="mid"></button><button class="icon" id="next" aria-label="Next question">${ic("next")}</button></footer>
  </div>`;
  one("#prev").onclick = ()=>move(st.i-1); one("#next").onclick = ()=>move(st.i+1);
  one("#mid").onclick = ()=>{ if(count()===quiz.questions.length) submit(); else if(isAns(quiz.questions[st.i])) onward(); else overview(); };
  show(1);
}
function paintChrome(){
  const qs = quiz.questions, n = count(), full = n===qs.length;
  one("#prev").disabled = st.i===0; one("#next").disabled = st.i===qs.length-1;
  const m = one("#mid"); const q = qs[st.i], seen = isAns(q);
  m.className = "pill num"+(full||seen?"":" soft"); m.textContent = full ? "See your score" : seen ? "Next question" : `${n} of ${qs.length} answered`;
  m.setAttribute("aria-label",(seen ? (isRight(q)?"Right. ":"Not this time. ") : "")+m.textContent);
  const right = part => part.some(isAns) ? `, ${part.filter(isRight).length} right` : "";
  if(deck()){
    const h = Math.floor(st.i/HAND), size = Math.min(HAND,qs.length-h*HAND);
    one("#c").textContent = `${st.i%HAND+1} of ${size}`+right(qs.slice(h*HAND,h*HAND+HAND));
    one("#hands").querySelectorAll("i").forEach((b,k)=>{ const part = qs.slice(k*HAND,k*HAND+HAND); b.style.setProperty("--p",part.filter(isAns).length/part.length*100+"%"); });
  }else{
    one("#c").textContent = `${st.i+1} of ${qs.length}`+right(qs);
    paintDial(qs.length, k => isAns(qs[k]) ? (isRight(qs[k])?"ok":"no") : k===st.i ? "cur" : "idle");
  }
}
function show(dir){
  const q = quiz.questions[st.i];
  if(deck()) syncCards();
  else{
    const b = one("#body"); b.scrollTop = 0;
    b.innerHTML = `<div class="q ${lenOf(q)} ${dir<0?"back":""}"><div><div class="qtop"><span class="small muted">${esc(q.topic)}, ${esc(q.difficulty)}</span>${saveBtn(q.id)}</div><h2 tabindex="-1">${esc(q.question)}</h2></div>${optsHTML(q)}</div>`;
    wireOpts(b);
  }
  paintChrome();
  (deck()?cards.get(st.i):one("#body")).querySelector("h2").focus({preventScroll:true});
}
const wireOpts = el => el.querySelectorAll(".opt").forEach(b=>b.onclick=()=>choose(+b.dataset.k));
function move(i){
  if(i<0 || i>=quiz.questions.length) return; picked = false;
  const dir = i-st.i; st.i = i; saveDraft(); show(dir);
}
let picked = false; // true while the answer on screen was given just now
function choose(k){
  const q = quiz.questions[st.i]; if(isAns(q)) return;
  st.answers[q.id] = k; saveDraft(); picked = true;
  const box = deck() ? cards.get(st.i).firstElementChild : one("#body"), old = box.querySelector(".opts"), from = old.getBoundingClientRect().top;
  old.insertAdjacentHTML("afterend",optsHTML(q)); old.remove();
  // Bring the explanation into view, but keep the right answer on screen with it.
  const at = el => el.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop, opts = box.querySelector(".opts"), fb = box.querySelector(".fb"), H = box.clientHeight;
  box.scrollTop = Math.max(at(fb)+110-H, Math.min(at(fb)+fb.offsetHeight+16-H, at(opts.querySelector(".ok,.no"))-12)); box.onscroll?.();
  if(!calm.matches) opts.animate([{transform:`translateY(${from-opts.getBoundingClientRect().top}px)`},{transform:"none"}],{duration:420,easing:"cubic-bezier(.2,.9,.3,1)"});
  paintChrome(); one("#mid").focus({preventScroll:true});
}
function onward(){ // to the next unanswered question
  const qs = quiz.questions, all = [...qs.keys()], h = Math.floor(st.i/HAND), over = deck() && picked && qs.slice(h*HAND,h*HAND+HAND).every(isAns);
  move(all.slice(st.i+1).concat(all.slice(0,st.i)).find(x=>!isAns(qs[x]))); if(over) handOver(h);
}
function handOver(h){
  const left = quiz.questions.length-count();
  sheet(`<h2>Hand ${h+1}: ${tally(quiz.questions.slice(h*HAND,h*HAND+HAND))}</h2><p class="muted" style="margin-top:8px">${left} cards to go, about ${minutes(left)} minutes. Your answers are saved, so you can stop here and come back.</p>
    <div class="stack"><button class="pill" data-close>Deal the next ${Math.min(HAND,left)}</button><button class="pill soft" id="rest">Take a break</button></div>`, s=>s.querySelector("#rest").onclick=()=>{ s.close(); go(""); });
}
function overview(){
  const qs = quiz.questions, n = count(), left = qs.length-n;
  sheet(`<h2>${n} of ${qs.length} answered</h2><p class="muted" style="margin-top:6px">Tap a number to go to that question.</p>
    <div class="jump num">${qs.map((q,i)=>`<button data-j="${i}" class="${isAns(q)?"done":""} ${i===st.i?"cur":""}" aria-label="Question ${i+1}, ${isAns(q)?"answered":"not answered"}">${i+1}</button>`).join("")}</div>
    <div class="stack"><button class="pill" data-close>Keep going</button><button class="pill soft" id="fin" ${n?"":"disabled"}>${n?`Finish now, ${left} ${left===1?"counts":"count"} as wrong`:"Finish now"}</button></div>`, s=>{
    s.querySelectorAll("[data-j]").forEach(b=>b.onclick=()=>{ s.close(); move(+b.dataset.j); });
    s.querySelector("#fin").onclick = ()=>{ s.close(); submit(); };
  });
}

/* the pile of cards: the current one, two beneath it, and the one just thrown */
const cards = new Map();
function syncCards(){
  const stage = one("#body"), qs = quiz.questions, i = st.i, want = [i-1,i,i+1,i+2].filter(k=>k>=0 && k<qs.length);
  want.forEach(k=>{
    if(cards.has(k)) return;
    const q = qs[k], el = document.createElement("div"); el.className = "card "+(k<i?"gone":"p3"); el.style.cssText = tone(q.topic)+`;z-index:${100-k}`;
    el.innerHTML = `<div class="in"><div class="body ${lenOf(q)}"><div class="qtop"><span class="small" style="font-weight:600">${esc(q.topic)}, ${esc(q.difficulty)}</span>${saveBtn(q.id)}</div><h2 tabindex="-1">${esc(q.question)}</h2>${optsHTML(q)}</div></div>`;
    wireOpts(el); stage.append(el); cards.set(k,el);
    const box = el.firstElementChild, more = () => el.classList.toggle("more",box.scrollHeight-box.scrollTop-box.clientHeight>12); box.onscroll = more; more();
  });
  void stage.offsetWidth; // let new cards take their starting place before they move
  cards.forEach((el,k)=>{
    const d = k-i;
    el.className = "card "+(d<0?"gone":"p"+Math.min(d,3)); el.inert = d!==0;
    if(!want.includes(k)){ cards.delete(k); setTimeout(()=>el.remove(),600); }
  });
}

async function submit(){
  const m = one("#mid"); if(m.disabled) return; m.disabled = true; m.className = "pill"; m.textContent = "Saving";
  const z = quiz, topic_scores = {}; let score = 0;
  z.questions.forEach(q=>{ const ok = st.answers[q.id]===q.answer, t = topic_scores[q.topic] ||= {correct:0,total:0}; t.total++; if(ok){ score++; t.correct++; } });
  const p = {quiz_date:z.date,score,total:z.questions.length,answers:st.answers,topic_scores,duration_seconds:Math.min(86399,Math.round((Date.now()-(st.started||Date.now()))/1000))};
  const ok = await saveScore(p); store.del("dpm:draft:"+z.date);
  if(ok){ await loadScores(); if(!doneOf(z.date)) attempts.push(p); }
  if(quiz===z) renderResult(true);
}

/* ---------- result ---------- */
let filter = "miss";
function renderResult(){
  st = null; const a = doneOf(quiz.date), qs = quiz.questions, f = flagsOf(quiz,a), miss = f.filter(x=>!x).length, D = deck(), pct = a.score/a.total;
  filter = miss ? "miss" : "all"; const tries = {}; let replay = false;
  const head = pct===1?"Every single one.":pct>=.8?"Strong round.":pct>=.6?"Solid, with gaps to close.":"Good reps. Read the misses.";
  const weak = topics()[0], mins = a.duration_seconds ? `, in ${Math.max(1,Math.round(a.duration_seconds/60))} min` : "";
  const msg = `${weak && weak.right<weak.total ? `${esc(weak.name)} is the one to practise: ${weak.right} of ${weak.total} so far.` : ""}${pending[quiz.date]?" This score is saved on this phone and will sync when you're online.":""}`;
  const ts = Object.entries(a.topic_scores||{}).sort((x,y)=>x[1].correct/x[1].total-y[1].correct/y[1].total);
  $app.innerHTML = `<div class="wrap">${backBar(`<span class="small muted">${say(quiz.date,{weekday:"short",day:"numeric",month:"long"})}</span>`)}
    <div class="hero">${D ? `<div class="tally rise"><span class="big num" id="n">${a.score}</span><span class="muted num">of ${a.total}${mins}</span></div><div class="minis" role="img" aria-label="${a.score} right, ${miss} missed">${f.map((x,k)=>`<i class="${x?"":"no"}" style="--n:${k}"></i>`).join("")}</div>`
      : `<div class="dial-slot"><div class="big num" id="n">${a.score}</div><div class="small muted num">of ${a.total}${mins}</div></div>`}
      <h2 class="rise" style="--d:.5s">${head}</h2>${msg?`<p class="muted rise" style="--d:.58s">${msg}</p>`:""}</div>
    ${miss?`<button class="pill rise" id="rev" style="--d:.66s;margin-top:18px">${D?`Replay the ${miss} you missed`:`Review ${miss} ${miss===1?"miss":"misses"}`}</button>`:""}
    <h2 class="sec">By topic</h2><div class="group">${ts.map(([t,v])=>topicRow(t,v.correct,v.total)).join("")}</div>
    <h2 class="sec" id="list">Questions</h2>
    <div class="chips"><button data-f="miss" ${miss?"":"disabled"}>Missed ${miss}</button><button data-f="all">All ${qs.length}</button><button data-f="hit" ${miss===qs.length?"disabled":""}>Right ${qs.length-miss}</button></div>
    <div id="rv"></div></div>`;
  const draw = () => {
    all("[data-f]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.f===filter));
    one("#rv").innerHTML = qs.map((q,i)=>filter==="all" || (filter==="miss")===!f[i] ? review(q,`${i+1}. ${esc(q.topic)}`, replay && !f[i] ? {tryIt:true,pick:tries[q.id]} : {pick:a.answers?.[q.id],show:true}) : "").join("");
    all("[data-try]").forEach(b=>b.onclick=()=>{ tries[b.dataset.try] = +b.dataset.k; const y = scrollY; draw(); scrollTo(0,y); });
  };
  all("[data-f]").forEach(b=>b.onclick=()=>{ filter = b.dataset.f; replay = false; draw(); });
  if(miss) one("#rev").onclick = ()=>{ filter = "miss"; replay = D; draw(); const y = one("#list").getBoundingClientRect().top+scrollY-84; scrollTo({top:y,behavior:calm.matches?"auto":"smooth"}); };
  draw(); scrollTo(0,0); if(!D) paintDial(qs.length,k=>f[k]?"ok":"no",true); placeDial(true); countUp(one("#n"),a.score);
}
const topicRow = (t,c,n) => `<div class="topic"><div><span>${esc(t)}</span><span class="muted num">${c} of ${n}</span></div><div class="meter"><i style="--p:${c/n*100}%"></i></div></div>`;
const whyHTML = (q,pick) => `${pick!==undefined && pick!==null && pick!==q.answer ? `<p><b class="miss">Why not your pick</b>${esc((q.rationales?.[pick]||"").replace(/^Wrong: ?/,"").replace(/^./,c=>c.toUpperCase()))}</p>` : ""}
      <p><b>Why it's right</b>${esc(q.explanation)}</p>${q.interview_tip?`<p><b>In interviews</b>${esc(q.interview_tip)}</p>`:""}${/^https?:/.test(q.source||"")?`<p><a href="${esc(q.source)}" target="_blank" rel="noopener">Read the source</a></p>`:""}`;
/* One question with its answer. tryIt hides the answer until you pick. */
function review(q,label,{pick,tryIt,show,was}={}){
  const open = show || pick!==undefined, blank = pick===undefined || pick===null, ok = pick===q.answer;
  const state = !open ? "" : blank ? (was!==undefined||tryIt!==undefined?"":`<span class="miss">, skipped</span>`) : ok ? `<span class="hit">, right</span>` : `<span class="miss">, missed</span>`;
  return `<article class="rv" style="${tone(q.topic)}"><div class="face"><div class="qtop"><span class="small muted">${label}${deck()?state.replace(/ class="\w+"/,""):state}</span>${saveBtn(q.id)}</div><h3>${esc(q.question)}</h3></div>
    ${!open ? `<div class="opts">${q.options.map((o,k)=>`<button class="opt" data-try="${q.id}" data-k="${k}">${esc(o)}</button>`).join("")}</div>`
    : `<ul>${q.options.map((o,k)=>{ const c = k===q.answer?"ok":k===pick?"no":""; return `<li class="${c}">${ic(c==="no"?"x":"tick")}<span>${esc(o)}${c==="no"?` <span class="miss small">Your pick</span>`:""}</span></li>`; }).join("")}</ul>
      ${whyHTML(q,pick)}`}
  </article>`;
}

/* ---------- all quizzes ---------- */
function renderAll(){
  const d = everyDone(), p = d.map(a=>a.score/a.total), avg = p.length ? Math.round(p.reduce((x,y)=>x+y,0)/p.length*100)+"%" : "–", best = p.length ? Math.round(Math.max(...p)*100)+"%" : "–", t = topics();
  const months = {}; index.quizzes.forEach(q=>(months[q.date.slice(0,7)] ||= []).push(q));
  $app.innerHTML = `<div class="wrap">${backBar()}<div class="lead"><h1>All quizzes</h1></div>
    <div class="stats num"><div><b>${d.length}</b><span>done of ${index.quizzes.length}</span></div><div><b>${avg}</b><span>average</span></div><div><b>${best}</b><span>best</span></div></div>
    ${t.length?`<h2 class="sec">Practise first</h2><div class="group">${t.slice(0,4).map(x=>topicRow(x.name,x.right,x.total)).join("")}</div>`:""}
    ${Object.entries(months).map(([m,list])=>`<h2 class="sec">${say(m+"-01",{month:"long",year:"numeric"})}</h2><div class="group">${list.map(q=>{ const a = doneOf(q.date), s = !a && draftOf(q.date);
      return `<button class="row qz" data-go="/q/${q.date}" aria-label="${say(q.date,{day:"numeric",month:"long"})}: ${esc(q.theme)}. ${a?`${a.score} of ${a.total}`:s?"Started":"Not taken"}"><span class="d num">${+q.date.slice(8)}</span><span class="m">${esc(q.theme)}</span><span class="v num">${a?`<b style="color:var(--blue-text)">${a.score}/${a.total}</b>`:s?`${Object.keys(s.answers).length}/${q.count}`:""}${ic("next")}</span></button>`; }).join("")}</div>`).join("")}</div>`;
}

/* ---------- saved questions ---------- */
const dump = {topic:"All",tries:{},reveal:false};
async function renderDump(){
  if(!one("#dump")) $app.innerHTML = `<div class="wrap" id="dump">${backBar()}<div class="lead"><h1>Saved questions</h1><p class="muted">Loading</p></div></div>`;
  const dates = [...new Set([...marks].map(id=>id.slice(0,10)))].sort().reverse(); await Promise.all(dates.map(getQuiz));
  if(location.hash!=="#/dump") return;
  const items = dates.flatMap(d=>(cache[d]?.questions||[]).filter(q=>marks.has(q.id)).map(q=>({q,d,was:doneOf(d)?.answers?.[q.id]})));
  const ts = ["All",...new Set(items.map(x=>x.q.topic))]; if(!ts.includes(dump.topic)) dump.topic = "All";
  const list = items.filter(x=>dump.topic==="All" || x.q.topic===dump.topic), missing = marks.size-items.length;
  $app.innerHTML = `<div class="wrap" id="dump">${backBar(items.length?`<button class="pill soft small" id="reveal" style="width:auto;min-height:44px;padding:0 18px">${dump.reveal?"Hide answers":"Show answers"}</button>`:"")}
    <div class="lead"><h1>Saved questions</h1><p class="muted">${items.length?`${items.length} to revise. Pick an answer to check yourself.`:""}${missing?` ${missing} couldn't load.`:""}</p></div>
    ${items.length?`<div class="chips">${ts.map(t=>`<button data-t="${esc(t)}" aria-pressed="${t===dump.topic}">${esc(t)}</button>`).join("")}</div>`:`<div class="empty"><h2>Nothing saved yet</h2><p class="muted">Tap the bookmark on any question and it waits for you here.</p></div>`}
    ${list.map(({q,d,was})=>review(q,`${say(d,{day:"numeric",month:"short"})}, ${esc(q.topic)}`,{pick:dump.tries[q.id],show:dump.reveal,tryIt:true,was})).join("")}
    ${Object.keys(dump.tries).length?`<button class="pill soft" id="reset">Reset my picks</button>`:""}</div>`;
  const again = () => { const y = scrollY; renderDump().then(()=>scrollTo(0,y)); };
  all("[data-t]").forEach(b=>b.onclick=()=>{ dump.topic = b.dataset.t; again(); });
  all("[data-try]").forEach(b=>b.onclick=()=>{ dump.tries[b.dataset.try] = +b.dataset.k; again(); });
  if(items.length) one("#reveal").onclick = ()=>{ dump.reveal = !dump.reveal; again(); };
  const r = one("#reset"); if(r) r.onclick = ()=>{ dump.tries = {}; again(); };
}

/* ---------- settings ---------- */
function renderSettings(){
  const D = deck(), t = store.get("dpm:theme")||"auto";
  $app.innerHTML = `<div class="wrap">${backBar()}<div class="lead"><h1>Settings</h1></div>
    <h2 class="sec" style="margin-top:0">Design</h2>
    <div class="pick" role="radiogroup" aria-label="Design">
      <button role="radio" data-design-pick="dial" aria-checked="${!D}"><div class="pv" style="--pbg:light-dark(#fff,#000)"><svg viewBox="0 0 200 200" aria-hidden="true">${Array.from({length:30},(_,k)=>`<line x1="100" y1="7" x2="100" y2="25" transform="rotate(${k*12} 100 100)" style="--n:${k}"/>`).join("")}</svg></div><b>Dial</b><span>One ring, 30 marks</span></button>
      <button role="radio" data-design-pick="deck" aria-checked="${D}"><div class="pv dk" style="--pbg:light-dark(#e8e8ec,#0c0c0e)"><i style="--c:#ffc933;--x:-10px;--y:-6px;--r:-9deg"></i><i style="--c:#1f5ce0;--x:9px;--y:-4px;--r:8deg"></i><i style="--c:#ff6a45;--x:0px;--y:0px;--r:0deg"></i></div><b>Deck</b><span>Cards, in hands of 10</span></button>
    </div>
    <h2 class="sec">Appearance</h2>
    <div class="seg" role="radiogroup" aria-label="Appearance">${[["auto","Automatic"],["light","Light"],["dark","Dark"]].map(([k,n])=>`<button role="radio" data-theme-pick="${k}" aria-checked="${t===k}">${n}</button>`).join("")}</div>
    <p class="small muted" style="margin-top:20px">These choices are kept on this device. You can switch at any time, even in the middle of a quiz, without losing answers.</p></div>`;
  const swap = f => { const y = scrollY, run = () => { f(); tint(); renderSettings(); scrollTo(0,y); }; document.startViewTransition && !calm.matches ? document.startViewTransition(run) : run(); };
  all("[data-design-pick]").forEach(b=>b.onclick=()=>swap(()=>{ root.dataset.design = b.dataset.designPick; store.set("dpm:design",root.dataset.design); }));
  all("[data-theme-pick]").forEach(b=>b.onclick=()=>swap(()=>{ const k = b.dataset.themePick; if(k==="auto"){ delete root.dataset.theme; store.del("dpm:theme"); } else { root.dataset.theme = k; store.set("dpm:theme",k); } }));
}
function tint(){ document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.body).backgroundColor; }
matchMedia("(prefers-color-scheme:dark)").addEventListener("change",tint);

/* ---------- routing ---------- */
let turn = 0;
async function route(){
  const me = ++turn, h = location.hash.slice(1), m = h.match(/^\/q\/(\d{4}-\d{2}-\d{2})$/); if($sheet.open) $sheet.close();
  if(m){
    const z = await getQuiz(m[1]); if(me!==turn) return; quiz = z;
    if(!z){ $app.innerHTML = `<div class="wrap">${backBar()}<div class="empty"><h2>Can't load this quiz</h2><p class="muted">Check your connection and try again.</p></div></div>`; placeDial(); return; }
    if(doneOf(z.date)) return renderResult();
    st = store.get("dpm:draft:"+z.date) || {answers:{},i:0,started:Date.now()}; st.i = Math.min(Math.max(st.i|0,0),z.questions.length-1);
    scrollTo(0,0); renderQuiz();
  }else{
    quiz = st = null; if(h!=="/dump") scrollTo(0,0);
    if(h==="/dump") await renderDump(); else if(h==="/all") renderAll(); else if(h==="/settings") renderSettings(); else renderHome();
    if(me!==turn) return; scrollTo(0,0);
  }
  placeDial(true);
}
document.addEventListener("keydown", e=>{
  if(!st || !quiz || $sheet.open || e.metaKey || e.ctrlKey || e.altKey) return; const n = quiz.questions[st.i].options.length;
  if(e.key>="1" && e.key<=String(n)) choose(+e.key-1); else if(e.key==="ArrowRight") move(st.i+1); else if(e.key==="ArrowLeft") move(st.i-1);
});

/* Installed apps stay in memory between opens, so look for a new quiz whenever the app comes back. */
let lastSync = Date.now();
document.addEventListener("visibilitychange", async ()=>{
  if(document.visibilityState!=="visible" || Date.now()-lastSync<60e3) return; lastSync = Date.now();
  const before = index.quizzes[0]?.date; await loadIndex(); await loadScores(); await syncPending();
  if(!location.hash.slice(1)){ renderHome(); placeDial(); } else if(index.quizzes[0]?.date!==before) toast("A new quiz is ready");
});
if("serviceWorker" in navigator){
  navigator.serviceWorker.register("sw.js").then(r=>document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") r.update().catch(()=>{}); })).catch(()=>{});
}
/* Open straight away from this phone's saved copy, then refresh. The first ever visit waits for the network. */
(async()=>{
  tint(); index = store.get("dpm:index") || index; attempts = store.get("dpm:attempts") || []; marks = new Set(store.get("dpm:bookmarks")||[]);
  const known = index.quizzes.length && store.get("dpm:attempts"), home = () => !location.hash.slice(1);
  const look = () => JSON.stringify([index.quizzes[0],index.quizzes.length,attempts.length,marks.size]), was = look();
  addEventListener("hashchange",route); if(known) route();
  await Promise.all([loadIndex(),loadScores()]);
  if(!known) route(); else if(home() && look()!==was){ renderHome(); placeDial(); }
  syncPending();
})();
