'use strict';
/* Global Aerospace Maintenance: extension layer (loaded after app.js).
   Adds Autopark / Finance / View modules, aircraft + vehicle registries, photos (IndexedDB),
   Aviation hub (time tracking, tech log, parts), module paging, collapsible lists, Today providers,
   HTN sub-modules, Recent entries, Today (due/dated/logged today only), Time Tracking module. */

/* ---------- constants / icons ---------- */
const FL_CATS=['Tyres','Brakes','Engine','Transmission','Suspension/Steering','Electrical/Lights','Body','Interior','Service/Inspection'];
const FN_CATS=['Income','Expenses','Budgets','Savings goals','Bills'];
const VW_CATS=['Color themes','Layout options','Display settings','Accessibility'];
const FL_PRIS=[{k:'urgent',l:'Urgent',w:0},{k:'high',l:'High',w:1},{k:'med',l:'Medium',w:2},{k:'low',l:'Low',w:3}];
const PART_ST=['To order','Asked supervisor','Ordered','Received'];
const TRACK_TYPES=['Insurance','Tax','Technical inspection','Oil change','Other'];
const EXP_CATS=['Fuel','Repairs','Insurance','Tax','Other'];
const ICONS={
  today:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  life:'<path d="M6 4.5h9.5L19.5 9v10.5A2 2 0 0 1 17.5 21.5h-11A2 2 0 0 1 4.5 19.5v-13A2 2 0 0 1 6 4.5z"/><path d="M15.5 4.5V9h4.5"/>',
  av:'<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>',
  fl:'<path d="M5 16l1.6-5.4A2 2 0 0 1 8.5 9h7a2 2 0 0 1 1.900 1.600L19 16"/><rect x="3" y="16" width="18" height="4" rx="1.500"/><path d="M6.500 18h.01M17.500 18h.01"/><path d="M5 20v1.500M19 20v1.500"/>',
  hn:'<path d="M9.2 18.5S4.4 15.4 4.4 12C4.4 10.2 5.6 9 7 9c.9 0 1.7.5 2.2 1.4C9.7 9.5 10.5 9 11.4 9c1.4 0 2.6 1.2 2.6 3 0 3.4-4.8 6.5-4.8 6.5z"/><path d="M17.500 8.200v7.600M15.700 10.200h3.600M15.300 8.400v7.200M19.700 8.400v7.200"/>',
  fn:'<circle cx="12" cy="12" r="9"/><path d="M15.500 8.700A4.200 4.200 0 0 0 9 10.200M7.800 12.100h6.200M7.800 14h6.200M15.500 15.300A4.200 4.200 0 0 1 9 13.800"/>',
  vw:'<path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  shop:'<path d="M6 7h15l-1.600 8.200A2 2 0 0 1 17.400 17H9.200A2 2 0 0 1 7.200 15.400L5 4H3"/><circle cx="9.500" cy="20" r="1.400"/><circle cx="17" cy="20" r="1.400"/>',
  tt:'<circle cx="12" cy="13" r="8"/><path d="M12 13V9"/><path d="M9 2.5h6"/><path d="M12 2.5V4.5"/><path d="M16.5 5.2l1.6-1.6"/>',
};
const ico=(k,cls='mi')=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]||''}</svg>`;
const fmtEur=n=>(Number(n)||0).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
const slug=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const vehById=id=>(db.vehicles||[]).find(v=>v.id===id);
const vehName=id=>vehById(id)?.name||'';
const acByReg=r=>(db.aircraft||[]).find(a=>a.reg.toUpperCase()===String(r||'').toUpperCase());

/* ---------- modules ---------- */
Object.assign(MODS,{
  fl:{ key:'fl', tab:'autopark', cardsKey:'flCards', nextKey:'flNextNum', prefix:'FL',
    pris:FL_PRIS, cats:()=>FL_CATS, defaultCat:'Service/Inspection', defaultPri:'med',
    title:'Autopark', titleBg:'Автопарк', raise:'Raise card', edit:'Edit card',
    signTitle:'Sign-off', accept:'Accept', signVerb:'Sign off', stamp:'JOB COMPLETE',
    whatL:'Fault / job', whyL:'Cause', didL:'Work done',
    whatPh:'What needs doing?', whyPh:'Cause / reason', didPh:'Work carried out',
    labelOf:c=>vehName(c.vehId)||c.category,
    fields:[
      {k:'vehId',l:'Vehicle',t:'select',opts:()=>(db.vehicles||[]).map(v=>[v.id,v.name]),show:c=>vehName(c.vehId)||c.vehId},
      {k:'odo',l:'Odometer km',t:'number',ph:'km',show:c=>c.odo+' km'},
    ],
    subs:[['veh','Vehicles'],['cards','Cards']], subDefault:'veh' },
  fn:{ key:'fn', tab:'finance', cardsKey:'fnCards', nextKey:'fnNextNum', prefix:'FN',
    pris:HN_PRIS, cats:()=>FN_CATS, defaultCat:'Expenses', defaultPri:'med',
    title:'Finance', titleBg:'Финанси', raise:'New entry', edit:'Edit entry',
    signTitle:'Sign-off', accept:'Accept', signVerb:'Settle', stamp:'SETTLED',
    whatL:'What', whyL:'Notes', didL:'What I did',
    whatPh:'What is it for?', whyPh:'Notes', didPh:'How it was settled',
    labelOf:c=>c.category,
    fields:[{k:'eur',l:'Amount €',t:'number',step:'0.01',ph:'€',show:c=>fmtEur(c.eur)}],
    subs:[['over','Overview'],['cards','Entries']], subDefault:'over' },
  vw:{ key:'vw', tab:'view', cardsKey:'vwCards', nextKey:'vwNextNum', prefix:'VW',
    pris:HN_PRIS, cats:()=>VW_CATS, defaultCat:'Display settings', defaultPri:'med',
    title:'View', titleBg:'Изглед', raise:'New note', edit:'Edit note',
    signTitle:'Sign-off', accept:'Accept', signVerb:'Done', stamp:'APPLIED',
    whatL:'What', whyL:'Why', didL:'What I did',
    whatPh:'What to change?', whyPh:'Reason', didPh:'What was changed',
    labelOf:c=>c.category,
    subs:[['set','Settings'],['cards','Notes']], subDefault:'set' },
});
MODS.av.subs=[['home','Home'],['cards','Defects'],['aircraft','Aircraft'],['time','Time'],['parts','Parts']]; MODS.av.subDefault='home';
MODS.av.fields=[]; MODS.life.fields=[]; MODS.hn.fields=[];
TABS.push('autopark','finance','view','timetrack');
Object.assign(TAB_MOD,{autopark:'fl',finance:'fn',view:'vw'});
Object.assign(SRC,{
  fl:{label:'Autopark',cls:'src-fl'}, fn:{label:'Finance',cls:'src-fn'}, vw:{label:'View',cls:'src-vw'}, tt:{label:'Time Tracking',cls:'src-tt'},
});
SRC.av.label='Aviation'; SRC.hn.label='Health';
for(const k of Object.keys(SRC)) SRC[k].svg=ICONS[k];
['fl','fn','vw'].forEach(k=>registerToday(cardProvider(MODS[k])));

/* ---------- data bootstrap (extends, never replaces, lifemro.v1) ---------- */
const SEED_VEHICLES=[
  {id:'veh-ducato',name:'Fiat Ducato camper',plate:'',odo:'',specs:[{k:'Base vehicle',v:'Fiat Ducato'},{k:'Conversion',v:'Hymer C494'},{k:'Year',v:'2003'},{k:'Engine',v:'2.3 JTD diesel'}]},
  {id:'veh-giulietta',name:'Alfa Romeo Giulietta',plate:'',odo:'',specs:[{k:'Make',v:'Alfa Romeo'},{k:'Model',v:'Giulietta'}]},
  {id:'veh-golf3',name:'VW Golf 3',plate:'',odo:'',specs:[{k:'Make',v:'Volkswagen'},{k:'Model',v:'Golf 3'}]},
];
function ensureExt(d){
  for(const k of ['flCards','fnCards','vwCards','vehicles','aircraft','avSessions','avParts','techLog','ttEntries']) if(!Array.isArray(d[k])) d[k]=[];
  for(const k of ['flNextNum','fnNextNum','vwNextNum']) if(!(d[k]>0)) d[k]=1;
  if(!d.view||typeof d.view!=='object') d.view={theme:'auto',text:'normal'};
  d.seeded=d.seeded||{};
  if(!d.seeded.vehicles){
    d.seeded.vehicles=true;
    for(const s of SEED_VEHICLES) if(!d.vehicles.some(v=>v.id===s.id)) d.vehicles.push({...s,specs:s.specs.map(x=>({...x})),tracking:[],expenses:[],income:[]});
  }
  if(!d.seeded.aircraft){
    d.seeded.aircraft=true;
    for(const c of d.avCards||[]){ const r=(c.acReg||'').trim().toUpperCase(); if(r && !d.aircraft.some(a=>a.reg===r)) d.aircraft.push({id:'ac-'+slug(r),reg:r,type:'',operator:'',msn:''}); }
  }
  for(const v of d.vehicles){ v.tracking=v.tracking||[]; v.specs=v.specs||[]; v.expenses=v.expenses||[]; v.income=v.income||[]; }
  if(typeof migrateHn==='function') migrateHn(d);
  try{ const s=localStorage.getItem(HN_SUB_KEY); if(['health','training','nutrition'].includes(s)) ui.sub.hn=s; }catch(_){}
  return d;
}
{ const _ens=ensureCollections; ensureCollections=function(){ _ens(); ensureExt(db); applyView(); }; }
{ const _sd=sampleData; sampleData=function(){ return ensureExt(_sd()); }; }
function ensureAircraft(reg){
  reg=String(reg||'').trim().toUpperCase(); if(!reg||acByReg(reg)) return;
  db.aircraft.push({id:'ac-'+slug(reg),reg,type:'',operator:'',msn:''});
}

/* ---------- View settings ---------- */
function applyView(){
  const v=(typeof db!=='undefined'&&db&&db.view)||{}; const r=document.documentElement;
  if(v.theme==='dark'||v.theme==='light') r.dataset.theme=v.theme; else delete r.dataset.theme;
  r.dataset.text=v.text==='large'?'large':'normal';
}
{ const _r=render; render=function(){ applyView(); _r(); }; }

/* ---------- generic helpers ---------- */
function ensureDialog(id,html,cls=''){
  let d=document.getElementById(id);
  if(!d){ d=document.createElement('dialog'); d.id=id; if(cls) d.className=cls; document.body.appendChild(d);
    d.addEventListener('click',e=>{ if(e.target===d) d.close(); }); }
  d.innerHTML=html;
  d.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>d.close());
  return d;
}
const COL_KEY='gam.collapse.v1';
const colState=()=>{ try{ return JSON.parse(localStorage.getItem(COL_KEY))||{}; }catch(e){ return {}; } };
const CHEV='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function collapsible(key,title,count,inner,cls=''){
  const c=!!colState()[key];
  return `<section class="lsec ${cls} ${c?'collapsed':''}" data-lkey="${esc(key)}"><button type="button" class="lhead" aria-expanded="${!c}"><span class="lh-title">${title}</span><span class="lh-count">${count}</span><span class="lh-chev">${CHEV}</span></button><div class="lbody">${inner}</div></section>`;
}
document.addEventListener('click',e=>{
  const h=e.target.closest('.lhead'); if(!h) return;
  const sec=h.closest('.lsec'); const c=sec.classList.toggle('collapsed'); h.setAttribute('aria-expanded',String(!c));
  const st=colState(); if(c) st[sec.dataset.lkey]=1; else delete st[sec.dataset.lkey];
  try{ localStorage.setItem(COL_KEY,JSON.stringify(st)); }catch(_){}
});
const toLocalInput=iso=>{ if(!iso) return ''; const d=new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fromLocalInput=v=>v?new Date(v).toISOString():null;
const fmtDur=ms=>{ const m=Math.max(0,Math.round(ms/60000)); return `${Math.floor(m/60)}h ${pad(m%60)}m`; };
const fmtTime=iso=>{ const d=new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function copyText(t){
  if(navigator.clipboard&&navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(()=>true,()=>false);
  const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); let ok=false; try{ ok=document.execCommand('copy'); }catch(_){} ta.remove(); return Promise.resolve(ok);
}
function newCard(modKey,f){
  const m=MODS[modKey], t=nowISO(), n=db[m.nextKey]++;
  const c={num:n,id:cardId(n,m.prefix),title:'',desc:'',category:m.defaultCat,priority:m.defaultPri,status:'open',due:'',what:'',why:'',did:'',created:t,updated:t,signoff:null,...f};
  c.history=[{at:t,by:db.signer||'User',action:modKey==='av'?'Defect raised':'Card raised',detail:`Priority ${priOf(c.priority,modKey).l}, category ${c.category}`}];
  db[m.cardsKey].push(c); return c;
}

/* ---------- editor extra fields ---------- */
function xOpen(m,c){
  const host=$('#xFields'); if(!host) return;
  host.innerHTML=(m.fields||[]).map(f=>{
    const inp=f.t==='select'
      ? `<select id="x_${f.k}"><option value="">—</option>${f.opts().map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select>`
      : `<input id="x_${f.k}" type="number" min="0" step="${f.step||1}" placeholder="${esc(f.ph||'')}" inputmode="decimal">`;
    return `<label>${esc(f.l)}${inp}</label>`;
  }).join('');
  (m.fields||[]).forEach(f=>{ const v=c?c[f.k]:(ui.preset&&ui.preset[f.k]); if(v!=null&&v!=='') $('#x_'+f.k).value=v; });
  if(m.key==='av'){
    let dl=$('#acList'); if(!dl){ dl=document.createElement('datalist'); dl.id='acList'; document.body.appendChild(dl); }
    dl.innerHTML=(db.aircraft||[]).map(a=>`<option value="${esc(a.reg)}">${esc(a.type||'')}</option>`).join('');
    $('#cReg').setAttribute('list','acList');
    if(!c && ui.preset && ui.preset.acReg) $('#cReg').value=ui.preset.acReg;
  }
}
function xCollect(m,v){
  for(const f of m.fields||[]){ const el=$('#x_'+f.k); if(!el) continue; v[f.k]= f.t==='number' ? (el.value===''?'':Number(el.value)) : el.value; }
  if(m.key==='av') ensureAircraft(v.acReg);
}
{ const _oe=openEditor; openEditor=function(c){ if(!c && !ui.preset && MODS[ui.mod].subs && ui.mod!=='hn') ui.sub[ui.mod]='cards'; if(!c && ui.mod==='hn' && typeof hnApplyDefault==='function') hnApplyDefault(); _oe(c); if(typeof toggleHnFields==='function') toggleHnFields(); }; }
{ const _de=deleteEditing; deleteEditing=function(){ const id=editing&&editing.id; _de(); if(id&&!getCard(id)) photosDeleteRef('card:'+id).catch(()=>{}); }; }
{ const _sv=saveEditor; saveEditor=function(e){ _sv(e); ui.preset=null; }; }

/* ---------- photos (IndexedDB) ---------- */
const PH={db:null};
function idb(){
  return PH.db||(PH.db=new Promise((res,rej)=>{
    if(!window.indexedDB) return rej(new Error('IndexedDB unavailable'));
    const r=indexedDB.open('gam-photos',1);
    r.onupgradeneeded=()=>{ const s=r.result.createObjectStore('photos',{keyPath:'id'}); s.createIndex('ref','ref'); };
    r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error);
  }));
}
function idbTx(mode,fn){
  return idb().then(d=>new Promise((res,rej)=>{
    const t=d.transaction('photos',mode); let out; try{ out=fn(t.objectStore('photos')); }catch(e){ return rej(e); }
    t.oncomplete=()=>res(out&&'result' in out?out.result:undefined); t.onerror=()=>rej(t.error); t.onabort=()=>rej(t.error);
  }));
}
const photosFor=ref=>idbTx('readonly',s=>s.index('ref').getAll(ref)).then(l=>(l||[]).sort((a,b)=>a.created.localeCompare(b.created)));
const photosAll=()=>idbTx('readonly',s=>s.getAll()).then(l=>l||[]);
const photoGet=id=>idbTx('readonly',s=>s.get(id));
const photoPut=rec=>idbTx('readwrite',s=>s.put(rec)).then(()=>{ window.onPhotosChanged&&window.onPhotosChanged(); });
const photoDel=id=>idbTx('readwrite',s=>s.delete(id)).then(()=>{ window.onPhotosChanged&&window.onPhotosChanged(); });
function photosDeleteRef(ref){ return photosFor(ref).then(l=>Promise.all(l.map(p=>photoDel(p.id)))); }
function loadImage(file){
  return new Promise((res,rej)=>{ const u=URL.createObjectURL(file); const im=new Image(); im.onload=()=>{ URL.revokeObjectURL(u); res(im); }; im.onerror=()=>{ URL.revokeObjectURL(u); rej(new Error('Not an image')); }; im.src=u; });
}
function scaleTo(im,max,q){
  const r=Math.min(1,max/Math.max(im.naturalWidth||im.width,im.naturalHeight||im.height));
  const w=Math.max(1,Math.round((im.naturalWidth||im.width)*r)), h=Math.max(1,Math.round((im.naturalHeight||im.height)*r));
  const c=document.createElement('canvas'); c.width=w; c.height=h; c.getContext('2d').drawImage(im,0,0,w,h);
  return c.toDataURL('image/jpeg',q);
}
async function photoAdd(ref,file){
  const im=await loadImage(file);
  const rec={id:uid(),ref,full:scaleTo(im,1280,.72),thumb:scaleTo(im,220,.6),created:nowISO()};
  await photoPut(rec); return rec;
}
function photoStrip(ref){
  return `<div class="photos" data-ref="${esc(ref)}"><div class="ph-row" aria-live="polite"></div>
    <div class="ph-btns"><label class="btn secondary ph-add">📷 Take photo<input type="file" accept="image/*" capture="environment" hidden data-ph="cam"></label>
    <label class="btn ghost ph-add">🖼 Add from gallery<input type="file" accept="image/*" multiple hidden data-ph="gal"></label></div></div>`;
}
async function refreshStrip(box){
  const row=box.querySelector('.ph-row'); if(!row) return;
  try{
    const list=await photosFor(box.dataset.ref);
    row.innerHTML=list.length?list.map(p=>`<button type="button" class="ph-th" data-pid="${p.id}" aria-label="Open photo"><img src="${p.thumb}" alt="Photo"></button>`).join(''):'<span class="muted small">No photos yet</span>';
    row.querySelectorAll('.ph-th').forEach(b=>b.onclick=()=>openPhoto(b.dataset.pid,box));
  }catch(e){ row.innerHTML='<span class="muted small">Photos unavailable on this device</span>'; }
}
function hydratePhotos(root){
  root.querySelectorAll('.photos').forEach(box=>{
    refreshStrip(box);
    box.querySelectorAll('input[type=file]').forEach(inp=>inp.onchange=async()=>{
      const files=[...inp.files]; inp.value='';
      for(const f of files){ try{ await photoAdd(box.dataset.ref,f); }catch(e){ toast('Could not add photo: '+e.message); } }
      if(files.length){ toast(`${files.length} photo${files.length>1?'s':''} saved`); refreshStrip(box); }
    });
  });
}
async function openPhoto(id,box){
  const rec=await photoGet(id); if(!rec) return;
  const d=ensureDialog('photoDlg',`<div class="photo-view"><img src="${rec.full}" alt="Photo"><div class="pv-bar"><button type="button" class="btn danger" id="pvDel">🗑 Delete</button><span class="spacer"></span><button type="button" class="btn lg ghost" data-close>Close</button></div></div>`,'photo-dlg');
  d.querySelector('#pvDel').onclick=async()=>{ if(!confirm('Delete this photo?')) return; await photoDel(id); d.close(); if(box) refreshStrip(box); toast('Photo deleted'); };
  d.showModal();
}
if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});

/* ---------- card detail extras / list decoration ---------- */
{
  const _rd=renderDetail;
  renderDetail=function(){
    _rd();
    const c=getCard(ui.selectedId); if(!c) return;
    const m=MODS[modOfCard(c.id)]||activeMod(), body=document.querySelector('#cardDetail .dc-body'); if(!body) return;
    const rows=(m.fields||[]).filter(f=>c[f.k]!==undefined&&c[f.k]!=='').map(f=>`<span>${esc(f.l)}</span><b>${esc(f.show?f.show(c):c[f.k])}</b>`).join('');
    const meta=body.querySelector('.dc-meta'); if(rows&&meta) meta.insertAdjacentHTML('beforeend',rows);
    body.insertAdjacentHTML('beforeend',`<div class="photo-block"><div class="filter-label">Photos</div>${photoStrip('card:'+c.id)}</div>`);
    hydratePhotos(body);
  };
}
function decorateList(m){
  const list=$('#cardList'); if(!list) return;
  const rows=[...list.querySelectorAll('.wrow')]; if(!rows.length) return;
  const mk=(key,title,n)=>{ const d=document.createElement('div'); d.innerHTML=collapsible(key,title,n,''); return d.firstElementChild; };
  const outer=mk('list:'+m.key+(m.key==='hn'&&typeof hnSub==='function'?':'+hnSub():''),esc(m.key==='hn'&&typeof hnSubLabel==='function'?hnSubLabel():m.title)+' · entries',rows.length);
  const body=outer.querySelector('.lbody');
  if(m.key==='hn' && !$('#fCat').value){
    const cats=[]; rows.forEach(r=>{ const c=(getCard(r.dataset.id)||{}).category||'Other'; if(!cats.includes(c)) cats.push(c); });
    const order=m.cats(); cats.sort((a,b)=>(order.indexOf(a)+1||99)-(order.indexOf(b)+1||99));
    const sub=typeof hnSub==='function'?hnSub():'health';
    for(const cat of cats){
      const rs=rows.filter(r=>((getCard(r.dataset.id)||{}).category||'Other')===cat);
      const s=mk('list:hn:'+sub+':'+cat,esc(cat),rs.length); s.classList.add('sub'); s.querySelector('.lbody').append(...rs); body.appendChild(s);
    }
  } else body.append(...rows);
  list.innerHTML=''; list.appendChild(outer);
}

/* ---------- sub-navigation + module pages ---------- */
const subOf=m=>{ const s=(ui.sub[m.key]||m.subDefault||'cards'); return s; };
function renderSubnav(m,sub){
  const nav=$('#subnav'); if(!m.subs){ nav.classList.add('hidden'); nav.innerHTML=''; return; }
  const cur=sub.split(':')[0];
  nav.classList.remove('hidden');
  nav.innerHTML=m.subs.map(([k,l])=>`<button type="button" role="tab" data-sub="${k}" class="${k===cur?'active':''}">${esc(l)}</button>`).join('');
  nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{ ui.sub[m.key]=b.dataset.sub; ui.selectedId=null; render(); window.scrollTo({top:0}); });
}
{
  const _rc=renderCards;
  renderCards=function(){
    const m=activeMod(); const sub=m.subs?subOf(m):'cards';
    renderSubnav(m,sub);
    const t=$('#modTitle'); if(t) t.innerHTML=`${ico(m.key,'h-ico')}<span>${esc(m.title)}</span>`;
    const showCards=sub==='cards'||m.key==='hn';
    $('#cardsSplit').classList.toggle('hidden',!showCards);
    $('#extPane').classList.toggle('hidden',showCards);
    if(showCards){ _rc(); decorateList(m); if(typeof paintRecentList==='function') paintRecentList(m); if(typeof paintHnAll==='function') paintHnAll(m); }
    else { const hp=$('#hnAllPane'), rb=$('#recentBox'); if(hp){ hp.classList.add('hidden'); hp.innerHTML=''; } if(rb) rb.innerHTML=''; renderExt(m,sub); }
  };
}
{ const _sc=selectCard; selectCard=function(id){ const k=modOfCard(id); if(MODS[k]&&MODS[k].subs){ ui.sub[k]= k==='hn' ? ((getCard(id)||{}).hnMod||(typeof hnModOf==='function'&&hnModOf((getCard(id)||{}).category))||'health') : 'cards'; } ui.mod=k; _sc(id); }; }
{ const _st=startJob; startJob=function(id){ const k=modOfCard(id); if(MODS[k]&&MODS[k].subs) ui.sub[k]=k==='hn'?((getCard(id)||{}).hnMod||'health'):'cards'; _st(id); const c=getCard(id); if(k==='av'&&c&&c.status==='prog'&&db.currentId===id) avStart(c.acReg,c.id,c.title,true); }; }
{ const _pj=pauseJob; pauseJob=function(){ const id=db.currentId; _pj(); if(id) avStopCard(id); }; }
{ const _ds=doSign; doSign=function(e){ const id=signing&&signing.id; _ds(e); const c=getCard(id); if(c&&c.status==='done') avStopCard(id); }; }
{ const _ot=openTodayItem; openTodayItem=function(it){ if(it.cardId&&MODS[it.mod]&&MODS[it.mod].subs) ui.sub[it.mod]=it.mod==='hn'?((getCard(it.cardId)||{}).hnMod||'health'):'cards'; _ot(it); }; }

/* ---------- home: module tiles with paging (5 per page) ---------- */
function homeTiles(){
  const open=k=>(db[MODS[k].cardsKey]||[]).filter(c=>c.status!=='done').length;
  const cur=getCard(db.currentId);
  const over=allCards().filter(isOverdue).length;
  const shop=db.shopping.filter(i=>!i.checked).length;
  const trk=vehicleAlerts().length;
  const sess=(db.avSessions||[]).filter(s=>!s.end).length;
  return [
    {go:'dashboard',cls:'today',ico:'today',name:'Today',meta:(()=>{ const it=typeof getTodayItems==='function'?getTodayItems():[]; const n=it.filter(i=>i.level!=='logged').length,l=it.filter(i=>i.level==='logged').length; return n||l?`${n} for today${l?` · ${l} logged`:''}`:'Nothing for today'; })(),count:(typeof getTodayItems==='function'?getTodayItems():[]).length},
    {go:'timetrack',cls:'tt',ico:'tt',name:'Time Tracking / Време',meta:(()=>{ const r=(db.ttEntries||[]).find(e=>e.start&&!e.end); if(r) return 'Време · running'; const n=(db.ttEntries||[]).filter(e=>e.end&&(localDate(e.start)===todayStr()||localDate(e.end)===todayStr())).length; return n?`Време · ${n} today`:'Време · start and stop'; })(),count:(db.ttEntries||[]).filter(e=>e.start&&!e.end).length||(db.ttEntries||[]).length||'',mod:'tt'},
    {go:'aviation',cls:'av',ico:'av',name:'Aviation',meta:`Авиация · ${open('av')} open${sess?' · working':''}`,count:open('av'),mod:'av'},
    {go:'autopark',cls:'fl',ico:'fl',name:'Autopark',meta:`Автопарк · ${(db.vehicles||[]).length} vehicles${trk?` · ${trk} due`:''}`,count:open('fl'),mod:'fl'},
    {go:'health',cls:'hn',ico:'hn',name:'Health, Training and Nutrition',meta:`Здраве, тренировки и хранене · ${open('hn')} open`,count:open('hn'),mod:'hn'},
    {go:'finance',cls:'fn',ico:'fn',name:'Finance',meta:`Финанси · ${open('fn')} open`,count:open('fn'),mod:'fn'},
    {go:'view',cls:'vw',ico:'vw',name:'View',meta:`Изглед · theme ${db.view.theme}, text ${db.view.text}`,count:'',mod:'vw'},
    {go:'shopping',cls:'shop',ico:'shop',name:'Shopping',meta:shop?`${shop} to pick up`:'List is clear',count:shop},
  ];
}
const PER_PAGE=5;
renderHome=function(){
  $('#homeDate').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
  const tiles=homeTiles(), pages=Math.max(1,Math.ceil(tiles.length/PER_PAGE));
  ui.homePage=Math.min(Math.max(0,ui.homePage||0),pages-1);
  const slice=tiles.slice(ui.homePage*PER_PAGE,ui.homePage*PER_PAGE+PER_PAGE);
  $('#modules').innerHTML=slice.map(t=>`<button type="button" class="mod ${t.cls}" data-go="${t.go}">
    <span class="mod-ico" aria-hidden="true">${ico(t.ico,'')}</span>
    <span><span class="mod-name">${esc(t.name)}</span><span class="mod-meta">${esc(t.meta)}</span></span>
    <span class="mod-count">${t.count}</span></button>`).join('');
  $$('#modules [data-go]').forEach(b=>b.onclick=()=>{
    const go=b.dataset.go; const mk=TAB_MOD[go];
    if(mk){ ui.selectedId=null; if(!ui.sub[mk]) ui.sub[mk]=MODS[mk].subDefault||'cards'; ui.mod=mk; }
    showTab(go);
  });
  const pg=$('#pager');
  pg.classList.toggle('hidden',pages<2);
  pg.innerHTML=`<button type="button" class="pg-btn" id="pgPrev" aria-label="Previous page" ${ui.homePage===0?'disabled':''}>‹</button>
    <div class="dots" role="tablist">${Array.from({length:pages},(_,i)=>`<button type="button" class="dot ${i===ui.homePage?'active':''}" data-p="${i}" aria-label="Page ${i+1}"></button>`).join('')}</div>
    <button type="button" class="pg-btn" id="pgNext" aria-label="Next page" ${ui.homePage>=pages-1?'disabled':''}>›</button>`;
  $('#pgPrev').onclick=()=>{ ui.homePage--; renderHome(); };
  $('#pgNext').onclick=()=>{ ui.homePage++; renderHome(); };
  $$('#pager .dot').forEach(d=>d.onclick=()=>{ ui.homePage=+d.dataset.p; renderHome(); });
};
(function swipe(){
  let x0=null;
  document.addEventListener('touchstart',e=>{ x0=e.target.closest('#modules,#pager')?e.touches[0].clientX:null; },{passive:true});
  document.addEventListener('touchend',e=>{
    if(x0==null) return; const dx=e.changedTouches[0].clientX-x0; x0=null;
    if(Math.abs(dx)<60) return; ui.homePage=(ui.homePage||0)+(dx<0?1:-1); renderHome();
  },{passive:true});
})();
{ const _rcm=refreshModControls; refreshModControls=function(){ _rcm(); const m=activeMod(); const t=$('#modTitle'); if(t) t.innerHTML=`${ico(m.key,'h-ico')}<span>${esc(m.title)}</span>`; }; }

/* ================= aircraft lookup (lookup.js, loaded on demand) ================= */
const LK_ATTRIB='Aircraft details are looked up from <a href="https://www.adsbdb.com/" target="_blank" rel="noopener">adsbdb</a> (Planebase) and <a href="https://hexdb.io/" target="_blank" rel="noopener">hexdb.io</a>, and manufacturer serial numbers from <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a> (CC0). Photos remain copyright of their owners; when a credit is shown next to a photo, keep it visible. This app is not affiliated with those services.';
let LKMOD=null;
const lkMod=()=>LKMOD||(LKMOD=import('./lookup.js').catch(e=>{ LKMOD=null; throw e; }));
function lkValid(m,q){
  const s=m.normalizeQuery(q); if(s.length<3) return false;
  if(/^N[1-9][0-9]{1,4}[A-Z]{0,2}$/.test(s)) return s.length>=4;
  if(s.length<4 && !/^\d{3}$/.test(s)) return false;
  if(/^[A-Z0-9]{1,4}-[A-Z0-9]{2,5}$/.test(s)) return true;
  if(/^[0-9A-F]{6}$/.test(s)&&/[0-9]/.test(s)&&/[A-F]/.test(s)) return true;
  if(m.hyphenateRegistration(s)!==s) return true;
  return m.detectQueryType(q)==='msn' && s.length>=3;
}
/* attachLookup: auto lookup 800 ms after typing stops (once input looks valid) and on Enter / blur / paste / button.
   Stale requests are aborted with AbortController. onMatch(match) is called for a single hit or a picked one. */
const LK_LIVE=[];
function destroyLookups(){ while(LK_LIVE.length) LK_LIVE.pop()(); }
function attachLookup({input,man,btn,status,pick,onMatch,onFail}){
  let timer=null,ctrl=null,seq=0,lastQ='',dead=false;
  const destroy=()=>{ dead=true; clearTimeout(timer); seq++; if(ctrl) ctrl.abort(); };
  LK_LIVE.push(destroy);
  const setStatus=(cls,html)=>{ status.className='lk-status '+cls; status.innerHTML=html; };
  async function run(force){
    if(dead) return;
    const q=input.value.trim(); if(!q){ setStatus('',''); pick.innerHTML=''; return; }
    let m; try{ m=await lkMod(); }catch(e){ setStatus('err','Lookup module unavailable offline — fill the details manually.'); return; }
    if(dead) return;
    if(!force && (!lkValid(m,q) || q+'|'+(man?.value||'')===lastQ)) return;
    if(ctrl) ctrl.abort(); ctrl=new AbortController(); const my=++seq; lastQ=q+'|'+(man?.value||'');
    pick.innerHTML=''; setStatus('loading',`<span class="spin" aria-hidden="true"></span> Looking up <b>${esc(q.toUpperCase())}</b>…`);
    if(btn) btn.disabled=true;
    try{
      const res=await m.lookup(q,{manufacturer:(man?.value||'').trim()||undefined,signal:ctrl.signal});
      if(my!==seq) return;
      if(res.length===1){ setStatus('ok',`✔ Found ${esc([res[0].registration,res[0].type||res[0].model,res[0].operator].filter(Boolean).join(' · '))}`); onMatch(res[0]); }
      else {
        setStatus('ok',`${res.length} matches — pick one:`);
        pick.innerHTML=res.map((r,i)=>`<button type="button" class="lk-pickrow" data-i="${i}"><b>${esc(r.registration||'—')}</b><span>${esc([r.manufacturer,r.model||r.type].filter(Boolean).join(' '))}</span><span class="muted small">${esc([r.operator,r.msn?'MSN '+r.msn:''].filter(Boolean).join(' · '))}</span></button>`).join('');
        pick.querySelectorAll('.lk-pickrow').forEach(b=>b.onclick=()=>{ pick.innerHTML=''; setStatus('ok','✔ Selected '+esc(res[+b.dataset.i].registration||'')); onMatch(res[+b.dataset.i]); });
      }
    }catch(e){
      if(my!==seq) return;
      lastQ='';
      const off=!navigator.onLine||(e.code==='network');
      setStatus('err', e.code==='not_found' ? `Aircraft not found for <b>${esc(q.toUpperCase())}</b>. Fill the details manually.`
        : off ? 'Lookup failed — no internet connection or the service did not answer. Fill the details manually.'
        : esc(e.message||'Lookup failed'));
      onFail&&onFail(q,e);
    } finally { if(my===seq&&btn) btn.disabled=false; }
  }
  input.addEventListener('input',()=>{ clearTimeout(timer); if(!input.value.trim()){ setStatus('',''); pick.innerHTML=''; lastQ=''; return; } timer=setTimeout(()=>run(false),800); });
  input.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); clearTimeout(timer); run(true); } });
  input.addEventListener('blur',()=>{ clearTimeout(timer); run(false); });
  input.addEventListener('paste',()=>{ clearTimeout(timer); setTimeout(()=>run(true),30); });
  man?.addEventListener('change',()=>{ if(input.value.trim()){ lastQ=''; run(true); } });
  if(btn) btn.onclick=()=>{ clearTimeout(timer); run(true); };
  return {run,destroy};
}
const lkBoxHTML=(id)=>`<div class="lk" id="${id}">
  <label>Registration or MSN
    <div class="lk-row"><input id="${id}Q" class="mono" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. LZ-FBA, D-AIBL or MSN 1930"><button type="button" class="btn primary lg" id="${id}Go">Look up</button></div></label>
  <label class="lk-man">Manufacturer hint (optional)<input id="${id}M" placeholder="e.g. Airbus, Boeing"></label>
  <div class="lk-status" id="${id}S" aria-live="polite"></div><div class="lk-pick" id="${id}P"></div>
  <div class="lk-attrib">${LK_ATTRIB}</div></div>`;
const lkEls=id=>({input:$('#'+id+'Q'),man:$('#'+id+'M'),btn:$('#'+id+'Go'),status:$('#'+id+'S'),pick:$('#'+id+'P')});
function acPhotoHTML(a){
  return a.photoUrl?`<figure class="ac-photo"><img src="${esc(a.photoUrl)}" alt="${esc(a.reg||a.registration||'Aircraft')}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('figure').classList.add('broken')"><figcaption>${esc(a.photoCredit||'')}</figcaption></figure>`:'';
}
const AC_FIELDS=[['reg','Registration'],['type','Type'],['icaoType','ICAO type'],['manufacturer','Manufacturer'],['model','Model'],['operator','Operator'],['msn','MSN'],['hex','Mode-S hex']];
function openAircraftDlg(ac,prefill){
  destroyLookups();
  const a={...(ac||{}),...(prefill||{})};
  const d=ensureDialog('acDlg',`<form class="dlg" id="acForm" method="dialog" autocomplete="off">
    <div class="dlg-head"><h3>${ac?'Edit aircraft':'Add aircraft'}</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    ${lkBoxHTML('lkA')}
    <div id="acPrev">${acPhotoHTML(a)}</div>
    <div class="row2">${AC_FIELDS.map(([k,l])=>`<label>${l}<input id="af_${k}" ${k==='reg'?'required class="mono" ':''}maxlength="60" value="${esc(a[k]||'')}"></label>`).join('')}</div>
    <div class="dlg-foot">${ac?'<button type="button" class="btn danger ghost" id="acDel">Delete</button>':''}<span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save aircraft</button></div></form>`,'ac-dlg');
  let photo={photoUrl:a.photoUrl||'',photoCredit:a.photoCredit||''}, extra={owner:a.owner||''};
  const fill=m=>{
    const map={reg:m.registration,type:m.type,icaoType:m.icaoType,manufacturer:m.manufacturer,model:m.model,operator:m.operator,msn:m.msn,hex:m.hex};
    for(const [k,v] of Object.entries(map)) if(v) $('#af_'+k).value=v;
    photo={photoUrl:m.photoUrl||'',photoCredit:m.photoCredit||''}; extra.owner=m.owner||extra.owner;
    $('#acPrev').innerHTML=acPhotoHTML(photo.photoUrl?{...photo,reg:m.registration}:{});
  };
  const els=lkEls('lkA');
  const lk=attachLookup({...els,onMatch:fill,onFail:(q)=>{ if(!$('#af_reg').value && /[A-Za-z]/.test(q)) $('#af_reg').value=q.toUpperCase(); }});
  d.querySelector('#acForm').onsubmit=e=>{
    e.preventDefault();
    const rec={...(ac||{}),...photo,...extra}; for(const [k] of AC_FIELDS) rec[k]=$('#af_'+k).value.trim();
    rec.reg=rec.reg.toUpperCase(); if(!rec.reg) return;
    if(ac){ if(ac.reg.toUpperCase()!==rec.reg) for(const c of db.avCards) if((c.acReg||'').toUpperCase()===ac.reg.toUpperCase()) c.acReg=rec.reg; Object.assign(ac,rec); }
    else { if(acByReg(rec.reg)){ toast(rec.reg+' is already in the registry'); return; } rec.id='ac-'+slug(rec.reg); db.aircraft.push(rec); }
    save(); d.close(); ui.sub.av=ac?('ac:'+ac.id):'aircraft'; render(); toast(rec.reg+' saved');
  };
  const del=d.querySelector('#acDel'); if(del) del.onclick=()=>{ if(!confirm(`Remove ${ac.reg} from the registry? Its cards stay.`)) return; db.aircraft=db.aircraft.filter(x=>x!==ac); save(); d.close(); ui.sub.av='aircraft'; render(); };
  d.addEventListener('close',()=>{ if(!d.open) lk.destroy(); },{once:true});
  if(!d.open) d.showModal();
  if(!ac) setTimeout(()=>$('#lkAQ').focus(),60);
}

/* ================= signature pad for standalone sign-offs ================= */
function makePad(canvas){
  const p={empty:true,drawing:false,last:null};
  p.resize=(force)=>{ if(!force && !p.empty) return; const r=canvas.getBoundingClientRect(),dpr=Math.max(1,window.devicePixelRatio||1),w=Math.max(240,r.width),h=Math.max(140,r.height);
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); const x=canvas.getContext('2d'); x.setTransform(dpr,0,0,dpr,0,0); x.lineWidth=2.6; x.lineCap='round'; x.lineJoin='round'; x.strokeStyle='#111827'; x.fillStyle='#fff8e8'; x.fillRect(0,0,w,h); p.ctx=x; p.empty=true; };
  const pos=e=>{ const r=canvas.getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top}; };
  canvas.addEventListener('pointerdown',e=>{ e.preventDefault(); try{ canvas.setPointerCapture(e.pointerId); }catch(_){} p.drawing=true; p.last=pos(e); });
  canvas.addEventListener('pointermove',e=>{ if(!p.drawing||!p.ctx) return; e.preventDefault(); const q=pos(e); p.ctx.beginPath(); p.ctx.moveTo(p.last.x,p.last.y); p.ctx.lineTo(q.x,q.y); p.ctx.stroke(); p.last=q; p.empty=false; });
  const end=()=>{ p.drawing=false; }; canvas.addEventListener('pointerup',end); canvas.addEventListener('pointercancel',end);
  p.data=()=>canvas.toDataURL('image/png');
  return p;
}
function openMaintAction(ac){
  const d=ensureDialog('maDlg',`<form class="dlg" id="maForm" method="dialog">
    <div class="dlg-head"><span class="mono">${esc(ac.reg)}</span><h3>Maintenance action</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <label>Action carried out<textarea id="maText" rows="3" required maxlength="500" placeholder="e.g. Replaced RH nav light bulb, tested serviceable"></textarea></label>
    <label>Name or initials<input id="maName" required maxlength="40" value="${esc(db.signer||'')}"></label>
    <div class="pad-wrap"><div class="pad-toolbar"><span>Signature</span><button type="button" class="pad-clear" id="maClear">Clear</button></div><canvas id="maPad" aria-label="Signature pad" style="height:200px"></canvas></div>
    <div class="dlg-foot"><span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn ok lg">Accept</button></div></form>`,'ma-dlg');
  d.showModal(); const pad=makePad($('#maPad')); pad.resize(true); requestAnimationFrame(()=>requestAnimationFrame(()=>pad.resize())); setTimeout(()=>pad.resize(),120);
  $('#maClear').onclick=()=>pad.resize(true);
  $('#maForm').onsubmit=e=>{ e.preventDefault(); if(pad.empty){ toast('Please sign before accepting'); return; }
    const by=$('#maName').value.trim(); db.techLog.push({id:uid(),acReg:ac.reg,at:nowISO(),by,text:$('#maText').value.trim(),signature:pad.data()});
    if(!db.signer) db.signer=by; save(); d.close(); render(); toast('Maintenance action signed'); };
}

/* ================= Aviation: time tracking ================= */
const avRunning=()=>(db.avSessions||[]).find(s=>!s.end);
function avStop(quiet){ const r=avRunning(); if(!r) return; r.end=nowISO(); save(); if(!quiet) toast('Session stopped: '+fmtDur(new Date(r.end)-new Date(r.start))); }
function avStart(reg,cardId,note,quiet){
  avStop(true); reg=String(reg||'').toUpperCase(); if(reg) ensureAircraft(reg);
  db.avSessions.push({id:uid(),acReg:reg,cardId:cardId||'',note:note||'',start:nowISO(),end:null}); save();
  if(!quiet) toast('Session started'); render();
}
function avStopCard(id){ const r=(db.avSessions||[]).find(s=>!s.end&&s.cardId===id); if(r){ r.end=nowISO(); save(); render(); } }
const startOfDay=(d=new Date())=>{ const x=new Date(d); x.setHours(0,0,0,0); return x; };
const startOfWeek=()=>{ const x=startOfDay(); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; };
const startOfMonth=()=>{ const x=startOfDay(); x.setDate(1); return x; };
const msIn=(s,from,to)=>{ const a=Math.max(new Date(s.start),from), b=Math.min(s.end?new Date(s.end):new Date(),to); return Math.max(0,b-a); };
function totals(from,to=new Date(8.64e15)){ const by={}; let sum=0; for(const s of db.avSessions){ const ms=msIn(s,from,to); if(ms>0){ by[s.acReg||'—']=(by[s.acReg||'—']||0)+ms; sum+=ms; } } return {sum,by}; }
const periodFrom=p=>p==='today'?startOfDay():p==='month'?startOfMonth():startOfWeek();
function acOptions(sel=''){ return '<option value="">— aircraft —</option>'+db.aircraft.map(a=>`<option ${a.reg===sel?'selected':''}>${esc(a.reg)}</option>`).join(''); }
setInterval(()=>{ $$('[data-since]').forEach(el=>{ el.textContent=fmtDur(Date.now()-new Date(el.dataset.since)); }); },1000);

function openSession(id){
  const s=id?db.avSessions.find(x=>x.id===id):null;
  const d=ensureDialog('sesDlg',`<form class="dlg" id="sesForm" method="dialog">
    <div class="dlg-head"><h3>${s?'Edit session':'Add session manually'}</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <label>Aircraft<select id="sesAc">${acOptions(s?.acReg)}</select></label>
    <label>Note<input id="sesNote" maxlength="120" value="${esc(s?.note||'')}"></label>
    <div class="row2"><label>Start<input type="datetime-local" id="sesStart" required value="${toLocalInput(s?.start||new Date(Date.now()-3600e3).toISOString())}"></label>
    <label>End<input type="datetime-local" id="sesEnd" value="${toLocalInput(s?s.end:nowISO())}"></label></div>
    <div class="dlg-foot">${s?'<button type="button" class="btn danger ghost" id="sesDel">Delete</button>':''}<span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save</button></div></form>`);
  $('#sesForm').onsubmit=e=>{ e.preventDefault();
    const rec={acReg:$('#sesAc').value,note:$('#sesNote').value.trim(),start:fromLocalInput($('#sesStart').value),end:fromLocalInput($('#sesEnd').value)};
    if(rec.end&&new Date(rec.end)<new Date(rec.start)){ toast('End is before start'); return; }
    if(s) Object.assign(s,rec,{manual:true}); else db.avSessions.push({id:uid(),cardId:'',manual:true,...rec});
    save(); d.close(); render(); toast('Session saved'); };
  const del=$('#sesDel'); if(del) del.onclick=()=>{ if(!confirm('Delete this session?')) return; db.avSessions=db.avSessions.filter(x=>x!==s); save(); d.close(); render(); };
  d.showModal();
}

/* ================= Aviation: tech log ================= */
function techLogFor(ac){
  const reg=ac.reg.toUpperCase(), e=[];
  for(const c of db.avCards) if((c.acReg||'').toUpperCase()===reg) for(const h of c.history) e.push({at:h.at,by:h.by,text:`${c.id} · ${h.action}${h.detail?' — '+h.detail:''}`,cardId:c.id,sig:h.action.startsWith('Signed')&&c.signoff?c.signoff.signature:''});
  for(const t of db.techLog) if((t.acReg||'').toUpperCase()===reg) e.push({at:t.at,by:t.by,text:'Maintenance action — '+t.text,sig:t.signature,manual:true});
  e.sort((a,b)=>a.at.localeCompare(b.at));
  e.forEach((x,i)=>x.no='TL-'+String(i+1).padStart(4,'0'));
  return e;
}
const tlRow=x=>`<div class="tl-row"><div class="tl-no mono">${x.no}</div><div class="tl-main"><div class="muted small">${fmtDT(x.at)} · ${esc(x.by||'')}</div><div>${esc(x.text)}</div>${x.sig&&/^data:image\//.test(x.sig)?`<img class="sig" alt="Signature" src="${x.sig}">`:''}</div></div>`;

/* ================= Aviation: parts ================= */
function partsText(){
  return db.avParts.filter(p=>p.status!=='Received').map(p=>`${p.partNo||'—'} — ${p.desc||''} ×${p.qty||1}${p.acReg?' — '+p.acReg:''} — ${p.status}`).join('\n')||'No open parts.';
}

/* ================= Autopark helpers ================= */
function trackStatus(v,t){
  let level='ok',parts=[],daysLeft=null,kmLeft=null; const worse=(a,b)=>({ok:0,soon:1,over:2}[b]>{ok:0,soon:1,over:2}[a]?b:a);
  if(t.due){ daysLeft=daysUntil(t.due); if(daysLeft<0){ level=worse(level,'over'); parts.push(`${-daysLeft}d overdue`); } else if(daysLeft<=30){ level=worse(level,'soon'); parts.push(daysLeft===0?'due today':`in ${daysLeft}d`); } else parts.push(`in ${daysLeft}d`); }
  if(t.dueKm!==''&&t.dueKm!=null){
    if(v.odo!==''&&v.odo!=null){ kmLeft=Number(t.dueKm)-Number(v.odo); if(kmLeft<=0){ level=worse(level,'over'); parts.push(`${-kmLeft} km over`); } else { if(kmLeft<=1000) level=worse(level,'soon'); parts.push(`${kmLeft} km left`); } }
    else parts.push(`at ${t.dueKm} km (set odometer)`);
  }
  return {level,daysLeft,kmLeft,text:parts.join(' · ')||'no deadline'};
}
function vehicleAlerts(){ const out=[]; for(const v of db.vehicles||[]) for(const t of v.tracking||[]){ const st=trackStatus(v,t); if(st.level!=='ok') out.push({v,t,st}); } return out; }
const TRK_BADGE={ok:['OK','s-done'],soon:['Due soon','s-prog'],over:['Overdue','over-b']};
function openVehicle(id,tab){ ui.mod='fl'; ui.sub.fl='veh:'+id; if(tab) ui.vtab=tab; ui.selectedId=null; showTab('autopark'); }
function openVehicleDlg(v){
  const d=ensureDialog('vehDlg',`<form class="dlg" id="vehForm" method="dialog"><div class="dlg-head"><h3>${v?'Edit vehicle':'Add vehicle'}</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <label>Name<input id="vName" required maxlength="60" value="${esc(v?.name||'')}" placeholder="e.g. Fiat Ducato camper"></label>
    <div class="row2"><label>Plate / unit number<input id="vPlate" maxlength="20" class="mono" value="${esc(v?.plate||'')}"></label>
    <label>Odometer km<input id="vOdo" type="number" min="0" inputmode="numeric" value="${esc(v?.odo??'')}"></label></div>
    <div class="dlg-foot">${v?'<button type="button" class="btn danger ghost" id="vDel">Remove</button>':''}<span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save</button></div></form>`);
  $('#vehForm').onsubmit=e=>{ e.preventDefault(); const rec={name:$('#vName').value.trim(),plate:$('#vPlate').value.trim().toUpperCase(),odo:$('#vOdo').value===''?'':Number($('#vOdo').value)};
    if(v) Object.assign(v,rec); else db.vehicles.push({id:'veh-'+uid(),specs:[],tracking:[],expenses:[],income:[],...rec});
    save(); d.close(); render(); toast('Vehicle saved'); };
  const del=$('#vDel'); if(del) del.onclick=()=>{ const n=db.flCards.filter(c=>c.vehId===v.id).length; if(!confirm(`Remove ${v.name}? Its tracking, specs and money entries are deleted${n?`; ${n} card(s) stay but lose the vehicle link`:''}.`)) return;
    db.vehicles=db.vehicles.filter(x=>x!==v); for(const c of db.flCards) if(c.vehId===v.id) c.vehId=''; save(); d.close(); ui.sub.fl='veh'; render(); };
  d.showModal();
}
function openTrackDlg(v,t){
  const d=ensureDialog('trkDlg',`<form class="dlg" id="trkForm" method="dialog"><div class="dlg-head"><h3>${t?'Edit tracking item':'Add tracking item'}</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <label>Type<select id="tType">${TRACK_TYPES.map(x=>`<option ${t&&(t.type===x)?'selected':''}>${x}</option>`).join('')}</select></label>
    <label>Label (optional)<input id="tLabel" maxlength="60" value="${esc(t?.label&&t.label!==t.type?t.label:'')}" placeholder="e.g. Annual MOT"></label>
    <div class="row2"><label>Due date<input type="date" id="tDue" value="${esc(t?.due||'')}"></label><label>Due at odometer (km)<input type="number" id="tKm" min="0" value="${esc(t?.dueKm??'')}"></label></div>
    <p class="muted small">Status: OK · Due soon (within 30 days or 1000 km) · Overdue. Current odometer: ${v.odo===''||v.odo==null?'not set':v.odo+' km'}.</p>
    <div class="dlg-foot">${t?'<button type="button" class="btn danger ghost" id="tDel">Delete</button>':''}<span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save</button></div></form>`);
  $('#trkForm').onsubmit=e=>{ e.preventDefault(); const type=$('#tType').value; const rec={type,label:$('#tLabel').value.trim()||type,due:$('#tDue').value,dueKm:$('#tKm').value===''?'':Number($('#tKm').value)};
    if(!rec.due&&rec.dueKm===''){ toast('Set a due date or a km value'); return; }
    if(t) Object.assign(t,rec); else v.tracking.push({id:uid(),created:nowISO(),...rec}); save(); d.close(); render(); toast('Tracking item saved'); };
  const del=$('#tDel'); if(del) del.onclick=()=>{ v.tracking=v.tracking.filter(x=>x!==t); save(); d.close(); render(); };
  d.showModal();
}
function openMoneyDlg(v,kind,year,entry){
  const exp=kind==='exp';
  const d=ensureDialog('monDlg',`<form class="dlg" id="monForm" method="dialog"><div class="dlg-head"><h3>${entry?'Edit':'Add'} ${exp?'expense':'income'}</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <div class="row2"><label>Date<input type="date" id="mDate" required value="${esc(entry?.date||(year===new Date().getFullYear()?todayStr():year+'-01-01'))}"></label><label>Amount €<input type="number" id="mAmt" required min="0" step="0.01" inputmode="decimal" value="${esc(entry?.amount??'')}"></label></div>
    ${exp?`<label>Category<select id="mCat">${EXP_CATS.map(c=>`<option ${entry?.cat===c?'selected':''}>${c}</option>`).join('')}</select></label>`:''}
    <label>Note<input id="mNote" maxlength="120" value="${esc(entry?.note||'')}"></label>
    <div class="dlg-foot">${entry?'<button type="button" class="btn danger ghost" id="mDel">Delete</button>':''}<span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save</button></div></form>`);
  const arr=exp?v.expenses:v.income;
  $('#monForm').onsubmit=e=>{ e.preventDefault(); const rec={date:$('#mDate').value,amount:Number($('#mAmt').value),note:$('#mNote').value.trim()}; if(exp) rec.cat=$('#mCat').value;
    if(entry) Object.assign(entry,rec); else arr.push({id:uid(),created:nowISO(),...rec}); save(); d.close(); render(); toast('Saved'); };
  const del=$('#mDel'); if(del) del.onclick=()=>{ const i=arr.indexOf(entry); if(i>=0) arr.splice(i,1); save(); d.close(); render(); };
  d.showModal();
}
function openSpecDlg(v,sp){
  const d=ensureDialog('spcDlg',`<form class="dlg" id="spcForm" method="dialog"><div class="dlg-head"><h3>${sp?'Edit spec':'Add spec'}</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <label>Name<input id="spK" required maxlength="40" value="${esc(sp?.k||'')}" placeholder="e.g. Engine"></label>
    <label>Value<input id="spV" required maxlength="80" value="${esc(sp?.v||'')}" placeholder="e.g. 2.3 JTD diesel"></label>
    <div class="dlg-foot">${sp?'<button type="button" class="btn danger ghost" id="spDel">Delete</button>':''}<span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save</button></div></form>`);
  $('#spcForm').onsubmit=e=>{ e.preventDefault(); const rec={k:$('#spK').value.trim(),v:$('#spV').value.trim()}; if(sp) Object.assign(sp,rec); else v.specs.push(rec); save(); d.close(); render(); };
  const del=$('#spDel'); if(del) del.onclick=()=>{ v.specs=v.specs.filter(x=>x!==sp); save(); d.close(); render(); };
  d.showModal();
}

/* ================= module pages ================= */
const EXTPAGES={};
const XACT={};
function renderExt(m,sub){
  destroyLookups();
  const host=$('#extPane'); const [pg,arg]=sub.split(':'); const fn=EXTPAGES[m.key+':'+pg];
  host.innerHTML=''; if(fn) fn(host,arg); else host.innerHTML='<div class="empty panel">Nothing here yet.</div>';
  hydratePhotos(host);
}
$('#extPane').addEventListener('click',e=>{ const b=e.target.closest('[data-x]'); if(!b) return; const f=XACT[b.dataset.x]; if(f){ e.preventDefault(); f(b,e); } });
const rowCard=c=>{ const m=MODS[modOfCard(c.id)]; return `<article class="wrow ${db.currentId===c.id?'current':''}" data-x="open-card" data-id="${c.id}"><div class="wmain"><div class="wid">${c.id} ${statusBadge(c.status)}<span class="badge p-${c.priority}">${esc(priOf(c.priority,m.key).l)}</span></div><div class="wt">${esc(c.title)}</div><div class="wm">${esc(dueText(c))} · ${esc(c.category)}</div></div>${c.status!=='done'?`<button type="button" class="btn-go" data-x="go-card" data-id="${c.id}">GO</button>`:''}</article>`; };
XACT['open-card']=b=>selectCard(b.dataset.id);
XACT['go-card']=(b,e)=>{ e.stopPropagation(); startJob(b.dataset.id); };
XACT.goto=b=>{ ui.sub[ui.mod]=b.dataset.sub; render(); };

/* ---- Aviation ---- */
EXTPAGES['av:home']=host=>{
  const run=avRunning(); const t=totals(startOfDay()), w=totals(startOfWeek()), mo=totals(startOfMonth());
  const cur=getCard(db.currentId); const curAv=cur&&modOfCard(cur.id)==='av'?cur:null;
  host.innerHTML=`<div class="grid2">
    <div class="panel"><div class="panel-head"><h3>Working on now</h3></div>
      ${run?`<div class="now"><div class="now-ac">${esc(run.acReg||'No aircraft')}</div><div>${esc(run.note||(run.cardId?getCard(run.cardId)?.title:'')||'Work session')}</div>
        <div class="now-t mono" data-since="${run.start}">${fmtDur(Date.now()-new Date(run.start))}</div><div class="muted small">since ${fmtTime(run.start)}</div>
        <button class="btn ok lg" data-x="av-stop">■ Stop session</button></div>`
      :`<div class="stack"><label>Aircraft<select id="avSAc">${acOptions()}</select></label><label>What are you doing? (optional)<input id="avSNote" maxlength="120" placeholder="e.g. A-check, brake change"></label>
        <button class="btn primary lg" data-x="av-start">▶ Start session</button></div>`}
      ${curAv?`<div class="cur-line">Current job: <b>${esc(curAv.id)}</b> ${esc(curAv.title)} <button class="btn ghost" data-x="open-card" data-id="${curAv.id}">Open</button></div>`:''}
    </div>
    <div class="panel"><div class="panel-head"><h3>Quick note defect</h3></div>
      <div class="stack"><label>Aircraft<select id="avNAc">${acOptions()}</select></label><label>Defect<input id="avNText" maxlength="160" placeholder="What did you find?"></label>
      <button class="btn primary lg" data-x="av-note">＋ Note defect</button></div></div></div>
    <div class="panel"><div class="panel-head"><h3>Time tracked</h3><button class="btn ghost" data-x="goto" data-sub="time">Details</button></div>
      <div class="stat-grid"><div class="stat"><div class="n">${fmtDur(t.sum)}</div><div class="l">Today</div></div><div class="stat"><div class="n">${fmtDur(w.sum)}</div><div class="l">This week</div></div><div class="stat"><div class="n">${fmtDur(mo.sum)}</div><div class="l">This month</div></div></div></div>
    <div class="grid2 av-links"><button class="mod av" data-x="goto" data-sub="cards"><span class="mod-ico">${ico('life','')}</span><span><span class="mod-name">Defects</span><span class="mod-meta">${db.avCards.filter(c=>c.status!=='done').length} open</span></span></button>
      <button class="mod av" data-x="goto" data-sub="parts"><span class="mod-ico">${ico('shop','')}</span><span><span class="mod-name">Parts to order</span><span class="mod-meta">${db.avParts.filter(p=>p.status!=='Received').length} open</span></span></button></div>
    <a class="mod av team-link" href="https://smaikibate.github.io/gam-team/" target="_blank" rel="noopener"><span class="mod-ico">${ico('av','')}</span><span><span class="mod-name">Team app</span><span class="mod-meta">Global Aerospace Maintenance · shared with mechanics</span></span></a>`;
};
XACT['av-start']=()=>avStart($('#avSAc').value,'',$('#avSNote').value.trim());
XACT['av-stop']=()=>{ avStop(); render(); };
XACT['av-note']=()=>{
  const title=$('#avNText').value.trim(); if(!title){ toast('Describe the defect first'); return; }
  const reg=$('#avNAc').value; if(reg) ensureAircraft(reg);
  const c=newCard('av',{title,acReg:reg,priority:'routine',category:'Airframe',ata:'',mel:false}); save(); toast(c.id+' raised'); render();
};
EXTPAGES['av:time']=host=>{
  const p=ui.avPeriod||'week', tt=totals(periodFrom(p)); const max=Math.max(1,...Object.values(tt.by));
  const days=new Map();
  for(const s of (typeof avTimeSources==='function'?avTimeSources():db.avSessions)){ const k=localDate(s.start); if(!days.has(k)) days.set(k,{s:[],c:[]}); days.get(k).s.push(s); }
  for(const c of db.avCards) if(c.signoff){ const k=localDate(c.signoff.at); if(!days.has(k)) days.set(k,{s:[],c:[]}); days.get(k).c.push(c); }
  const keys=[...days.keys()].sort().reverse().slice(0,30);
  const inner=keys.length?keys.map(k=>{ const d=days.get(k); const tot=d.s.reduce((a,s)=>a+msIn(s,new Date(0),new Date(8.64e15)),0);
    return `<div class="day"><div class="day-h"><b>${k}</b><span class="mono">${fmtDur(tot)}</span></div>
      ${d.s.sort((a,b)=>b.start.localeCompare(a.start)).map(s=>`<div class="sess"><span class="mono">${fmtTime(s.start)}–${s.end?fmtTime(s.end):'now'}</span><span class="t">${esc(s.acReg||'—')} ${esc(s.src==='tt'?'Time Tracking':(s.note||(s.cardId?s.cardId:'')))}</span><span class="mono">${fmtDur(msIn(s,new Date(0),new Date(8.64e15)))}</span><button class="btn ghost" data-x="${s.src==='tt'?'tt-edit':'ses-edit'}" data-id="${s.id}">Edit</button></div>`).join('')}
      ${d.c.map(c=>`<div class="sess crs"><span class="mono">✔ ${esc(c.id)}</span><span class="t">${esc(c.title)} ${c.acReg?'· '+esc(c.acReg):''}</span><span class="muted small">CRS ${fmtTime(c.signoff.at)}</span></div>`).join('')}</div>`; }).join(''):'<div class="empty">No sessions yet. Start one on the Home page.</div>';
  host.innerHTML=`<div class="panel"><div class="panel-head"><h3>Hours per aircraft</h3>
      <div class="seg seg-sm">${['today','week','month'].map(k=>`<button type="button" data-x="av-period" data-p="${k}" class="${k===p?'active':''}">${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</div></div>
      <div class="bar-row"><div class="lbl"><b>Total</b><span class="mono">${fmtDur(tt.sum)}</span></div></div>
      ${Object.entries(tt.by).sort((a,b)=>b[1]-a[1]).map(([r,ms])=>`<div class="bar-row"><div class="lbl"><span>${esc(r)}</span><span class="mono">${fmtDur(ms)}</span></div><div class="bar"><i style="width:${ms/max*100}%"></i></div></div>`).join('')||'<div class="empty">Nothing tracked in this period.</div>'}
      <div style="margin-top:12px"><button class="btn secondary lg" data-x="ses-add">＋ Add session manually</button></div></div>
    ${collapsible('av:days','Day by day',keys.length,inner)}`;
};
XACT['av-period']=b=>{ ui.avPeriod=b.dataset.p; render(); };
XACT['ses-edit']=b=>openSession(b.dataset.id);
XACT['ses-add']=()=>openSession(null);
EXTPAGES['av:aircraft']=host=>{
  const rows=db.aircraft.map(a=>{ const n=db.avCards.filter(c=>c.status!=='done'&&(c.acReg||'').toUpperCase()===a.reg.toUpperCase()).length;
    return `<article class="wrow ac-row" data-x="ac-open" data-id="${a.id}" data-s="${esc((a.reg+' '+(a.type||'')+' '+(a.msn||'')+' '+(a.operator||'')+' '+(a.model||'')).toLowerCase())}"><div class="wmain"><div class="wid">${esc(a.reg)} ${n?`<span class="badge s-open">${n} open</span>`:''}</div><div class="wt">${esc([a.manufacturer,a.model||a.type].filter(Boolean).join(' ')||'Type not set')}</div><div class="wm">${esc([a.operator,a.msn?'MSN '+a.msn:''].filter(Boolean).join(' · ')||'—')}</div></div></article>`; }).join('');
  host.innerHTML=`<div class="panel"><div class="panel-head"><h3>Search or add aircraft</h3><button class="btn primary" data-x="ac-add">＋ Add aircraft</button></div>
    ${lkBoxHTML('lkS')}<div id="lkSRes"></div></div>
    ${collapsible('av:aircraft','Aircraft registry',db.aircraft.length,rows||'<div class="empty">No aircraft yet.</div>')}`;
  const els=lkEls('lkS');
  const filter=()=>{ const q=els.input.value.trim().toLowerCase(); $$('#extPane .ac-row').forEach(r=>r.hidden=!!q&&!r.dataset.s.includes(q.replace(/\s+/g,''))&&!r.dataset.s.includes(q)); };
  els.input.addEventListener('input',filter);
  attachLookup({...els,onMatch:m=>{
    const have=acByReg(m.registration);
    $('#lkSRes').innerHTML=`<div class="lk-result">${acPhotoHTML(m)}<div><b class="mono">${esc(m.registration||'')}</b> ${esc([m.manufacturer,m.model||m.type].filter(Boolean).join(' '))}<div class="muted small">${esc([m.operator,m.icaoType,m.hex?'hex '+m.hex:'',m.msn?'MSN '+m.msn:''].filter(Boolean).join(' · '))}</div>
      ${have?`<button class="btn secondary" data-x="ac-open" data-id="${have.id}">Open ${esc(have.reg)}</button>`:`<button class="btn primary lg" id="lkSAdd">＋ Add to my aircraft</button>`}</div></div>`;
    const add=$('#lkSAdd'); if(add) add.onclick=()=>openAircraftDlg(null,{reg:m.registration,type:m.type,icaoType:m.icaoType,manufacturer:m.manufacturer,model:m.model,operator:m.operator,owner:m.owner,hex:m.hex,msn:m.msn,photoUrl:m.photoUrl,photoCredit:m.photoCredit});
  },onFail:()=>{ $('#lkSRes').innerHTML=''; }});
};
XACT['ac-add']=()=>openAircraftDlg(null);
XACT['ac-open']=b=>{ ui.sub.av='ac:'+b.dataset.id; render(); window.scrollTo({top:0}); };
XACT['ac-back']=()=>{ ui.sub.av='aircraft'; render(); };
EXTPAGES['av:ac']=(host,id)=>{
  const a=db.aircraft.find(x=>x.id===id); if(!a){ ui.sub.av='aircraft'; return EXTPAGES['av:aircraft'](host); }
  const cards=db.avCards.filter(c=>(c.acReg||'').toUpperCase()===a.reg.toUpperCase()).sort((x,y)=>(x.status==='done')-(y.status==='done')||(x.due||'9999').localeCompare(y.due||'9999'));
  const tl=techLogFor(a);
  host.innerHTML=`<button class="btn ghost" data-x="ac-back">‹ All aircraft</button>
    <div class="panel ac-head"><div class="ac-info"><h3 class="ac-reg mono">${esc(a.reg)}</h3><div class="ac-type">${esc([a.manufacturer,a.model||a.type].filter(Boolean).join(' ')||'Type not set')}</div>
      <dl class="kv">${AC_FIELDS.filter(([k])=>k!=='reg'&&a[k]).map(([k,l])=>`<dt>${l}</dt><dd>${esc(a[k])}</dd>`).join('')}</dl>
      <div class="btn-row"><button class="btn ok lg" data-x="av-start-ac" data-reg="${esc(a.reg)}">▶ Start session</button><button class="btn secondary" data-x="ac-edit" data-id="${a.id}">✎ Edit</button><button class="btn ghost" data-x="ac-defect" data-reg="${esc(a.reg)}">＋ Raise defect</button></div></div>${acPhotoHTML(a)}</div>
    <div class="panel"><div class="panel-head"><h3>My photos</h3></div>${photoStrip('ac:'+a.id)}</div>
    ${collapsible('av:ac:cards','Defects on '+esc(a.reg),cards.length,cards.map(rowCard).join('')||'<div class="empty">No defects for this aircraft.</div>')}
    ${collapsible('av:ac:tl','Tech Log · '+esc(a.reg),tl.length,`<div class="btn-row"><button class="btn secondary" data-x="ma-add" data-id="${a.id}">✍ Add maintenance action</button></div>`+(tl.map(tlRow).join('')||'<div class="empty">No entries yet.</div>'))}`;
};
XACT['ac-edit']=b=>openAircraftDlg(db.aircraft.find(a=>a.id===b.dataset.id));
XACT['av-start-ac']=b=>avStart(b.dataset.reg,'','');
XACT['ac-defect']=b=>{ ui.preset={acReg:b.dataset.reg}; ui.sub.av='ac:'+(acByReg(b.dataset.reg)||{}).id; openEditor(null); };
XACT['ma-add']=b=>openMaintAction(db.aircraft.find(a=>a.id===b.dataset.id));
EXTPAGES['av:parts']=host=>{
  const rows=db.avParts.slice().sort((a,b)=>PART_ST.indexOf(a.status)-PART_ST.indexOf(b.status)||b.created.localeCompare(a.created)).map(p=>`<div class="part ${p.status==='Received'?'done':''}"><div class="part-h"><b class="mono">${esc(p.partNo||'—')}</b><span class="t">${esc(p.desc||'')}</span><span class="mono">×${esc(p.qty||1)}</span><span>${esc(p.acReg||'')}</span></div>
    <div class="seg seg-sm">${PART_ST.map(s=>`<button type="button" data-x="part-st" data-id="${p.id}" data-s="${s}" class="${p.status===s?'active':''}">${s}</button>`).join('')}<button type="button" class="ghost" data-x="part-del" data-id="${p.id}">🗑</button></div></div>`).join('');
  host.innerHTML=`<div class="panel"><div class="panel-head"><h3>Add part</h3></div><div class="row3 parts-form">
    <label>Part no.<input id="pNo" class="mono" maxlength="40"></label><label>Description<input id="pDesc" maxlength="120"></label><label>Qty<input id="pQty" type="number" min="1" value="1"></label></div>
    <div class="row2"><label>Aircraft<select id="pAc">${acOptions()}</select></label><label>Status<select id="pSt">${PART_ST.map(s=>`<option>${s}</option>`).join('')}</select></label></div>
    <button class="btn primary lg" data-x="part-add">＋ Add part</button></div>
    ${collapsible('av:parts','Parts to order',db.avParts.length,`<div class="btn-row"><button class="btn secondary" data-x="part-copy">⧉ Copy as text</button></div>`+(rows||'<div class="empty">No parts yet.</div>'))}`;
};
XACT['part-add']=()=>{ const partNo=$('#pNo').value.trim(),desc=$('#pDesc').value.trim(); if(!partNo&&!desc){ toast('Enter a part number or description'); return; }
  db.avParts.push({id:uid(),partNo,desc,qty:Number($('#pQty').value)||1,acReg:$('#pAc').value,status:$('#pSt').value,created:nowISO()}); save(); render(); toast('Part added'); };
XACT['part-st']=b=>{ const p=db.avParts.find(x=>x.id===b.dataset.id); if(p){ p.status=b.dataset.s; save(); render(); } };
XACT['part-del']=b=>{ if(!confirm('Delete this part?')) return; db.avParts=db.avParts.filter(x=>x.id!==b.dataset.id); save(); render(); };
XACT['part-copy']=()=>copyText(partsText()).then(ok=>toast(ok?'Parts list copied':'Copy failed'));

/* ---- Autopark ---- */
function vehListPage(host){
  const cards=db.vehicles.map(v=>{ const al=(v.tracking||[]).map(t=>trackStatus(v,t).level); const over=al.filter(x=>x==='over').length, soon=al.filter(x=>x==='soon').length; const n=db.flCards.filter(c=>c.vehId===v.id&&c.status!=='done').length;
    return `<button class="veh-card" data-x="veh-open" data-id="${v.id}"><span class="mod-ico">${ico('fl','')}</span><span class="veh-main"><b>${esc(v.name)}</b><span class="muted small">${esc([v.plate,v.odo!==''&&v.odo!=null?v.odo+' km':''].filter(Boolean).join(' · ')||'No plate / odometer yet')}</span></span>
    <span class="veh-badges">${over?`<span class="badge over-b">${over} overdue</span>`:''}${soon?`<span class="badge s-prog">${soon} due soon</span>`:''}${n?`<span class="badge s-open">${n} open</span>`:''}</span></button>`; }).join('');
  host.innerHTML=`<div class="panel"><div class="panel-head"><h3>Vehicles</h3><button class="btn primary" data-x="veh-add">＋ Add vehicle</button></div><div class="veh-list">${cards||'<div class="empty">No vehicles yet.</div>'}</div></div>`;
}
XACT['veh-add']=()=>openVehicleDlg(null);
XACT['veh-open']=b=>{ ui.vtab='cards'; ui.sub.fl='veh:'+b.dataset.id; render(); window.scrollTo({top:0}); };
XACT['veh-back']=()=>{ ui.sub.fl='veh'; render(); };
EXTPAGES['fl:veh']=(host,id)=>{
  const v=id&&vehById(id);
  if(!id||!v){ ui.sub.fl='veh'; return vehListPage(host); }
  const tab=ui.vtab||'cards';
  const tabs=[['cards','Cards'],['tracking','Tracking'],['specs','Specs'],['money','Money']];
  let body='';
  if(tab==='cards'){ const cs=db.flCards.filter(c=>c.vehId===v.id).sort((x,y)=>(x.status==='done')-(y.status==='done')||(x.due||'9999').localeCompare(y.due||'9999'));
    body=`<div class="btn-row"><button class="btn primary lg" data-x="veh-card" data-id="${v.id}">＋ Raise card</button></div>${collapsible('fl:cards:'+v.id,'Cards',cs.length,cs.map(rowCard).join('')||'<div class="empty">No cards for this vehicle.</div>')}`; }
  else if(tab==='tracking'){
    const its=(v.tracking||[]).map(t=>({t,st:trackStatus(v,t)})).sort((a,b)=>({over:0,soon:1,ok:2}[a.st.level]-{over:0,soon:1,ok:2}[b.st.level]));
    body=`<div class="btn-row"><button class="btn primary lg" data-x="trk-add" data-id="${v.id}">＋ Add tracking item</button><button class="btn secondary" data-x="veh-odo" data-id="${v.id}">Odometer: ${v.odo===''||v.odo==null?'set':v.odo+' km'}</button></div>
      ${collapsible('fl:trk:'+v.id,'Tracking items',its.length,its.map(({t,st})=>`<div class="trk ${st.level}"><div class="trk-main"><b>${esc(t.label)}</b><span class="muted small">${esc([t.due?'due '+t.due:'',t.dueKm!==''&&t.dueKm!=null?'at '+t.dueKm+' km':''].filter(Boolean).join(' · '))} — ${esc(st.text)}</span></div><span class="badge ${TRK_BADGE[st.level][1]}">${TRK_BADGE[st.level][0]}</span><button class="btn ok" data-x="trk-done" data-id="${v.id}" data-t="${t.id}">Done / renew</button><button class="btn ghost" data-x="trk-edit" data-id="${v.id}" data-t="${t.id}">Edit</button></div>`).join('')||'<div class="empty">No tracking items. Add insurance, tax, inspection or oil change.</div>')}`; }
  else if(tab==='specs'){ body=`<div class="btn-row"><button class="btn primary lg" data-x="spec-add" data-id="${v.id}">＋ Add spec</button></div>${collapsible('fl:spec:'+v.id,'Specifications',v.specs.length,v.specs.map((s,i)=>`<div class="spec"><span>${esc(s.k)}</span><b>${esc(s.v)}</b><button class="btn ghost" data-x="spec-edit" data-id="${v.id}" data-i="${i}">Edit</button></div>`).join('')||'<div class="empty">No specs yet. Only add values you know.</div>')}`; }
  else { const y=ui.vyear||new Date().getFullYear(), cur=new Date().getFullYear(), locked=y<cur&&!(ui.vunlock||{})[v.id+':'+y];
    const ex=v.expenses.filter(e=>(e.date||'').startsWith(String(y))).sort((a,b)=>b.date.localeCompare(a.date)), inc=v.income.filter(e=>(e.date||'').startsWith(String(y))).sort((a,b)=>b.date.localeCompare(a.date));
    const te=ex.reduce((a,e)=>a+e.amount,0), ti=inc.reduce((a,e)=>a+e.amount,0), byc={}; ex.forEach(e=>byc[e.cat]=(byc[e.cat]||0)+e.amount);
    body=`<div class="year-sel"><button class="btn lg ghost" data-x="yr" data-d="-1" aria-label="Previous year">‹</button><div class="year-n mono">${y}${locked?' 🔒':''}</div><button class="btn lg ghost" data-x="yr" data-d="1" aria-label="Next year">›</button></div>
      ${y<cur?(locked?`<div class="btn-row"><button class="btn secondary" data-x="unlock" data-id="${v.id}" data-y="${y}">🔓 Unlock ${y} to edit</button><span class="muted small">Past years are read-only.</span></div>`:`<div class="btn-row"><button class="btn ghost" data-x="lock" data-id="${v.id}" data-y="${y}">🔒 Lock ${y}</button></div>`):''}
      <div class="stat-grid"><div class="stat"><div class="n">${fmtEur(te)}</div><div class="l">Expenses ${y}</div></div><div class="stat"><div class="n">${fmtEur(ti)}</div><div class="l">Income ${y}</div></div><div class="stat"><div class="n ${ti-te<0?'neg':''}">${fmtEur(ti-te)}</div><div class="l">Net ${y}</div></div></div>
      ${Object.keys(byc).length?`<div class="panel"><div class="panel-head"><h3>Expenses by category</h3></div>${Object.entries(byc).map(([c,a])=>`<div class="bar-row"><div class="lbl"><span>${esc(c)}</span><span class="mono">${fmtEur(a)}</span></div><div class="bar"><i style="width:${te?a/te*100:0}%"></i></div></div>`).join('')}</div>`:''}
      ${locked?'':`<div class="btn-row"><button class="btn primary lg" data-x="mon-add" data-id="${v.id}" data-k="exp" data-y="${y}">＋ Expense</button><button class="btn ok lg" data-x="mon-add" data-id="${v.id}" data-k="inc" data-y="${y}">＋ Income</button></div>`}
      ${collapsible('fl:exp:'+v.id,'Expenses '+y,ex.length,ex.map(e=>`<div class="spec"><span>${esc(e.date)} · ${esc(e.cat)}</span><b>${fmtEur(e.amount)} <span class="muted small">${esc(e.note||'')}</span></b>${locked?'':`<button class="btn ghost" data-x="mon-edit" data-id="${v.id}" data-k="exp" data-e="${e.id}" data-y="${y}">Edit</button>`}</div>`).join('')||'<div class="empty">No expenses.</div>')}
      ${collapsible('fl:inc:'+v.id,'Income '+y,inc.length,inc.map(e=>`<div class="spec"><span>${esc(e.date)}</span><b>${fmtEur(e.amount)} <span class="muted small">${esc(e.note||'')}</span></b>${locked?'':`<button class="btn ghost" data-x="mon-edit" data-id="${v.id}" data-k="inc" data-e="${e.id}" data-y="${y}">Edit</button>`}</div>`).join('')||'<div class="empty">No income.</div>')}`; }
  host.innerHTML=`<button class="btn ghost" data-x="veh-back">‹ All vehicles</button>
    <div class="panel veh-head"><div><h3 class="veh-name">${esc(v.name)}</h3><div class="muted">${esc([v.plate,v.odo!==''&&v.odo!=null?v.odo+' km':''].filter(Boolean).join(' · '))}</div></div><div class="btn-row"><button class="btn secondary" data-x="veh-edit" data-id="${v.id}">✎ Edit</button></div></div>
    <div class="seg subtabs">${tabs.map(([k,l])=>`<button type="button" data-x="vtab" data-t="${k}" class="${k===tab?'active':''}">${l}</button>`).join('')}</div>${body}`;
};

XACT.vtab=b=>{ ui.vtab=b.dataset.t; render(); };
XACT['veh-edit']=b=>openVehicleDlg(vehById(b.dataset.id));
XACT['veh-card']=b=>{ ui.preset={vehId:b.dataset.id}; ui.mod='fl'; openEditor(null); };
XACT['trk-add']=b=>openTrackDlg(vehById(b.dataset.id),null);
XACT['trk-edit']=b=>{ const v=vehById(b.dataset.id); openTrackDlg(v,v.tracking.find(t=>t.id===b.dataset.t)); };
XACT['trk-done']=b=>{
  const v=vehById(b.dataset.id), t=v.tracking.find(x=>x.id===b.dataset.t); if(!t) return;
  if(t.due){ const n=prompt('New due date (YYYY-MM-DD):',t.due); if(n===null) return; if(!/^\d{4}-\d{2}-\d{2}$/.test(n)){ toast('Use format YYYY-MM-DD'); return; } t.due=n; }
  if(t.dueKm!==''&&t.dueKm!=null){ const k=prompt('New due odometer (km):',t.dueKm); if(k===null) return; if(isNaN(Number(k))){ toast('Not a number'); return; } t.dueKm=Number(k); }
  save(); render(); toast(t.label+' renewed');
};
XACT['veh-odo']=b=>{ const v=vehById(b.dataset.id); const n=prompt('Current odometer (km):',v.odo===''?'':v.odo); if(n===null) return; if(n!==''&&isNaN(Number(n))){ toast('Not a number'); return; } v.odo=n===''?'':Number(n); save(); render(); };
XACT['spec-add']=b=>openSpecDlg(vehById(b.dataset.id),null);
XACT['spec-edit']=b=>{ const v=vehById(b.dataset.id); openSpecDlg(v,v.specs[+b.dataset.i]); };
XACT.yr=b=>{ ui.vyear=(ui.vyear||new Date().getFullYear())+Number(b.dataset.d); render(); };
XACT.unlock=b=>{ ui.vunlock=ui.vunlock||{}; ui.vunlock[b.dataset.id+':'+b.dataset.y]=1; render(); };
XACT.lock=b=>{ if(ui.vunlock) delete ui.vunlock[b.dataset.id+':'+b.dataset.y]; render(); };
XACT['mon-add']=b=>openMoneyDlg(vehById(b.dataset.id),b.dataset.k,+b.dataset.y,null);
XACT['mon-edit']=b=>{ const v=vehById(b.dataset.id); const arr=b.dataset.k==='exp'?v.expenses:v.income; openMoneyDlg(v,b.dataset.k,+b.dataset.y,arr.find(e=>e.id===b.dataset.e)); };

/* ---- Finance ---- */
EXTPAGES['fn:over']=host=>{
  const cs=db.fnCards, sum=(cat,f=()=>true)=>cs.filter(c=>c.category===cat&&f(c)).reduce((a,c)=>a+(Number(c.eur)||0),0);
  const inc=sum('Income'), exp=sum('Expenses');
  const bills=cs.filter(c=>c.category==='Bills'&&c.status!=='done').sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
  host.innerHTML=`<div class="stat-grid"><div class="stat"><div class="n">${fmtEur(inc)}</div><div class="l">Income</div></div><div class="stat"><div class="n">${fmtEur(exp)}</div><div class="l">Expenses</div></div><div class="stat"><div class="n ${inc-exp<0?'neg':''}">${fmtEur(inc-exp)}</div><div class="l">Net</div></div><div class="stat"><div class="n">${fmtEur(sum('Bills',c=>c.status!=='done'))}</div><div class="l">Bills open</div></div></div>
    <div class="panel"><div class="panel-head"><h3>By category</h3><button class="btn primary" data-x="fn-new">＋ New entry</button></div>${FN_CATS.map(cat=>{ const n=cs.filter(c=>c.category===cat).length; return `<div class="bar-row"><div class="lbl"><span>${cat}</span><span class="mono">${n} · ${fmtEur(sum(cat))}</span></div></div>`; }).join('')}</div>
    ${collapsible('fn:bills','Bills to pay',bills.length,bills.map(rowCard).join('')||'<div class="empty">No open bills.</div>')}`;
};
XACT['fn-new']=()=>{ ui.sub.fn='cards'; render(); openEditor(null); };

/* ---- View ---- */
EXTPAGES['vw:set']=host=>{
  const v=db.view; const seg=(k,opts)=>`<div class="seg seg-lg big-seg">${opts.map(([val,l])=>`<button type="button" data-x="view-set" data-k="${k}" data-v="${val}" class="${v[k]===val?'active':''}">${l}</button>`).join('')}</div>`;
  host.innerHTML=`<div class="panel"><div class="panel-head"><h3>Theme</h3></div>${seg('theme',[['light','☀ Light'],['dark','☾ Dark'],['auto','◐ Auto']])}</div>
    <div class="panel"><div class="panel-head"><h3>Text size</h3></div>${seg('text',[['normal','Aa Normal'],['large','Aa Large']])}</div>
    <div class="panel muted">Categories for notes in this module: ${VW_CATS.join(' · ')}.</div>`;
};
XACT['view-set']=b=>{ db.view[b.dataset.k]=b.dataset.v; save(); applyView(); render(); toast('View updated'); };

/* ================= Today providers ================= */
registerToday(()=>vehicleAlerts().map(({v,t,st})=>({
  key:'trk:'+t.id, mod:'fl', label:'Autopark · '+v.name, cls:SRC.fl.cls, svg:ICONS.fl, id:'', title:`${t.label} — ${st.text}`, due:t.due||'',
  level: st.level==='over'?'overdue':(st.daysLeft===0?'today':'soon'), whenText: st.level==='over'?'Overdue':st.daysLeft===0?'Today':st.text,
  open(){ openVehicle(v.id,'tracking'); } })));
registerToday(()=>{
  const t=totals(startOfDay()); const out=[];
  if(t.sum>0){ const run=avRunning(); const n=db.avSessions.filter(s=>msIn(s,startOfDay(),new Date(8.64e15))>0).length;
    out.push({key:'av-time',mod:'av',label:'Aviation · Work today',cls:SRC.av.cls,svg:ICONS.av,id:'',title:`Work logged today: ${fmtDur(t.sum)} (${n} session${n>1?'s':''})${run?' · running':''}`,due:'',level:'today',whenText:fmtDur(t.sum),
      open(){ ui.mod='av'; ui.sub.av='time'; ui.selectedId=null; showTab('aviation'); }}); }
  for(const p of db.avParts) if(p.status==='Asked supervisor') out.push({key:'part:'+p.id,mod:'av',label:'Aviation · Parts'+(p.acReg?' · '+p.acReg:''),cls:SRC.av.cls,svg:ICONS.av,id:'',title:`${p.partNo||''} ${p.desc||''} ×${p.qty||1} — waiting for supervisor`.trim(),due:'',level:'today',whenText:'Supervisor',
    open(){ ui.mod='av'; ui.sub.av='parts'; ui.selectedId=null; showTab('aviation'); }});
  return out;
});

/* ================= backup incl. photos ================= */
exportJSON=async function(){
  let photos=[]; try{ photos=await photosAll(); }catch(e){}
  const blob=new Blob([JSON.stringify({app:'Global Aerospace Maintenance',exported:nowISO(),data:db,photos},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`gam-backup-${todayStr()}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000); toast(`Backup exported (${photos.length} photo${photos.length===1?'':'s'})`);
};
importJSON=function(file){
  const r=new FileReader();
  r.onload=async()=>{
    try{
      const j=JSON.parse(r.result); const d=j.data||j;
      if(!Array.isArray(d.cards)||!Array.isArray(d.shopping)) throw new Error('Not a recognized backup');
      const np=(j.photos||[]).length;
      if(!confirm(`Import backup with ${d.cards.length} legacy DC cards, ${(d.avCards||[]).length} aviation cards, ${d.shopping.length} shopping items and ${np} photos? This replaces current data.`)) return;
      db=d; ensureCollections();
      for(const m of Object.values(MODS)) db[m.nextKey]=Math.max(db[m.nextKey]||1,...(db[m.cardsKey]||[]).map(c=>(c.num||0)+1),1);
      if(db.currentId&&(!getCard(db.currentId)||modOfCard(db.currentId)==='life')){ db.currentId=null; db.currentMod='av'; }
      for(const p of j.photos||[]) if(p&&p.id&&p.ref&&p.full) await photoPut(p).catch(()=>{});
      ui.group=db.group||'store'; ui.selectedId=null; save(); render(); toast('Backup imported');
    }catch(err){ alert('Import failed: '+err.message); }
  };
  r.readAsText(file);
};

/* ================= v7: HTN sub-modules, Recent entries, Today (today-only) ================= */
const HN_SUB_KEY='gam.hnSub.v1';
const HN_SUBS=[
  {key:'health',label:'Health',cats:['Symptoms','Medications','Appointments','Measurements'],defaultCat:'Symptoms'},
  {key:'training',label:'Training',cats:['Workouts','Exercise','Progress'],defaultCat:'Workouts'},
  {key:'nutrition',label:'Nutrition',cats:['Meals','Water intake','Supplements'],defaultCat:'Meals'},
];
const HN_CAT_MIGRATE={'Progress notes':'Progress'};
const HN_MOD_BY_CAT={};
for(const s of HN_SUBS) for(const c of s.cats) HN_MOD_BY_CAT[c]=s.key;
HN_MOD_BY_CAT['Health']='health';
HN_MOD_BY_CAT['Progress notes']='training';
function hnSub(){ return ['health','training','nutrition'].includes(ui.sub.hn)?ui.sub.hn:'health'; }
function hnSubDef(k){ return HN_SUBS.find(s=>s.key===k)||HN_SUBS[0]; }
function hnSubLabel(k){ return hnSubDef(k||hnSub()).label; }
function setHnSub(k){ if(!HN_SUBS.some(s=>s.key===k)) return; ui.sub.hn=k; try{ localStorage.setItem(HN_SUB_KEY,k); }catch(_){} }
function hnModOf(cat){ return HN_MOD_BY_CAT[cat]||( (db.hnCustomCats||[]).includes(cat) ? (ui.hnCustomSub&&ui.hnCustomSub[cat]) : null )||'health'; }
function migrateHn(d){
  let ch=false;
  for(const c of d.hnCards||[]){
    if(HN_CAT_MIGRATE[c.category]){ c.category=HN_CAT_MIGRATE[c.category]; ch=true; }
    const m=hnModOf(c.category);
    if(c.hnMod!==m){ c.hnMod=m; ch=true; }
  }
  if(ch){ d._hnMigrated=true; }
  return ch;
}
function hnCatsFor(sub){
  const s=hnSubDef(sub||hnSub());
  const legacy=[];
  for(const c of db.hnCards||[]){
    const m=c.hnMod||hnModOf(c.category);
    if(m===s.key && !s.cats.includes(c.category) && !legacy.includes(c.category)) legacy.push(c.category);
  }
  const custom=(db.hnCustomCats||[]).filter(n=>{
    if(s.cats.includes(n)||legacy.includes(n)) return false;
    const used=(db.hnCards||[]).filter(c=>c.category===n);
    if(!used.length) return (ui.hnCustomSub||{})[n]===s.key;
    return used.some(c=>(c.hnMod||hnModOf(c.category))===s.key);
  });
  return [...s.cats, ...legacy, ...custom];
}
MODS.hn.subs=HN_SUBS.map(s=>[s.key,s.label]);
MODS.hn.subDefault=(typeof ui!=='undefined'&&ui.sub&&ui.sub.hn)||'health';
MODS.hn.cats=()=>hnCatsFor(hnSub());
function hnApplyDefault(){ const s=hnSubDef(hnSub()); MODS.hn.defaultCat=s.defaultCat; }
function hnExtra(c){
  const p=[];
  if(c.value!==''&&c.value!=null) p.push(String(c.value)+(c.unit?' '+c.unit:''));
  if(c.kcal!==''&&c.kcal!=null) p.push(c.kcal+' kcal');
  if(c.protein!==''&&c.protein!=null) p.push(c.protein+' g protein');
  if(c.amount) p.push(c.amount);
  return p.join(' · ');
}
function toggleHnFields(){
  const m=activeMod();
  const host=$('#hnFields'); if(!host) return;
  if(m.extras!=='hn'){ host.classList.add('hidden'); return; }
  host.classList.remove('hidden');
  const cat=$('#cCat')?.value||'';
  const nut=cat?['Meals','Water intake','Supplements'].includes(cat):(hnSub()==='nutrition');
  const meas=cat==='Measurements';
  $('#hnNut')?.classList.toggle('hidden',!nut);
  $('#hnMeas')?.classList.toggle('hidden',!meas);
  if(!nut&&!meas) host.classList.add('hidden');
}
{ const _se=syncEditorSegs; syncEditorSegs=function(){ _se(); toggleHnFields(); }; }
{ const _xc=xCollect; xCollect=function(m,v){ _xc(m,v); if(m.key==='hn') v.hnMod=hnModOf(v.category)||hnSub(); }; }
{ const _ac=addCustomCat; addCustomCat=function(){
  const name=(prompt('New category name / Ново име на категория:')||'').trim(); if(!name) return;
  const all=HN_SUBS.flatMap(s=>s.cats);
  if(!db.hnCustomCats) db.hnCustomCats=[];
  if(db.hnCustomCats.includes(name)||all.includes(name)){ toast('That category already exists'); return; }
  db.hnCustomCats.push(name); ui.hnCustomSub=ui.hnCustomSub||{}; ui.hnCustomSub[name]=hnSub();
  save(); refreshModControls(); renderCards(); toast(`Category “${name}” added`);
}; }
{ const _fc=filteredCards; filteredCards=function(){
  let list=_fc();
  if(activeMod().key==='hn') list=list.filter(c=>(c.hnMod||hnModOf(c.category))===hnSub());
  return list;
}; }

{ const _rsn=renderSubnav; renderSubnav=function(m,sub){
  if(m.key!=='hn'){ const nav=$('#subnav'); if(nav) nav.classList.remove('hn-switch','big-seg'); return _rsn(m,sub); }
  const nav=$('#subnav');
  nav.classList.remove('hidden'); nav.classList.add('hn-switch','seg','big-seg');
  nav.innerHTML=HN_SUBS.map(s=>`<button type="button" role="tab" data-sub="${s.key}" class="${s.key===hnSub()?'active':''}">${esc(s.label)}</button>`).join('');
  nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{ setHnSub(b.dataset.sub); ui.selectedId=null; if($('#fCat')) $('#fCat').value=''; refreshModControls(); render(); window.scrollTo({top:0}); });
}; }

function paintHnAll(m){
  const pane=$('#hnAllPane'); if(!pane) return;
  if(!m||m.key!=='hn'){ pane.classList.add('hidden'); pane.innerHTML=''; return; }
  pane.classList.remove('hidden');
  const filt=ui.hnAllFilter||'all';
  const all=(db.hnCards||[]).slice().sort((a,b)=>(b.updated||b.created||'').localeCompare(a.updated||a.created||''));
  const list=filt==='all'?all:all.filter(c=>(c.hnMod||hnModOf(c.category))===filt);
  const chips=[['all','All'],...HN_SUBS.map(s=>[s.key,s.label])].map(([k,l])=>`<button type="button" data-hf="${k}" class="${filt===k?'active':''}">${esc(l)}</button>`).join('');
  const rows=list.map(c=>{
    const sub=c.hnMod||hnModOf(c.category);
    const extra=hnExtra(c);
    return `<article class="wrow" data-hid="${c.id}"><div class="wmain"><div class="wid">${c.id} <span class="badge hn-b hn-b-${sub}">${esc(hnSubLabel(sub))}</span> ${statusBadge(c.status)}${catBadge(c.category)}</div><div class="wt">${esc(c.title)}</div><div class="wm">${esc(dueText(c))}${extra?' · '+esc(extra):''}</div></div></article>`;
  }).join('')||'<div class="empty">No entries.</div>';
  pane.innerHTML=`<div class="seg hn-all-chips" role="group" aria-label="Filter all entries">${chips}</div>`+collapsible('hn:all','All entries',list.length,rows);
}

/* ---------- Recent entries ---------- */
const REC={};
function recRow(it,key,i){
  return `<button type="button" class="rec-row" data-rk="${esc(key)}" data-ri="${i}"><span class="mono small rec-d">${esc(it.date||'—')}</span><span class="rec-t">${esc(it.title)}</span><span class="muted small rec-m">${esc(it.meta||'')}</span></button>`;
}
function recentHTML(key,items){
  const list=(items||[]).slice().sort((a,b)=>(b.sort||b.date||'').localeCompare(a.sort||a.date||'')||String(b.title||'').localeCompare(String(a.title||'')));
  REC[key]=list;
  const inner=list.length?list.map((it,i)=>recRow(it,key,i)).join(''):'<div class="empty">No entries yet.</div>';
  return collapsible(key,'Recent entries',list.length,inner,'recent');
}
function appendRecent(host,key,items){
  if(!host) return;
  host.insertAdjacentHTML('beforeend', recentHTML(key,items));
}
function paintRecentList(m){
  let box=$('#recentBox');
  if(!box){ box=document.createElement('div'); box.id='recentBox'; const list=$('#cardList'); if(list&&list.parentNode) list.after(box); else return; }
  const sub=m.key==='hn'?hnSub():'cards';
  const key='recent:'+m.key+':'+sub;
  box.innerHTML=recentHTML(key, recentFor(m, sub));
}
document.addEventListener('click',e=>{
  const hf=e.target.closest('#hnAllPane [data-hf]');
  if(hf){ ui.hnAllFilter=hf.dataset.hf; paintHnAll(MODS.hn); return; }
  const hr=e.target.closest('#hnAllPane [data-hid]');
  if(hr){ selectCard(hr.dataset.hid); return; }
  const r=e.target.closest('.rec-row'); if(!r) return;
  const it=(REC[r.dataset.rk]||[])[+r.dataset.ri];
  if(it&&it.open) it.open();
});

function recCard(c){
  const m=MODS[modOfCard(c.id)]||{};
  const extra=(m.labelOf?m.labelOf(c):c.category)||'';
  const bits=[c.category, extra&&extra!==c.category?extra:'', c.due?dueText(c):'', m.key==='fn'&&c.eur!==''&&c.eur!=null?fmtEur(c.eur):'', m.key==='hn'?hnExtra(c):''].filter(Boolean);
  return {date:localDate(c.updated||c.created)||c.due||'', sort:c.updated||c.created||c.due||'', title:`${c.id} · ${c.title}`, meta:bits.join(' · '),
    open(){ if(m.key==='hn') setHnSub(c.hnMod||hnModOf(c.category)); selectCard(c.id); }};
}
function recSession(s){
  return {date:localDate(s.start), sort:s.start, title:`Session · ${s.acReg||'—'}`, meta:`${fmtTime(s.start)}–${s.end?fmtTime(s.end):'now'} · ${fmtDur(msIn(s,new Date(0),new Date(8.64e15)))}${s.note?' · '+s.note:''}${s.cardId?' · '+s.cardId:''}`,
    open(){ ui.mod='av'; ui.sub.av='time'; showTab('aviation'); openSession(s.id); }};
}
function recPart(p){
  return {date:localDate(p.created)||'', sort:p.created||'', title:`${p.partNo||'Part'} · ${p.desc||''}`.trim(), meta:`×${p.qty||1}${p.acReg?' · '+p.acReg:''} · ${p.status}`,
    open(){ ui.mod='av'; ui.sub.av='parts'; ui.selectedId=null; showTab('aviation'); }};
}
function recTl(x,ac){
  return {date:localDate(x.at), sort:x.at, title:`${x.no} · ${(x.text||'').slice(0,80)}`, meta:escPlain(x.by||''),
    open(){ ui.mod='av'; ui.sub.av=ac?('ac:'+ac.id):'aircraft'; showTab('aviation'); }};
}
function escPlain(t){ return String(t||''); }
function recMoney(v,kind,e){
  return {date:e.date||localDate(e.created)||'', sort:(e.created||'')+ (e.date||''), title:`${kind==='exp'?'Expense':'Income'} · ${fmtEur(e.amount)}`, meta:[e.cat,v.name,e.note].filter(Boolean).join(' · '),
    open(){ openVehicle(v.id,'money'); }};
}
function recTrack(v,t){
  const st=trackStatus(v,t);
  return {date:t.due||localDate(t.created)||'', sort:t.created||t.due||'', title:`${t.label} · ${v.name}`, meta:[t.due?'due '+t.due:'', t.dueKm!==''&&t.dueKm!=null?'at '+t.dueKm+' km':'', st.text].filter(Boolean).join(' · '),
    open(){ openVehicle(v.id,'tracking'); }};
}
function recAc(a){
  return {date:localDate(a.created||a.updated)||'', sort:a.created||a.updated||a.reg, title:a.reg, meta:[a.manufacturer,a.model||a.type,a.operator,a.msn?'MSN '+a.msn:''].filter(Boolean).join(' · '),
    open(){ ui.mod='av'; ui.sub.av='ac:'+a.id; showTab('aviation'); }};
}

function recentFor(m,sub){
  const [pg,arg]=(sub||'').split(':');
  if(m.key==='hn') return (db.hnCards||[]).filter(c=>(c.hnMod||hnModOf(c.category))===(sub||hnSub())).map(recCard);
  if(pg==='cards'||(!pg&&m.cardsKey)) return (db[m.cardsKey]||[]).map(recCard);
  if(m.key==='av'&&pg==='home') return [...(db.avCards||[]).map(recCard), ...(db.avSessions||[]).map(recSession), ...(db.avParts||[]).map(recPart), ...(db.techLog||[]).map(x=>recTl(x,acByReg(x.acReg)))];
  if(m.key==='av'&&pg==='time') return (db.avSessions||[]).map(recSession);
  if(m.key==='av'&&pg==='aircraft') return (db.aircraft||[]).map(recAc);
  if(m.key==='av'&&pg==='ac'){
    const a=(db.aircraft||[]).find(x=>x.id===arg); if(!a) return [];
    const cards=(db.avCards||[]).filter(c=>(c.acReg||'').toUpperCase()===a.reg.toUpperCase()).map(recCard);
    const sess=(db.avSessions||[]).filter(s=>(s.acReg||'').toUpperCase()===a.reg.toUpperCase()).map(recSession);
    const parts=(db.avParts||[]).filter(p=>(p.acReg||'').toUpperCase()===a.reg.toUpperCase()).map(recPart);
    const tl=techLogFor(a).map(x=>recTl(x,a));
    return [...cards,...sess,...parts,...tl];
  }
  if(m.key==='av'&&pg==='parts') return (db.avParts||[]).map(recPart);
  if(m.key==='fl'&&pg==='veh'&&!arg){
    const out=[];
    for(const v of db.vehicles||[]){ (v.expenses||[]).forEach(e=>out.push(recMoney(v,'exp',e))); (v.income||[]).forEach(e=>out.push(recMoney(v,'inc',e))); (v.tracking||[]).forEach(t=>out.push(recTrack(v,t))); }
    return out.concat((db.flCards||[]).map(recCard));
  }
  if(m.key==='fl'&&pg==='veh'&&arg){
    const v=vehById(arg); if(!v) return [];
    const tab=ui.vtab||'cards';
    if(tab==='cards') return (db.flCards||[]).filter(c=>c.vehId===v.id).map(recCard);
    if(tab==='tracking') return (v.tracking||[]).map(t=>recTrack(v,t));
    if(tab==='money') return [...(v.expenses||[]).map(e=>recMoney(v,'exp',e)), ...(v.income||[]).map(e=>recMoney(v,'inc',e))];
    if(tab==='specs') return (v.specs||[]).map((sp,i)=>({date:'',sort:String(i),title:sp.k,meta:sp.v,open(){ openVehicle(v.id,'specs'); }}));
  }
  if(m.key==='fn') return (db.fnCards||[]).map(recCard);
  if(m.key==='vw') return (db.vwCards||[]).map(recCard);
  return (db[m.cardsKey]||[]).map(recCard);
}

{ const _re=renderExt; renderExt=function(m,sub){ _re(m,sub); const host=$('#extPane'); if(host) appendRecent(host,'recent:'+m.key+':'+sub+((m.key==='fl'&&(sub||'').startsWith('veh:'))?':'+(ui.vtab||'cards'):''), recentFor(m,sub)); }; }

/* ---------- Today: only items connected to today ---------- */
function todayItemCard(m,c,level,when){
  const src=SRC[m.key]||{label:m.title,cls:'',svg:''};
  const extra=m.labelOf?m.labelOf(c):(m.key==='hn'?hnSubLabel(c.hnMod||hnModOf(c.category)):c.category);
  const subLab=m.key==='hn'?hnSubLabel(c.hnMod||hnModOf(c.category)):src.label;
  return {key:c.id,mod:m.key,label:subLab+(extra&&extra!==subLab?' · '+extra:''),cls:src.cls,svg:src.svg||ICONS[m.key]||'',
    id:c.id,title:c.title,due:c.due,level,pri:c.priority,mel:c.mel,goable:c.status!=='done',cardId:c.id,whenText:when};
}
getTodayItems=function(){
  const t=todayStr();
  const out=[];
  const isNut=['Meals','Water intake','Supplements','Workouts','Exercise','Progress','Measurements','Symptoms','Medications'];
  for(const m of Object.values(MODS).filter(x=>VISIBLE_MODS(x.key))){
    for(const c of db[m.cardsKey]||[]){
      const dueToday=!!(c.due&&daysUntil(c.due)===0);
      const createdToday=!!(c.created&&localDate(c.created)===t);
      const appt=m.key==='hn'&&c.category==='Appointments';
      const datedCat=(m.key==='fn'&&['Income','Expenses'].includes(c.category))||(m.key==='hn'&&isNut.includes(c.category));
      let level=null, when='Today';
      if(dueToday&&(appt||datedCat)){ level='dated'; when='Dated today'; }
      else if(dueToday){ level='today'; when='Today'; }
      else if(createdToday){ level='logged'; when='Logged today'; }
      if(level) out.push(todayItemCard(m,c,level,when));
    }
  }
  for(const v of db.vehicles||[]){
    for(const tr of v.tracking||[]){
      const dueToday=!!(tr.due&&daysUntil(tr.due)===0);
      const createdToday=!!(tr.created&&localDate(tr.created)===t);
      if(!dueToday&&!createdToday) continue;
      const st=trackStatus(v,tr);
      const level=dueToday?'dated':'logged';
      out.push({key:'trk:'+tr.id,mod:'fl',label:'Autopark · '+v.name,cls:SRC.fl.cls,svg:ICONS.fl,id:'',title:`${tr.label} — ${st.text}`,due:tr.due||'',level,whenText:dueToday?'Due today':'Logged today',
        open(){ openVehicle(v.id,'tracking'); }});
    }
    for(const kind of ['expenses','income']){
      for(const e of v[kind]||[]){
        const dated=e.date===t, logged=!!(e.created&&localDate(e.created)===t);
        if(!dated&&!logged) continue;
        const level=dated?'dated':'logged';
        out.push({key:kind+':'+e.id,mod:'fl',label:'Autopark · '+v.name,cls:SRC.fl.cls,svg:ICONS.fl,id:'',title:`${kind==='expenses'?'Expense':'Income'} ${fmtEur(e.amount)}${e.cat?' · '+e.cat:''}${e.note?' · '+e.note:''}`,due:e.date||'',level,whenText:dated?'Dated today':'Logged today',
          open(){ openVehicle(v.id,'money'); }});
      }
    }
  }
  const sess=(db.avSessions||[]).filter(s=>msIn(s,startOfDay(),new Date(8.64e15))>0);
  if(sess.length){
    const tday=totals(startOfDay()); const run=avRunning();
    out.push({key:'av-time',mod:'av',label:'Aviation · Work today',cls:SRC.av.cls,svg:ICONS.av,id:'',title:`Work logged today: ${fmtDur(tday.sum)} (${sess.length} session${sess.length>1?'s':''})${run?' · running':''}`,due:t,level:'dated',whenText:fmtDur(tday.sum),
      open(){ ui.mod='av'; ui.sub.av='time'; ui.selectedId=null; showTab('aviation'); }});
  }
  for(const p of db.avParts||[]){
    if(!(p.created&&localDate(p.created)===t)) continue;
    out.push({key:'part:'+p.id,mod:'av',label:'Aviation · Parts'+(p.acReg?' · '+p.acReg:''),cls:SRC.av.cls,svg:ICONS.av,id:'',title:`${p.partNo||''} ${p.desc||''} ×${p.qty||1} — ${p.status}`.trim(),due:'',level:'dated',whenText:'Noted today',
      open(){ ui.mod='av'; ui.sub.av='parts'; ui.selectedId=null; showTab('aviation'); }});
  }
  const ord={today:0,dated:1,logged:2};
  return out.sort((a,b)=>(ord[a.level]??9)-(ord[b.level]??9)||(a.due||'9999').localeCompare(b.due||'9999')||(a.title||'').localeCompare(b.title||''));
};
renderTodayList=function(items){
  const mode=db.todayGroup==='type'?'type':'source';
  $$('#todayGroupSeg button').forEach(b=>b.classList.toggle('active', b.dataset.g===mode));
  const main=items.filter(i=>i.level!=='logged'), logged=items.filter(i=>i.level==='logged');
  const sec=(title,list,cls='')=>list.length?`<div class="tgroup ${cls}"><div class="tgroup-head">${title}<span class="mono">${list.length}</span></div>${list.map(todayRow).join('')}</div>`:'';
  let html='';
  if(!main.length) html+='<div class="empty">Nothing due or dated today.</div>';
  else if(mode==='source'){
    const order=[...new Set(main.map(i=>i.mod))];
    html+=order.map(m=>{ const src=SRC[m]||{label:m,cls:'',svg:''}; return sec(`<span class="src-badge ${src.cls}"><svg viewBox="0 0 24 24">${src.svg}</svg><span>${esc(src.label)}</span></span>`, main.filter(i=>i.mod===m)); }).join('');
  } else {
    html+=sec('Due today', main.filter(i=>i.level==='today'));
    html+=sec('Dated today', main.filter(i=>i.level==='dated'));
  }
  if(logged.length) html+=collapsible('today:logged','Logged today',logged.length,logged.map(todayRow).join(''),'t-logged');
  const box=$('#todayList'); box.innerHTML=html;
  const find=el=>items.find(i=>i.key===el.dataset.key && i.mod===el.dataset.mod);
  $$('#todayList .today-row').forEach(r=>r.onclick=()=>{ const it=find(r); if(it) openTodayItem(it); });
  $$('#todayList .btn-go').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const it=find(b.closest('.today-row')); if(it&&it.cardId) startJob(it.cardId); });
};
{ const _rd=renderDashboard; renderDashboard=function(){
  _rd();
  const items=getTodayItems();
  const due=items.filter(i=>i.level==='today').length;
  const dated=items.filter(i=>i.level==='dated').length;
  const logged=items.filter(i=>i.level==='logged').length;
  const cs=allCards();
  const open=cs.filter(c=>c.status!=='done').length;
  const done=cs.filter(c=>c.status==='done').length;
  $('#kpis').innerHTML=[['today',due,'Due today'],['dated',dated,'Dated today'],['logged',logged,'Logged today'],['open',open,'Open · all modules'],['done',done,'Closed']]
    .map(([cls,n,l])=>`<div class="kpi ${cls}"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');
  renderTodayList(items);
}; }

/* Re-run migration now that migrateHn exists (ensureExt on first parse may have run before this definition). */
if(typeof db!=='undefined'&&db){ if(migrateHn(db)&&db._hnMigrated){ delete db._hnMigrated; save(); } }
try{ const s=localStorage.getItem(HN_SUB_KEY); if(['health','training','nutrition'].includes(s)) ui.sub.hn=s; }catch(_){}

{ const _load=load; load=function(){ _load(); if(db&&db._hnMigrated){ delete db._hnMigrated; save(); } try{ const s=localStorage.getItem(HN_SUB_KEY); if(['health','training','nutrition'].includes(s)) ui.sub.hn=s; }catch(_){} }; }

/* ================= v8: Time Tracking module ================= */
function fmtHMS(ms){ const s=Math.max(0,Math.floor(Number(ms)/1000)); return `${pad(Math.floor(s/3600))}:${pad(Math.floor((s%3600)/60))}:${pad(s%60)}`; }
function ttEntries(){ return db.ttEntries||(db.ttEntries=[]); }
const ttRunning=()=>ttEntries().find(e=>e.start&&!e.end);
function ttMs(e,from,to){ return msIn({start:e.start,end:e.end},from||new Date(0),to||new Date(8.64e15)); }
function ttAssignLabel(e){
  const a=e&&e.assign; if(!a||!a.mod) return 'Unassigned';
  if(a.mod==='av') return 'Aviation'+(a.acReg?' · '+a.acReg:'')+(a.cardId?' · '+a.cardId:'');
  if(a.mod==='fl') return 'Autopark'+(a.vehId?' · '+(vehName(a.vehId)||a.vehId):'');
  if(a.mod==='hn') return 'Health, Training and Nutrition · '+hnSubLabel(a.hnSub||'health');
  if(a.mod==='fn') return 'Finance';
  if(a.mod==='vw') return 'View';
  if(a.mod==='shop') return 'Shopping';
  return 'Unassigned';
}
function ttSave(touch){ if(touch) touch.updated=nowISO(); save(); }
function ttStart(){
  if(ttRunning()){ toast('A session is already running'); return; }
  const t=nowISO();
  ttEntries().push({id:'tt-'+uid(),start:t,end:null,note:'',assign:null,created:t,updated:t});
  save(); render(); toast('Time tracking started');
}
function ttStop(id){
  const e=id?ttEntries().find(x=>x.id===id):ttRunning();
  if(!e||e.end) return;
  e.end=nowISO(); e.updated=nowISO(); save(); render(); toast('Stopped · '+fmtHMS(ttMs(e)));
}
function ttDelete(id){
  const e=ttEntries().find(x=>x.id===id); if(!e) return;
  if(!confirm('Delete this time entry?')) return;
  db.ttEntries=ttEntries().filter(x=>x.id!==id); save(); render(); toast('Entry deleted');
}
function openTtEdit(e){
  e=typeof e==='string'?ttEntries().find(x=>x.id===e):e; if(!e) return;
  const d=ensureDialog('ttEditDlg',`<form class="dlg" id="ttEditForm" method="dialog"><div class="dlg-head"><h3>Edit time entry</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <div class="row2"><label>Start<input type="datetime-local" id="ttSt" required value="${toLocalInput(e.start)}"></label>
    <label>End<input type="datetime-local" id="ttEn" value="${toLocalInput(e.end)}"></label></div>
    <p class="muted small">Leave End empty to keep this entry running. Duration is computed from start and end.</p>
    <label>Note (optional)<input id="ttNote" maxlength="120" value="${esc(e.note||'')}" placeholder="Optional"></label>
    <div class="dlg-foot"><button type="button" class="btn danger ghost" id="ttDel">Delete</button><span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save</button></div></form>`);
  $('#ttEditForm').onsubmit=ev=>{ ev.preventDefault();
    const start=fromLocalInput($('#ttSt').value), end=$('#ttEn').value?fromLocalInput($('#ttEn').value):null;
    if(!start){ toast('Start is required'); return; }
    if(end&&new Date(end)<new Date(start)){ toast('End is before start'); return; }
    if(!end&&ttRunning()&&ttRunning().id!==e.id){ toast('Another session is already running'); return; }
    Object.assign(e,{start,end,note:$('#ttNote').value.trim(),updated:nowISO()}); save(); d.close(); render(); toast('Entry saved'); };
  $('#ttDel').onclick=()=>{ d.close(); ttDelete(e.id); };
  d.showModal();
}
function openTtAdd(){
  const now=new Date(), start=new Date(now-3600e3).toISOString();
  const d=ensureDialog('ttEditDlg',`<form class="dlg" id="ttEditForm" method="dialog"><div class="dlg-head"><h3>Add past entry</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <div class="row2"><label>Start<input type="datetime-local" id="ttSt" required value="${toLocalInput(start)}"></label>
    <label>End<input type="datetime-local" id="ttEn" required value="${toLocalInput(nowISO())}"></label></div>
    <label>Note (optional)<input id="ttNote" maxlength="120" placeholder="Optional"></label>
    <div class="dlg-foot"><span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save</button></div></form>`);
  $('#ttEditForm').onsubmit=ev=>{ ev.preventDefault();
    const st=fromLocalInput($('#ttSt').value), en=fromLocalInput($('#ttEn').value);
    if(!st||!en){ toast('Start and end are required'); return; }
    if(new Date(en)<new Date(st)){ toast('End is before start'); return; }
    const t=nowISO(); ttEntries().push({id:'tt-'+uid(),start:st,end:en,note:$('#ttNote').value.trim(),assign:null,created:t,updated:t});
    save(); d.close(); render(); toast('Entry added'); };
  d.showModal();
}
function openTtAssign(e){
  e=typeof e==='string'?ttEntries().find(x=>x.id===e):e; if(!e) return;
  const a=e.assign||{};
  const mods=[
    {mod:'',label:'Unassigned',ico:'today'},
    {mod:'av',label:'Aviation',ico:'av'},
    {mod:'fl',label:'Autopark',ico:'fl'},
    {mod:'hn',label:'Health',ico:'hn',hnSub:'health'},
    {mod:'hn',label:'Training',ico:'hn',hnSub:'training'},
    {mod:'hn',label:'Nutrition',ico:'hn',hnSub:'nutrition'},
    {mod:'fn',label:'Finance',ico:'fn'},
    {mod:'vw',label:'View',ico:'vw'},
    {mod:'shop',label:'Shopping',ico:'shop'},
  ];
  const isOn=(m)=>{
    if(!a.mod&&!m.mod) return true;
    if(m.mod==='hn') return a.mod==='hn'&&(a.hnSub||'health')===m.hnSub;
    return a.mod===m.mod&&!m.hnSub;
  };
  const d=ensureDialog('ttAsgDlg',`<div class="dlg" id="ttAsg"><div class="dlg-head"><h3>Assign entry</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <p class="muted small">${esc(fmtTime(e.start))}–${e.end?esc(fmtTime(e.end)):'now'} · ${fmtHMS(ttMs(e))}</p>
    <div class="filter-label">Module</div>
    <div class="tt-asg-grid" id="ttModGrid">${mods.map((m,i)=>`<button type="button" data-i="${i}" class="${isOn(m)?'active':''}">${ico(m.ico,'')}<span>${esc(m.label)}</span></button>`).join('')}</div>
    <div id="ttAsgExtra"></div>
    <div class="dlg-foot"><span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn primary lg" id="ttAsgGo">Save assignment</button></div></div>`,'tt-asg-dlg');
  let pick={mod:a.mod||'',hnSub:a.hnSub||'',acReg:a.acReg||'',cardId:a.cardId||'',vehId:a.vehId||''};
  const extra=$('#ttAsgExtra');
  const paintExtra=()=>{
    if(pick.mod==='av'){
      const cards=(db.avCards||[]).filter(c=>!pick.acReg||(c.acReg||'').toUpperCase()===pick.acReg.toUpperCase());
      extra.innerHTML=`<label>Aircraft<select id="ttAc"><option value="">No specific aircraft</option>${(db.aircraft||[]).map(x=>`<option value="${esc(x.reg)}" ${x.reg===pick.acReg?'selected':''}>${esc(x.reg)}${x.type?' · '+esc(x.type):''}</option>`).join('')}</select></label>
        <label>Card (optional)<select id="ttCard"><option value="">No specific card</option>${cards.map(c=>`<option value="${c.id}" ${c.id===pick.cardId?'selected':''}>${esc(c.id)} · ${esc(c.title)}</option>`).join('')}</select></label>`;
      $('#ttAc').onchange=()=>{ pick.acReg=$('#ttAc').value; if(pick.acReg) ensureAircraft(pick.acReg); pick.cardId=''; paintExtra(); };
      $('#ttCard').onchange=()=>{ pick.cardId=$('#ttCard').value; const c=getCard(pick.cardId); if(c&&c.acReg) pick.acReg=c.acReg; };
    } else if(pick.mod==='fl'){
      extra.innerHTML=`<label>Vehicle<select id="ttVeh"><option value="">No specific vehicle</option>${(db.vehicles||[]).map(v=>`<option value="${v.id}" ${v.id===pick.vehId?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>`;
      $('#ttVeh').onchange=()=>{ pick.vehId=$('#ttVeh').value; };
    } else extra.innerHTML='';
  };
  paintExtra();
  $('#ttModGrid').onclick=ev=>{
    const b=ev.target.closest('button[data-i]'); if(!b) return;
    const m=mods[+b.dataset.i];
    pick={mod:m.mod,hnSub:m.hnSub||'',acReg:m.mod==='av'?pick.acReg:'',cardId:m.mod==='av'?pick.cardId:'',vehId:m.mod==='fl'?pick.vehId:''};
    $$('#ttModGrid button').forEach(x=>x.classList.toggle('active',x===b));
    paintExtra();
  };
  $('#ttAsgGo').onclick=()=>{
    e.assign=pick.mod?{mod:pick.mod,hnSub:pick.hnSub||undefined,acReg:pick.acReg||undefined,cardId:pick.cardId||undefined,vehId:pick.vehId||undefined}:null;
    e.updated=nowISO(); save(); d.close(); render(); toast(pick.mod?'Assigned to '+ttAssignLabel(e):'Unassigned');
  };
  d.showModal();
}

function renderTtBar(){
  const bar=$('#ttBar'); if(!bar) return;
  const e=ttRunning();
  const onTime=$('.view.active')?.id==='tab-timetrack';
  if(!e||onTime){ bar.classList.add('hidden'); bar.innerHTML=''; return; }
  bar.classList.remove('hidden');
  bar.innerHTML=`<div class="ct">${ico('tt','')}<div><span class="k">Time tracking</span><div class="v mono" data-tthms="${e.start}">${fmtHMS(Date.now()-new Date(e.start))}</div></div></div>
    <button type="button" class="btn danger" id="ttBarStop">■ Stop</button>`;
  $('#ttBarStop').onclick=()=>ttStop(e.id);
}
function renderTime(){
  const t=$('#ttTitle'); if(t) t.innerHTML=`${ico('tt','h-ico')}<span>Time Tracking / Време</span>`;
  const host=$('#ttPane'); if(!host) return;
  const run=ttRunning();
  const today=startOfDay(), week=startOfWeek();
  const list=ttEntries().slice().sort((a,b)=>((b.end||'9999')+(b.start)).localeCompare((a.end||'9999')+(a.start)));
  const sum=(from)=>ttEntries().reduce((n,e)=>n+ttMs(e,from),0);
  const clock=run?`<div class="tt-clock mono" id="ttClock" data-tthms="${run.start}">${fmtHMS(Date.now()-new Date(run.start))}</div>
    <p class="muted tt-since">Started ${fmtDT(run.start)}</p>
    <div class="tt-actions"><button type="button" class="btn-tt stop" id="ttStop">■ Stop</button></div>`
    :`<div class="tt-clock mono" id="ttClock">00:00:00</div>
    <div class="tt-actions"><button type="button" class="btn-tt start" id="ttStart">▶ Start</button></div>`;
  const rows=list.map(e=>{
    const lab=ttAssignLabel(e);
    const un=lab==='Unassigned';
    return `<div class="tt-row" data-id="${e.id}"><div class="t"><div class="mono">${fmtDT(e.start).slice(11,16)}–${e.end?fmtDT(e.end).slice(11,16):'now'} · ${fmtDT(e.start).slice(0,10)}</div>
      <div><b class="mono"${e.end?'':` data-tthms="${e.start}"`}>${e.end?fmtHMS(ttMs(e)):fmtHMS(Date.now()-new Date(e.start))}</b>${e.note?` · ${esc(e.note)}`:''}</div>
      <div><span class="badge ${un?'unassigned':'cat-b'}">${esc(lab)}</span></div></div>
      <div class="tt-acts"><button type="button" class="btn secondary" data-tt="asg" data-id="${e.id}">Assign</button>
        <button type="button" class="btn ghost" data-tt="edit" data-id="${e.id}">Edit</button>
        <button type="button" class="btn ghost" data-tt="del" data-id="${e.id}">Delete</button></div></div>`;
  }).join('')||'<div class="empty">No entries yet. Press Start to begin.</div>';
  host.innerHTML=`<div class="panel">${clock}</div>
    <div class="stat-grid"><div class="stat"><div class="n mono" id="ttTodaySum">${fmtHMS(sum(today))}</div><div class="l">Today</div></div>
      <div class="stat"><div class="n mono" id="ttWeekSum">${fmtHMS(sum(week))}</div><div class="l">This week</div></div>
      <div class="stat"><div class="n">${ttEntries().length}</div><div class="l">Entries</div></div></div>
    <div class="btn-row"><button type="button" class="btn secondary" id="ttAddPast">＋ Add past entry</button></div>
    ${collapsible('tt:list','Entries',list.length,rows)}`;
  const st=$('#ttStart'), sp=$('#ttStop');
  if(st) st.onclick=()=>ttStart();
  if(sp) sp.onclick=()=>ttStop();
  $('#ttAddPast').onclick=()=>openTtAdd();
  host.querySelectorAll('[data-tt]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.id, act=b.dataset.tt;
    if(act==='asg') openTtAssign(id);
    else if(act==='edit') openTtEdit(id);
    else if(act==='del') ttDelete(id);
  });
}
setInterval(()=>{ $$('[data-tthms]').forEach(el=>{ el.textContent=fmtHMS(Date.now()-new Date(el.dataset.tthms)); }); const td=$('#ttTodaySum'), tw=$('#ttWeekSum'); if(td) td.textContent=fmtHMS(ttEntries().reduce((n,e)=>n+ttMs(e,startOfDay()),0)); if(tw) tw.textContent=fmtHMS(ttEntries().reduce((n,e)=>n+ttMs(e,startOfWeek()),0)); },1000);

/* Aviation totals: include assigned Time Tracking entries, never write them as avSessions (no double count). */
function avTimeSources(){
  const out=(db.avSessions||[]).map(s=>Object.assign({},s,{src:'av'}));
  for(const e of ttEntries()){
    if(!e.start||!e.assign||e.assign.mod!=='av') continue;
    out.push({id:e.id,acReg:e.assign.acReg||'',cardId:e.assign.cardId||'',note:'Time Tracking',start:e.start,end:e.end,src:'tt'});
  }
  return out;
}
totals=function(from,to=new Date(8.64e15)){ const by={}; let sum=0; for(const s of avTimeSources()){ const ms=msIn(s,from,to); if(ms>0){ by[s.acReg||'—']=(by[s.acReg||'—']||0)+ms; sum+=ms; } } return {sum,by}; };
XACT['tt-edit']=b=>openTtEdit(b.dataset.id);

function recTt(e){
  return {date:localDate(e.end||e.start),sort:e.updated||e.end||e.start,title:`Time · ${e.end?fmtHMS(ttMs(e)):fmtHMS(Date.now()-new Date(e.start))}`,
    meta:`${fmtTime(e.start)}–${e.end?fmtTime(e.end):'now'} · ${ttAssignLabel(e)}${e.note?' · '+e.note:''}`,
    open(){ showTab('timetrack'); }};
}
function ttFor(mod,pred){ return ttEntries().filter(e=>e.assign&&e.assign.mod===mod&&(!pred||pred(e))).map(recTt); }
{ const _rf=recentFor; recentFor=function(m,sub){
  const items=_rf(m,sub);
  const [pg,arg]=(sub||'').split(':');
  if(m.key==='hn') return items.concat(ttFor('hn',e=>(e.assign.hnSub||'health')===(sub||hnSub())));
  if(m.key==='av'&&(pg==='home'||pg==='time'||pg==='cards')) return items.concat(ttFor('av'));
  if(m.key==='av'&&pg==='ac'){ const a=(db.aircraft||[]).find(x=>x.id===arg); if(!a) return items; return items.concat(ttFor('av',e=>(e.assign.acReg||'').toUpperCase()===a.reg.toUpperCase())); }
  if(m.key==='fl'&&pg==='veh'&&!arg) return items.concat(ttFor('fl'));
  if(m.key==='fl'&&pg==='veh'&&arg) return items.concat(ttFor('fl',e=>e.assign.vehId===arg));
  if(m.key==='fn') return items.concat(ttFor('fn'));
  if(m.key==='vw') return items.concat(ttFor('vw'));
  return items;
}; }
{ const _rs=renderShopping; renderShopping=function(){ _rs(); const host=$('#tab-shopping'); if(!host) return; let box=$('#shopRecent'); if(!box){ box=document.createElement('div'); box.id='shopRecent'; host.appendChild(box); } box.innerHTML=recentHTML('recent:shop', ttFor('shop')); }; }

{ const _g=getTodayItems; getTodayItems=function(){
  const items=_g();
  const t=todayStr();
  for(const e of ttEntries()){
    const st=e.start&&localDate(e.start)===t, en=e.end&&localDate(e.end)===t;
    if(!st&&!en) continue;
    const run=!e.end;
    items.push({key:'tt:'+e.id,mod:'tt',label:'Time Tracking'+(e.assign&&e.assign.mod?' · '+ttAssignLabel(e):' · Unassigned'),cls:'src-tt',svg:ICONS.tt,id:'',
      title:run?`Running · ${fmtHMS(Date.now()-new Date(e.start))}`:`${fmtTime(e.start)}–${fmtTime(e.end)} · ${fmtHMS(ttMs(e))}${e.note?' · '+e.note:''}`,
      due:t,level:'dated',whenText:run?'Running':(st&&en?'Today':st?'Started today':'Ended today'),
      open(){ showTab('timetrack'); }});
  }
  const ord={today:0,dated:1,logged:2};
  return items.sort((a,b)=>(ord[a.level]??9)-(ord[b.level]??9)||(a.due||'9999').localeCompare(b.due||'9999')||(a.title||'').localeCompare(b.title||''));
}; }

{ const _r=render; render=function(){
  const v=$('.view.active')?.id;
  if(v==='tab-timetrack'){
    applyView(); renderTime(); renderContinue(); renderActionBar(); renderTtBar(); return;
  }
  _r(); renderTtBar();
}; }
{ const _ab=renderActionBar; renderActionBar=function(){
  _ab();
  if($('.view.active')?.id!=='tab-timetrack') return;
  const run=ttRunning();
  $('#actionBar').innerHTML=abtn('home','Home','⌂')+(run?abtn('tt-stop','Stop','■','warn'):abtn('tt-start','Start','▶','ok'))+abtn('today','Today','▣');
  $$('#actionBar [data-act]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.act;
    if(a==='tt-start') ttStart(); else if(a==='tt-stop') ttStop(); else barAction(a);
  });
}; }

{ const _rcm=refreshModControls; refreshModControls=function(){ _rcm(); const t=$('#ttTitle'); if(t&&$('.view.active')?.id==='tab-timetrack') t.innerHTML=`${ico('tt','h-ico')}<span>Time Tracking / Време</span>`; }; }
