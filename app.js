'use strict';
/* LifeMRO — personal maintenance system. Data lives in localStorage. */
const KEY = 'lifemro.v1';
const CATS = ['Home','Vehicle/Camper','Work','Health','Finance','Errands','Other'];
const PRIS = [
  {k:'aog',  l:'AOG / Critical', w:0},
  {k:'high', l:'High',  w:1},
  {k:'med',  l:'Medium',w:2},
  {k:'low',  l:'Low',   w:3},
];
const STATS = [{k:'open',l:'Open'},{k:'prog',l:'In Progress'},{k:'done',l:'Done'}];
const SHOP_CATS = ['Produce','Dairy','Meat & Fish','Bakery','Pantry','Frozen','Drinks','Household','Personal care','Hardware','Other'];

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nowISO = () => new Date().toISOString();
const pad = n => String(n).padStart(2,'0');
const fmtDT = iso => { if(!iso) return '—'; const d=new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const todayStr = () => { const d=new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const localDate = iso => fmtDT(iso).slice(0,10);
const addDays = n => { const d=new Date(); d.setDate(d.getDate()+n); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const daysUntil = ds => { if(!ds) return null; const a=new Date(ds+'T00:00:00'), b=new Date(todayStr()+'T00:00:00'); return Math.round((a-b)/86400000); };
const priOf = k => PRIS.find(p=>p.k===k) || PRIS[2];
const statOf = k => STATS.find(s=>s.k===k) || STATS[0];
const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36);
const cardId = n => 'DC-' + String(n).padStart(4,'0');
const isOverdue = c => c.status!=='done' && c.due && daysUntil(c.due) < 0;

let db, ui = { group:'store', selectedId:null };

function sampleData(){
  const t = nowISO();
  const mk = (n, title, desc, category, priority, status, due, extra={}) => {
    const c = {num:n, id:cardId(n), title, desc, category, priority, status, due, created:t, updated:t,
      history:[{at:t, by:'System', action:'Card raised', detail:`Priority ${priOf(priority).l}, category ${category}`}], signoff:null};
    if(status==='prog') c.history.push({at:t, by:'System', action:'Status → In Progress'});
    Object.assign(c, extra); return c;
  };
  const cards = [
    mk(1,'Camper roof sealant inspection','Check sealant around roof vents and skylight for cracks before winter. Re-seal where needed.','Vehicle/Camper','high','open',addDays(3)),
    mk(2,'Leaking kitchen tap','Cold water tap drips constantly. Replace cartridge / washer.','Home','med','prog',addDays(1)),
    mk(3,'Renew car insurance','Policy expires soon — compare 3 quotes and renew.','Finance','aog','open',addDays(-1)),
    mk(4,'Annual health check-up','Book GP appointment and blood test.','Health','med','open',addDays(6)),
    mk(5,'Submit monthly invoice','Prepare and send invoice for this month.','Work','high','open',addDays(2)),
    mk(6,'Pick up dry cleaning','Ticket in wallet.','Errands','low','open',addDays(5)),
  ];
  const done = mk(7,'Replace smoke detector battery','Hallway detector chirping.','Home','high','done',addDays(0));
  const raised = new Date(Date.now()-3600*1000*50).toISOString();
  done.created = raised; done.history[0].at = raised;
  const st = new Date(Date.now()-3600*1000*2).toISOString();
  done.signoff = {by:'ME', at:st, note:'New 9V battery fitted, tested OK.'};
  done.history.push({at:st, by:'ME', action:'Signed off — Done', detail:'New 9V battery fitted, tested OK.'});
  done.updated = st;
  cards.push(done);
  const S = (name,qty,store,category,checked=false) => ({id:uid(),name,qty,store,category,checked,created:t});
  const shopping = [
    S('Milk','2 L','Lidl','Dairy'), S('Eggs','12','Lidl','Dairy',true), S('Bananas','1 kg','Lidl','Produce'),
    S('Chicken breast','1 kg','Lidl','Meat & Fish'), S('Oats','1 kg','Lidl','Pantry',true),
    S('Silicone sealant','2 tubes','Hardware store','Hardware'), S('Tap cartridge 35 mm','1','Hardware store','Hardware'),
    S('Dish soap','1','Supermarket','Household'), S('Toothpaste','2','Pharmacy','Personal care'),
  ];
  return {version:1, nextNum:8, cards, shopping, signer:'', group:'store'};
}


function load(){
  try { const raw = localStorage.getItem(KEY); if(raw){ db = JSON.parse(raw); } } catch(e){ db = null; }
  if(!db || !Array.isArray(db.cards)) { db = sampleData(); save(); }
  ui.group = db.group || 'store';
  if(!('currentId' in db)) db.currentId = null;
  if(db.currentId && !db.cards.some(c=>c.id===db.currentId)) db.currentId = null;
}
function save(){ localStorage.setItem(KEY, JSON.stringify(db)); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('show'),2200); }

/* ---------- badges ---------- */
const statusBadge = k => `<span class="badge s-${k}">${statOf(k).l}</span>`;
const priBadge = k => `<span class="badge p-${k}">${priOf(k).l}</span>`;
const catBadge = c => `<span class="badge cat-b">${esc(c)}</span>`;
function dueText(c){
  if(!c.due) return 'No due date';
  const d = daysUntil(c.due);
  if(c.status==='done') return c.due;
  if(d<0) return `${c.due} (${-d}d overdue)`;
  if(d===0) return `${c.due} (today)`;
  if(d===1) return `${c.due} (tomorrow)`;
  return `${c.due} (in ${d}d)`;
}
function stampHTML(c){
  if(!c.signoff) return '';
  const s=c.signoff;
  const parts=[];
  if(s.what) parts.push(`What: ${esc(s.what)}`);
  if(s.why) parts.push(`Why: ${esc(s.why)}`);
  if(s.did) parts.push(`What I did: ${esc(s.did)}`);
  else if(s.note) parts.push(esc(s.note));
  const sig = (s.signature && /^data:image\//.test(s.signature)) ? `<img class="sig" alt="Signature" src="${s.signature}">` : '';
  return `<div class="stamp"><strong>✔ CERTIFIED COMPLETE</strong><br>Signed: ${esc(s.by)} · ${fmtDT(s.at)}${parts.length?`<br>${parts.join('<br>')}`:''}${sig}</div>`;
}

/* ---------- tabs / chrome ---------- */
const TABS = ['home','dashboard','cards','shopping'];
function showTab(name){
  if(!TABS.includes(name)) name='home';
  $$('.view').forEach(v=>v.classList.toggle('active', v.id==='tab-'+name));
  history.replaceState(null,'','#'+name);
  if(name!=='cards') ui.selectedId = (name==='cards') ? ui.selectedId : ui.selectedId;
  if(name!=='cards') { /* keep selected so Continue can return */ }
  render();
  window.scrollTo({top:0});
}

function syncSegs(){
  [['#segStatus','#fStatus'],['#segPri','#fPri'],['#segCat','#fCat'],['#segSort','#fSort']].forEach(([seg,sel])=>{
    const el=$(seg), s=$(sel); if(!el||!s) return;
    const v=s.value;
    $$(seg+' button').forEach(b=>b.classList.toggle('active', b.dataset.val===v));
  });
}
function bindSeg(seg, sel, after){
  const el=$(seg); if(!el) return;
  el.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    $(sel).value=b.dataset.val;
    if(sel!=='#fSort' && !sel.startsWith('#c')) ui.onlyOverdue=false;
    if(sel.startsWith('#c')) syncEditorSegs(); else syncSegs();
    (after||renderCards)();
  });
}
function syncEditorSegs(){
  [['#segCPri','#cPri'],['#segCStatus','#cStatus'],['#segCCat','#cCat']].forEach(([seg,sel])=>{
    const el=$(seg), s=$(sel); if(!el||!s) return;
    const v=s.value;
    $$(seg+' button').forEach(b=>b.classList.toggle('active', b.dataset.val===v));
  });
}

/* ---------- current job ---------- */
function startJob(id){
  const c=getCard(id); if(!c || c.status==='done') return;
  if(db.currentId && db.currentId!==id){
    const prev=getCard(db.currentId);
    if(prev) logCard(prev,'Paused — switched job',`Switched to ${c.id}`);
  }
  if(c.status==='open'){ c.status='prog'; logCard(c,'Status → In Progress'); }
  if(db.currentId!==id) logCard(c,'Started as current job');
  db.currentId=id; ui.selectedId=id; save();
  showTab('cards');
  toast(`${c.id} is the current job`);
}
function pauseJob(){
  const c=getCard(db.currentId); if(!c) return;
  logCard(c,'Paused'); db.currentId=null; save(); render(); toast(`${c.id} paused`);
}
function continueJob(){
  if(!db.currentId) return;
  ui.selectedId=db.currentId;
  showTab('cards');
}
function selectCard(id){
  ui.selectedId=id;
  const split=$('#cardsSplit');
  if(split) split.classList.toggle('phone-detail', !!id);
  if($('#tab-cards').classList.contains('active')){ renderCards(); renderActionBar(); renderContinue(); }
  else showTab('cards');
}
function closeDetail(){
  ui.selectedId=null;
  $('#cardsSplit')?.classList.remove('phone-detail');
  render();
}

function renderContinue(){
  const bar=$('#continueBar'); if(!bar) return;
  const c=getCard(db.currentId);
  const viewing = $('#tab-cards').classList.contains('active') && ui.selectedId && c && ui.selectedId===c.id;
  if(!c || c.status==='done' || viewing){ bar.classList.add('hidden'); bar.innerHTML=''; return; }
  bar.classList.remove('hidden');
  bar.innerHTML = `<div class="ct"><span class="k">Current job</span><div class="v">${esc(c.id)} · ${esc(c.title)}</div></div><button type="button" class="btn ok" id="btnContinue">Continue</button>`;
  $('#btnContinue').onclick=continueJob;
}

function abtn(act,label,ico,cls=''){
  return `<button type="button" class="abtn ${cls}" data-act="${act}"><i class="ai">${ico}</i><span>${esc(label)}</span></button>`;
}
function renderActionBar(){
  const view=$('.view.active')?.id;
  const sel=getCard(ui.selectedId);
  let html='';
  if(view==='tab-home'){
    html = abtn('today','Today','▣')+abtn('cards','Cards','⚑')+abtn('shop','Shop','🛒');
  } else if(view==='tab-dashboard'){
    html = abtn('home','Home','⌂')+abtn('new','New','＋','primary')+abtn('cards','Cards','⚑')+abtn('shop','Shop','🛒');
  } else if(view==='tab-cards'){
    if(sel){
      const isCur = db.currentId===sel.id;
      html = abtn('list','List','☰') +
        (sel.status!=='done'
          ? (isCur ? abtn('pause','Pause','⏸','warn') : abtn('go','GO','▶','ok'))
          : abtn('reopen','Reopen','↺')) +
        abtn('shop','Shop','🛒') +
        (sel.status!=='done' ? abtn('sign','Sign off','✔','ok') : abtn('hist','Log','☰'));
    } else {
      html = abtn('home','Home','⌂')+abtn('new','New','＋','primary')+abtn('shop','Shop','🛒');
    }
  } else {
    const n=db.shopping.filter(i=>i.checked).length;
    html = abtn('home','Home','⌂')+abtn('additem','Add','＋','primary')+abtn('clearshop', n?`Clear (${n})`:'Clear','✕');
  }
  $('#actionBar').innerHTML=html;
  $$('#actionBar [data-act]').forEach(b=>b.onclick=()=>barAction(b.dataset.act));
}
function barAction(a){
  if(a==='home') showTab('home');
  else if(a==='today') showTab('dashboard');
  else if(a==='cards'){ if(!$('#tab-cards').classList.contains('active')) ui.selectedId=null; showTab('cards'); }
  else if(a==='shop') showTab('shopping');
  else if(a==='new'){ showTab('cards'); openEditor(null); }
  else if(a==='list') closeDetail();
  else if(a==='go'){ if(ui.selectedId) startJob(ui.selectedId); }
  else if(a==='pause') pauseJob();
  else if(a==='sign'){ const c=getCard(ui.selectedId); if(c) openSign(c); }
  else if(a==='reopen'){ const c=getCard(ui.selectedId); if(c) cardAction('reopen',c.id); }
  else if(a==='hist'){ if(ui.selectedId) openHistory(ui.selectedId); }
  else if(a==='additem'){ const n=$('#sName'); n.scrollIntoView({behavior:'smooth',block:'center'}); n.focus(); $('#shopForm').classList.add('pulse'); setTimeout(()=>$('#shopForm').classList.remove('pulse'),700); }
  else if(a==='clearshop') $('#clearChecked').click();
}

/* ---------- home ---------- */
function renderHome(){
  const date=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
  $('#homeDate').textContent=date;
  const open=db.cards.filter(c=>c.status!=='done').length;
  const over=db.cards.filter(isOverdue).length;
  const shop=db.shopping.filter(i=>!i.checked).length;
  const cur=getCard(db.currentId);
  const todayMeta = over ? `${over} overdue` : 'Due in the next 7 days';
  $('#modules').innerHTML = `
    <button type="button" class="mod today" data-go="dashboard">
      <span class="mod-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></span>
      <span><span class="mod-name">Today</span><span class="mod-meta">${todayMeta}${cur?` · current ${esc(cur.id)}`:''}</span></span>
      <span class="mod-count">${open}</span>
    </button>
    <button type="button" class="mod cards" data-go="cards">
      <span class="mod-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 4.5h9.5L19.5 9v10.5A2 2 0 0 1 17.5 21.5h-11A2 2 0 0 1 4.5 19.5v-13A2 2 0 0 1 6 4.5z"/><path d="M15.5 4.5V9h4.5"/></svg></span>
      <span><span class="mod-name">Defect Cards</span><span class="mod-meta">${open} open · tap GO to start a job</span></span>
      <span class="mod-count">${open}</span>
    </button>
    <button type="button" class="mod shop" data-go="shopping">
      <span class="mod-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 7h15l-1.6 8.2A2 2 0 0 1 17.4 17H9.2A2 2 0 0 1 7.2 15.4L5 4H3"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg></span>
      <span><span class="mod-name">Shopping</span><span class="mod-meta">${shop?shop+' to pick up':'List is clear'}</span></span>
      <span class="mod-count">${shop}</span>
    </button>`;
  $$('#modules [data-go]').forEach(b=>b.onclick=()=>{ if(b.dataset.go==='cards') ui.selectedId=null; showTab(b.dataset.go); });
}

/* ---------- dashboard ---------- */
function renderDashboard(){
  const cs = db.cards;
  const open = cs.filter(c=>c.status==='open').length;
  const prog = cs.filter(c=>c.status==='prog').length;
  const over = cs.filter(isOverdue).length;
  const done = cs.filter(c=>c.status==='done').length;
  const aog = cs.filter(c=>c.status!=='done' && c.priority==='aog').length;
  $('#dashDate').textContent = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('#kpis').innerHTML = [
    ['open',open,'Open','open'],['prog',prog,'In progress','prog'],['over',over,'Overdue','overdue'],['aog',aog,'AOG / Critical','aog'],['done',done,'Closed','done']
  ].map(([cls,n,l,f])=>`<div class="kpi ${cls}" data-f="${f}"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');
  $$('#kpis .kpi').forEach(k=>k.onclick=()=>{
    const f=k.dataset.f; resetFilters(); ui.selectedId=null;
    if(f==='overdue'){ $('#fStatus').value='active'; $('#fSort').value='due'; ui.onlyOverdue=true; }
    else if(f==='aog'){ $('#fPri').value='aog'; $('#fStatus').value='active'; }
    else $('#fStatus').value=f;
    showTab('cards');
  });

  const up = cs.filter(c=>c.status!=='done' && c.due && daysUntil(c.due)<=7)
               .sort((a,b)=>a.due.localeCompare(b.due) || priOf(a.priority).w-priOf(b.priority).w);
  $('#upcoming').innerHTML = up.length ? up.map(c=>`
    <div class="up-row" data-id="${c.id}">
      <span class="mono small">${c.id}</span>
      <span class="t">${esc(c.title)}</span>
      ${priBadge(c.priority)}
      <span class="badge ${isOverdue(c)?'over-b':'cat-b'}">${daysUntil(c.due)<0?(-daysUntil(c.due))+'d late':daysUntil(c.due)===0?'Today':daysUntil(c.due)+'d'}</span>
      <button type="button" class="btn-go" data-go="${c.id}">GO</button>
    </div>`).join('') : '<div class="empty">Nothing due in the next 7 days. All systems serviceable.</div>';
  $$('#upcoming .up-row').forEach(r=>r.onclick=()=>selectCard(r.dataset.id));
  $$('#upcoming .btn-go').forEach(b=>b.onclick=e=>{ e.stopPropagation(); startJob(b.dataset.go); });

  const total = cs.length || 1;
  const pct = Math.round(done/total*100);
  const doneCards = cs.filter(c=>c.status==='done' && c.signoff);
  const weekAgo = Date.now()-7*86400000;
  const doneWeek = doneCards.filter(c=>new Date(c.signoff.at).getTime()>=weekAgo).length;
  const onTime = doneCards.filter(c=>!c.due || localDate(c.signoff.at)<=c.due).length;
  const avgH = doneCards.length ? Math.round(doneCards.reduce((s,c)=>s+Math.max(0,new Date(c.signoff.at)-new Date(c.created)),0)/doneCards.length/3600000) : 0;
  $('#stats').innerHTML = `
    <div class="bar-row"><div class="lbl"><span>Overall completion</span><span class="mono">${done}/${cs.length} · ${pct}%</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>
    <div class="stat-grid">
      <div class="stat"><div class="n">${doneWeek}</div><div class="l">Closed last 7 days</div></div>
      <div class="stat"><div class="n">${doneCards.length?Math.round(onTime/doneCards.length*100):0}%</div><div class="l">Closed on time</div></div>
      <div class="stat"><div class="n">${avgH<48?avgH+'h':Math.round(avgH/24)+'d'}</div><div class="l">Avg. time to close</div></div>
      <div class="stat"><div class="n">${cs.length}</div><div class="l">Total cards raised</div></div>
    </div>`;

  const activeByCat = CATS.map(cat=>[cat, cs.filter(c=>c.category===cat && c.status!=='done').length, cs.filter(c=>c.category===cat).length]).filter(x=>x[2]>0);
  const maxA = Math.max(1,...activeByCat.map(x=>x[1]));
  $('#byCat').innerHTML = activeByCat.length ? activeByCat.map(([cat,a,t])=>`
    <div class="bar-row"><div class="lbl"><span>${esc(cat)}</span><span class="mono">${a} open / ${t}</span></div><div class="bar"><i style="width:${a/maxA*100}%;background:var(--blue)"></i></div></div>`).join('') : '<div class="empty">No cards yet.</div>';

  const groups = groupShopping('store');
  const sh = db.shopping; const shDone = sh.filter(i=>i.checked).length;
  $('#shopProg').innerHTML = sh.length ? `
    <div class="bar-row"><div class="lbl"><b>All items</b><span class="mono">${shDone}/${sh.length}</span></div><div class="bar"><i style="width:${shDone/sh.length*100}%"></i></div></div>
    ${groups.map(([g,items])=>{const d=items.filter(i=>i.checked).length;return `<div class="bar-row"><div class="lbl"><span>${esc(g)}</span><span class="mono">${d}/${items.length}</span></div><div class="bar"><i style="width:${d/items.length*100}%;background:var(--amber)"></i></div></div>`}).join('')}`
    : '<div class="empty">Shopping list is empty.</div>';
}

/* ---------- cards ---------- */
function resetFilters(){ $('#fSearch').value=''; $('#fCat').value=''; $('#fStatus').value=''; $('#fPri').value=''; ui.onlyOverdue=false; }
function filteredCards(){
  const q = $('#fSearch').value.trim().toLowerCase(), cat=$('#fCat').value, st=$('#fStatus').value, pr=$('#fPri').value, sort=$('#fSort').value;
  let list = db.cards.filter(c =>
    (!cat || c.category===cat) &&
    (!st || (st==='active' ? c.status!=='done' : c.status===st)) &&
    (!pr || c.priority===pr) &&
    (!ui.onlyOverdue || isOverdue(c)) &&
    (!q || (c.id+' '+c.title+' '+c.desc+' '+c.category).toLowerCase().includes(q)));
  const sorters = {
    due:(a,b)=> (a.status==='done')-(b.status==='done') || (a.due||'9999').localeCompare(b.due||'9999') || priOf(a.priority).w-priOf(b.priority).w,
    priority:(a,b)=> (a.status==='done')-(b.status==='done') || priOf(a.priority).w-priOf(b.priority).w || (a.due||'9999').localeCompare(b.due||'9999'),
    created:(a,b)=> b.created.localeCompare(a.created) || b.num-a.num,
    updated:(a,b)=> b.updated.localeCompare(a.updated),
    id:(a,b)=> a.num-b.num,
  };
  return list.sort(sorters[sort]||sorters.due);
}
function renderCards(){
  syncSegs();
  const list = filteredCards();
  $('#resultLine').innerHTML = `${list.length} of ${db.cards.length} cards${ui.onlyOverdue?' · <b>overdue only</b> <a href="#" id="clrOver">clear</a>':''}`;
  const co=$('#clrOver'); if(co) co.onclick=e=>{e.preventDefault(); ui.onlyOverdue=false; renderCards();};
  $('#cardList').innerHTML = list.length ? list.map(c=>`
    <article class="wrow ${ui.selectedId===c.id?'selected':''} ${db.currentId===c.id?'current':''}" data-id="${c.id}">
      <div class="wmain">
        <div class="wid">${c.id} ${statusBadge(c.status)}${priBadge(c.priority)}${isOverdue(c)?'<span class="badge over-b">Overdue</span>':''}${db.currentId===c.id?'<span class="badge badge-current">Current</span>':''}</div>
        <div class="wt">${esc(c.title)}</div>
        <div class="wm">${esc(dueText(c))} · ${esc(c.category)}</div>
      </div>
      ${c.status!=='done'?`<button type="button" class="btn-go" data-a="go" data-id="${c.id}">GO</button>`:''}
    </article>`).join('') : '<div class="empty panel">No defect cards match the filters.</div>';
  $$('#cardList .wrow').forEach(r=>r.onclick=()=>selectCard(r.dataset.id));
  $$('#cardList .btn-go').forEach(b=>b.onclick=e=>{ e.stopPropagation(); startJob(b.dataset.id); });
  const split=$('#cardsSplit');
  if(split) split.classList.toggle('phone-detail', !!ui.selectedId);
  renderDetail();
}
function renderDetail(){
  const pane=$('#cardDetail'); if(!pane) return;
  const c=getCard(ui.selectedId);
  if(!c){ pane.innerHTML='<div class="detail-empty">Tap a card or press <b>GO</b> to work it here.</div>'; return; }
  const locked=c.status==='done';
  pane.innerHTML = `
    <div class="detail-card">
      <article class="dc pri-${c.priority}">
        <div class="dc-top"><span class="dc-id">${c.id}${db.currentId===c.id?' · Current job':''}</span>${statusBadge(c.status)}</div>
        <div class="dc-body">
          <div class="dc-title">${esc(c.title)}</div>
          ${c.desc?`<div class="dc-desc" style="max-height:none">${esc(c.desc)}</div>`:''}
          <div class="dc-badges">${priBadge(c.priority)}${catBadge(c.category)}${isOverdue(c)?'<span class="badge over-b">Overdue</span>':''}</div>
          <div class="dc-meta">
            <span>Due</span><b>${esc(dueText(c))}</b>
            <span>Raised</span><b>${fmtDT(c.created)}</b>
            <span>Updated</span><b>${fmtDT(c.updated)}</b>
          </div>
          <div class="notes-grid">
            <label>What is wrong<input id="dWhat" maxlength="200" ${locked?'disabled':''} value="${esc(c.what||'')}" placeholder="Complaint / defect"></label>
            <label>Why<input id="dWhy" maxlength="200" ${locked?'disabled':''} value="${esc(c.why||'')}" placeholder="Cause / reason"></label>
            <label>What I did<textarea id="dDid" maxlength="500" rows="3" ${locked?'disabled':''} placeholder="Correction / action taken">${esc(c.did||'')}</textarea></label>
          </div>
        </div>
        ${stampHTML(c)}
        <div class="dc-actions">
          ${c.status==='open'?`<button class="btn primary" data-a="go" data-id="${c.id}"><i>▶</i> GO</button>`:''}
          ${c.status==='prog' && db.currentId!==c.id?`<button class="btn ok" data-a="go" data-id="${c.id}"><i>▶</i> GO</button>`:''}
          ${c.status==='prog' && db.currentId===c.id?`<button class="btn ghost" data-a="pause" data-id="${c.id}"><i>⏸</i> Pause</button>`:''}
          ${c.status!=='done'?`<button class="btn ok" data-a="sign" data-id="${c.id}"><i>✔</i> Sign off</button>`:`<button class="btn ghost" data-a="reopen" data-id="${c.id}"><i>↺</i> Reopen</button>`}
          <button class="btn secondary" data-a="edit" data-id="${c.id}"><i>✎</i> Edit</button>
          <button class="btn ghost" data-a="hist" data-id="${c.id}"><i>☰</i> Log</button>
        </div>
      </article>
    </div>`;
  $$('#cardDetail [data-a]').forEach(b=>b.onclick=()=>cardAction(b.dataset.a,b.dataset.id));
  const bindNote=(id,key)=>{
    const el=$(id); if(!el||locked) return;
    el.addEventListener('change',()=>{ c[key]=el.value.trim(); save(); });
  };
  bindNote('#dWhat','what'); bindNote('#dWhy','why'); bindNote('#dDid','did');
}
function getCard(id){ return db.cards.find(c=>c.id===id); }
function logCard(c, action, detail, by){ const at=nowISO(); c.history.push({at, by:by||db.signer||'User', action, detail}); c.updated=at; }
function cardAction(a,id){
  const c = getCard(id); if(!c) return;
  if(a==='start'||a==='go') startJob(id);
  else if(a==='pause') pauseJob();
  else if(a==='sign') openSign(c);
  else if(a==='reopen'){ if(!confirm(`Reopen ${c.id}? The sign-off stamp will be voided (kept in the log).`)) return; c.status='open'; logCard(c,'Reopened — sign-off voided', c.signoff?`Previous sign-off by ${c.signoff.by} at ${fmtDT(c.signoff.at)}`:''); c.signoff=null; save(); render(); }
  else if(a==='edit') openEditor(c);
  else if(a==='hist') openHistory(id);
}

/* editor */
let editing = null;
function openEditor(c){
  editing = c || null;
  $('#dlgId').textContent = c ? c.id : cardId(db.nextNum);
  $('#dlgTitle').textContent = c ? 'Edit Defect Card' : 'Raise Defect Card';
  $('#cTitle').value = c?.title || '';
  $('#cDesc').value = c?.desc || '';
  $('#cCat').value = c?.category || 'Home';
  $('#cPri').value = c?.priority || 'med';
  $('#cStatus').value = c?.status || 'open';
  $('#cDue').value = c?.due || '';
  $('#cDelete').classList.toggle('hidden', !c);
  const allowDone = !!(c && c.status==='done');
  const doneOpt=$('#cStatus').querySelector('option[value=done]');
  if(doneOpt) doneOpt.disabled = !allowDone;
  $$('#segCStatus button').forEach(b=>{ b.disabled = (b.dataset.val==='done' && !allowDone); });
  syncEditorSegs();
  $('#cardDlg').showModal();
  setTimeout(()=>$('#cTitle').focus(),50);
}
function saveEditor(e){
  e.preventDefault();
  const v = {title:$('#cTitle').value.trim(), desc:$('#cDesc').value.trim(), category:$('#cCat').value, priority:$('#cPri').value, status:$('#cStatus').value, due:$('#cDue').value};
  if(!v.title) return;
  if(editing){
    const c=editing, changes=[];
    const labels={title:'Title',desc:'Description',category:'Category',priority:'Priority',status:'Status',due:'Due date'};
    const show=(k,x)=> k==='priority'?priOf(x).l : k==='status'?statOf(x).l : (x||'—');
    for(const k of Object.keys(v)) if(c[k]!==v[k]){ changes.push(k==='desc'?'Description edited':`${labels[k]}: ${show(k,c[k])} → ${show(k,v[k])}`); c[k]=v[k]; }
    if(changes.length){ logCard(c,'Card amended',changes.join('; ')); save(); toast(`${c.id} updated`); }
    ui.selectedId=c.id;
  } else {
    const t=nowISO(), n=db.nextNum++;
    const c={num:n,id:cardId(n),...v,what:'',why:'',did:'',created:t,updated:t,signoff:null,history:[{at:t,by:db.signer||'User',action:'Card raised',detail:`Priority ${priOf(v.priority).l}, category ${v.category}`}]};
    db.cards.push(c); save(); toast(`${c.id} raised`);
    ui.selectedId=c.id;
  }
  $('#cardDlg').close(); render();
}
function deleteEditing(){
  if(!editing) return;
  if(!confirm(`Delete ${editing.id} permanently?`)) return;
  const id=editing.id;
  db.cards = db.cards.filter(c=>c!==editing);
  if(db.currentId===id) db.currentId=null;
  if(ui.selectedId===id) ui.selectedId=null;
  save(); $('#cardDlg').close(); render(); toast('Card deleted');
}

/* sign-off + signature pad */
const ink = { drawing:false, empty:true, last:null, cssW:0, cssH:0 };
function padResize(){
  const c=$('#signPad'); if(!c) return;
  const r=c.getBoundingClientRect();
  const w=Math.max(260, r.width || c.clientWidth || 300);
  const h=Math.max(160, r.height || c.clientHeight || 200);
  const dpr=Math.max(1, window.devicePixelRatio||1);
  c.width=Math.round(w*dpr); c.height=Math.round(h*dpr);
  const ctx=c.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.lineWidth=2.6; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.strokeStyle='#111827';
  ctx.fillStyle='#fff8e8'; ctx.fillRect(0,0,w,h);
  ink.ctx=ctx; ink.canvas=c; ink.cssW=w; ink.cssH=h; ink.empty=true; ink.drawing=false;
}
function padPos(e){
  const r=ink.canvas.getBoundingClientRect();
  const src=(e.touches && e.touches[0]) || e;
  return {x:src.clientX-r.left, y:src.clientY-r.top};
}
function padStart(e){ e.preventDefault(); if(e.pointerId!=null) try{ ink.canvas.setPointerCapture(e.pointerId); }catch(_){ } ink.drawing=true; ink.last=padPos(e); }
function padMove(e){ if(!ink.drawing) return; e.preventDefault(); const p=padPos(e); const ctx=ink.ctx; ctx.beginPath(); ctx.moveTo(ink.last.x,ink.last.y); ctx.lineTo(p.x,p.y); ctx.stroke(); ink.last=p; ink.empty=false; }
function padEnd(e){ if(e && e.pointerId!=null && ink.canvas) try{ ink.canvas.releasePointerCapture(e.pointerId); }catch(_){ } ink.drawing=false; }
function padBind(){
  const c=$('#signPad'); if(!c || c._bound) return;
  c._bound=true;
  c.addEventListener('pointerdown',padStart);
  c.addEventListener('pointermove',padMove);
  c.addEventListener('pointerup',padEnd);
  c.addEventListener('pointercancel',padEnd);
  $('#signClear').addEventListener('click',e=>{ e.preventDefault(); padResize(); });
}

let signing = null;
function openSign(c){
  signing=c;
  $('#signId').textContent=c.id;
  $('#signCardTitle').textContent=c.title;
  $('#signName').value=db.signer||'';
  $('#signWhat').value=c.what||'';
  $('#signWhy').value=c.why||'';
  $('#signDid').value=c.did||'';
  $('#signDlg').showModal();
  padBind();
  requestAnimationFrame(()=>requestAnimationFrame(padResize)); setTimeout(padResize,120);
}
function doSign(e){
  e.preventDefault();
  const by=$('#signName').value.trim();
  const what=$('#signWhat').value.trim();
  const why=$('#signWhy').value.trim();
  const did=$('#signDid').value.trim();
  if(!by || !what || !why || !did){ toast('Fill in What, Why, What I did, and your name'); return; }
  if(ink.empty){ toast('Please sign before accepting'); return; }
  const c=signing, at=nowISO();
  c.what=what; c.why=why; c.did=did; c.status='done';
  c.signoff={by,at,note:did,what,why,did,signature:ink.canvas.toDataURL('image/png')};
  c.history.push({at,by,action:'Signed off — Done',detail:`What: ${what}; Why: ${why}; What I did: ${did}`});
  c.updated=at;
  if(!db.signer) db.signer=by;
  if(db.currentId===c.id) db.currentId=null;
  save(); $('#signDlg').close(); render(); toast(`${c.id} closed — signed ${by}`);
}

/* history */
function openHistory(id){
  const c=getCard(id); if(!c) return;
  $('#histId').textContent=c.id; $('#histTitle').textContent=c.title;
  $('#histBody').innerHTML = `
    <div class="dc-badges" style="margin:0 0 10px">${statusBadge(c.status)}${priBadge(c.priority)}${catBadge(c.category)}${isOverdue(c)?'<span class="badge over-b">Overdue</span>':''}</div>
    ${c.desc?`<p style="white-space:pre-wrap;margin:0 0 10px">${esc(c.desc)}</p>`:''}
    <dl class="kv"><dt>Due</dt><dd>${esc(dueText(c))}</dd><dt>Raised</dt><dd>${fmtDT(c.created)}</dd><dt>Updated</dt><dd>${fmtDT(c.updated)}</dd>
    ${c.what?`<dt>What</dt><dd>${esc(c.what)}</dd>`:''}${c.why?`<dt>Why</dt><dd>${esc(c.why)}</dd>`:''}${c.did?`<dt>What I did</dt><dd>${esc(c.did)}</dd>`:''}
    ${c.signoff?`<dt>Signed off</dt><dd>${esc(c.signoff.by)} · ${fmtDT(c.signoff.at)}</dd>`:''}</dl>
    ${stampHTML(c)}
    <h4 style="margin:12px 0 8px;font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)">History log</h4>
    <div class="hist">${[...c.history].reverse().map(h=>`
      <div class="hist-item ${h.action.startsWith('Signed')?'sign':''}"><div class="when">${fmtDT(h.at)} · ${esc(h.by)}</div><div><b>${esc(h.action)}</b>${h.detail?`<div class="muted small">${esc(h.detail)}</div>`:''}</div></div>`).join('')}</div>
    <div class="dlg-foot"><span class="spacer"></span>${c.status!=='done'?`<button class="btn ok lg" id="hSign">✔ Sign off</button>`:''}<button class="btn secondary lg" id="hEdit">✎ Edit</button></div>`;
  const hs=$('#hSign'); if(hs) hs.onclick=()=>{$('#histDlg').close(); openSign(c);};
  $('#hEdit').onclick=()=>{$('#histDlg').close(); openEditor(c);};
  $('#histDlg').showModal();
}

/* ---------- shopping ---------- */
function groupShopping(by){
  const m=new Map();
  for(const i of db.shopping){ const g=(by==='store'?i.store:i.category)||(by==='store'?'Any store':'Other'); if(!m.has(g)) m.set(g,[]); m.get(g).push(i); }
  return [...m.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
}
function renderShopping(){
  $$('#groupSeg button').forEach(b=>b.classList.toggle('active', b.dataset.g===ui.group));
  const sh=db.shopping, d=sh.filter(i=>i.checked).length;
  $('#shopSummary').textContent = sh.length ? `${d} of ${sh.length} items checked` : '';
  $('#clearChecked').disabled = !d;
  const stores=[...new Set(sh.map(i=>i.store).filter(Boolean))].sort();
  $('#storeList').innerHTML = stores.map(s=>`<option value="${esc(s)}">`).join('');
  const groups=groupShopping(ui.group);
  $('#shopGroups').innerHTML = groups.length ? groups.map(([g,items])=>{
    const gd=items.filter(i=>i.checked).length;
    items.sort((a,b)=>a.checked-b.checked || a.name.localeCompare(b.name));
    return `<div class="sgroup"><div class="sgroup-head"><span>${esc(g)}</span><span class="mono">${gd}/${items.length}</span></div>
      <div class="bar"><i style="width:${gd/items.length*100}%"></i></div>
      <div class="sitems">${items.map(i=>`
        <div class="sitem ${i.checked?'checked':''}">
          <input type="checkbox" data-id="${i.id}" ${i.checked?'checked':''} aria-label="Check ${esc(i.name)}">
          <div class="nm"><span>${esc(i.name)}</span><small>${esc(ui.group==='store'?i.category:(i.store||'Any store'))}</small></div>
          ${i.qty?`<span class="qty">${esc(i.qty)}</span>`:''}
          <button class="icon-btn" data-del="${i.id}" title="Remove" aria-label="Remove ${esc(i.name)}">✕</button>
        </div>`).join('')}</div></div>`;
  }).join('') : '<div class="empty panel">Shopping list is empty — add an item above.</div>';
  $$('#shopGroups input[type=checkbox]').forEach(cb=>cb.onchange=()=>{const i=db.shopping.find(x=>x.id===cb.dataset.id); if(i){i.checked=cb.checked; save(); render();}});
  $$('#shopGroups [data-del]').forEach(b=>b.onclick=()=>{db.shopping=db.shopping.filter(x=>x.id!==b.dataset.del); save(); render();});
}
function addShop(e){
  e.preventDefault();
  const name=$('#sName').value.trim(); if(!name) return;
  db.shopping.push({id:uid(), name, qty:$('#sQty').value.trim(), store:$('#sStore').value.trim(), category:$('#sCat').value, checked:false, created:nowISO()});
  save(); $('#sName').value=''; $('#sQty').value='1'; $('#sName').focus(); render(); toast(`Added ${name}`);
}

/* ---------- backup ---------- */
function exportJSON(){
  const blob=new Blob([JSON.stringify({app:'LifeMRO', exported:nowISO(), data:db},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`lifemro-backup-${todayStr()}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000); toast('Backup exported');
}
function importJSON(file){
  const r=new FileReader();
  r.onload=()=>{
    try{
      const j=JSON.parse(r.result); const d=j.data||j;
      if(!Array.isArray(d.cards)||!Array.isArray(d.shopping)) throw new Error('Not a LifeMRO backup');
      if(!confirm(`Import backup with ${d.cards.length} cards and ${d.shopping.length} shopping items? This replaces current data.`)) return;
      d.nextNum = Math.max(d.nextNum||1, ...d.cards.map(c=>(c.num||0)+1), 1);
      if(d.currentId && !d.cards.some(c=>c.id===d.currentId)) d.currentId=null;
      db=d; ui.group=db.group||'store'; ui.selectedId=null; save(); render(); toast('Backup imported');
    }catch(err){ alert('Import failed: '+err.message); }
  };
  r.readAsText(file);
}

/* ---------- render / init ---------- */
function render(){
  const active=db.cards.filter(c=>c.status!=='done').length;
  const v=$('.view.active').id;
  if(v==='tab-home') renderHome();
  else if(v==='tab-dashboard') renderDashboard();
  else if(v==='tab-cards') renderCards();
  else renderShopping();
  renderContinue();
  renderActionBar();
}

function fillSelect(sel, items){ sel.insertAdjacentHTML('beforeend', items.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('')); }
function tick(){ const d=new Date(); $('#clock').textContent=`${todayStr()} ${padTime(d.getHours())}:${padTime(d.getMinutes())}`; }
function padTime(n){ return String(n).padStart(2,'0'); }

function init(){
  load();
  fillSelect($('#fCat'), CATS.map(c=>[c,c])); fillSelect($('#cCat'), CATS.map(c=>[c,c]));
  fillSelect($('#fStatus'), STATS.map(s=>[s.k,s.l])); fillSelect($('#cStatus'), STATS.map(s=>[s.k,s.l]));
  fillSelect($('#fPri'), PRIS.map(p=>[p.k,p.l])); fillSelect($('#cPri'), PRIS.map(p=>[p.k,p.l]));
  fillSelect($('#sCat'), SHOP_CATS.map(c=>[c,c]));
  $('#fCat').value=''; $('#fStatus').value=''; $('#fPri').value='';
  CATS.forEach(c=>{
    $('#segCat').insertAdjacentHTML('beforeend', `<button type="button" data-val="${esc(c)}">${esc(c)}</button>`);
    $('#segCCat').insertAdjacentHTML('beforeend', `<button type="button" data-val="${esc(c)}">${esc(c)}</button>`);
  });
  PRIS.forEach(p=>$('#segCPri').insertAdjacentHTML('beforeend', `<button type="button" data-val="${p.k}" class="tone-${p.k}">${esc(p.l)}</button>`));
  STATS.forEach(st=>$('#segCStatus').insertAdjacentHTML('beforeend', `<button type="button" data-val="${st.k}">${esc(st.l)}</button>`));
  bindSeg('#segStatus','#fStatus');
  bindSeg('#segPri','#fPri');
  bindSeg('#segCat','#fCat');
  bindSeg('#segSort','#fSort');
  bindSeg('#segCPri','#cPri',()=>{});
  bindSeg('#segCStatus','#cStatus',()=>{});
  bindSeg('#segCCat','#cCat',()=>{});
  $('#homeLink').addEventListener('click',e=>{ e.preventDefault(); showTab('home'); });
  ['#fSearch','#fCat','#fStatus','#fPri','#fSort'].forEach(s=>$(s).addEventListener('input',()=>{ if(s!=='#fSort') ui.onlyOverdue=false; renderCards(); }));
  $('#newCardBtn').onclick=()=>openEditor(null);
  $('#cardForm').addEventListener('submit',saveEditor);
  $('#cDelete').onclick=deleteEditing;
  $('#signForm').addEventListener('submit',doSign);
  $$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $$('dialog').forEach(d=>d.addEventListener('click',e=>{ if(e.target===d) d.close(); }));
  $('#shopForm').addEventListener('submit',addShop);
  $$('#groupSeg button').forEach(b=>b.onclick=()=>{ ui.group=db.group=b.dataset.g; save(); renderShopping(); });
  $('#clearChecked').onclick=()=>{ const n=db.shopping.filter(i=>i.checked).length; if(!n||!confirm(`Remove ${n} checked item(s)?`)) return; db.shopping=db.shopping.filter(i=>!i.checked); save(); render(); toast(`${n} item(s) cleared`); };
  $('#menuBtn').onclick=e=>{ e.stopPropagation(); const closed=$('#menu').classList.toggle('hidden'); $('#menuBtn').setAttribute('aria-expanded', closed?'false':'true'); };
  document.addEventListener('click',e=>{ if(!e.target.closest('#menu') && !e.target.closest('#menuBtn')){ $('#menu').classList.add('hidden'); $('#menuBtn').setAttribute('aria-expanded','false'); } });
  $('#menu').addEventListener('click',e=>{
    const a=e.target.closest('button')?.dataset.act; if(!a) return; $('#menu').classList.add('hidden'); $('#menuBtn').setAttribute('aria-expanded','false');
    if(a==='export') exportJSON();
    else if(a==='import') $('#importFile').click();
    else if(a==='signer'){ const s=prompt('Default name/initials for sign-off and log entries:', db.signer||''); if(s!==null){ db.signer=s.trim(); save(); toast('Signer saved'); } }
    else if(a==='reset'){ if(confirm('Replace ALL data with the sample data?')){ db=sampleData(); db.currentId=null; ui.selectedId=null; save(); render(); toast('Reset to sample data'); } }
    else if(a==='wipe'){ if(confirm('Delete ALL cards and shopping items? Export a backup first if needed.')){ db={version:1,nextNum:1,cards:[],shopping:[],signer:db.signer||'',group:ui.group,currentId:null}; ui.selectedId=null; save(); render(); toast('All data cleared'); } }
  });
  $('#importFile').onchange=e=>{ const f=e.target.files[0]; if(f) importJSON(f); e.target.value=''; };
  tick(); setInterval(tick, 30000);
  const start=(location.hash||'').slice(1);
  showTab(TABS.includes(start)?start:'home');
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
document.addEventListener('DOMContentLoaded', init);
