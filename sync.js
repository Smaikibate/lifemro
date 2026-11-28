'use strict';
/* Cloud sync + sign-in (Supabase via plain fetch; public URL + publishable key only).
   Offline-first: localStorage (lifemro.v1) + IndexedDB photos stay the working copy.
   Every record (cards, shopping, vehicles, aircraft, sessions, parts, tech log, photos, settings "core")
   is tracked by content hash; changed records are queued and pushed; last-write-wins by updated_at; tombstones for deletes. */
(()=>{
const CLOUD={url:'https://xmtlwfdflibrbqduiqko.supabase.co',key:'sb_publishable_u7Wavj0QrLF6gvDphxgNqQ_ha2jgGse'};
const COLL=['cards','avCards','hnCards','flCards','fnCards','vwCards','shopping','vehicles','aircraft','avSessions','avParts','techLog','ttEntries'];
const LOCAL_ONLY=new Set(['currentId','currentMod']);
const AUTH_KEY='gam.auth.v1', META_KEY='gam.sync.v1', BUCKET='gam-files';
const S={state:'off',err:'',busy:null,timer:null,deb:null,trackT:null};
const jget=(k,d)=>{ try{ const v=JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch(e){ return d; } };
const authGet=()=>jget(AUTH_KEY,null), authSet=a=>{ if(a) localStorage.setItem(AUTH_KEY,JSON.stringify(a)); else localStorage.removeItem(AUTH_KEY); };
const freshMeta=()=>({hash:{},rev:{},tomb:{},dirty:{},sig:{},files:{},user:null,since:null,lastOk:0,first:false});
const meta=()=>Object.assign(freshMeta(),jget(META_KEY,{}));
const saveMeta=m=>{ try{ localStorage.setItem(META_KEY,JSON.stringify(m)); }catch(e){} };
const hashStr=s=>{ let h=5381,i=s.length; while(i) h=(h*33)^s.charCodeAt(--i); return (h>>>0).toString(36)+s.length; };
const recTime=x=>Date.parse(x&&(x.updated||x.created||x.at||x.start||x.signoff&&x.signoff.at)||'')||0;
const cfetch=(path,opt={},auth)=>{
  const h=Object.assign({apikey:CLOUD.key},opt.headers||{}); h.Authorization='Bearer '+(auth?auth.access_token:CLOUD.key);
  return fetch(CLOUD.url+path,Object.assign({},opt,{headers:h})).then(async r=>{
    if(!r.ok){ const t=await r.text(); let msg=t; try{ const j=JSON.parse(t); msg=j.msg||j.error_description||j.message||j.error||t; }catch(_){} const e=new Error(msg||('HTTP '+r.status)); e.status=r.status; throw e; }
    const ct=r.headers.get('content-type')||''; return ct.includes('json')?r.json():r.text();
  });
};
const sessionFrom=d=>({access_token:d.access_token,refresh_token:d.refresh_token,expires_at:Date.now()+((d.expires_in||3600)-60)*1000,user:d.user?{id:d.user.id,email:d.user.email}:null});
async function authValid(){
  const a=authGet(); if(!a) throw new Error('nologin');
  if(a.expires_at>Date.now()&&a.user) return a;
  try{
    const d=await cfetch('/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refresh_token:a.refresh_token})});
    const s=sessionFrom(d); if(!s.user) s.user=a.user; authSet(s); return s;
  }catch(e){ if(e.status===400||e.status===401){ authSet(null); setStatus('off','Session expired — sign in again'); } throw e; }
}
const redirectUrl=()=>location.protocol.startsWith('http')?location.origin+location.pathname:'https://smaikibate.github.io/lifemro/';
const niceErr=e=>{ const m=String(e.message||e); if(/invalid login/i.test(m)) return 'Wrong email or password.'; if(/email not confirmed/i.test(m)) return 'Please confirm your email first (check your inbox), then sign in.'; if(/already registered|already been registered/i.test(m)) return 'This email already has an account — use Sign in.'; if(e.status===429||/rate limit|too many/i.test(m)) return 'Too many emails/attempts right now — wait a few minutes and try again.'; if(/password/i.test(m)&&/6|short|weak/i.test(m)) return 'Password must be at least 6 characters.'; if(e instanceof TypeError) return 'No internet connection.'; return m; };
async function signIn(email,password){ const d=await cfetch('/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})}); authSet(sessionFrom(d)); start(true); }
async function signUp(email,password){
  const d=await cfetch('/auth/v1/signup?redirect_to='+encodeURIComponent(redirectUrl()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
  if(d&&d.access_token){ authSet(sessionFrom(d)); start(true); return 'signed-in'; }
  return 'confirm';
}
async function magicLink(email){ await cfetch('/auth/v1/otp?redirect_to='+encodeURIComponent(redirectUrl()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,create_user:true})}); }
async function logout(){ const a=authGet(); if(a) cfetch('/auth/v1/logout',{method:'POST'},a).catch(()=>{}); authSet(null); clearInterval(S.timer); setStatus('off'); }
/* magic-link return: capture token before the app rewrites the hash */
(function fromHash(){
  const h=location.hash||''; if(!h.includes('access_token=')&&!h.includes('error_description=')) return;
  const p={}; h.slice(1).split('&').forEach(kv=>{ const i=kv.indexOf('='); if(i>0) p[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1).replace(/\+/g,' ')); });
  try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
  if(p.error_description){ S.err=p.error_description; return; }
  const s=sessionFrom({access_token:p.access_token,refresh_token:p.refresh_token,expires_in:+p.expires_in||3600}); authSet(s);
  cfetch('/auth/v1/user',{},s).then(u=>{ s.user={id:u.id,email:u.email}; authSet(s); start(true); },e=>{ S.err=String(e.message); });
})();

/* ---------- status chip ---------- */
const LABEL={off:'Sign in',sync:'Syncing…',ok:'Synced',offline:'Offline',err:'Sync error'};
function setStatus(st,err){
  S.state=st; if(err!=null) S.err=err;
  const b=document.getElementById('acctBtn'); if(!b) return;
  b.classList.add('ready'); const t=document.getElementById('acctTxt'), d=document.getElementById('acctDot');
  if(t) t.textContent=LABEL[st]; if(d) d.className='acct-dot '+(st==='ok'?'ok':st==='sync'?'sync':st==='err'?'err':'off');
  b.title=(authGet()?.user?.email||'Not signed in')+(S.err?' — '+S.err:''); b.dataset.state=st;
  const line=document.getElementById('acctStatus'); if(line) line.textContent=statusText();
}
function statusText(){ const m=meta(); return {off:'Not signed in',sync:'Syncing…',ok:'Synced'+(m.lastOk?' · '+new Date(m.lastOk).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):''),offline:'Offline — changes are queued and will sync when you are back online',err:'Error: '+S.err}[S.state]; }

/* ---------- records ---------- */
function records(){
  const o={}; for(const c of COLL) for(const x of db[c]||[]) if(x&&x.id!=null) o[c+'/'+x.id]=x;
  const core={}; for(const k in db) if(!COLL.includes(k)&&!LOCAL_ONLY.has(k)) core[k]=db[k]; o.core=core; return o;
}
async function photoMap(){ try{ const l=await photosAll(); const o={}; for(const p of l) o['photos/'+p.id]={id:p.id,ref:p.ref,created:p.created,thumb:p.thumb}; return {ok:true,map:o}; }catch(e){ return {ok:false,map:{}}; } }
async function track(){
  const m=meta(), r=records(), ph=await photoMap(), now=Date.now(); let ch=0;
  const all={...r,...ph.map};
  for(const p in all){
    const x=all[p], h=hashStr(JSON.stringify(x));
    if(m.hash[p]!==h){ const fresh=m.hash[p]===undefined; m.hash[p]=h; m.rev[p]=(fresh&&m.first)?recTime(x):now; delete m.tomb[p]; m.dirty[p]=1; ch++; }
  }
  for(const p in m.hash) if(!(p in all) && (ph.ok||!p.startsWith('photos/'))){ delete m.hash[p]; delete m.rev[p]; m.tomb[p]=now; m.dirty[p]=1; ch++; }
  if(ch) saveMeta(m); return {m,ph:ph.map,r};
}
const dataUrlToBlob=u=>{ const p=u.split(','),b=atob(p[1]),a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return new Blob([a],{type:(p[0].match(/:(.*?);/)||[,'image/jpeg'])[1]}); };
const blobToDataUrl=b=>new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(b); });
const objUrl=path=>CLOUD.url+'/storage/v1/object/'+BUCKET+'/'+path;
const upload=(a,path,blob)=>fetch(objUrl(path),{method:'POST',headers:{apikey:CLOUD.key,Authorization:'Bearer '+a.access_token,'x-upsert':'true','Content-Type':blob.type||'application/octet-stream'},body:blob}).then(r=>{ if(!r.ok) throw new Error('upload '+r.status); });
const download=(a,path)=>fetch(CLOUD.url+'/storage/v1/object/authenticated/'+BUCKET+'/'+path,{headers:{apikey:CLOUD.key,Authorization:'Bearer '+a.access_token}}).then(r=>{ if(!r.ok) throw new Error('download '+r.status); return r.blob(); });
const sigFields=d=>[d&&d.signature&&[d,'signature'], d&&d.signoff&&d.signoff.signature&&[d.signoff,'signature']].filter(Boolean);

async function prepPush(a,m,list){
  const out=[];
  for(const x of list){
    if(x.path.startsWith('photos/')){
      const id=x.path.slice(7), path=`${a.user.id}/photos/${id}.jpg`;
      if(x.deleted){ await fetch(objUrl(path),{method:'DELETE',headers:{apikey:CLOUD.key,Authorization:'Bearer '+a.access_token}}).catch(()=>{}); delete m.files[id]; out.push(x); continue; }
      const rec=await photoGet(id); if(!rec) continue;
      if(!m.files[id]){ await upload(a,path,dataUrlToBlob(rec.full)); m.files[id]=1; }
      out.push({path:x.path,updatedAt:x.updatedAt,deleted:false,data:{ref:rec.ref,created:rec.created,thumb:rec.thumb,img:'sb:'+path}}); continue;
    }
    if(x.deleted||!x.data){ out.push(x); continue; }
    const d=JSON.parse(JSON.stringify(x.data));
    for(const [o,k] of sigFields(d)){
      if(String(o[k]).startsWith('data:')){ const path=`${a.user.id}/sig/${x.path.replace(/[^a-zA-Z0-9_-]/g,'_')}-${hashStr(o[k])}.png`; if(!m.sig[path]){ await upload(a,path,dataUrlToBlob(o[k])); m.sig[path]=1; } o[k]='sb:'+path; m.sig['@'+x.path]=path; }
    }
    out.push({path:x.path,updatedAt:x.updatedAt,deleted:false,data:d});
  }
  return out;
}
async function prepPull(a,m,rows,local){
  for(const x of rows){
    if(x.deleted||!x.data) continue;
    if(x.path.startsWith('photos/')){
      const id=x.path.slice(7); let have=null; try{ have=await photoGet(id); }catch(e){}
      if(!have&&x.data.img){ try{ const blob=await download(a,x.data.img.slice(3)); const full=await blobToDataUrl(blob); await idbTx('readwrite',s=>s.put({id,ref:x.data.ref,created:x.data.created,thumb:x.data.thumb,full})); m.files[id]=1; }catch(e){ x.skip=true; } }
      continue;
    }
    for(const [o,k] of sigFields(x.data)){
      const v=String(o[k]); if(!v.startsWith('sb:')) continue; const path=v.slice(3);
      const loc=local[x.path]; const lo=loc&&sigFields(loc).find(([oo,kk])=>String(oo[kk]).startsWith('data:'));
      if(lo&&m.sig['@'+x.path]===path){ o[k]=lo[0][lo[1]]; continue; }
      try{ o[k]=await blobToDataUrl(await download(a,path)); m.sig['@'+x.path]=path; }catch(e){ o[k]=''; }
    }
  }
}
function applyCore(d){
  for(const k in d){ if(LOCAL_ONLY.has(k)) continue; const v=d[k];
    if(/NextNum$|^nextNum$/.test(k)) db[k]=Math.max(Number(db[k])||1,Number(v)||1);
    else if(k==='hnCustomCats') db[k]=[...new Set([...(db[k]||[]),...(v||[])])];
    else if(k==='seeded') db[k]={...(db[k]||{}),...(v||{})};
    else db[k]=v; }
}
async function applyRemote(m,rows,first){
  const local=records(); let n=0;
  for(const x of rows){
    if(x.skip) continue;
    const loc=Math.max(m.rev[x.path]||0,m.tomb[x.path]||0);
    if(x.updatedAt<=loc && !(m.first&&m.rev[x.path]===undefined&&!x.deleted&&!local[x.path])) continue;
    if(x.deleted){
      if(m.first&&(local[x.path]||x.path.startsWith('photos/')&&m.hash[x.path])) continue; /* first merge: never lose local data */
      if(x.path.startsWith('photos/')){ try{ await idbTx('readwrite',s=>s.delete(x.path.slice(7))); }catch(e){} }
      else { const i=x.path.indexOf('/'), c=x.path.slice(0,i), id=x.path.slice(i+1); if(db[c]) db[c]=db[c].filter(r=>String(r.id)!==id); }
      delete m.hash[x.path]; delete m.rev[x.path]; m.tomb[x.path]=x.updatedAt; delete m.dirty[x.path]; n++; continue;
    }
    if(x.path.startsWith('photos/')){ m.hash[x.path]=hashStr(JSON.stringify({id:x.path.slice(7),ref:x.data.ref,created:x.data.created,thumb:x.data.thumb})); m.rev[x.path]=x.updatedAt; delete m.tomb[x.path]; delete m.dirty[x.path]; n++; continue; }
    if(x.path==='core'){ applyCore(x.data); }
    else { const i=x.path.indexOf('/'), c=x.path.slice(0,i); if(!COLL.includes(c)) continue; db[c]=db[c]||[]; const idx=db[c].findIndex(r=>String(r.id)===String(x.data.id)); if(idx>=0) db[c][idx]=x.data; else db[c].push(x.data); }
    n++; m.rev[x.path]=x.updatedAt; delete m.tomb[x.path]; delete m.dirty[x.path];
  }
  if(n){
    ensureExt(db);
    for(const mm of Object.values(MODS)) db[mm.nextKey]=Math.max(db[mm.nextKey]||1,...(db[mm.cardsKey]||[]).map(c=>(c.num||0)+1),1);
    if(db.currentId&&!getCard(db.currentId)){ db.currentId=null; db.currentMod='av'; }
    const rr=records(); for(const x of rows){ if(rr[x.path]!==undefined&&!x.deleted) m.hash[x.path]=hashStr(JSON.stringify(rr[x.path])); }
    if(rr.core&&m.hash.core!==undefined){ const rc=rows.find(x=>x.path==='core'); if(rc&&hashStr(JSON.stringify(rr.core))!==hashStr(JSON.stringify(rc.data))){ m.dirty.core=1; m.rev.core=Math.max(m.rev.core||0,Date.now()); } }
    localStorage.setItem(KEY,JSON.stringify(db));
  }
  return n;
}
async function pull(a,since){
  let from=since||'1970-01-01T00:00:00Z', all=[], maxTs=from;
  for(;;){
    const rows=await cfetch(`/rest/v1/gam_records?select=key,data,updated_at,deleted,server_ts&server_ts=gt.${encodeURIComponent(from)}&order=server_ts.asc&limit=500`,{},a);
    all=all.concat(rows); if(rows.length) { from=rows[rows.length-1].server_ts; maxTs=from; } if(rows.length<500) break;
  }
  return {rows:all.map(r=>({path:r.key,data:r.data,updatedAt:Number(r.updated_at),deleted:r.deleted})),maxTs};
}
async function sync(){
  if(S.busy) return S.busy;
  if(!authGet()){ setStatus('off'); return; }
  if(!navigator.onLine){ setStatus('offline'); return; }
  setStatus('sync');
  S.busy=(async()=>{
    try{
      const a=await authValid(); let m=meta();
      if(m.user!==a.user.id){ m=freshMeta(); m.user=a.user.id; m.first=true; saveMeta(m); }
      const tr=await track(); m=tr.m;
      const res=await pull(a,m.first?null:m.since);
      await prepPull(a,m,res.rows,tr.r);
      const n=await applyRemote(m,res.rows,m.first);
      if(m.first){ const applied=new Set(res.rows.filter(r=>m.rev[r.path]===r.updatedAt&&!r.deleted).map(r=>r.path)); const r2=records(), ph=(await photoMap()).map; for(const p of Object.keys({...r2,...ph})){ if(m.rev[p]===undefined) m.rev[p]=0; if(!applied.has(p)) m.dirty[p]=1; } for(const t in m.tomb) m.dirty[t]=1; }
      saveMeta(m);
      const tr2=await track(); m=tr2.m;
      const r3=records(), ph3=tr2.ph, pend=[];
      for(const p in m.dirty){ if(p in r3) pend.push({path:p,data:r3[p],updatedAt:m.rev[p]||Date.now(),deleted:false}); else if(p in ph3) pend.push({path:p,data:null,updatedAt:m.rev[p]||Date.now(),deleted:false}); else pend.push({path:p,data:null,updatedAt:m.tomb[p]||Date.now(),deleted:true}); }
      for(let i=0;i<pend.length;i+=100){
        const ch=pend.slice(i,i+100), out=await prepPush(a,m,ch);
        if(out.length) await cfetch('/rest/v1/rpc/gam_push_records',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows:out.map(x=>({key:x.path,data:x.data,updated_at:x.updatedAt,deleted:x.deleted}))})},a);
        for(const x of ch) delete m.dirty[x.path];
        saveMeta(m);
      }
      m.since=new Date(Math.max(0,new Date(res.maxTs).getTime()-5000)).toISOString(); m.first=false; m.lastOk=Date.now(); saveMeta(m);
      S.err=''; setStatus('ok');
      if(n&&!document.querySelector('dialog[open]')){ render(); }
    }catch(e){
      if(e.message==='nologin') setStatus('off');
      else if(!navigator.onLine||e instanceof TypeError) setStatus('offline',String(e.message));
      else setStatus('err',String(e.message));
    }
  })().then(()=>{ S.busy=null; });
  return S.busy;
}
const soon=(ms=2500)=>{ clearTimeout(S.deb); S.deb=setTimeout(sync,ms); };
function start(fresh){
  if(fresh){ const m=meta(); const a=authGet(); if(a&&a.user&&m.user!==a.user.id){ const nm=freshMeta(); nm.user=a.user.id; nm.first=true; saveMeta(nm); } }
  clearInterval(S.timer); S.timer=setInterval(()=>{ if(!document.hidden) sync(); },60000);
  setStatus('sync'); sync();
}
{ const _save=save; save=function(){ _save(); if(authGet()){ clearTimeout(S.trackT); S.trackT=setTimeout(()=>track().catch(()=>{}),500); soon(); } }; }
window.onPhotosChanged=()=>{ if(authGet()){ clearTimeout(S.trackT); S.trackT=setTimeout(()=>track().catch(()=>{}),500); soon(); } };
window.addEventListener('online',()=>{ if(authGet()) sync(); else setStatus('off'); });
window.addEventListener('offline',()=>{ if(authGet()) setStatus('offline'); });
document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&authGet()) sync(); });
window.addEventListener('focus',()=>{ if(authGet()) sync(); });

/* ---------- account dialog ---------- */
function accountDialog(){
  const a=authGet(); const m=meta();
  const d=ensureDialog('acctDlg',a&&a.user?`<div class="dlg"><div class="dlg-head"><h3>Account</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
      <p><b>${esc(a.user.email||'')}</b></p><p class="muted" id="acctStatus">${esc(statusText())}</p>
      <p class="muted small">Your data stays on this device first (works offline) and syncs to your private cloud account. Only you can read your rows.</p>
      <div class="dlg-foot"><button type="button" class="btn danger ghost" id="acctOut">Sign out</button><span class="spacer"></span><button type="button" class="btn primary lg" id="acctSync">⟳ Sync now</button></div></div>`
    :`<form class="dlg" id="acctForm" autocomplete="on"><div class="dlg-head"><h3>Sign in to sync</h3><button type="button" class="x" data-close aria-label="Close">✕</button></div>
      <div class="seg big-seg" id="acctMode"><button type="button" class="active" data-m="in">Sign in</button><button type="button" data-m="up">Create account</button></div>
      <label>Email<input id="acEmail" type="email" required autocomplete="email" inputmode="email"></label>
      <label>Password<input id="acPass" type="password" minlength="6" autocomplete="current-password"></label>
      <div class="lk-status" id="acMsg" aria-live="polite"></div>
      <button type="submit" class="btn primary lg" id="acGo">Sign in</button>
      <button type="button" class="btn secondary" id="acMagic">✉ Email me a magic link instead</button>
      <p class="muted small">Existing data on this device is merged into your account (nothing is lost). New accounts get a confirmation email.</p></form>`,'acct-dlg');
  if(a&&a.user){
    $('#acctSync').onclick=()=>{ sync(); };
    $('#acctOut').onclick=async()=>{ if(!confirm('Sign out? Data stays on this device.')) return; await logout(); d.close(); toast('Signed out'); };
  } else {
    let mode='in'; const msg=(c,t)=>{ $('#acMsg').className='lk-status '+c; $('#acMsg').innerHTML=t; };
    $$('#acctMode button').forEach(b=>b.onclick=()=>{ mode=b.dataset.m; $$('#acctMode button').forEach(x=>x.classList.toggle('active',x===b)); $('#acGo').textContent=mode==='in'?'Sign in':'Create account'; $('#acPass').autocomplete=mode==='in'?'current-password':'new-password'; msg('',''); });
    $('#acctForm').onsubmit=async e=>{ e.preventDefault(); const em=$('#acEmail').value.trim(), pw=$('#acPass').value; if(!pw){ msg('err','Enter a password (or use the magic link).'); return; }
      $('#acGo').disabled=true; msg('loading','<span class="spin"></span> Working…');
      try{ if(mode==='in'){ await signIn(em,pw); d.close(); toast('Signed in — syncing'); } else { const r=await signUp(em,pw); if(r==='signed-in'){ d.close(); toast('Account created — syncing'); } else msg('ok','✔ Account created. Check your email to confirm, then sign in.'); } }
      catch(err){ msg('err',esc(niceErr(err))); } finally{ $('#acGo').disabled=false; } };
    $('#acMagic').onclick=async()=>{ const em=$('#acEmail').value.trim(); if(!/^\S+@\S+\.\S+$/.test(em)){ msg('err','Enter your email first.'); return; } msg('loading','<span class="spin"></span> Sending…'); try{ await magicLink(em); msg('ok','✔ Link sent to '+esc(em)+'. Open it on this device to sign in.'); }catch(err){ msg('err',esc(niceErr(err))); } };
  }
  if(!d.open) d.showModal();
}
document.getElementById('acctBtn').addEventListener('click',accountDialog);
window.GAMSync={sync,track,status:()=>S.state,meta,signIn,signUp,logout,CLOUD,token:()=>authValid(),user:()=>(authGet()||{}).user||null};
document.addEventListener('DOMContentLoaded',()=>{ setStatus(authGet()?'sync':'off'); if(authGet()) start(false); });
if(document.readyState!=='loading'){ setStatus(authGet()?'sync':'off'); if(authGet()) start(false); }
})();
