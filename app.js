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

let db, ui = { group:'store' };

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

/* ---------- tabs ---------- */
function showTab(name){
  $$('.tab').forEach(b=>b.classList.toggle('active', b.dataset.tab===name));
  $$('.view').forEach(v=>v.classList.toggle('active', v.id==='tab-'+name));
  history.replaceState(null,'','#'+name);
  render();
  window.scrollTo({top:0});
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
    const f=k.dataset.f; resetFilters();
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
    </div>`).join('') : '<div class="empty">Nothing due in the next 7 days. All systems serviceable.</div>';
  $$('#upcoming .up-row').forEach(r=>r.onclick=()=>openHistory(r.dataset.id));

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
  const list = filteredCards();
  $('#resultLine').innerHTML = `${list.length} of ${db.cards.length} cards${ui.onlyOverdue?' · <b>overdue only</b> <a href="#" id="clrOver">clear</a>':''}`;
  const co=$('#clrOver'); if(co) co.onclick=e=>{e.preventDefault(); ui.onlyOverdue=false; renderCards();};
  $('#cardList').innerHTML = list.length ? list.map(c=>`
    <article class="dc pri-${c.priority}">
      <div class="dc-top"><span class="dc-id">${c.id}</span>${statusBadge(c.status)}</div>
      <div class="dc-body">
        <div class="dc-title">${esc(c.title)}</div>
        ${c.desc?`<div class="dc-desc">${esc(c.desc)}</div>`:''}
        <div class="dc-badges">${priBadge(c.priority)}${catBadge(c.category)}${isOverdue(c)?'<span class="badge over-b">Overdue</span>':''}</div>
        <div class="dc-meta">
          <span>Due</span><b>${esc(dueText(c))}</b>
          <span>Raised</span><b>${fmtDT(c.created)}</b>
          <span>Updated</span><b>${fmtDT(c.updated)}</b>
        </div>
      </div>
      ${c.signoff?`<div class="stamp"><strong>✔ CERTIFIED COMPLETE</strong><br>Signed: ${esc(c.signoff.by)} · ${fmtDT(c.signoff.at)}${c.signoff.note?`<br>${esc(c.signoff.note)}`:''}</div>`:''}
      <div class="dc-actions">
        ${c.status==='open'?`<button class="btn small" data-a="start" data-id="${c.id}">▶ Start</button>`:''}
        ${c.status!=='done'?`<button class="btn small ok" data-a="sign" data-id="${c.id}">✔ Sign off</button>`:`<button class="btn small ghost" data-a="reopen" data-id="${c.id}">↺ Reopen</button>`}
        <button class="btn small ghost" data-a="edit" data-id="${c.id}">✎ Edit</button>
        <button class="btn small ghost" data-a="hist" data-id="${c.id}">☰ Log</button>
      </div>
    </article>`).join('') : '<div class="empty panel">No defect cards match the filters.</div>';
  $$('#cardList [data-a]').forEach(b=>b.onclick=()=>cardAction(b.dataset.a, b.dataset.id));
}
function getCard(id){ return db.cards.find(c=>c.id===id); }
function logCard(c, action, detail, by){ const at=nowISO(); c.history.push({at, by:by||db.signer||'User', action, detail}); c.updated=at; }
function cardAction(a,id){
  const c = getCard(id); if(!c) return;
  if(a==='start'){ c.status='prog'; logCard(c,'Status → In Progress'); save(); render(); toast(`${c.id} in progress`); }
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
  $('#cStatus').querySelector('option[value=done]').disabled = !(c && c.status==='done');
  $('#cDue').value = c?.due || '';
  $('#cDelete').classList.toggle('hidden', !c);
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
  } else {
    const t=nowISO(), n=db.nextNum++;
    const c={num:n,id:cardId(n),...v,created:t,updated:t,signoff:null,history:[{at:t,by:db.signer||'User',action:'Card raised',detail:`Priority ${priOf(v.priority).l}, category ${v.category}`}]};
    db.cards.push(c); save(); toast(`${c.id} raised`);
  }
  $('#cardDlg').close(); render();
}
function deleteEditing(){
  if(!editing) return;
  if(!confirm(`Delete ${editing.id} permanently?`)) return;
  db.cards = db.cards.filter(c=>c!==editing); save(); $('#cardDlg').close(); render(); toast('Card deleted');
}

/* sign-off */
let signing = null;
function openSign(c){
  signing=c; $('#signId').textContent=c.id; $('#signName').value=db.signer||''; $('#signNote').value=''; $('#signCertify').checked=false;
  $('#signDlg').showModal(); setTimeout(()=>$('#signName').focus(),50);
}
function doSign(e){
  e.preventDefault();
  const by=$('#signName').value.trim(); if(!by || !$('#signCertify').checked) return;
  const c=signing, at=nowISO(), note=$('#signNote').value.trim();
  c.status='done'; c.signoff={by,at,note};
  c.history.push({at,by,action:'Signed off — Done',detail:note}); c.updated=at;
  if(!db.signer) db.signer=by;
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
    ${c.signoff?`<dt>Signed off</dt><dd>${esc(c.signoff.by)} · ${fmtDT(c.signoff.at)}</dd>`:''}</dl>
    <h4 style="margin:4px 0 8px;text-transform:uppercase;font-size:12.5px;letter-spacing:.06em;color:var(--navy)">History log</h4>
    <div class="hist">${[...c.history].reverse().map(h=>`
      <div class="hist-item ${h.action.startsWith('Signed')?'sign':''}"><div class="when">${fmtDT(h.at)} · ${esc(h.by)}</div><div><b>${esc(h.action)}</b>${h.detail?`<div class="muted small">${esc(h.detail)}</div>`:''}</div></div>`).join('')}</div>
    <div class="dlg-foot"><span class="spacer"></span>${c.status!=='done'?`<button class="btn ok" id="hSign">✔ Sign off</button>`:''}<button class="btn ghost" id="hEdit">✎ Edit</button></div>`;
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
          <button class="icon-btn" data-del="${i.id}" title="Remove">✕</button>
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
      db=d; ui.group=db.group||'store'; save(); render(); toast('Backup imported');
    }catch(err){ alert('Import failed: '+err.message); }
  };
  r.readAsText(file);
}

/* ---------- render / init ---------- */
function render(){
  const active=db.cards.filter(c=>c.status!=='done').length;
  $('#tabCount').textContent=active; $('#tabShop').textContent=db.shopping.filter(i=>!i.checked).length;
  const v=$('.view.active').id;
  if(v==='tab-dashboard') renderDashboard(); else if(v==='tab-cards') renderCards(); else renderShopping();
}
function fillSelect(sel, items){ sel.insertAdjacentHTML('beforeend', items.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('')); }
function tick(){ const d=new Date(); $('#clock').textContent=`${todayStr()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }

function init(){
  load();
  fillSelect($('#fCat'), CATS.map(c=>[c,c])); fillSelect($('#cCat'), CATS.map(c=>[c,c]));
  fillSelect($('#fStatus'), STATS.map(s=>[s.k,s.l])); fillSelect($('#cStatus'), STATS.map(s=>[s.k,s.l]));
  fillSelect($('#fPri'), PRIS.map(p=>[p.k,p.l])); fillSelect($('#cPri'), PRIS.map(p=>[p.k,p.l]));
  fillSelect($('#sCat'), SHOP_CATS.map(c=>[c,c]));
  $$('.tab').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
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
  $('#menuBtn').onclick=e=>{ e.stopPropagation(); $('#menu').classList.toggle('hidden'); };
  document.addEventListener('click',e=>{ if(!e.target.closest('#menu')) $('#menu').classList.add('hidden'); });
  $('#menu').addEventListener('click',e=>{
    const a=e.target.closest('button')?.dataset.act; if(!a) return; $('#menu').classList.add('hidden');
    if(a==='export') exportJSON();
    else if(a==='import') $('#importFile').click();
    else if(a==='signer'){ const s=prompt('Default name/initials for sign-off and log entries:', db.signer||''); if(s!==null){ db.signer=s.trim(); save(); toast('Signer saved'); } }
    else if(a==='reset'){ if(confirm('Replace ALL data with the sample data?')){ db=sampleData(); save(); render(); toast('Reset to sample data'); } }
    else if(a==='wipe'){ if(confirm('Delete ALL cards and shopping items? Export a backup first if needed.')){ db={version:1,nextNum:1,cards:[],shopping:[],signer:db.signer||'',group:ui.group}; save(); render(); toast('All data cleared'); } }
  });
  $('#importFile').onchange=e=>{ const f=e.target.files[0]; if(f) importJSON(f); e.target.value=''; };
  tick(); setInterval(tick, 30000);
  const start=(location.hash||'').slice(1);
  showTab(['dashboard','cards','shopping'].includes(start)?start:'dashboard');
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
document.addEventListener('DOMContentLoaded', init);
