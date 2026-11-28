'use strict';
/* Defect -> Manuals: fast routing from a defect to the right ATA chapter and manual types (AMM, IPC, SRM, TSM/FIM, WDM, MEL...)
   plus team-shared "defect -> references" entries (Supabase, members only, no delete for members).
   Stores ONLY ATA numbers, short manual reference identifiers and team notes. Never manual content.
   Every screen, dialog, record and printout carries the red "ONLY FOR REFERENCE" label. */
(()=>{
const D=GAM_ATA, NOTICE='ONLY FOR REFERENCE', NOTICE_BG='САМО ЗА СПРАВКА';
const TK='gam.team.v1', PK='gam.team.ph.v1', TYK='gam.manuals.type';
const jget=(k,d)=>{ try{ const v=JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch(e){ return d; } };
const SY=()=>window.GAMSync;
const stamp=(cls='')=>`<div class="ref-stamp ${cls}" role="note">${NOTICE}<small>${NOTICE_BG} · not a manual — verify in the current approved documentation</small></div>`;
const tag=()=>`<span class="ref-tag">${NOTICE}</span>`;

/* ---------- ATA index + search (BG / EN) ---------- */
const norm=s=>String(s||'').toLowerCase();
const wordsOf=s=>norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const STOP=new Set(['the','and','of','on','in','at','to','is','a','an','no','not','with','from','for','are','has','have','на','и','в','с','от','не','има','се','за','по','при','до','са','е','че','ли']);
function tmatch(t,w){
  if(w.startsWith(t)) return true;
  if(t.length>=3&&w.length>=3&&t.startsWith(w)&&t.length-w.length<=4) return true;
  if(t.length>=5&&w.length>=5){ let i=0; while(i<t.length&&i<w.length&&t[i]===w[i]) i++; return i>=Math.max(4,Math.min(t.length,w.length)-2); }
  return false;
}
const chOf=code=>D.CH.find(c=>c[0]===String(code).slice(0,2));
const IDX=[];
function addW(map,text,wt){ for(const w of wordsOf(text)) if(!STOP.has(w)&&w.length>1&&(map.get(w)||0)<wt) map.set(w,wt); }
for(const c of D.CH){ const m=new Map(); addW(m,c[1]+' '+c[2],3); addW(m,c[3]+' '+c[4],2); IDX.push({kind:'ch',code:c[0],ch:c[0],digits:c[0],en:c[1],bg:c[2],W:m}); }
for(const s of D.SEC){ const c=chOf(s[0]); const m=new Map(); addW(m,s[1]+' '+s[2],3); addW(m,s[3]+' '+s[4],2); if(c){ addW(m,c[1]+' '+c[2],1.2); addW(m,c[3]+' '+c[4],0.8); } IDX.push({kind:'sec',code:s[0],ch:s[0].slice(0,2),digits:s[0].replace('-',''),en:s[1],bg:s[2],W:m}); }
const itemByCode=code=>IDX.find(i=>i.code===code);
/* normalise any user ATA string ("32-41-11", "3241", "32 41") -> {ch, sec(tens), digits} */
function parseAta(s){
  const d=String(s||'').replace(/[^0-9]/g,''); if(d.length<2) return null;
  const ch=d.slice(0,2); let sec=null; if(d.length>=4) sec=ch+'-'+d[2]+'0';
  return {ch,sec,digits:d,raw:String(s||'').trim()};
}
const ataLabel=a=>{ const p=typeof a==='string'?parseAta(a):a; if(!p) return null; const sec=p.sec&&itemByCode(p.sec), c=chOf(p.ch); if(!c) return null; return {code:p.raw||p.ch, chTitle:c[1], chBg:c[2], secTitle:sec?sec.en:'', secBg:sec?sec.bg:''}; };
function typeHidesCh(ch,type){
  const n=+ch; if(type==='all'||type==='other') return false;
  const prop=type==='atr'||type==='dash8';
  if(n>=60&&n<=67) return prop?!(n===60||n===61):true;
  return false;
}
function parseQ(q){
  q=norm(q); let digits='';
  q=q.replace(/(?<![\p{L}\d])(\d{2})(?:[-. ]?(\d{2}))?(?:[-. ]?(\d{2}))?(?!\d)/u,(m,a,b,c)=>{ if(!digits) digits=a+(b||'')+(c||''); return ' '; });
  const toks=wordsOf(q).filter(w=>!STOP.has(w)&&(w.length>1)); return {toks,digits};
}
function wscore(W,t){ let best=0; for(const [w,wt] of W) if(wt>best&&tmatch(t,w)) best=wt; return best; }
function searchAta(q,type,mode='and',limit=30){
  const {toks,digits}=parseQ(q); if(!toks.length&&!digits) return [];
  const qd=digits.length>=4?digits.slice(0,2)+digits[2]+'0':digits;
  const out=[];
  for(const it of IDX){
    if(typeHidesCh(it.ch,type)) continue;
    let sc=0;
    if(qd){ if(it.digits.startsWith(qd)||qd.startsWith(it.digits)) sc+=5; else continue; }
    if(toks.length){
      let hit=0,sum=0; for(const t of toks){ const s=wscore(it.W,t); if(s>0){ hit++; sum+=s; } }
      if(mode==='and'?hit<toks.length:hit<1) continue; sc+=sum;
    }
    if(it.kind==='sec') sc+=0.1; out.push({it,sc});
  }
  out.sort((a,b)=>b.sc-a.sc||a.it.code.localeCompare(b.it.code));
  return out.slice(0,limit).map(x=>x.it);
}

/* ---------- aircraft types ---------- */
const typeBy=k=>D.TYPES.find(t=>t.k===k);
function typeOfAc(a){
  if(!a) return null; const ic=String(a.icaoType||'').toUpperCase();
  if(ic){ const t=D.TYPES.find(t=>t.icao.includes(ic)); if(t) return t.k; }
  const s=[a.manufacturer,a.model,a.type,a.icaoType].filter(Boolean).join(' ').toUpperCase();
  const R=[[/A\s?-?3(18|19|20|21)|A32[01]N?\b/,'a320'],[/A\s?-?3(3|4)\d/,'a330'],[/A\s?-?35\d/,'a350'],[/A\s?-?220|CS\s?-?[13]00/,'a220'],[/737/,'b737'],[/747/,'b747'],[/75\d|76\d|757|767/,'b757'],[/777/,'b777'],[/787/,'b787'],[/E-?(170|175|190|195)|ERJ|EMBRAER/,'ejet'],[/ATR/,'atr'],[/CRJ/,'crj'],[/DASH|DHC-?8|Q400|DH8/,'dash8']];
  for(const [re,k] of R) if(re.test(s)) return k; return null;
}
let curType=localStorage.getItem(TYK)||'all';
const setType=k=>{ curType=k; try{ localStorage.setItem(TYK,k); }catch(e){} };
const manualSet=k=>{ const t=typeBy(k); return D.MANUALSETS[(t&&t.mm)||'generic']; };

/* ---------- team state ---------- */
const T=Object.assign({member:null,uid:'',name:'',refs:{},since:'1970-01-01T00:00:00+00:00',pend:[],last:0,err:'',busy:false},jget(TK,{}));
T.busy=false;
const saveT=()=>{ const c=Object.assign({},T); delete c.busy; try{ localStorage.setItem(TK,JSON.stringify(c)); }catch(e){} };
const phQ=()=>jget(PK,{}); const savePhQ=q=>{ try{ localStorage.setItem(PK,JSON.stringify(q)); }catch(e){ toast('Storage full: photo queue not saved'); } };
const signedIn=()=>!!(SY()&&SY().user&&SY().user());
function uidSync(){ const u=signedIn()&&SY().user(); if(u&&T.uid&&T.uid!==u.id){ T.member=null; T.refs={}; T.since='1970-01-01T00:00:00+00:00'; T.pend=[]; savePhQ({}); } if(u){ T.uid=u.id; } return u; }
async function tf(path,opt={}){
  const a=await SY().token(); const h=Object.assign({apikey:SY().CLOUD.key,Authorization:'Bearer '+a.access_token},opt.headers||{});
  const r=await fetch(SY().CLOUD.url+path,Object.assign({},opt,{headers:h}));
  if(!r.ok){ const t=await r.text(); const e=new Error(t.slice(0,240)); e.status=r.status; throw e; }
  const ct=r.headers.get('content-type')||''; return ct.includes('json')?r.json():r.text();
}
const J={'Content-Type':'application/json'};
async function checkMember(){ const v=await tf('/rest/v1/rpc/gam_is_member',{method:'POST',headers:J,body:'{}'}); T.member=v===true; saveT(); return T.member; }
async function joinTeam(code,name){
  const v=await tf('/rest/v1/rpc/gam_join_team',{method:'POST',headers:J,body:JSON.stringify({code:String(code||'').trim(),name:name||null})});
  if(v===true){ T.member=true; T.name=name||T.name; saveT(); } return v===true;
}
const dataUrlBlob=u=>fetch(u).then(r=>r.blob());
async function pushPending(){
  for(const id of T.pend.slice()){
    const r=T.refs[id]; if(!r){ T.pend=T.pend.filter(x=>x!==id); continue; }
    const q=phQ(), list=q[id]||[]; r.data.photos=r.data.photos||[];
    while(list.length){
      const p=list[0]; const path=`${T.uid}/${id}/${p.n}.jpg`; const blob=await dataUrlBlob(p.d);
      const res=await fetch(SY().CLOUD.url+'/storage/v1/object/gam-team/'+path,{method:'POST',headers:{apikey:SY().CLOUD.key,Authorization:'Bearer '+(await SY().token()).access_token,'Content-Type':'image/jpeg'},body:blob});
      if(!res.ok&&res.status!==409&&!/exist/i.test(await res.text())) throw new Error('photo upload '+res.status);
      if(!r.data.photos.includes(path)) r.data.photos.push(path);
      list.shift(); const q2=phQ(); if(list.length) q2[id]=list; else delete q2[id]; savePhQ(q2);
    }
    await tf('/rest/v1/gam_team_refs?on_conflict=id',{method:'POST',headers:Object.assign({Prefer:'resolution=merge-duplicates,return=minimal'},J),body:JSON.stringify({id,author:r.author,data:r.data,updated_at:r.updated_at})});
    T.pend=T.pend.filter(x=>x!==id); saveT();
  }
}
async function pullRefs(){
  let from=T.since;
  for(;;){
    const rows=await tf(`/rest/v1/gam_team_refs?select=id,user_id,author,data,updated_at,server_ts&server_ts=gt.${encodeURIComponent(from)}&order=server_ts.asc&limit=500`);
    for(const r of rows){ if(!T.pend.includes(r.id)) T.refs[r.id]={id:r.id,user_id:r.user_id,author:r.author,data:r.data||{},updated_at:r.updated_at,server_ts:r.server_ts}; from=r.server_ts; }
    if(rows.length<500) break;
  }
  T.since=from;
}
let syncP=null;
function teamSync(){
  if(syncP) return syncP; if(!uidSync()) return Promise.resolve(false);
  T.busy=true; T.err=''; uiRefresh();
  syncP=(async()=>{
    try{ if(T.member!==true) await checkMember(); if(T.member){ await pushPending(); await pullRefs(); T.last=Date.now(); } return true; }
    catch(e){ T.err=/Failed to fetch|NetworkError|nologin/i.test(e.message)?'offline':e.message; return false; }
    finally{ T.busy=false; saveT(); syncP=null; uiRefresh(); }
  })();
  return syncP;
}
window.addEventListener('online',()=>{ teamSync(); });
setInterval(()=>{ if(signedIn()&&(T.pend.length||$('.view.active')?.id==='tab-manuals')&&!document.hidden) teamSync(); },45000);
setTimeout(()=>{ if(signedIn()) teamSync(); },2500);
function uiRefresh(){ if($('.view.active')?.id==='tab-manuals') renderManuals(); }

/* ---------- team entry search ---------- */
const teamRefs=()=>Object.values(T.refs);
const typeShort=k=>(typeBy(k)||{short:k||'—'}).short;
function refWords(r){
  if(r._w) return r._w; const d=r.data||{}, m=new Map();
  addW(m,d.desc,3); addW(m,d.kw,3); addW(m,d.notes,1.5); addW(m,Object.values(d.refs||{}).join(' '),1.5);
  const p=parseAta(d.ata); if(p){ const c=chOf(p.ch); if(c) addW(m,c[1]+' '+c[2],1); const s=p.sec&&itemByCode(p.sec); if(s) addW(m,s.en+' '+s.bg,1.2); }
  Object.defineProperty(r,'_w',{value:m,enumerable:false,writable:true}); return m;
}
function searchTeam(q,type,mode='and',limit=30,ataHint=''){
  const {toks,digits}=parseQ(q); const hint=parseAta(ataHint);
  const list=[];
  for(const r of teamRefs()){
    const d=r.data||{}; if(type!=='all'&&d.type!==type) continue;
    const p=parseAta(d.ata); let sc=0;
    if(digits){ const qd=digits.length>=4?digits.slice(0,2)+digits[2]+'0':digits; const pd=p?(p.digits.length>=4?p.digits.slice(0,2)+p.digits[2]+'0':p.digits):''; if(pd&&(pd.startsWith(qd)||qd.startsWith(pd))) sc+=5; else continue; }
    if(toks.length){ const W=refWords(r); let hit=0,sum=0; for(const t of toks){ const s=wscore(W,t); if(s>0){ hit++; sum+=s; } } if(mode==='and'?hit<toks.length:hit<1) continue; sc+=sum; }
    if(hint&&p&&p.ch===hint.ch) sc+=4;
    if(!toks.length&&!digits&&!hint) sc=0;
    list.push({r,sc});
  }
  list.sort((a,b)=>b.sc-a.sc||(b.r.updated_at||0)-(a.r.updated_at||0));
  return list.slice(0,limit).map(x=>x.r);
}
function teamForAta(code,type){
  const p=parseAta(code); if(!p) return [];
  return teamRefs().filter(r=>{ const d=r.data||{}; if(type!=='all'&&d.type!==type) return false; const q=parseAta(d.ata); if(!q||q.ch!==p.ch) return false; return !(p.sec&&q.sec&&q.sec!==p.sec); })
    .sort((a,b)=>(b.updated_at||0)-(a.updated_at||0));
}

/* ---------- rendering helpers ---------- */
const REFKEYS=[['AMM','AMM task'],['IPC','IPC fig/item'],['SRM','SRM ref'],['TSM','TSM / FIM task'],['WDM','WDM ref'],['MEL','MEL item'],['OTHER','Other']];
const refChips=d=>REFKEYS.filter(([k])=>d.refs&&d.refs[k]).map(([k])=>`<span class="rchip"><b>${k==='TSM'?'TSM/FIM':k}</b> ${esc(d.refs[k])}</span>`).join('');
const dateOf=ms=>{ const x=new Date(ms||0); return isNaN(x)?'':fmtDT(x.toISOString()).slice(0,10); };
function refRow(r,extra=''){
  const d=r.data||{}; const l=ataLabel(d.ata);
  return `<button type="button" class="man-ref" data-ref="${esc(r.id)}">
    <div class="mr-top"><b class="mr-desc">${esc(d.desc||'')}</b></div>
    <div class="mr-meta"><span class="badge cat-b">${esc(typeShort(d.type))}</span>${d.ata?`<span class="badge s-open mono">ATA ${esc(d.ata)}</span>`:''}${l?`<span class="muted small">${esc(l.secTitle||l.chTitle)}</span>`:''}${(d.photos&&d.photos.length)||(phQ()[r.id]||[]).length?'<span class="muted small">📷</span>':''}</div>
    ${refChips(d)?`<div class="mr-chips">${refChips(d)}</div>`:''}
    <div class="mr-foot"><span class="muted small">${esc(r.author||'member')} · ${dateOf(r.updated_at)}${T.pend.includes(r.id)?' · ⏳ not yet shared':''}</span>${tag()}</div>${extra}</button>`;
}
function ataRow(it){
  const c=chOf(it.ch);
  return `<button type="button" class="man-ata" data-ata="${esc(it.code)}"><span class="badge s-open mono">${it.kind==='ch'?'ATA '+it.code:'ATA '+it.code}</span>
    <span class="ma-t"><b>${esc(it.en)}</b><span class="muted small">${esc(it.bg)}${it.kind==='sec'&&c?' · '+esc(c[0]+' '+c[1]):''}</span></span><span class="muted">›</span></button>`;
}
function ataIndexHTML(type){
  return D.CH.filter(c=>!typeHidesCh(c[0],type)).map(c=>{
    const secs=IDX.filter(i=>i.kind==='sec'&&i.ch===c[0]);
    return `<details class="man-ch"><summary><span class="mono">${c[0]}</span> <b>${esc(c[1])}</b> <span class="muted small">${esc(c[2])}</span></summary>
      <div class="man-ch-body">${ataRow(IDX.find(i=>i.code===c[0]&&i.kind==='ch'))}${secs.map(ataRow).join('')}</div></details>`;
  }).join('');
}

/* ---------- Manuals tab ---------- */
let manQ='';
function teamPanelHTML(){
  const u=signedIn();
  if(!u) return `<div class="mt-line"><b>Team references</b><span class="muted small">Sign in to share defect → reference entries with your team. The ATA index below works offline without sign-in.</span></div><div class="btn-row"><button type="button" class="btn primary" id="manSign">Sign in / Create account</button></div>`;
  if(T.member===true) return `<div class="mt-line"><b>Team connected</b><span class="muted small">${teamRefs().length} shared reference${teamRefs().length===1?'':'s'} · ${T.busy?'syncing…':T.err?(T.err==='offline'?'offline (showing saved copy)':'sync error: '+esc(T.err.slice(0,80))):T.last?'synced '+fmtDT(new Date(T.last).toISOString()).slice(11,16):'not synced yet'}${T.pend.length?` · ${T.pend.length} waiting to upload`:''}</span></div>
    <div class="btn-row"><button type="button" class="btn primary lg" id="manAdd">＋ Add defect → references</button><button type="button" class="btn ghost" id="manSyncBtn">↻ Sync</button></div>`;
  if(T.member===false||T.member===null) return `<div class="mt-line"><b>Join the team</b><span class="muted small">${T.busy?'checking…':T.err&&T.err!=='offline'?esc(T.err.slice(0,100)):'Enter the team join code to read and add shared references. Members can add entries but cannot delete them.'}</span></div><div class="btn-row"><button type="button" class="btn primary" id="manJoin">Join with code</button></div>`;
}
function renderManuals(){
  const host=$('#manPane'); if(!host) return;
  if(!host.dataset.built){
    host.dataset.built='1';
    host.innerHTML=`<div class="panel man-team" id="manTeam"></div>
      <div class="man-types seg seg-sm" id="manTypes" role="group" aria-label="Aircraft type"></div>
      <div class="man-hint muted small" id="manHint"></div>
      <div class="man-search"><input id="manQ" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Search defect, symptom, component or ATA — BG / EN" aria-label="Search"><button type="button" class="btn ghost" id="manClr" aria-label="Clear search">✕</button></div>
      <div id="manRes"></div>`;
    $('#manQ').addEventListener('input',e=>{ manQ=e.target.value; updateRes(); });
    $('#manClr').onclick=()=>{ manQ=''; $('#manQ').value=''; updateRes(); $('#manQ').focus(); };
    host.addEventListener('click',onManClick);
  }
  $('#manTeam').innerHTML=teamPanelHTML();
  $('#manTypes').innerHTML=['all',...D.TYPES.map(t=>t.k)].map(k=>`<button type="button" data-type="${k}" class="${k===curType?'active':''}">${k==='all'?'All types':esc(typeShort(k))}</button>`).join('');
  const ms=curType==='all'?null:manualSet(curType), t=typeBy(curType);
  $('#manHint').innerHTML=ms?`<b>${esc(t.n)}</b> · manuals: ${ms.list.map(m=>m[0]).join(' · ')}`:'Pick an aircraft type to see its manual set (AMM · IPC · SRM · TSM/FIM · WDM · MEL).';
  if($('#manQ').value!==manQ) $('#manQ').value=manQ;
  updateRes();
}
function updateRes(){
  const box=$('#manRes'); if(!box) return; const q=manQ.trim();
  let html='';
  if(q){
    const tr=searchTeam(q,curType,'and'), tr2=tr.length?tr:searchTeam(q,curType,'or',12);
    let ata=searchAta(q,curType,'and'); let loose=false; if(!ata.length){ ata=searchAta(q,curType,'or',12); loose=!!ata.length; }
    html+=collapsible('man:team',`Team references${tr.length||!tr2.length?'':' (partial match)'}`,tr2.length,tr2.length?`<div class="man-list">${tr2.map(r=>refRow(r)).join('')}</div>`:`<div class="empty small">No team entry matches yet. ${T.member?'Add one with the ＋ button after you find the fix.':'Join the team to see shared entries.'}</div>`);
    html+=collapsible('man:ata',`ATA chapters / sections${loose?' (partial match)':''}`,ata.length,ata.length?`<div class="man-list">${ata.map(ataRow).join('')}</div>`:'<div class="empty small">No ATA match. Try another word, an ATA number (e.g. 32 or 32-40) or browse the index.</div>');
  } else {
    const latest=searchTeam('',curType,'and',8);
    html+=collapsible('man:team','Latest team references',latest.length,latest.length?`<div class="man-list">${latest.map(r=>refRow(r)).join('')}</div>`:`<div class="empty small">${T.member?'No team references yet — add the first one.':'No shared references on this device yet.'}</div>`);
    html+=collapsible('man:index','ATA index (05–80)',D.CH.filter(c=>!typeHidesCh(c[0],curType)).length,`<div class="man-index">${ataIndexHTML(curType)}</div>`);
  }
  box.innerHTML=html;
}
function onManClick(e){
  const el=e.target.closest('button'); if(!el) return;
  if(el.dataset.type){ setType(el.dataset.type); renderManuals(); return; }
  if(el.dataset.ref){ openRef(el.dataset.ref); return; }
  if(el.dataset.ata){ openAta(el.dataset.ata); return; }
  if(el.id==='manAdd') openRefForm(null); else if(el.id==='manJoin') openJoin(); else if(el.id==='manSyncBtn'){ teamSync().then(()=>toast(T.err?'Sync: '+(T.err==='offline'?'offline':T.err.slice(0,60)):'Team synced')); }
  else if(el.id==='manSign'){ $('#acctBtn').click(); }
}

/* ---------- dialogs ---------- */
function openJoin(){
  const d=ensureDialog('manJoinDlg',`<form class="dlg" id="manJoinForm" method="dialog" autocomplete="off"><div class="dlg-head"><h3>Join the team</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <p class="muted small">Ask your team lead for the join code. Members can read and add reference entries. Members cannot delete entries.</p>
    <label>Join code<input id="mjCode" class="mono" required maxlength="40" autocapitalize="characters" placeholder="GAM-XXXXXXXX"></label>
    <label>Your name or initials (shown on your entries)<input id="mjName" required maxlength="40" value="${esc(T.name||db.signer||'')}"></label>
    <div class="mj-err small" id="mjErr" role="alert"></div>
    <div class="dlg-foot"><span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg" id="mjGo">Join</button></div></form>`);
  d.showModal();
  $('#manJoinForm').onsubmit=async e=>{ e.preventDefault(); const b=$('#mjGo'); b.disabled=true; $('#mjErr').textContent='';
    try{ if(!signedIn()) throw new Error('Please sign in first (top right).'); const ok=await joinTeam($('#mjCode').value,$('#mjName').value.trim()); if(!ok){ $('#mjErr').textContent='Wrong join code.'; b.disabled=false; return; } d.close(); toast('Joined the team'); teamSync(); }
    catch(err){ $('#mjErr').textContent=String(err.message||err).slice(0,140); b.disabled=false; } };
}
function manualsTable(code,type){
  const ms=type==='all'?D.MANUALSETS.generic:manualSet(type); const p=parseAta(code)||{ch:String(code).slice(0,2)};
  const t=typeBy(type); const fault=type==='all'?'TSM / FIM':ms.fault;
  const struct=D.STRUCT.has(p.ch), nowire=D.NOWIRE.has(p.ch), nofault=D.NOFAULT.has(p.ch);
  const where=p.sec||p.ch;
  return `<div class="man-route">${ms.list.map(([k,name,desc])=>{
    const key=k==='TSM'||k==='FIM'?(type==='all'?'TSM / FIM':k):k;
    let note='Look under ATA '+where; let dim=false;
    if(k==='SRM'&&!struct){ note='Structural damage only — use if the defect is dents, cracks, corrosion or damage'; dim=true; }
    if((k==='WDM'||k==='WM')&&nowire){ note='Only if an electrical/wiring fault is suspected'; dim=true; }
    if((k==='TSM'||k==='FIM')&&nofault){ note='Fault isolation is system-based — use the system chapter for the symptom'; dim=true; }
    if(k==='MEL') note='Check the operator MEL item for ATA '+where+' before dispatch';
    return `<div class="mrow ${dim?'dim':''}"><b>${esc(key)}</b><div><div>${esc(name)}</div><div class="muted small">${esc(note)}</div></div></div>`;
  }).join('')}</div>${t&&type!=='all'?'':'<p class="muted small">Choose an aircraft type for its exact manual set.</p>'}`;
}
function openAta(code){
  const it=itemByCode(code)||IDX.find(i=>i.code===code); if(!it) return; const c=chOf(it.ch);
  const refs=teamForAta(it.code,curType);
  const d=ensureDialog('manAtaDlg',`<div class="dlg" id="manAtaBody"><div class="dlg-head"><span class="mono">ATA ${esc(it.code)}</span><h3>${esc(it.en)}</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <p class="muted small">${esc(it.bg)}${it.kind==='sec'&&c?` · Chapter ${esc(c[0])} ${esc(c[1])}`:''}</p>
    <div class="seg seg-sm" id="maTypes" role="group">${['all',...D.TYPES.map(t=>t.k)].map(k=>`<button type="button" data-type="${k}" class="${k===curType?'active':''}">${k==='all'?'All types':esc(typeShort(k))}</button>`).join('')}</div>
    <div class="filter-label" style="margin:12px 0 6px">Where to look</div>${manualsTable(it.code,curType)}
    <div class="filter-label" style="margin:12px 0 6px">Team references for this ATA <span class="muted">(${refs.length})</span></div>
    <div class="man-list">${refs.map(r=>refRow(r)).join('')||'<div class="empty small">No team reference yet for this ATA.</div>'}</div>
    <div class="dlg-foot"><button type="button" class="btn ghost" id="maPrint">🖨 Print / PDF</button><span class="spacer"></span>${T.member?'<button type="button" class="btn primary" id="maAdd">＋ Add reference</button>':''}<button type="button" class="btn ghost" data-close>Close</button></div></div>`,'man-dlg');
  d.onclick=ev=>{ if(ev.target===d) d.close(); const b=ev.target.closest('button'); if(!b) return;
    if(b.dataset.type){ setType(b.dataset.type); openAta(code); renderManuals(); } else if(b.dataset.ref){ d.close(); openRef(b.dataset.ref); }
    else if(b.id==='maAdd'){ d.close(); openRefForm(null,{ata:it.code,type:curType==='all'?'':curType}); }
    else if(b.id==='maPrint') printSheet(`ATA ${it.code} · ${it.en}`,$('#manAtaBody').innerHTML.replace(/<button[\s\S]*?<\/button>/g,'')); };
  d.showModal();
}
const refText=r=>{ const d=r.data||{}; const l=ataLabel(d.ata);
  return [NOTICE+' ('+NOTICE_BG+')','Defect: '+d.desc,'Type: '+typeShort(d.type),d.ata?'ATA: '+d.ata+(l?' · '+(l.secTitle||l.chTitle):''):'',...REFKEYS.filter(([k])=>d.refs&&d.refs[k]).map(([k,n])=>n+': '+d.refs[k]),d.notes?'Notes: '+d.notes:'','Team reference by '+(r.author||'member')+' · '+dateOf(r.updated_at),NOTICE+' - verify in the current approved manual'].filter(Boolean).join('\n'); };
const phCache={};
async function photoUrl(path){
  if(phCache[path]) return phCache[path];
  const a=await SY().token(); const r=await fetch(SY().CLOUD.url+'/storage/v1/object/authenticated/gam-team/'+path,{headers:{apikey:SY().CLOUD.key,Authorization:'Bearer '+a.access_token}});
  if(!r.ok) throw new Error('photo '+r.status); return phCache[path]=URL.createObjectURL(await r.blob());
}
function openRef(id){
  const r=T.refs[id]; if(!r) return; const d0=r.data||{}, l=ataLabel(d0.ata), mine=r.user_id===T.uid;
  const loc=(phQ()[id]||[]);
  const dlg=ensureDialog('manRefDlg',`<div class="dlg" id="manRefBody"><div class="dlg-head"><span class="mono">${esc(r.id.slice(0,11))}</span><h3>Defect → references</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <div class="mr-detail-desc">${esc(d0.desc||'')}</div>
    <div class="mr-meta"><span class="badge cat-b">${esc(typeShort(d0.type))}</span>${d0.ata?`<span class="badge s-open mono">ATA ${esc(d0.ata)}</span>`:''}</div>
    ${l?`<p class="muted small">Chapter ${esc(l.code.slice(0,2))} · ${esc(l.chTitle)} / ${esc(l.chBg)}${l.secTitle?`<br>Section · ${esc(l.secTitle)} / ${esc(l.secBg)}`:''}</p>`:''}
    <div class="man-route">${REFKEYS.filter(([k])=>d0.refs&&d0.refs[k]).map(([k,n])=>`<div class="mrow"><b>${k==='TSM'?'TSM/FIM':k}</b><div class="mono">${esc(d0.refs[k])}</div></div>`).join('')||'<div class="empty small">No manual numbers recorded.</div>'}</div>
    ${d0.notes?`<div class="filter-label" style="margin:12px 0 6px">Team notes</div><div class="mr-notes">${esc(d0.notes)}</div>`:''}
    ${d0.kw?`<p class="muted small">Keywords: ${esc(d0.kw)}</p>`:''}
    <div class="mr-photos" id="mrPh">${(d0.photos||[]).map((p,i)=>`<img class="mr-img" data-p="${esc(p)}" alt="Team photo ${i+1}" width="120" height="120">`).join('')}${loc.map(p=>`<img class="mr-img" src="${p.d}" alt="Photo (waiting to upload)">`).join('')}</div>
    <p class="muted small">Team reference by ${esc(r.author||'member')} · ${dateOf(r.updated_at)}${T.pend.includes(id)?' · not yet shared':''}</p>
    <div class="dlg-foot"><button type="button" class="btn ghost" id="mrCopy">⧉ Copy</button><button type="button" class="btn ghost" id="mrPrint">🖨 Print / PDF</button><span class="spacer"></span>${mine?'<button type="button" class="btn secondary" id="mrEdit">Edit</button>':''}<button type="button" class="btn ghost" data-close>Close</button></div></div>`,'man-dlg');
  dlg.showModal();
  $('#mrCopy').onclick=()=>{ const t=refText(r); (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Copied (with the reference notice)'),()=>{ prompt('Copy:',t); }); };
  $('#mrPrint').onclick=()=>printSheet('Defect → references',$('#manRefBody').innerHTML.replace(/<button[\s\S]*?<\/button>/g,''));
  if($('#mrEdit')) $('#mrEdit').onclick=()=>{ dlg.close(); openRefForm(id); };
  dlg.querySelectorAll('img[data-p]').forEach(im=>photoUrl(im.dataset.p).then(u=>{ im.src=u; im.onclick=()=>window.open(u,'_blank'); },()=>{ im.alt='photo unavailable offline'; }));
}
function openRefForm(id,preset={}){
  if(!signedIn()){ toast('Sign in first (top right)'); $('#acctBtn').click(); return; }
  if(T.member!==true){ openJoin(); return; }
  const r=id&&T.refs[id], d0=(r&&r.data)||{};
  const typeSel=d0.type||preset.type||(curType!=='all'?curType:'');
  const newPh=[];
  const dlg=ensureDialog('manFormDlg',`<form class="dlg" id="manForm" method="dialog" autocomplete="off"><div class="dlg-head"><h3>${r?'Edit':'Add'} defect → references</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <p class="muted small">Store only <b>references</b> (numbers and short notes). Do not paste text from manuals.</p>
    <label>Defect / symptom<textarea id="mfDesc" rows="2" required maxlength="160" placeholder="e.g. Nose wheel steering shimmy on landing roll / Клатене на предното колело">${esc(d0.desc||preset.desc||'')}</textarea></label>
    <div class="row2"><label>Aircraft type<select id="mfType" required><option value="">— select —</option>${D.TYPES.map(t=>`<option value="${t.k}" ${t.k===typeSel?'selected':''}>${esc(t.n)}</option>`).join('')}</select></label>
    <label>ATA chapter-section-subject<input id="mfAta" class="mono" maxlength="14" placeholder="e.g. 32-50-00" value="${esc(d0.ata||preset.ata||'')}"></label></div>
    <div class="muted small" id="mfAtaT"></div>
    <div class="mf-refs">${REFKEYS.map(([k,n])=>`<label>${esc(n)}<input data-k="${k}" maxlength="60" class="mono" value="${esc((d0.refs||{})[k]||'')}" placeholder="${k==='AMM'?'e.g. task number':k==='IPC'?'e.g. fig 12 item 5':k==='MEL'?'e.g. item number':''}"></label>`).join('')}</div>
    <label>Notes (what fixed it, tips — your own words)<textarea id="mfNotes" rows="3" maxlength="600">${esc(d0.notes||'')}</textarea></label>
    <label>Search keywords (BG / EN, comma separated)<input id="mfKw" maxlength="120" value="${esc(d0.kw||'')}" placeholder="e.g. shimmy, клатене, nose wheel"></label>
    <div class="field-block"><span class="filter-label">Photos (up to 4)</span><div class="mr-photos" id="mfPh">${(d0.photos||[]).map(()=>'<span class="mr-img ph-keep">📷</span>').join('')}</div>
      <div class="ph-btns"><label class="btn secondary ph-add">📷 Take photo<input type="file" accept="image/*" capture="environment" hidden id="mfCam"></label><label class="btn ghost ph-add">🖼 From gallery<input type="file" accept="image/*" multiple hidden id="mfGal"></label></div></div>
    <div class="mj-err small" id="mfErr" role="alert"></div>
    <div class="dlg-foot"><span class="spacer"></span><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary lg">Save to team</button></div></form>`,'man-dlg');
  const showAtaT=()=>{ const l=ataLabel($('#mfAta').value); $('#mfAtaT').textContent=l?`Chapter ${l.code.slice(0,2)} · ${l.chTitle}${l.secTitle?' · '+l.secTitle:''}`:($('#mfAta').value?'Unknown ATA chapter':''); };
  $('#mfAta').oninput=showAtaT; showAtaT();
  const addFiles=async files=>{
    for(const f of files){ if((d0.photos||[]).length+newPh.length>=4){ toast('Max 4 photos'); break; }
      try{ const im=await loadImage(f); const du=scaleTo(im,1024,.7); newPh.push(du); $('#mfPh').insertAdjacentHTML('beforeend',`<img class="mr-img" src="${du}" alt="New photo">`); }catch(e){ toast('Not an image'); } }
  };
  $('#mfCam').onchange=e=>{ addFiles([...e.target.files]); e.target.value=''; }; $('#mfGal').onchange=e=>{ addFiles([...e.target.files]); e.target.value=''; };
  dlg.showModal();
  $('#manForm').onsubmit=e=>{ e.preventDefault();
    const refs={}; dlg.querySelectorAll('[data-k]').forEach(i=>{ const v=i.value.trim(); if(v) refs[i.dataset.k]=v; });
    const ata=$('#mfAta').value.trim(), desc=$('#mfDesc').value.trim();
    if(!desc||!$('#mfType').value){ $('#mfErr').textContent='Defect and aircraft type are required.'; return; }
    if(!ata&&!Object.keys(refs).length){ $('#mfErr').textContent='Add an ATA number or at least one manual reference.'; return; }
    if(ata&&!parseAta(ata)){ $('#mfErr').textContent='ATA must start with the 2-digit chapter, e.g. 32 or 32-50.'; return; }
    const data=Object.assign({},d0,{v:1,desc,type:$('#mfType').value,ata,refs,notes:$('#mfNotes').value.trim(),kw:$('#mfKw').value.trim(),photos:(d0.photos||[])});
    const rid=r?r.id:'tr-'+uid();
    const rec=r?Object.assign(r,{data,updated_at:Date.now()}):{id:rid,user_id:T.uid,author:T.name||db.signer||(SY().user().email||'member').split('@')[0],data,updated_at:Date.now(),server_ts:null};
    delete rec._w; T.refs[rid]=rec; if(!T.pend.includes(rid)) T.pend.push(rid);
    if(newPh.length){ const q=phQ(); q[rid]=(q[rid]||[]).concat(newPh.map((d,i)=>({n:Date.now().toString(36)+i,d}))); savePhQ(q); }
    saveT(); dlg.close(); toast('Saved — sharing with the team'); renderManuals(); teamSync().then(()=>{ if(!T.err) toast('Shared with the team'); });
  };
}

/* ---------- print / PDF / share: always carries the red notice ---------- */
function printSheet(title,html){
  document.getElementById('printSheet')?.remove();
  const s=document.createElement('div'); s.id='printSheet';
  s.innerHTML=`${stamp('ref-print')}<h2>${esc(title)}</h2><div class="ps-body">${html}</div><div class="ref-print-foot">${NOTICE} · ${NOTICE_BG} · printed ${fmtDT(nowISO())}</div>`;
  document.body.appendChild(s); document.body.classList.add('printing');
  const done=()=>{ document.body.classList.remove('printing'); s.remove(); window.removeEventListener('afterprint',done); };
  window.addEventListener('afterprint',done); setTimeout(()=>{ try{ window.print(); }catch(e){} setTimeout(done,1500); },50);
}

/* ---------- suggestions while typing a defect ---------- */
function sugData(text,type,ata){
  const t=text.trim(); const teamHits=searchTeam(t,type,'or',3,ata).filter(r=>{ if(!t) return !!ata; return true; });
  let ataHits=t?searchAta(t,type,'and',3):[]; if(t&&!ataHits.length) ataHits=searchAta(t,type,'or',3);
  const p=parseAta(ata); if(p&&!t){ const it=itemByCode(p.sec||'')||itemByCode(p.ch); if(it) ataHits=[it]; }
  return {team:teamHits.filter(r=>t||ata),ata:ataHits};
}
function sugRender(box){
  const x=box._ctx; if(!x) return; const {text,type,ata}=x.get(); const s=sugData(text,type,ata);
  const lk=x.linked||[];
  const chips=lk.length?`<div class="sg-linked">Linked: ${lk.map(id=>{ const r=T.refs[id]; return `<span class="rchip">${esc(r?r.data.desc.slice(0,28):id)} <button type="button" data-unlink="${esc(id)}" aria-label="Unlink">×</button></span>`; }).join('')}</div>`:'';
  if(!s.team.length&&!s.ata.length&&!lk.length){ box.classList.add('hidden'); box.innerHTML=''; return; }
  box.classList.remove('hidden');
  box.innerHTML=`<div class="sg-head"><b>Suggested references</b>${tag()}</div>${chips}
    ${s.team.map(r=>{ const d=r.data||{}; const on=lk.includes(r.id);
      return `<div class="sg-row"><div class="sg-t"><b>${esc(d.desc)}</b><div class="mr-meta"><span class="badge cat-b">${esc(typeShort(d.type))}</span>${d.ata?`<span class="badge s-open mono">ATA ${esc(d.ata)}</span>`:''}</div><div class="mr-chips">${refChips(d)}</div></div>
      <div class="sg-act"><button type="button" class="btn secondary" data-sg="${x.mode==='insert'?'ins':'link'}" data-id="${esc(r.id)}">${x.mode==='insert'?'Insert refs':on?'Linked ✓':'Link'}</button><button type="button" class="btn ghost" data-sg="view" data-id="${esc(r.id)}">View</button></div></div>`; }).join('')}
    ${s.ata.map(it=>`<div class="sg-row ata"><div class="sg-t"><b>ATA ${esc(it.code)} · ${esc(it.en)}</b><div class="muted small">${esc(it.bg)}</div></div><div class="sg-act">${x.useAta?`<button type="button" class="btn secondary" data-sg="ata" data-code="${esc(it.code)}">Use ATA</button>`:''}<button type="button" class="btn ghost" data-sg="where" data-code="${esc(it.code)}">Where to look</button></div></div>`).join('')}`;
}
function sugMount(box,ctx){
  box._ctx=ctx;
  if(!box._bound){ box._bound=true;
    box.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; const x=box._ctx; e.preventDefault();
      if(b.dataset.unlink){ x.linked.splice(x.linked.indexOf(b.dataset.unlink),1); sugRender(box); return; }
      const id=b.dataset.id, code=b.dataset.code;
      if(b.dataset.sg==='link'){ const i=x.linked.indexOf(id); if(i<0){ x.linked.push(id); const r=T.refs[id]; if(r&&r.data.ata&&x.useAta&&!x.hasAta()) x.useAta(r.data.ata); } else x.linked.splice(i,1); sugRender(box); }
      else if(b.dataset.sg==='ins'){ const r=T.refs[id]; if(r) x.insert(refSummary(r)); }
      else if(b.dataset.sg==='view'){ openRef(id); }
      else if(b.dataset.sg==='ata'){ x.useAta(code); sugRender(box); }
      else if(b.dataset.sg==='where'){ openAta(code); }
    });
  }
  sugRender(box);
}
const refSummary=r=>{ const d=r.data||{}; return 'Refs: '+[d.ata?'ATA '+d.ata:'',...REFKEYS.filter(([k])=>d.refs&&d.refs[k]).map(([k])=>(k==='TSM'?'TSM/FIM':k)+' '+d.refs[k])].filter(Boolean).join('; ')+'.'; };
const sugBox=(id,after)=>{ let b=document.getElementById(id); if(!b){ b=document.createElement('div'); b.id=id; b.className='man-sug hidden'; after.insertAdjacentElement('afterend',b); } return b; };
function typeForReg(reg){ const a=acByReg(reg); return typeOfAc(a)||(curType!=='all'?curType:'all'); }

/* aircraft defect editor */
const cardLinks=[]; 
{ const _oe=openEditor; openEditor=function(c){
  _oe(c);
  const m=activeMod(); const box=sugBox('manSugCard',$('#cDesc').closest('label'));
  cardLinks.length=0; if(c&&Array.isArray(c.manRefs)) cardLinks.push(...c.manRefs);
  if(m.extras!=='av'){ box.classList.add('hidden'); box.innerHTML=''; box._ctx=null; return; }
  const ctx={mode:'link',linked:cardLinks,get:()=>({text:$('#cTitle').value+' '+$('#cDesc').value,type:typeForReg($('#cReg').value),ata:$('#cAta').value}),
    hasAta:()=>!!$('#cAta').value.trim(),useAta:code=>{ $('#cAta').value=code; }};
  sugMount(box,ctx);
  if(!box._inp){ box._inp=true; ['#cTitle','#cDesc','#cAta','#cReg'].forEach(s=>$(s).addEventListener('input',()=>{ if(box._ctx) sugRender(box); })); }
}; }
{ const _sv=saveEditor; saveEditor=function(e){
  const was=editing; _sv(e);
  if($('#cardDlg').open) return; /* validation stopped the save */
  const c=was||getCard(ui.selectedId); if(!c||modOfCard(c.id)!=='av') return;
  const nw=cardLinks.slice(); const old=c.manRefs||[];
  if(nw.join()!==old.join()){ c.manRefs=nw; if(nw.length||old.length){ logCard(c,'Manual references',nw.length?nw.map(id=>{ const r=T.refs[id]; return r?r.data.desc.slice(0,50):id; }).join(' | '):'Cleared'); } save(); render(); }
}; }
/* maintenance action dialog */
{ const _ma=openMaintAction; openMaintAction=function(ac){
  _ma(ac); const txt=$('#maText'); if(!txt) return; const box=sugBox('manSugMa',txt.closest('label'));
  sugMount(box,{mode:'insert',linked:[],get:()=>({text:txt.value,type:typeOfAc(ac)||(curType!=='all'?curType:'all'),ata:''}),
    insert:s=>{ txt.value=(txt.value.trim()?txt.value.trim()+' ':'')+s; txt.dispatchEvent(new Event('input')); }});
  txt.addEventListener('input',()=>sugRender(box));
}; }
/* quick note on Aviation home */
const qn={linked:[],ata:''};
function bindQuickNote(){
  const t=$('#avNText'); if(!t) return; const box=sugBox('manSugQn',t.closest('label'));
  if(t._man) return; t._man=1;
  sugMount(box,{mode:'link',linked:qn.linked,get:()=>({text:t.value,type:typeForReg($('#avNAc').value),ata:qn.ata}),hasAta:()=>!!qn.ata,useAta:c=>{ qn.ata=c; }});
  t.addEventListener('input',()=>sugRender(box)); $('#avNAc').addEventListener('change',()=>sugRender(box));
}
{ const _n=XACT['av-note']; XACT['av-note']=function(b){
  const before=db.avCards.length, lk=qn.linked.slice(), ata=qn.ata; _n(b);
  if(db.avCards.length>before){ const c=db.avCards[db.avCards.length-1]; if(lk.length) c.manRefs=lk; if(ata) c.ata=ata; if(lk.length||ata){ logCard(c,'Manual references',[ata?'ATA '+ata:'',lk.length?lk.length+' linked':''].filter(Boolean).join(' · ')); save(); render(); } qn.linked.length=0; qn.ata=''; }
}; }

/* card detail: red stamp on every card + manual references block */
{ const _rd=renderDetail; renderDetail=function(){
  _rd(); const c=getCard(ui.selectedId); const det=$('#cardDetail'); if(!det||!c) return;
  const body=det.querySelector('.dc-body')||det; if(!body.querySelector('.ref-stamp')) body.insertAdjacentHTML('afterbegin',stamp('in-card'));
  if(modOfCard(c.id)!=='av') return;
  const l=ataLabel(c.ata||''); const lk=(c.manRefs||[]).map(id=>T.refs[id]).filter(Boolean);
  if(!l&&!lk.length&&!c.manRefs) { /* still offer a search */ }
  const ac=acByReg(c.acReg); const ty=typeOfAc(ac)||'all';
  body.insertAdjacentHTML('beforeend',`<div class="photo-block man-block"><div class="filter-label">Manual references ${tag()}</div>
    ${l?`<p><span class="badge s-open mono">ATA ${esc(c.ata)}</span> ${esc(l.secTitle||l.chTitle)} <span class="muted small">/ ${esc(l.secBg||l.chBg)}</span></p>`:'<p class="muted small">No ATA set on this card.</p>'}
    ${lk.length?`<div class="man-list">${lk.map(r=>refRow(r)).join('')}</div>`:''}
    <div class="btn-row"><button type="button" class="btn secondary" id="dcFindRef">🔎 Find references</button>${l?'<button type="button" class="btn ghost" id="dcWhere">Where to look</button>':''}</div></div>`);
  $('#dcFindRef').onclick=()=>{ setType(ty); manQ=(c.title+' '+(c.ata||'')).trim(); showTab('manuals'); };
  if($('#dcWhere')) $('#dcWhere').onclick=()=>{ setType(ty); const p=parseAta(c.ata); openAta((p.sec&&itemByCode(p.sec)?p.sec:p.ch)); };
  body.querySelectorAll('.man-ref').forEach(b=>b.onclick=()=>openRef(b.dataset.ref));
}; }
/* card list rows carry the notice too */
function stampRows(){ $$('#cardList .wrow').forEach(r=>{ if(r.querySelector('.ref-tag')) return; const m=r.querySelector('.wmain')||r; m.insertAdjacentHTML('beforeend',tag()); }); }

/* every dialog gets the red notice */
{ const _sm=HTMLDialogElement.prototype.showModal; HTMLDialogElement.prototype.showModal=function(){ if(!this.querySelector(':scope > .ref-stamp')) this.insertAdjacentHTML('afterbegin',stamp('in-dlg')); return _sm.apply(this,arguments); }; }

/* ---------- tab wiring ---------- */
ICONS.man='<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><circle cx="12" cy="10" r="3"/><path d="M14.200 12.200l2.300 2.300"/>';
TABS.push('manuals');
{ const _r=render; render=function(){
  const v=$('.view.active')?.id;
  if(v==='tab-manuals'){ applyView(); renderManuals(); renderContinue(); renderActionBar(); if(typeof renderTtBar==='function') renderTtBar(); return; }
  _r(); stampRows(); bindQuickNote();
}; }
{ const _ab=renderActionBar; renderActionBar=function(){
  _ab(); if($('.view.active')?.id!=='tab-manuals') return;
  $('#actionBar').innerHTML=abtn('home','Home','⌂')+abtn('man-add','Add ref','＋','primary')+abtn('today','Today','▣');
  $$('#actionBar [data-act]').forEach(b=>b.onclick=()=>{ const a=b.dataset.act; if(a==='man-add') openRefForm(null); else barAction(a); });
}; }
{ const _st=showTab; showTab=function(n){ _st(n); if(n==='manuals'){ if(signedIn()) teamSync(); const q=$('#manQ'); if(q&&q.value!==manQ) q.value=manQ; } }; }
document.addEventListener('DOMContentLoaded',()=>{
  const b=$('#heroManuals'); if(b) b.onclick=()=>{ manQ=''; showTab('manuals'); };
});
window.GAMManuals={render:()=>renderManuals(),setQ:q=>{manQ=q;},searchAta,searchTeam,typeOfAc,teamSync,state:T,parseAta};
})();
