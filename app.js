'use strict';
/* Global Aerospace Maintenance. Data lives in localStorage under lifemro.v1 (unchanged key). */
const KEY = 'lifemro.v1';
const CATS = ['Home','Vehicle/Camper','Work','Health','Finance','Errands','Other'];
const PRIS = [
  {k:'aog',  l:'AOG / Critical', w:0},
  {k:'high', l:'High',  w:1},
  {k:'med',  l:'Medium',w:2},
  {k:'low',  l:'Low',   w:3},
];
const AV_CATS = ['Airframe','Engines/Powerplant','Avionics','Cabin/Interior','Landing Gear','Hydraulics','Fuel','Electrical','Structures'];
const AV_PRIS = [
  {k:'aog',      l:'AOG',      w:0},
  {k:'urgent',   l:'Urgent',   w:1},
  {k:'routine',  l:'Routine',  w:2},
  {k:'deferred', l:'Deferred', w:3},
];
const HN_CATS = ['Symptoms','Medications','Appointments','Measurements','Workouts','Exercise','Progress','Meals','Water intake','Supplements'];
const HN_PRIS = [
  {k:'high', l:'High',   w:1},
  {k:'med',  l:'Medium', w:2},
  {k:'low',  l:'Low',    w:3},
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
const statOf = k => STATS.find(s=>s.k===k) || STATS[0];
const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36);
const cardId = (n, prefix='DC') => prefix + '-' + String(n).padStart(4,'0');
const isOverdue = c => c.status!=='done' && c.due && daysUntil(c.due) < 0;

let db, ui = { group:'store', selectedId:null, mod:'av', sub:{} };

const MODS = {
  life:{
    key:'life', tab:'cards', cardsKey:'cards', nextKey:'nextNum', prefix:'DC',
    pris:PRIS, cats:()=>CATS, defaultCat:'Home', defaultPri:'med',
    title:'Defect Cards', raise:'Raise Defect Card', edit:'Edit Defect Card',
    signTitle:'Sign-off', accept:'Accept', signVerb:'Sign off', stamp:'CERTIFIED COMPLETE',
    whatL:'What is wrong', whyL:'Why', didL:'What I did',
    whatPh:'Complaint / defect', whyPh:'Cause / reason', didPh:'Correction / action taken',
  },
  av:{
    key:'av', tab:'aviation', cardsKey:'avCards', nextKey:'avNextNum', prefix:'AV',
    pris:AV_PRIS, cats:()=>AV_CATS, defaultCat:'Airframe', defaultPri:'routine',
    title:'Aviation', titleBg:'Авиация', raise:'Raise defect', edit:'Edit defect',
    signTitle:'Certify / CRS sign-off', accept:'Accept', signVerb:'Certify', stamp:'CRS CERTIFIED',
    whatL:'Defect', whyL:'Cause', didL:'Rectification',
    whatPh:'What is the defect?', whyPh:'Cause / reason', didPh:'Rectification action',
    extras:'av',
  },
  hn:{
    key:'hn', tab:'health', cardsKey:'hnCards', nextKey:'hnNextNum', prefix:'HN',
    pris:HN_PRIS, cats:()=>[...HN_CATS, ...(db.hnCustomCats||[])], defaultCat:'Health', defaultPri:'med',
    title:'Health, Training and Nutrition', titleBg:'Здраве, тренировки и хранене',
    raise:'New entry', edit:'Edit entry',
    signTitle:'Sign-off', accept:'Accept', signVerb:'Sign off', stamp:'COMPLETED',
    whatL:'What', whyL:'Notes', didL:'What I did',
    whatPh:'What are you logging?', whyPh:'Context / notes', didPh:'What you completed',
    extras:'hn', customCats:true,
  },
};
function activeMod(){ return MODS[ui.mod] || MODS.life; }
function priOf(k, mod=ui.mod){
  const list=(MODS[mod]||MODS.life).pris;
  return list.find(p=>p.k===k) || PRIS.find(p=>p.k===k) || AV_PRIS.find(p=>p.k===k) || list[0] || PRIS[2];
}
function cardList(mod=ui.mod){ return db[(MODS[mod]||MODS.life).cardsKey] || []; }
function modOfCard(id){
  for(const m of Object.values(MODS)){ if((db[m.cardsKey]||[]).some(c=>c.id===id)) return m.key; }
  return 'life';
}
function ensureCollections(){
  if(!Array.isArray(db.avCards)) db.avCards=[];
  if(!(db.avNextNum>0)) db.avNextNum=1;
  if(!Array.isArray(db.hnCards)) db.hnCards=[];
  if(!(db.hnNextNum>0)) db.hnNextNum=1;
  if(!Array.isArray(db.hnCustomCats)) db.hnCustomCats=[];
  if(!db.currentMod) db.currentMod='life';
}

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
  const mkAv = (n, title, desc, category, priority, status, due, extra={}) => {
    const c = {num:n, id:cardId(n,'AV'), title, desc, category, priority, status, due, created:t, updated:t, what:'', why:'', did:'',
      acReg:extra.acReg||'', ata:extra.ata||'', mel:!!extra.mel,
      history:[{at:t, by:'System', action:'Defect raised', detail:`Priority ${priOf(priority,'av').l}, category ${category}`}], signoff:null};
    return c;
  };
  const mkHn = (n, title, desc, category, priority, status, due, extra={}) => {
    const c = {num:n, id:cardId(n,'HN'), title, desc, category, priority, status, due, created:t, updated:t, what:'', why:'', did:'',
      kcal:extra.kcal||'', protein:extra.protein||'', amount:extra.amount||'',
      history:[{at:t, by:'System', action:'Entry raised', detail:`${category}`}], signoff:null};
    return c;
  };
  const avCards = [
    mkAv(1,'LH MLG brake wear check','Inspect left-hand main landing gear brake pack wear pins before next flight.','Landing Gear','routine','open',addDays(2),{acReg:'LZ-ABC',ata:'32-41'}),
    mkAv(2,'Nav light inoperative','Right nav light failed on walkaround. Replace bulb / check circuit. MEL may apply.','Electrical','aog','open',addDays(0),{acReg:'LZ-ABC',ata:'33-43',mel:true}),
  ];
  const hnCards = [
    mkHn(1,'Morning run 8 km','Easy aerobic run.','Workouts','med','open',todayStr(),{kcal:620,protein:'',amount:'8 km'}),
    mkHn(2,'Lunch — chicken and rice','High-protein lunch.','Meals','low','open',todayStr(),{kcal:750,protein:45,amount:'1 plate'}),
  ];
  return {version:1, nextNum:8, cards, shopping, signer:'', group:'store', currentId:null, currentMod:'life',
    avCards, avNextNum:3, hnCards, hnNextNum:3, hnCustomCats:[]};

}


function load(){
  try { const raw = localStorage.getItem(KEY); if(raw){ db = JSON.parse(raw); } } catch(e){ db = null; }
  if(!db || !Array.isArray(db.cards)) { db = sampleData(); save(); }
  ensureCollections();
  ui.group = db.group || 'store';
  if(!('currentId' in db)) db.currentId = null;
  if(db.currentId){
    db.currentMod = modOfCard(db.currentId);
    if(!getCard(db.currentId) || db.currentMod==='life') { db.currentId=null; db.currentMod='av'; }
  }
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
  const m=MODS[modOfCard(c.id)]||MODS.life;
  const parts=[];
  if(s.what) parts.push(`${m.whatL}: ${esc(s.what)}`);
  if(s.why) parts.push(`${m.whyL}: ${esc(s.why)}`);
  if(s.did) parts.push(`${m.didL}: ${esc(s.did)}`);
  else if(s.note) parts.push(esc(s.note));
  const sig = (s.signature && /^data:image\//.test(s.signature)) ? `<img class="sig" alt="Signature" src="${s.signature}">` : '';
  return `<div class="stamp"><strong>✔ ${m.stamp}</strong><br>Signed: ${esc(s.by)} · ${fmtDT(s.at)}${parts.length?`<br>${parts.join('<br>')}`:''}${sig}</div>`;
}

/* ---------- tabs / chrome ---------- */
const TABS = ['home','dashboard','shopping','aviation','health'];
const TAB_MOD = {aviation:'av', health:'hn'};
const VISIBLE_MODS = k => k!=='life';  /* legacy Defect Cards (DC-) data is kept but the module is hidden */
function isWorkTab(name){ return !!TAB_MOD[name]; }
function isWorkView(){ return $('#tab-cards')?.classList.contains('active'); }
function showTab(name){
  if(!TABS.includes(name)) name='home';
  if(TAB_MOD[name]){
    const next=TAB_MOD[name];
    if(document.body.dataset.mod!==next){
      const keep=ui.selectedId;
      ui.mod=next; resetFilters(); refreshModControls();
      ui.selectedId = (keep && modOfCard(keep)===next) ? keep : null;
    } else ui.mod=next;
  }
  $$('.view').forEach(v=>{
    if(v.id==='tab-cards') v.classList.toggle('active', isWorkTab(name));
    else v.classList.toggle('active', v.id==='tab-'+name);
  });
  history.replaceState(null,'','#'+name);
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
    if(b.dataset.act==='addcat'){ addCustomCat(); return; }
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

function refreshModControls(){
  const m=activeMod();
  const cats=m.cats().map(c=>[c,c]);
  const pris=m.pris.map(p=>({k:p.k,l:p.l}));
  const opt = (items, blank) => (blank!=null?`<option value="">${esc(blank)}</option>`:'') + items.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');
  const keep = (sel, html) => { const el=$(sel); if(!el) return; const cur=el.value; el.innerHTML=html; if([...el.options].some(o=>o.value===cur)) el.value=cur; };
  keep('#fCat', opt(cats, 'All categories'));
  keep('#cCat', opt(cats));
  keep('#fPri', opt(pris.map(p=>[p.k,p.l]), 'All priorities'));
  keep('#cPri', opt(pris.map(p=>[p.k,p.l])));
  const allBtn = '<button type="button" data-val="" class="active">All</button>';
  if($('#segCat')){
    $('#segCat').innerHTML = allBtn + cats.map(([c])=>`<button type="button" data-val="${esc(c)}">${esc(c)}</button>`).join('')
      + (m.customCats?`<button type="button" data-act="addcat" class="seg-add">＋ Category</button>`:'');
  }
  if($('#segCCat')) $('#segCCat').innerHTML = cats.map(([c])=>`<button type="button" data-val="${esc(c)}">${esc(c)}</button>`).join('');
  if($('#segPri')) $('#segPri').innerHTML = allBtn + pris.map(p=>`<button type="button" data-val="${esc(p.k)}" class="tone-${p.k}">${esc(p.l)}</button>`).join('');
  if($('#segCPri')) $('#segCPri').innerHTML = pris.map(p=>`<button type="button" data-val="${esc(p.k)}" class="tone-${p.k}">${esc(p.l)}</button>`).join('');
  $('#addCatBtn')?.classList.toggle('hidden', !m.customCats);
  $('#avFields')?.classList.toggle('hidden', m.extras!=='av');
  $('#hnFields')?.classList.toggle('hidden', m.extras!=='hn');
  const h2=$("#modTitle"); if(h2) h2.textContent=m.title;
  const nb=$('#newCardBtn'); if(nb) nb.innerHTML=`<span class="btn-ico" aria-hidden="true">＋</span> ${esc(m.raise)}`;
  document.body.dataset.mod=m.key;
  syncSegs();
}
function addCustomCat(){
  const name=(prompt('New category name / Ново име на категория:')||'').trim();
  if(!name) return;
  if(!db.hnCustomCats) db.hnCustomCats=[];
  if(db.hnCustomCats.includes(name) || HN_CATS.includes(name)){ toast('That category already exists'); return; }
  db.hnCustomCats.push(name); save(); refreshModControls(); renderCards(); toast(`Category “${name}” added`);
}

function startJob(id){
  const c=getCard(id); if(!c || c.status==='done') return;
  if(db.currentId && db.currentId!==id){
    const prev=getCard(db.currentId);
    if(prev) logCard(prev,'Paused — switched job',`Switched to ${c.id}`);
  }
  if(c.status==='open'){ c.status='prog'; logCard(c,'Status → In Progress'); }
  if(db.currentId!==id) logCard(c,'Started as current job');
  db.currentId=id; db.currentMod=modOfCard(id); ui.mod=db.currentMod; ui.selectedId=id; save();
  showTab(activeMod().tab);
  toast(`${c.id} is the current job`);
}
function pauseJob(){
  const c=getCard(db.currentId); if(!c) return;
  logCard(c,'Paused'); db.currentId=null; db.currentMod='life'; save(); render(); toast(`${c.id} paused`);
}
function continueJob(){
  if(!db.currentId) return;
  ui.mod=db.currentMod||modOfCard(db.currentId);
  ui.selectedId=db.currentId;
  refreshModControls();
  showTab(activeMod().tab);
}
function selectCard(id){
  ui.selectedId=id;
  const split=$('#cardsSplit');
  if(split) split.classList.toggle('phone-detail', !!id);
  if(isWorkView()){ renderCards(); renderActionBar(); renderContinue(); }
  else showTab(activeMod().tab);
}
function closeDetail(){
  ui.selectedId=null;
  $('#cardsSplit')?.classList.remove('phone-detail');
  render();
}

function renderContinue(){
  const bar=$('#continueBar'); if(!bar) return;
  const c=getCard(db.currentId);
  const viewing = isWorkView() && ui.mod===(db.currentMod||modOfCard(db.currentId)) && ui.selectedId && c && ui.selectedId===c.id;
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
    html = abtn('today','Today','▣')+abtn('aviation','Aviation','✈')+abtn('shop','Shop','🛒');
  } else if(view==='tab-dashboard'){
    html = abtn('home','Home','⌂')+abtn('new','New','＋','primary')+abtn('aviation','Aviation','✈')+abtn('shop','Shop','🛒');
  } else if(view==='tab-cards'){
    if(sel){
      const isCur = db.currentId===sel.id;
      html = abtn('list','List','☰') +
        (sel.status!=='done'
          ? (isCur ? abtn('pause','Pause','⏸','warn') : abtn('go','GO','▶','ok'))
          : abtn('reopen','Reopen','↺')) +
        abtn('shop','Shop','🛒') +
        (sel.status!=='done' ? abtn('sign',activeMod().signVerb,'✔','ok') : abtn('hist','Log','☰'));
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
  else if(a==='aviation'){ ui.selectedId=null; ui.sub.av='home'; showTab('aviation'); }
  else if(a==='shop') showTab('shopping');
  else if(a==='new'){ if(!isWorkView()) showTab(activeMod().tab); openEditor(null); }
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
  const avOpen=(db.avCards||[]).filter(c=>c.status!=='done').length;
  const hnOpen=(db.hnCards||[]).filter(c=>c.status!=='done').length;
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
    <button type="button" class="mod av" data-go="aviation">
      <span class="mod-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l2.2 6.2L21 12l-6.8 2.8L12 21l-2.2-6.2L3 12l6.8-2.8z"/></svg></span>
      <span><span class="mod-name">Aviation</span><span class="mod-meta">Авиация${avOpen?` · ${avOpen} open`:''}</span></span>
      <span class="mod-count">${avOpen}</span>
    </button>
    <button type="button" class="mod hn" data-go="health">
      <span class="mod-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9.2 18.5S4.4 15.4 4.4 12C4.4 10.2 5.6 9 7 9c.9 0 1.7.5 2.2 1.4C9.7 9.5 10.5 9 11.4 9c1.4 0 2.6 1.2 2.6 3 0 3.4-4.8 6.5-4.8 6.5z"/><path d="M17.5 8.2v7.6"/><path d="M15.7 10.2h3.6"/><path d="M15.3 8.4v7.2M19.7 8.4v7.2"/></svg></span>
      <span><span class="mod-name">Health, Training and Nutrition</span><span class="mod-meta">Здраве, тренировки и хранене${hnOpen?` · ${hnOpen} open`:''}</span></span>
      <span class="mod-count">${hnOpen}</span>
    </button>
    <button type="button" class="mod shop" data-go="shopping">
      <span class="mod-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 7h15l-1.6 8.2A2 2 0 0 1 17.4 17H9.2A2 2 0 0 1 7.2 15.4L5 4H3"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg></span>
      <span><span class="mod-name">Shopping</span><span class="mod-meta">${shop?shop+' to pick up':'List is clear'}</span></span>
      <span class="mod-count">${shop}</span>
    </button>`;
  $$('#modules [data-go]').forEach(b=>b.onclick=()=>{ if(TAB_MOD[b.dataset.go]) ui.selectedId=null; showTab(b.dataset.go); });
}

/* ---------- dashboard ---------- */
/* ---------- Today aggregator: modules contribute via registerToday() ---------- */
const TODAY_PROVIDERS=[];
function registerToday(fn){ TODAY_PROVIDERS.push(fn); }
const SRC = {
  life:{label:'Defect Cards', cls:'src-life', svg:'<path d="M6 4.5h9.5L19.5 9v10.5A2 2 0 0 1 17.5 21.5h-11A2 2 0 0 1 4.5 19.5v-13A2 2 0 0 1 6 4.5z"/><path d="M15.5 4.5V9h4.5"/>'},
  av:{label:'Aviation', cls:'src-av', svg:'<path d="M12 3l2.2 6.2L21 12l-6.8 2.8L12 21l-2.2-6.2L3 12l6.8-2.8z"/>'},
  hn:{label:'Health', cls:'src-hn', svg:'<path d="M12 20s-7-4.4-7-9.2C5 8 6.8 6.5 8.6 6.5c1.2 0 2.2.6 3.4 2 1.2-1.4 2.2-2 3.4-2 1.8 0 3.6 1.5 3.6 4.3C19 15.6 12 20 12 20z"/>'},
};
/* Item: {mod, label, sub, cls, svg, id, title, due, level:'overdue'|'today'|'current'|'soon', pri, priMod, open(), go()} */
function cardProvider(m){
  return ()=>{
    const out=[];
    for(const c of (db[m.cardsKey]||[])){
      if(c.status==='done') continue;
      const d=c.due?daysUntil(c.due):null;
      const isCur=db.currentId===c.id;
      let level=null;
      if(d!==null && d<0) level='overdue'; else if(d===0) level='today'; else if(isCur) level='current'; else if(d!==null && d<=7) level='soon';
      if(!level) continue;
      const src=SRC[m.key];
      const extra = m.labelOf ? m.labelOf(c) : m.key==='av' ? (c.acReg||'') : c.category;
      out.push({key:c.id, mod:m.key, label:src.label+(extra?' · '+extra:''), cls:src.cls, svg:src.svg,
        id:c.id, title:c.title, due:c.due, level, pri:c.priority, mel:c.mel, goable:true, cardId:c.id});
    }
    return out;
  };
}
Object.values(MODS).filter(m=>VISIBLE_MODS(m.key)).forEach(m=>registerToday(cardProvider(m)));
function getTodayItems(){
  const items=[];
  for(const fn of TODAY_PROVIDERS){ try{ items.push(...(fn()||[])); }catch(e){ console.warn('today provider failed',e); } }
  const ord={overdue:0,today:1,current:2,soon:3};
  return items.sort((a,b)=>ord[a.level]-ord[b.level] || (a.due||'9999').localeCompare(b.due||'9999') || priOf(a.pri,a.mod).w-priOf(b.pri,b.mod).w);
}
function openTodayItem(it){
  if(it.cardId){ ui.mod=it.mod; ui.selectedId=it.cardId; showTab(MODS[it.mod].tab); }
  else if(it.open) it.open();
}
function todayRow(it){
  const d=it.due?daysUntil(it.due):null;
  const when = it.whenText || (it.level==='overdue' ? `${-d}d late` : it.level==='today' ? 'Today' : it.level==='dated' ? 'Dated today' : it.level==='logged' ? 'Logged today' : it.level==='current' ? 'In progress' : (d!==null?`in ${d}d`:''));
  const cur=it.cardId && db.currentId===it.cardId;
  return `<div class="up-row today-row ${it.level==='overdue'?'is-over':''}" data-key="${esc(it.key)}" data-mod="${it.mod}">
    <span class="src-badge ${it.cls}"><svg viewBox="0 0 24 24" aria-hidden="true">${it.svg}</svg><span>${esc(it.label)}</span></span>
    <span class="mono small">${esc(it.id||'')}</span>
    <span class="t">${esc(it.title)}</span>
    ${it.pri?`<span class="badge p-${it.pri}">${esc(priOf(it.pri,it.mod).l)}</span>`:''}
    ${it.mel?'<span class="badge p-deferred">MEL</span>':''}
    <span class="badge ${it.level==='overdue'?'over-b':it.level==='today'?'s-prog':'cat-b'}">${when}</span>
    ${it.goable && !cur?`<button type="button" class="btn-go" data-go="${esc(it.key)}">GO</button>`:''}
  </div>`;
}
function renderTodayList(items){
  const mode=db.todayGroup==='type'?'type':'source';
  $$('#todayGroupSeg button').forEach(b=>b.classList.toggle('active', b.dataset.g===mode));
  const now=items.filter(i=>i.level!=='soon'), soon=items.filter(i=>i.level==='soon');
  const sec=(title,list,cls='')=>`<div class="tgroup ${cls}"><div class="tgroup-head">${title}<span class="mono">${list.length}</span></div>${list.map(todayRow).join('')}</div>`;
  let html='';
  if(!now.length) html+='<div class="empty">Nothing due or overdue today. All systems serviceable.</div>';
  else if(mode==='source'){
    const order=[...new Set(now.map(i=>i.mod))];
    html+=order.map(m=>{ const src=SRC[m]||{label:m,cls:'',svg:''}; return sec(`<span class="src-badge ${src.cls}"><svg viewBox="0 0 24 24">${src.svg}</svg><span>${esc(src.label)}</span></span>`, now.filter(i=>i.mod===m)); }).join('');
  } else {
    const T=[['overdue','Overdue','t-over'],['today','Due today',''],['current','Current job','']];
    html+=T.map(([k,l,c])=>{ const list=now.filter(i=>i.level===k); return list.length?sec(l,list,c):''; }).join('');
  }
  if(soon.length) html+=`<details class="tgroup soon"><summary class="tgroup-head">Due soon · next 7 days<span class="mono">${soon.length}</span></summary>${soon.map(todayRow).join('')}</details>`;
  const box=$('#todayList'); box.innerHTML=html;
  const find=el=>items.find(i=>i.key===el.dataset.key && i.mod===el.dataset.mod);
  $$('#todayList .today-row').forEach(r=>r.onclick=()=>{ const it=find(r); if(it) openTodayItem(it); });
  $$('#todayList .btn-go').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const it=find(b.closest('.today-row')); if(it){ startJob(it.cardId); } });
}

/* ---------- dashboard ---------- */
function allCards(){ return Object.values(MODS).filter(m=>VISIBLE_MODS(m.key)).flatMap(m=>db[m.cardsKey]||[]); }
function renderDashboard(){
  const cs = allCards();
  const items=getTodayItems();
  const open = cs.filter(c=>c.status!=='done').length;
  const prog = cs.filter(c=>c.status==='prog').length;
  const over = items.filter(i=>i.level==='overdue').length;
  const dueToday = items.filter(i=>i.level==='today').length;
  const done = cs.filter(c=>c.status==='done').length;
  $('#dashDate').textContent = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('#kpis').innerHTML = [
    ['over',over,'Overdue'],['today',dueToday,'Due today'],['prog',prog,'In progress'],['open',open,'Open · all modules'],['done',done,'Closed']
  ].map(([cls,n,l])=>`<div class="kpi ${cls}"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');
  renderTodayList(items);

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
  let list = cardList().filter(c =>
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
  const total = cardList().length;
  const m=activeMod();
  $('#resultLine').innerHTML = `${list.length} of ${total} cards${ui.onlyOverdue?' · <b>overdue only</b> <a href="#" id="clrOver">clear</a>':''}`;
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
          <div class="dc-badges">${priBadge(c.priority)}${catBadge(c.category)}${isOverdue(c)?'<span class="badge over-b">Overdue</span>':''}${c.mel?'<span class="badge p-deferred">MEL / Deferred</span>':''}</div>
          <div class="dc-meta">
            <span>Due</span><b>${esc(dueText(c))}</b>
            <span>Raised</span><b>${fmtDT(c.created)}</b>
            <span>Updated</span><b>${fmtDT(c.updated)}</b>
            ${c.acReg?`<span>Reg</span><b>${esc(c.acReg)}</b>`:''}
            ${c.ata?`<span>ATA</span><b>${esc(c.ata)}</b>`:''}
            ${c.value!==undefined && c.value!==''?`<span>Value</span><b>${esc(c.value)}${c.unit?' '+esc(c.unit):''}</b>`:''}
            ${c.kcal!==undefined && c.kcal!==''?`<span>kcal</span><b>${esc(c.kcal)}</b>`:''}
            ${c.protein!==undefined && c.protein!==''?`<span>Protein</span><b>${esc(c.protein)} g</b>`:''}
            ${c.amount?`<span>Amount</span><b>${esc(c.amount)}</b>`:''}
          </div>
          <div class="notes-grid">
            <label>${esc(activeMod().whatL)}<input id="dWhat" maxlength="200" ${locked?'disabled':''} value="${esc(c.what||'')}" placeholder="${esc(activeMod().whatPh)}"></label>
            <label>${esc(activeMod().whyL)}<input id="dWhy" maxlength="200" ${locked?'disabled':''} value="${esc(c.why||'')}" placeholder="${esc(activeMod().whyPh)}"></label>
            <label>${esc(activeMod().didL)}<textarea id="dDid" maxlength="500" rows="3" ${locked?'disabled':''} placeholder="${esc(activeMod().didPh)}">${esc(c.did||'')}</textarea></label>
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
function getCard(id){ if(!id) return; for(const m of Object.values(MODS)){ const c=(db[m.cardsKey]||[]).find(x=>x.id===id); if(c) return c; } }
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
  const m=activeMod();
  $('#dlgId').textContent = c ? c.id : cardId(db[m.nextKey], m.prefix);
  $('#dlgTitle').textContent = c ? m.edit : m.raise;
  $('#cTitle').value = c?.title || '';
  $('#cDesc').value = c?.desc || '';
  $('#cCat').value = c?.category || m.defaultCat;
  $('#cPri').value = c?.priority || m.defaultPri;
  $('#cStatus').value = c?.status || 'open';
  $('#cDue').value = c?.due || '';
  if($('#cReg')){ $('#cReg').value=c?.acReg||''; $('#cAta').value=c?.ata||''; $('#cMel').checked=!!c?.mel; }
  if($('#cKcal')){ $('#cKcal').value=c?.kcal??''; $('#cProt').value=c?.protein??''; $('#cAmt').value=c?.amount||''; }
  if($('#cVal')){ $('#cVal').value=c?.value??''; $('#cUnit').value=c?.unit||''; }
  $('#avFields')?.classList.toggle('hidden', m.extras!=='av');
  $('#hnFields')?.classList.toggle('hidden', m.extras!=='hn');
  $('#addCatBtn')?.classList.toggle('hidden', !m.customCats);
  if(typeof xOpen==='function') xOpen(m,c);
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
  const m=activeMod();
  const v = {title:$('#cTitle').value.trim(), desc:$('#cDesc').value.trim(), category:$('#cCat').value, priority:$('#cPri').value, status:$('#cStatus').value, due:$('#cDue').value};
  if(m.extras==='av'){ v.acReg=$('#cReg').value.trim().toUpperCase(); v.ata=$('#cAta').value.trim(); v.mel=!!$('#cMel').checked; }
  if(m.extras==='hn'){ v.kcal=$('#cKcal').value; v.protein=$('#cProt').value; v.amount=$('#cAmt').value.trim(); if($('#cVal')){ v.value=$('#cVal').value===''?'':Number($('#cVal').value); v.unit=$('#cUnit').value.trim(); } }
  if(typeof xCollect==='function') xCollect(m,v);
  if(!v.title) return;
  if(editing){
    const c=editing, changes=[];
    const labels={vehId:'Vehicle',odo:'Odometer km',eur:'Amount €',title:'Title',desc:'Description',category:'Category',priority:'Priority',status:'Status',due:'Due date',acReg:'Registration',ata:'ATA',mel:'MEL',kcal:'kcal',protein:'Protein',amount:'Amount',value:'Value',unit:'Unit',hnMod:'Sub-module'};
    const show=(k,x)=> k==='priority'?priOf(x).l : k==='status'?statOf(x).l : k==='mel'?(x?'Yes':'No') : (x||'—');
    for(const k of Object.keys(v)) if(c[k]!==v[k]){ changes.push(k==='desc'?'Description edited':`${labels[k]||k}: ${show(k,c[k])} → ${show(k,v[k])}`); c[k]=v[k]; }
    if(changes.length){ logCard(c,'Card amended',changes.join('; ')); save(); toast(`${c.id} updated`); }
    ui.selectedId=c.id;
  } else {
    const t=nowISO(), n=db[m.nextKey]++;
    const c={num:n,id:cardId(n,m.prefix),...v,what:'',why:'',did:'',created:t,updated:t,signoff:null,history:[{at:t,by:db.signer||'User',action:'Card raised',detail:`Priority ${priOf(v.priority).l}, category ${v.category}`}]};
    db[m.cardsKey].push(c); save(); toast(`${c.id} raised`);
    ui.selectedId=c.id;
  }
  $('#cardDlg').close(); render();
}
function deleteEditing(){
  if(!editing) return;
  if(!confirm(`Delete ${editing.id} permanently?`)) return;
  const id=editing.id;
  const m=MODS[modOfCard(id)]||activeMod();
  db[m.cardsKey] = (db[m.cardsKey]||[]).filter(c=>c!==editing);
  if(db.currentId===id){ db.currentId=null; db.currentMod='life'; }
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
  const m=MODS[modOfCard(c.id)]||activeMod();
  $('#signId').textContent=c.id;
  $('#signCardTitle').textContent=c.title;
  if($('#signHeadTitle')) $('#signHeadTitle').textContent=m.signTitle;
  if($('#signWhatLab')) $('#signWhatLab').textContent=m.whatL;
  if($('#signWhyLab')) $('#signWhyLab').textContent=m.whyL;
  if($('#signDidLab')) $('#signDidLab').textContent=m.didL;
  $('#signWhat').placeholder=m.whatPh; $('#signWhy').placeholder=m.whyPh; $('#signDid').placeholder=m.didPh;
  const acc=$('#signForm .accept-btn'); if(acc) acc.textContent=m.accept;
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
  const blob=new Blob([JSON.stringify({notice:'ONLY FOR REFERENCE', app:'Global Aerospace Maintenance', exported:nowISO(), data:db},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`gam-backup-${todayStr()}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000); toast('Backup exported');
}
function importJSON(file){
  const r=new FileReader();
  r.onload=()=>{
    try{
      const j=JSON.parse(r.result); const d=j.data||j;
      if(!Array.isArray(d.cards)||!Array.isArray(d.shopping)) throw new Error('Not a recognized backup');
      if(!confirm(`Import backup with ${d.cards.length} life cards and ${d.shopping.length} shopping items? This replaces current data.`)) return;
      d.nextNum = Math.max(d.nextNum||1, ...d.cards.map(c=>(c.num||0)+1), 1);
      db=d; ensureCollections();
      d.avNextNum = Math.max(db.avNextNum||1, ...(db.avCards||[]).map(c=>(c.num||0)+1), 1);
      d.hnNextNum = Math.max(db.hnNextNum||1, ...(db.hnCards||[]).map(c=>(c.num||0)+1), 1);
      if(db.currentId && !getCard(db.currentId)) { db.currentId=null; db.currentMod='life'; }
      ui.group=db.group||'store'; ui.selectedId=null; save(); render(); toast('Backup imported');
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
  fillSelect($('#fStatus'), STATS.map(s=>[s.k,s.l])); fillSelect($('#cStatus'), STATS.map(s=>[s.k,s.l]));
  fillSelect($('#sCat'), SHOP_CATS.map(c=>[c,c]));
  $('#fStatus').value='';
  STATS.forEach(st=>$('#segCStatus').insertAdjacentHTML('beforeend', `<button type="button" data-val="${st.k}">${esc(st.l)}</button>`));
  refreshModControls();
  bindSeg('#segStatus','#fStatus');
  bindSeg('#segPri','#fPri');
  bindSeg('#segCat','#fCat');
  bindSeg('#segSort','#fSort');
  bindSeg('#segCPri','#cPri',()=>{});
  bindSeg('#segCStatus','#cStatus',()=>{});
  bindSeg('#segCCat','#cCat',()=>{});
  $('#addCatBtn')?.addEventListener('click', addCustomCat);
  $$('#todayGroupSeg button').forEach(b=>b.onclick=()=>{ db.todayGroup=b.dataset.g; save(); renderDashboard(); });
  $('#homeLink').addEventListener('click',e=>{ e.preventDefault(); showTab('home'); });
  ['#fSearch','#fCat','#fStatus','#fPri','#fSort'].forEach(s=>$(s).addEventListener('input',()=>{ if(s!=='#fSort') ui.onlyOverdue=false; renderCards(); }));
  $('#newCardBtn').onclick=()=>openEditor(null);
  $('#cardForm').addEventListener('submit',e=>saveEditor(e));
  $('#cDelete').onclick=()=>deleteEditing();
  $('#signForm').addEventListener('submit',e=>doSign(e));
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
    else if(a==='reset'){ if(confirm('Replace ALL data with the sample data?')){ db=sampleData(); ui.selectedId=null; ui.mod='av'; save(); render(); toast('Reset to sample data'); } }
    else if(a==='wipe'){ if(confirm('Delete ALL cards and shopping items? Export a backup first if needed.')){ db={version:1,nextNum:1,cards:[],shopping:[],signer:db.signer||'',group:ui.group,currentId:null,currentMod:'av',avCards:[],avNextNum:1,hnCards:[],hnNextNum:1,hnCustomCats:[],seeded:{vehicles:true,aircraft:true}}; ensureCollections(); ui.selectedId=null; ui.mod='av'; save(); render(); toast('All data cleared'); } }
  });
  $('#importFile').onchange=e=>{ const f=e.target.files[0]; if(f) importJSON(f); e.target.value=''; };
  tick(); setInterval(tick, 30000);
  const start=(location.hash||'').slice(1);
  showTab(TABS.includes(start)?start:'home');
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
document.addEventListener('DOMContentLoaded', init);
