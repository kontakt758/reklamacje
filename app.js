"use strict";
const APP_VERSION="2026.12.05-bezp.9";
/* Publiczna konfiguracja z config.js (adres backendu i Client ID – z założenia jawne, bez sekretów). */
const CFG=Object.assign({apiUrl:"", googleClientId:"", orgName:""}, window.RK_CONFIG||{});
/* ---------- constants ---------- */
const FIELDS = [
  {k:"distributor", label:"Dystrybutor", def:"required"},
  {k:"supplierSku", label:"Nazwa z Subiekta (do raportu)", def:"on"},
  {k:"orderNo", label:"Nr zamówienia / dokumentu", def:"on"},
  {k:"deliveryNo", label:"Nr dostawy / WZ", def:"off"},
  {k:"invoiceNo", label:"Nr faktury", def:"off"},
  {k:"qty", label:"Ilość", def:"required"},
  {k:"defectType", label:"Rodzaj wady", def:"required"},
  {k:"description", label:"Opis wady", def:"on"},
  {k:"photos", label:"Zdjęcia wady", def:"required"},
  {k:"resolution", label:"Oczekiwany sposób rozpatrzenia", def:"on"},
  {k:"lot", label:"Partia / nr serii", def:"off"},
  {k:"location", label:"Lokalizacja w magazynie", def:"off"},
  {k:"notes", label:"Uwagi wewnętrzne", def:"off"}
];
const CTX_FIELDS = ["distributor","orderNo","deliveryNo","invoiceNo"];
const BATCH_STATUS = {draft:"Robocze", sent:"Wysłane", accepted:"Uznane", partial:"Uznane częściowo", rejected:"Odrzucone"};
const DEFAULT_SETTINGS = {
  fields: Object.fromEntries(FIELDS.map(f=>[f.k,f.def])),
  defectTypes:["Rozdarcie / dziura","Plama / zabrudzenie","Wada szycia","Uszkodzony zamek / guzik","Przebarwienie","Zły rozmiar / kolor","Brak elementu","Uszkodzone opakowanie","Inne"],
  resolutions:["Wymiana na nowy","Zwrot pieniędzy","Korekta faktury","Naprawa"],
  distributors:[],
  defaultDistributor:"",
  producerMap:{},
  photoMax:1600,
  minPhotos:1,
  exportFields:null,
  reportName:"subiekt",
  company:{name:"",contact:"",phone:"",email:""},
  base:{enabled:false, mode:"stock", from:"", to:"", confirm:true, warehouses:[]},
  jhk:{enabled:false, months:6}
};
// product tuple: [id, name, ean, sku, category, price, producer]
const P = {id:0,name:1,ean:2,sku:3,cat:4,price:5,prod:6};
const CHUNK = 700;

const ICONS = {
  scan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
  box:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/></svg>',
  doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',
  gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h3l2-3h6l2 3h3v13H4z"/><circle cx="12" cy="13" r="4"/></svg>',
  img:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="1"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
  kb:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 18l-6-6 6-6"/></svg>',
  dl:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>',
  mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="1"/><path d="M5 15H3V3h12v2"/></svg>'
};

/* ---------- helpers ---------- */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => Array.from(el.querySelectorAll(s));
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const now = () => new Date().toISOString();
const pad = n => String(n).padStart(2,"0");
const fmtDate = iso => { if(!iso) return ""; const d=new Date(iso); return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const clone = o => JSON.parse(JSON.stringify(o));
const fieldState = k => (st.settings.fields||{})[k] || "off";
const fOn = k => fieldState(k) !== "off";
const fLabel = k => (FIELDS.find(f=>f.k===k)||{}).label || k;
const normEan = s => String(s||"").replace(/\D/g,"").replace(/^0+/,"");
const sleep = ms => new Promise(r=>setTimeout(r,ms));

function toast(msg, err=false){
  $$(".toast").forEach(x=>x.remove());
  const t=document.createElement("div"); t.className="toast"+(err?" err":""); t.textContent=msg; t.setAttribute("role","status");
  document.body.appendChild(t); setTimeout(()=>t.remove(), err?4200:2400);
}
let busyEl=null;
function busy(msg){ if(!msg){ busyEl?.remove(); busyEl=null; return; } if(!busyEl){ busyEl=document.createElement("div"); busyEl.className="busy"; busyEl.innerHTML="<div></div>"; document.body.appendChild(busyEl);} busyEl.firstChild.textContent=msg; }
function modal(html){ const l=$("#layer"); l.innerHTML=`<div class="scrim" data-act="scrim"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`; const f=$(".modal input, .modal textarea, .modal select", l); if(f) setTimeout(()=>f.focus(),50); }
function closeModal(){ $("#layer").innerHTML=""; }
function confirmBox(text, okLabel="Potwierdź", danger=false){
  return new Promise(res=>{
    modal(`<h2>${esc(text)}</h2><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" id="cbNo">Anuluj</button><button class="btn ${danger?"danger":"primary"}" id="cbYes">${esc(okLabel)}</button></div>`);
    $("#cbNo").onclick=()=>{closeModal();res(false)}; $("#cbYes").onclick=()=>{closeModal();res(true)};
  });
}

/* ---------- bezpieczne przechowywanie na urządzeniu ----------
   Dane każdego pracownika są w osobnej bazie IndexedDB („rk-u-<id konta>”) i są szyfrowane AES-GCM
   kluczem, który serwer wydaje dopiero po zalogowaniu. Klucz jest trzymany wyłącznie w pamięci:
   po wylogowaniu, blokadzie lub zamknięciu aplikacji dane na kolektorze są nieczytelne,
   ale NIE są kasowane – niewysłane zmiany wyślą się po ponownym zalogowaniu tej samej osoby. */
const enc8=new TextEncoder(), dec8=new TextDecoder();
function b64ToBytes(s){ const bin=atob(s); const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u; }
function openDb(name, upgrade){ return new Promise((res,rej)=>{ const r=upgrade?indexedDB.open(name,1):indexedDB.open(name); r.onupgradeneeded=()=>{ if(upgrade) upgrade(r.result); }; r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); r.onblocked=()=>rej(new Error("Baza jest zablokowana przez inne okno aplikacji")); }); }
function idbReq(db, store, mode, fn){ return new Promise((res,rej)=>{ const t=db.transaction(store,mode); const req=fn(t.objectStore(store)); t.oncomplete=()=>res(req?req.result:undefined); t.onerror=()=>rej(t.error); t.onabort=()=>rej(t.error); }); }
const userDbUpgrade=db=>{ if(!db.objectStoreNames.contains("docs")) db.createObjectStore("docs"); if(!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs"); };
async function importDek(b64){ return crypto.subtle.importKey("raw", b64ToBytes(b64), {name:"AES-GCM"}, false, ["encrypt","decrypt"]); }
async function aesEnc(key, bytes, aad){ const iv=crypto.getRandomValues(new Uint8Array(12)); const ct=await crypto.subtle.encrypt({name:"AES-GCM", iv, additionalData:enc8.encode(aad)}, key, bytes); return {v:1, iv, ct}; }
async function aesDec(key, rec, aad){ return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM", iv:rec.iv, additionalData:enc8.encode(aad)}, key, rec.ct)); }
/** Odczyt/zapis w zaszyfrowanej bazie dowolnego konta (używane też przy przejmowaniu danych przez administratora). */
function cryptDb(db, key){
  return {
    async get(p){ const rec=await idbReq(db,"docs","readonly",s=>s.get(p)); return rec?JSON.parse(dec8.decode(await aesDec(key, rec, "doc:"+p))):null; },
    async set(p,d){ const rec=await aesEnc(key, enc8.encode(JSON.stringify(d)), "doc:"+p); await idbReq(db,"docs","readwrite",s=>s.put(rec,p)); },
    async getBlob(id){ const rec=await idbReq(db,"blobs","readonly",s=>s.get(id)); return rec?new Blob([await aesDec(key, rec, "blob:"+id)],{type:rec.type||"image/jpeg"}):null; }
  };
}

const Local = {
  idb:null, key:null, uid:null, listeners:{}, timers:{},
  async openUser(uid, key){ this.idb=await openDb("rk-u-"+uid, userDbUpgrade); this.key=key; this.uid=uid; },
  ready(){ if(!this.idb||!this.key) throw new Error("Aplikacja jest zablokowana. Zaloguj się ponownie."); },
  async get(p){ this.ready(); return cryptDb(this.idb,this.key).get(p); },
  async set(p,d){ this.ready(); await cryptDb(this.idb,this.key).set(p,d); this.notify(p); },
  async del(p){ this.ready(); await idbReq(this.idb,"docs","readwrite",s=>s.delete(p)); this.notify(p); },
  async list(c){
    this.ready(); const pre=c+"/", range=IDBKeyRange.bound(pre, pre+"￿");
    const [keys,vals]=await Promise.all([idbReq(this.idb,"docs","readonly",s=>s.getAllKeys(range)), idbReq(this.idb,"docs","readonly",s=>s.getAll(range))]);
    const out=[];
    for(let i=0;i<keys.length;i++){ const k=keys[i]; if(k.slice(pre.length).includes("/")) continue;
      try{ out.push({...JSON.parse(dec8.decode(await aesDec(this.key, vals[i], "doc:"+k))), id:k.slice(pre.length)}); }catch(e){ console.warn("Nie można odszyfrować", k); } }
    return out;
  },
  watch(c, cb){ (this.listeners[c] ||= []).push(cb); this.list(c).then(cb); },
  notify(p){ const c=p.split("/")[0]; if(!this.listeners[c]) return; clearTimeout(this.timers[c]); this.timers[c]=setTimeout(()=>{ if(!this.key) return; this.list(c).then(l=>(this.listeners[c]||[]).forEach(cb=>cb(l))).catch(()=>{}); }, 60); },
  async putBlob(id, b){ this.ready(); const rec=await aesEnc(this.key, new Uint8Array(await b.arrayBuffer()), "blob:"+id); rec.type=b.type||"image/jpeg"; await idbReq(this.idb,"blobs","readwrite",s=>s.put(rec,id)); },
  async getBlob(id){ this.ready(); return cryptDb(this.idb,this.key).getBlob(id); },
  async delBlob(id){ this.ready(); await idbReq(this.idb,"blobs","readwrite",s=>s.delete(id)); }
};

/** Rejestr urządzenia (bez danych firmowych): które konta mają tu niewysłane zmiany. */
const Device = {
  get(){ try{ return JSON.parse(localStorage.getItem("rk-device")||"null")||{}; }catch(e){ return {}; } },
  put(d){ try{ localStorage.setItem("rk-device", JSON.stringify(d)); }catch(e){} },
  id(){ const d=this.get(); if(!d.id){ d.id=uid(); this.put(d); } return d.id; },
  name(){ return /Android/i.test(navigator.userAgent)?"Android":/Windows/i.test(navigator.userAgent)?"Windows":"Przeglądarka"; },
  note(u, patch){ if(!u) return; const d=this.get(); d.users=d.users||{}; d.users[u]=Object.assign(d.users[u]||{}, patch); this.put(d); },
  withPending(exceptUid){ return Object.entries(this.get().users||{}).filter(([k,v])=>k!==exceptUid && v.pending>0).map(([k,v])=>Object.assign({uid:k},v)); }
};
/** Zapamiętane urządzenie: sesja aplikacji i klucz danych w przeglądarce. Klucz jest zapisany jako obiekt CryptoKey
    bez możliwości eksportu (nie da się go odczytać ani skopiować), token sesji jest zaszyfrowany tym kluczem.
    Usuwane przy wylogowaniu, wygaśnięciu, blokadzie i odebraniu dostępu. */
const Remember = {
  open(){ return openDb("rk-device-keys", db=>{ if(!db.objectStoreNames.contains("s")) db.createObjectStore("s"); }); },
  async save(o){ const db=await this.open(); try{ const tok=await aesEnc(o.key, enc8.encode(o.token), "session:"+o.uid); await idbReq(db,"s","readwrite",s=>s.put({uid:o.uid, exp:o.exp, user:o.user, policy:o.policy, key:o.key, tok},"current")); } finally{ db.close(); } },
  async load(){
    try{ const db=await this.open();
      try{ const r=await idbReq(db,"s","readonly",s=>s.get("current")); if(!r) return null;
        if(!(r.exp>Date.now()) || !(r.key instanceof CryptoKey)){ await idbReq(db,"s","readwrite",s=>s.delete("current")); return null; }
        return Object.assign({}, r, {token:dec8.decode(await aesDec(r.key, r.tok, "session:"+r.uid))}); }
      finally{ db.close(); } }catch(e){ return null; }
  },
  async clear(){ try{ const db=await this.open(); try{ await idbReq(db,"s","readwrite",s=>s.delete("current")); } finally{ db.close(); } }catch(e){} }
};
function maskEmail(e){ const [a,b]=String(e||"").split("@"); return (a||"").slice(0,2)+"***@"+(b||""); }

/* ---------- store: lokalnie (zaszyfrowane) + synchronizacja z serwerem ---------- */
const SYNCABLE = p => /^(items|batches)\/[^/]+$/.test(p) || /^links\/\d{8,14}$/.test(p) || p==="config/settings" || /^config\/supmap(-\d+)?$/.test(p);
async function blobToB64(b){ return await new Promise((res,rej)=>{ const fr=new FileReader(); fr.onload=()=>res(String(fr.result).split(",")[1]); fr.onerror=()=>rej(fr.error); fr.readAsDataURL(b); }); }
async function b64ToBlob(d){ return new Blob([b64ToBytes(d)],{type:"image/jpeg"}); }
const Store = {
  urlCache:new Map(), inflight:new Map(),
  async get(p){ return Local.get(p); },
  async set(p,d){ await Local.set(p,d); if(SYNCABLE(p)) await Sync.mark(p); },
  async del(p){ await Local.del(p); if(SYNCABLE(p)) await Sync.mark(p); },
  watch(c, cb){ return Local.watch(c, cb); },
  async putPhoto(blob){ const id=uid(); await Local.putBlob(id, blob); return {l:id}; },
  async photoBlob(ref){
    if(ref.l){ const b=await Local.getBlob(ref.l); if(b) return b; }
    if(ref.g){
      const c=await Local.getBlob("g:"+ref.g); if(c) return c;
      if(!Sync.on()) throw new Error("Zdjęcie jest na serwerze – potrzebne zalogowanie i internet");
      if(this.inflight.has(ref.g)) return this.inflight.get(ref.g);
      const pr=(async()=>{ const r=await Sync.call("getPhoto",{id:ref.g},120000); const b=await b64ToBlob(r.data); await Local.putBlob("g:"+ref.g,b); return b; })();
      this.inflight.set(ref.g, pr); try{ return await pr; } finally{ this.inflight.delete(ref.g); }
    }
    throw new Error("Brak zdjęcia");
  },
  async photoUrl(ref){
    if(!ref) return ""; const key=ref.l?"l:"+ref.l:"g:"+ref.g;
    if(this.urlCache.has(key)) return this.urlCache.get(key);
    try{ const b=await this.photoBlob(ref); const u=URL.createObjectURL(b); this.urlCache.set(key,u); return u; }catch(e){ return ""; }
  },
  async delPhoto(ref){
    try{ if(ref.l) await Local.delBlob(ref.l); if(ref.g){ await Local.delBlob("g:"+ref.g); await Sync.markPhotoDel(ref.g); } }catch(e){ console.warn(e); }
  }
};

const API_MSG={
  session:"Sesja wygasła. Zaloguj się ponownie.",
  no_access:"To konto nie ma dostępu do aplikacji. Poproś administratora o dodanie do listy pracowników.",
  auth:"Logowanie Google nie powiodło się. Spróbuj ponownie.",
  forbidden:"Ta operacja wymaga uprawnień administratora.",
  bad_op:"Serwer ma starszą wersję skryptu. Wdróż nową wersję backendu.",
  integration_missing:"Integracja nie jest jeszcze skonfigurowana na serwerze.",
  integration_error:"Błąd integracji zewnętrznej.",
  base_off:"Integracja z Base jest wyłączona.",
  not_found:"Nie znaleziono pliku na serwerze.",
  too_large:"Plik jest za duży.",
  limit:"Przekroczono dozwoloną ilość.",
  bad_request:"Nieprawidłowe dane żądania.",
  server:"Błąd serwera. Spróbuj ponownie później."
};
function apiErr(code, msg){ const e=new Error(msg||API_MSG[code]||("Błąd: "+code)); e.code=code; return e; }
const API_URL_RE=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

const Sync = {
  out:{paths:{},delPhotos:[],products:false,base:{}}, running:false, again:false, state:"off", lastOk:null, lastErr:"", timer:null, note:"", cursor:0, runP:null,
  async load(){
    const o=await Local.get("local/outbox"); this.out=Object.assign({paths:{},delPhotos:[],products:false,base:{}},o||{}); this.out.base=this.out.base||{};
    const c=await Local.get("local/cursor"); this.cursor=(c&&c.v)||0; this.state="idle";
  },
  on(){ return !!(Auth.session && API_URL_RE.test(CFG.apiUrl)); },
  pending(){ return Object.keys(this.out.paths).length + this.out.delPhotos.length + (this.out.products?1:0) + Object.values(this.out.base||{}).filter(t=>!t.failed).length; },
  async markBase(id, snap){ if(!baseOn()) return; this.out.base=this.out.base||{}; this.out.base[id]=snap||{id}; await this.saveOut(); this.schedule(); },
  async saveOut(){ await Local.set("local/outbox", this.out); Device.note(Local.uid,{pending:this.pending()}); },
  async mark(p){ this.out.paths[p]=uid(); await this.saveOut(); this.schedule(); },
  async markPhotoDel(id){ this.out.delPhotos.push(id); await this.saveOut(); this.schedule(); },
  async markProducts(){ this.out.products=true; await this.saveOut(); this.schedule(); },
  schedule(ms=1200){ if(!this.on()){ updateChip(); return; } clearTimeout(this.timer); this.timer=setTimeout(()=>this.run(), ms); updateChip(); },
  async call(op, payload={}, timeout=60000){
    if(!API_URL_RE.test(CFG.apiUrl)) throw apiErr("config","Brak poprawnego adresu serwera w config.js");
    const sess=Auth.session; if(op!=="login" && !sess) throw apiErr("session");
    const ctrl=new AbortController(); const t=setTimeout(()=>ctrl.abort(), timeout);
    const body=Object.assign({}, payload, {op}); if(op!=="login") body.session=sess.token;
    let r;
    try{ r=await fetch(CFG.apiUrl,{method:"POST", redirect:"follow", cache:"no-store", credentials:"omit", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(body), signal:ctrl.signal}); }
    catch(e){ throw apiErr("offline", e.name==="AbortError"?"Przekroczono czas oczekiwania na serwer":"Brak połączenia z serwerem"); }
    finally{ clearTimeout(t); }
    const txt=await r.text(); let j;
    try{ j=JSON.parse(txt); }catch(e){ throw apiErr("server","Serwer nie odpowiada poprawnie. Sprawdź adres /exec w config.js i wdrożenie skryptu."); }
    if(!j || !j.ok){
      const code=(j&&j.error)||"server";
      if(op!=="login" && (code==="session"||code==="no_access")) Auth.expired(code);
      throw apiErr(code, (j&&j.message)||API_MSG[code]);
    }
    return j;
  },
  async run(){
    if(!this.on()){ updateChip(); return; }
    if(this.running){ this.again=true; return this.runP; }
    if(navigator.onLine===false){ this.state="offline"; updateChip(); return; }
    this.running=true; this.state="busy"; updateChip();
    this.runP=(async()=>{
      try{ await this.push(); await this.pull(); this.state="idle"; this.lastOk=new Date(); this.lastErr=""; }
      catch(e){ console.warn(e); this.lastErr=e.message||String(e); this.state=e.code==="offline"?"offline":"error"; }
      this.running=false; this.note=""; updateChip();
      if(st.view==="settings" && !st.sub){ const el=$("#syncStatus"); if(el) el.innerHTML=syncStatusHtml(); }
      if(this.again && this.on()){ this.again=false; this.schedule(400); }
    })();
    return this.runP;
  },
  async idle(ms){ if(this.running && this.runP) await Promise.race([this.runP, sleep(ms)]); },
  async push(){
    while(this.out.delPhotos.length){ await this.call("delPhoto",{id:this.out.delPhotos[0]}); this.out.delPhotos.shift(); await this.saveOut(); }
    if(this.out.products && st.prodMeta){
      if(!Auth.isAdmin()){ this.out.products=false; await this.saveOut(); toast("Import bazy produktów wymaga administratora – nie wysłano.", true); }
      else { this.note="Wysyłanie bazy produktów…"; updateChip();
        await this.call("putProducts",{rows:st.products, fileName:st.prodMeta.fileName||"", importedAt:st.prodMeta.importedAt||""},240000);
        this.out.products=false; await this.saveOut(); }
    }
    let paths=Object.keys(this.out.paths);
    if(!Auth.isAdmin()){ const cfgP=paths.filter(p=>p.startsWith("config/")); if(cfgP.length){ cfgP.forEach(p=>delete this.out.paths[p]); await this.saveOut(); toast("Zmiany ustawień wymagają administratora – nie wysłano.", true); paths=Object.keys(this.out.paths); } }
    let batch=[], size=0;
    const flush=async()=>{ if(!batch.length) return; await this.call("push",{docs:batch.map(b=>b.doc)},120000); for(const b of batch){ if(this.out.paths[b.path]===b.tok) delete this.out.paths[b.path]; } await this.saveOut(); batch=[]; size=0; updateChip(); };
    for(const p of paths){
      const tok=this.out.paths[p]; let d=await Local.get(p);
      if(d && p.startsWith("items/")) d=await this.uploadPhotos(p,d);
      const doc=d?{path:p, data:d}:{path:p, deleted:true};
      const sz=JSON.stringify(doc).length; if(size+sz>1500000) await flush();
      batch.push({path:p, tok, doc}); size+=sz; if(batch.length>=25) await flush();
    }
    await flush();
    // Base po zapisaniu pozycji na serwerze – serwer sprawdza ilości na podstawie zapisanych danych
    if(baseOn()){ for(const t of Object.values(this.out.base||{})){ if(!t.failed) await baseReconcile(t); } }
    if(Object.keys(this.out.paths).length) this.again=true;
  },
  async uploadPhotos(p,d){
    const todo=(d.photos||[]).filter(r=>r.l && !r.g); if(!todo.length) return d;
    for(const r of todo){
      const b=await Local.getBlob(r.l); if(!b) continue;
      this.note="Wysyłanie zdjęć…"; updateChip();
      const n=(d.photos||[]).indexOf(r)+1;
      const res=await this.call("putPhoto",{name:`${safeName(d.ean||d.sku||"produkt")}_${d.id}_${n}.jpg`, data:await blobToB64(b)},180000);
      const cur=await Local.get(p); if(!cur) return null;
      const cr=(cur.photos||[]).find(x=>x.l===r.l); if(cr){ cr.g=res.id; await Local.set(p,cur); }
    }
    return await Local.get(p);
  },
  async pull(){
    const r=await this.call("pull",{since:this.cursor||0},120000);
    if(r.user && Auth.user && r.user.role!==Auth.user.role){ Auth.user.role=r.user.role; if(!st.sub) render(); }
    let prodMeta=null, settingsChanged=false, supChanged=false;
    for(const d of r.docs){
      if(d.path==="config/products"){ prodMeta=d.data; continue; }
      if(this.out.paths[d.path]) continue;
      if(d.deleted) await Local.del(d.path); else await Local.set(d.path, d.data);
      if(d.path==="config/settings") settingsChanged=true;
      if(d.path.startsWith("config/supmap")) supChanged=true;
    }
    if(prodMeta) await Local.set("config/products-remote", prodMeta);
    const pm=prodMeta||await Local.get("config/products-remote");
    if(pm && !this.out.products && (!st.prodMeta || st.prodMeta.importedAt!==pm.importedAt)){
      this.note="Pobieranie bazy produktów…"; updateChip();
      const pr=await this.call("getProducts",{},240000);
      await saveProducts(pr.rows||[], pm.fileName, pm.importedAt, true);
      if(!st.sub && (st.view==="scan"||st.view==="products")) render();
    }
    if(supChanged){ await loadSupMap(); if(!st.sub && (st.view==="settings"||st.view==="products")) render(); }
    if(settingsChanged){ await loadSettings(); if(!st.sub && st.view!=="settings") render(); }
    this.cursor=r.cursor; await Local.set("local/cursor",{v:r.cursor});
  }
};
function updateChip(){
  const m=$("#mode"); if(!m) return; const n=Auth.session?Sync.pending():0; let dot="", txt="";
  if(!Auth.session){ dot=""; txt="Niezalogowany"; }
  else if(Sync.state==="busy"){ dot="ok"; txt=Sync.note||"Synchronizacja…"; }
  else if(Sync.state==="offline"){ dot="warn"; txt=n?`Offline, oczekuje: ${n}`:"Offline"; }
  else if(Sync.state==="error"){ dot="warn"; txt="Błąd synchronizacji"; }
  else if(n){ dot="warn"; txt=`Do wysłania: ${n}`; }
  else { dot="ok"; txt=Sync.lastOk?`Zsynchronizowano ${pad(Sync.lastOk.getHours())}:${pad(Sync.lastOk.getMinutes())}`:"Połączono"; }
  m.innerHTML=`<span class="dot ${dot}"></span>${esc(txt)}`;
}

/* ---------- logowanie i blokada ---------- */
const Auth = {
  session:null, user:null, policy:{idleMinutes:30, sessionHours:12}, lastAct:Date.now(), timer:null, locking:false,
  isAdmin(){ return !!(this.user && this.user.role==="admin"); },
  async login(idToken){
    busy("Logowanie…");
    try{
      const rememberMe=!!($("#rememberMe")&&$("#rememberMe").checked);
      try{ localStorage.setItem("rk-remember", rememberMe?"1":"0"); }catch(e){}
      const r=await Sync.call("login",{idToken, remember:rememberMe, device:{id:Device.id(), name:Device.name()}}, 45000);
      const key=await importDek(r.dek);
      await Local.openUser(r.user.uid, key);
      try{ const kc=await Local.get("local/keycheck"); if(!kc) await Local.set("local/keycheck",{at:now()}); }
      catch(e){ Local.key=null; throw new Error("Dane tego konta na tym urządzeniu są zaszyfrowane innym kluczem. Nie zostały usunięte – skontaktuj się z administratorem."); }
      const remembered=!!(r.policy&&r.policy.remembered);
      this.session={token:r.token, exp:r.exp, remembered}; this.user=r.user; this.policy=Object.assign(this.policy, r.policy||{}); this.lastAct=Date.now();
      if(remembered) await Remember.save({uid:r.user.uid, token:r.token, exp:r.exp, user:r.user, policy:this.policy, key}); else await Remember.clear();
      Device.note(r.user.uid,{label:maskEmail(r.user.email), at:now()});
      try{ sessionStorage.removeItem("rk-msg"); }catch(e){}
      busy(); await startApp();
    }catch(e){ busy(); this.session=null; this.user=null; Local.key=null; loginMsg(e.message||String(e), true); }
  },
  startTimers(){
    const act=()=>{ this.lastAct=Date.now(); };
    ["pointerdown","keydown","touchstart","wheel"].forEach(ev=>document.addEventListener(ev, act, {passive:true, capture:true}));
    this.timer=setInterval(()=>this.check(), 15000);
    document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") this.check(); });
  },
  check(){
    if(!this.session || busyEl) return;
    if(!this.session.remembered && Date.now()-this.lastAct > this.policy.idleMinutes*60000) this.lock(`Aplikacja została zablokowana po ${this.policy.idleMinutes} min bezczynności.`, true);
    else if(Date.now() > this.session.exp) this.lock(API_MSG.session, true);
  },
  expired(code){ this.lock(API_MSG[code]||API_MSG.session, false); },
  async logout(){
    const n=Sync.pending();
    if(n && !await confirmBox(`Masz ${n} niewysłanych zmian. Zostaną na tym urządzeniu (zaszyfrowane) i wyślą się po Twoim ponownym zalogowaniu. Wylogować?`,"Wyloguj")) return;
    await this.lock("Wylogowano.", true);
  },
  /** Blokada = wylogowanie lokalne: klucz znika z pamięci, strona jest przeładowywana (czyści cały stan i podglądy zdjęć). */
  async lock(msg, serverLogout){
    if(this.locking) return; this.locking=true;
    try{ sessionStorage.setItem("rk-msg", msg||""); }catch(e){}
    clearInterval(this.timer);
    await Remember.clear();
    await Sync.idle(6000);
    const s=this.session; this.session=null; Local.key=null; st.items=[]; st.batches=[]; st.products=[];
    try{ $("#view").innerHTML=""; $("#layer").innerHTML=""; }catch(e){}
    if(serverLogout && s && API_URL_RE.test(CFG.apiUrl)){
      try{ await Promise.race([fetch(CFG.apiUrl,{method:"POST", cache:"no-store", credentials:"omit", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({op:"logout", session:s.token}), keepalive:true}), sleep(2500)]); }catch(e){}
    }
    try{ window.google && google.accounts && google.accounts.id.disableAutoSelect(); }catch(e){}
    try{ history.replaceState(null,"",location.pathname+"#scan"); }catch(e){}
    location.reload();
  }
};

/* ---------- dane ze starej wersji aplikacji (ta sama domena, baza bez szyfrowania) ---------- */
const Legacy = {
  NAME:"reklamacje-mag", info:null,
  async exists(){ try{ if(indexedDB.databases){ const l=await indexedDB.databases(); return l.some(d=>d.name===this.NAME); } }catch(e){} return false; },
  /** Przy starcie: usuwa stary wspólny klucz synchronizacji z urządzenia. Reklamacji NIE usuwa. */
  async scrub(){
    if(!await this.exists()) return;
    const db=await openDb(this.NAME);
    try{
      if(!db.objectStoreNames.contains("docs")) return;
      await idbReq(db,"docs","readwrite",s=>s.delete("local/sync"));
      const keys=await idbReq(db,"docs","readonly",s=>s.getAllKeys());
      const out=await idbReq(db,"docs","readonly",s=>s.get("local/outbox"));
      const mig=await idbReq(db,"docs","readonly",s=>s.get("local/migrated"));
      const pend=Object.keys((out&&out.paths)||{}).filter(p=>/^(items|batches)\/[^/]+$/.test(p));
      this.info={items:keys.filter(k=>/^items\/[^/]+$/.test(k)).length, pending:pend.length, migrated:mig||null};
    }finally{ db.close(); }
  },
  /** Administrator: przeniesienie NIEWYSŁANYCH pozycji i zgłoszeń ze starej wersji do nowego systemu. */
  async migrate(){
    if(!Auth.isAdmin()) throw new Error("Tylko administrator");
    const db=await openDb(this.NAME); let n=0, ph=0, skipped=0;
    try{
      const get=p=>idbReq(db,"docs","readonly",s=>s.get(p));
      const out=await get("local/outbox"); const paths=Object.keys((out&&out.paths)||{}).filter(p=>/^(items|batches)\/[^/]+$/.test(p));
      for(const p of paths){
        busy(`Przenoszenie ${n+1} z ${paths.length}…`);
        const d=await get(p); if(!d){ skipped++; continue; }
        delete d.id;
        if(p.startsWith("items/")){
          const cur=await Local.get(p); const photos=[];
          for(const r of (d.photos||[])){ if(r && r.l && !r.g){ const b=await idbReq(db,"blobs","readonly",s=>s.get(r.l)); if(b){ photos.push(await Store.putPhoto(b)); ph++; } } }
          d.photos=((cur&&cur.photos)||[]).concat(photos); delete d.base; d.migratedFrom="stara-wersja-urzadzenia"; d.updatedAt=now();
          await Store.set(p,d); upsertLocal(Object.assign({id:p.slice(6)},d));
        } else { await Store.set(p,d); }
        n++;
      }
      await idbReq(db,"docs","readwrite",s=>s.put({at:now(), by:Auth.user.email, count:n, photos:ph},"local/migrated"));
    }finally{ db.close(); busy(); }
    this.info&&(this.info.migrated={count:n});
    return {n, ph, skipped};
  },
  async remove(){ await new Promise((res,rej)=>{ const r=indexedDB.deleteDatabase(this.NAME); r.onsuccess=res; r.onerror=()=>rej(r.error); r.onblocked=res; }); this.info=null; }
};

/** Administrator: przejęcie niewysłanych danych innego konta z tego urządzenia (np. po odebraniu dostępu tej osobie). */
async function recoverOther(otherUid){
  if(!Auth.isAdmin()) return;
  const r=await Sync.call("recoverKey",{uid:otherUid});
  if(!await confirmBox(`Przejąć niewysłane dane konta ${maskEmail(r.owner)} z tego urządzenia i wysłać je jako ${Auth.user.email}?`,"Przejmij")) return;
  const key=await importDek(r.dek); const db=await openDb("rk-u-"+otherUid, userDbUpgrade); const other=cryptDb(db,key); let n=0, ph=0;
  try{
    const out=await other.get("local/outbox"); const paths=Object.keys((out&&out.paths)||{}).filter(p=>/^(items|batches)\/[^/]+$/.test(p));
    for(const p of paths){
      busy(`Przejmowanie ${n+1} z ${paths.length}…`);
      const d=await other.get(p); if(!d) continue; delete d.id;
      if(p.startsWith("items/")){
        const photos=[]; for(const ref of (d.photos||[])){ if(ref && ref.l && !ref.g){ const b=await other.getBlob(ref.l); if(b){ photos.push(await Store.putPhoto(b)); ph++; } } else if(ref && ref.g) photos.push({g:ref.g}); }
        d.photos=photos; d.recoveredFrom=maskEmail(r.owner); d.updatedAt=now();
        await Store.set(p,d); upsertLocal(Object.assign({id:p.slice(6)},d)); await Sync.markBase(p.slice(6));
      } else await Store.set(p,d);
      n++;
    }
    await other.set("local/outbox",{paths:{},delPhotos:[],products:false,base:{}});
    Device.note(otherUid,{pending:0, recoveredAt:now()});
  }finally{ db.close(); busy(); }
  toast(`Przejęto ${n} ${plural(n,"pozycję","pozycje","pozycji")} i ${ph} zdjęć. Wysyłam…`); Sync.schedule(200); render();
}

/* ---------- images ---------- */
function loadImg(blob){ return new Promise((res,rej)=>{ const u=URL.createObjectURL(blob); const i=new Image(); i.onload=()=>{res(i); setTimeout(()=>URL.revokeObjectURL(u),1000)}; i.onerror=()=>rej(new Error("Nie można odczytać zdjęcia")); i.src=u; }); }
async function compress(file, max, q=0.82){
  const img=await loadImg(file); let w=img.naturalWidth, h=img.naturalHeight; const s=Math.min(1, max/Math.max(w,h)); w=Math.round(w*s); h=Math.round(h*s);
  const c=document.createElement("canvas"); c.width=w; c.height=h; c.getContext("2d").drawImage(img,0,0,w,h);
  const b=await new Promise(r=>c.toBlob(r,"image/jpeg",q)); if(!b) throw new Error("Nie udało się przetworzyć zdjęcia"); return b;
}
async function shrinkToDataUrl(blob, limit){
  let max=1400, q=0.78;
  for(let i=0;i<8;i++){ const b=await compress(blob,max,q); const d=await new Promise(r=>{const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(b);}); if(d.length<=limit) return d; max=Math.round(max*0.82); q=Math.max(0.5,q-0.06); }
  throw new Error("Zdjęcie zbyt duże");
}

/* ---------- app state ---------- */
const st = {
  settings: clone(DEFAULT_SETTINGS), products:[], prodMeta:null, eanIdx:new Map(), skuIdx:new Map(), byId:new Map(),
  items:[], batches:[], view:"scan", sub:null, form:null, itemFilter:"new", itemQuery:"", batchFilter:"open", scanResults:null, ctx:{}, kbd:false, sup:{meta:null, rows:[], bySku:new Map(), byEan:new Map()}
};
function saveCtx(){ if(Auth.session) Local.set("local/ctx", st.ctx).catch(()=>{}); }

function buildIndex(){
  st.eanIdx=new Map(); st.skuIdx=new Map(); st.byId=new Map();
  for(const p of st.products){
    st.byId.set(String(p[P.id]), p);
    const e=normEan(p[P.ean]); if(e){ if(!st.eanIdx.has(e)) st.eanIdx.set(e,[]); st.eanIdx.get(e).push(p); }
    const s=String(p[P.sku]||"").trim().toLowerCase(); if(s){ if(!st.skuIdx.has(s)) st.skuIdx.set(s,[]); st.skuIdx.get(s).push(p); }
  }
}
function plural(n,one,few,many){ n=Math.abs(n); if(n===1) return one; const d=n%10, dd=n%100; return (d>=2&&d<=4&&!(dd>=12&&dd<=14))?few:many; }
function fold(s){ return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ł/g,"l").replace(/[_\-\/.,;:()"'+]+/g," ").replace(/\s+/g," ").trim(); }
const SYN={koszulka:"shirt",koszulki:"shirt",koszulke:"shirt",tshirt:"shirt",podkoszulek:"shirt",polo:"polo",bluza:"bluza",czapka:"czapka"};
function textSearch(q){
  const toks=fold(q).split(" ").filter(Boolean); if(!toks.length) return [];
  const scored=[];
  for(const p of st.products){
    const ss=(supFor(p[P.sku],p[P.ean])||[])[2]||"";
    const words=fold(p[P.name]+" "+p[P.sku]+" "+p[P.cat]+" "+ss).split(" "); const joined=" "+words.join(" ")+" "; const ean=String(p[P.ean]||"");
    let sc=0;
    for(const t of toks){
      if(/^\d+$/.test(t) && t.length>=4 && ean.includes(t)) { sc+=1; continue; }
      const alt=SYN[t];
      if(t.length<=2 ? words.includes(t) : (words.some(w=>w.startsWith(t) || (w.length>=3 && t.startsWith(w))) || joined.includes(" "+t) || (alt && words.includes(alt)))) sc+=1;
    }
    if(sc) scored.push([sc,p]);
  }
  if(!scored.length) return [];
  const best=Math.max(...scored.map(x=>x[0])); const need=Math.max(1, Math.ceil(toks.length*0.6));
  if(best<need) return [];
  return scored.filter(x=>x[0]===best).slice(0,60).map(x=>x[1]);
}
const SIZE_WORDS=[[/\b(dwa|2) ?(iks|x) ?el\b/g,"2xl"],[/\b(trzy|3) ?(iks|x) ?el\b/g,"3xl"],[/\b(iks ?iks ?el|xxl)\b/g,"2xl"],[/\biks ?el\b/g,"xl"],[/\biks ?es\b/g,"xs"],[/\bes\b/g,"s"],[/\bem\b/g,"m"],[/\bel\b/g,"l"]];
function voiceNorm(t){
  let x=fold(t);
  const DIG={zero:"0",jeden:"1",jedynka:"1",dwa:"2",dwojka:"2",trzy:"3",cztery:"4",piec:"5",szesc:"6",siedem:"7",osiem:"8",dziewiec:"9"};
  const tk=x.split(" "); if(tk.length>1 && tk.every(w=>/^\d+$/.test(w)||DIG[w])) return tk.map(w=>DIG[w]||w).join("");
  if(/^[\d ]+$/.test(x)) return x.replace(/ /g,"");
  for(const [re,v] of SIZE_WORDS) x=x.replace(re,v);
  return x.replace(/\b(rozmiar|rozmiaru|kolor|koloru|szukaj|produkt)\b/g," ").replace(/\s+/g," ").trim();
}
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let voiceRec=null;
function voiceListen(btn, onText, onEnd){
  if(!SR){ toast("Ta przeglądarka nie obsługuje rozpoznawania mowy. Użyj Chrome.", true); return; }
  if(window.isSecureContext===false){
    modal(`<h2>Mikrofon jest tu zablokowany</h2><p>Przeglądarka nie pozwala na mikrofon, bo ta kopia aplikacji jest otwarta jako plik (adres ${esc(location.protocol)}…), a nie z adresu https://.</p><p><b>Teraz:</b> dotknij przycisku klawiatury obok pola kodu i użyj mikrofonu na klawiaturze, potem dotknij lupy.</p><p><b>Na stałe:</b> otwieraj aplikację z ikony na ekranie głównym (zainstalowanej z adresu https://). Tam mikrofon działa.</p><div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="closeModal">OK</button></div>`);
    return;
  }
  if(voiceRec){ try{ voiceRec.stop(); }catch(e){} return; }
  const r=new SR(); voiceRec=r; r.lang="pl-PL"; r.interimResults=true; r.continuous=false; r.maxAlternatives=1;
  let fin="", failed=false;
  r.onresult=e=>{ let interim=""; for(let k=e.resultIndex;k<e.results.length;k++){ const x=e.results[k]; if(x.isFinal) fin+=x[0].transcript; else interim+=x[0].transcript; } onText((fin+" "+interim).trim()); };
  r.onerror=e=>{ failed=true; const m={"not-allowed":"Brak zgody na mikrofon. Zezwól na mikrofon dla tej strony (ikona obok adresu → Uprawnienia). Możesz też użyć mikrofonu na klawiaturze.","service-not-allowed":"Rozpoznawanie mowy jest zablokowane na tym urządzeniu.","network":"Rozpoznawanie mowy wymaga połączenia z internetem.","no-speech":"Nic nie usłyszałem, spróbuj ponownie.","audio-capture":"Nie znaleziono mikrofonu."}[e.error]; if(e.error!=="aborted") toast(m||("Błąd rozpoznawania mowy: "+e.error), true); };
  r.onend=()=>{ btn.classList.remove("rec"); voiceRec=null; if(!failed) onEnd(fin.trim()); };
  try{ r.start(); btn.classList.add("rec"); }catch(e){ voiceRec=null; toast("Nie udało się włączyć mikrofonu", true); }
}
function lookup(code){
  code=String(code||"").trim(); if(!code) return {exact:[], text:[]};
  if(/^\d{6,14}$/.test(code)){ const m=st.eanIdx.get(normEan(code)); if(m) return {exact:m, text:[]}; }
  const s=st.skuIdx.get(code.toLowerCase()); if(s) return {exact:s, text:[]};
  return {exact:[], text:textSearch(code)};
}
function distributorFor(p){ const prod=p&&p[P.prod]; return (prod && st.settings.producerMap[prod]) || st.ctx.distributor || st.settings.defaultDistributor || ""; }

/* ---------- loading ---------- */
async function loadSettings(){ const s=await Store.get("config/settings"); st.settings = Object.assign(clone(DEFAULT_SETTINGS), s||{}); st.settings.fields=Object.assign(clone(DEFAULT_SETTINGS.fields), (s&&s.fields)||{}); st.settings.company=Object.assign(clone(DEFAULT_SETTINGS.company),(s&&s.company)||{}); st.settings.base=Object.assign(clone(DEFAULT_SETTINGS.base),(s&&s.base)||{}); st.settings.jhk=Object.assign(clone(DEFAULT_SETTINGS.jhk),(s&&s.jhk)||{}); }
async function loadProducts(){
  const meta=await Store.get("config/products"); st.prodMeta=meta; let rows=[];
  if(meta && meta.chunks){ for(let i=0;i<meta.chunks;i++){ const c=await Store.get("products/c"+i); if(c&&c.rows) rows=rows.concat(c.rows); } }
  st.products=rows; buildIndex();
}

/* ---------- navigation ---------- */
const TABS=[["scan","Skanuj",ICONS.scan],["items","Pozycje",ICONS.list],["batches","Zgłoszenia",ICONS.doc],["products","Produkty",ICONS.box],["settings","Ustawienia",ICONS.gear]];
function renderTabs(){
  if(!Auth.session){ $("#tabs").innerHTML=""; return; }
  const open=st.items.filter(i=>i.status==="new").length;
  $("#tabs").innerHTML=TABS.map(([k,l,ic])=>`<a href="#${k}" data-act="tab" data-v="${k}" class="${st.view===k&&!st.sub?"on":(st.view===k?"on":"")}" ${st.view===k?'aria-current="page"':""}>${ic}<span>${l}</span>${k==="items"&&open?`<span class="badge">${open}</span>`:""}</a>`).join("");
}
function go(view, sub=null){ st.view=view; st.sub=sub; if(location.hash!=="#"+view){ try{ history.replaceState(null,"","#"+view); }catch(e){ location.hash=view; } } render(); window.scrollTo(0,0); }
window.addEventListener("hashchange",()=>{ if(/cfg=/.test(location.hash)){ try{ history.replaceState(null,"",location.pathname+"#"+st.view); }catch(e){} return; } if(!Auth.session) return; const v=location.hash.slice(1); if(VIEWS[v] && (v!==st.view || st.sub)){ st.view=v; st.sub=null; render(); } });

function render(){
  if(!Auth.session){ renderLogin(); return; }
  renderTabs();
  const v=$("#view");
  if(st.sub==="form") v.innerHTML=formView();
  else if(st.sub==="batch") v.innerHTML=batchDetailShell();
  else v.innerHTML=VIEWS[st.view].shell();
  refresh(true);
  if(st.view==="scan" && !st.sub) focusScan();
}
function refresh(initial=false){
  renderTabs();
  const d=$("#dyn"); if(!d) { hydrate(); return; }
  if(st.sub==="batch") d.innerHTML=batchDetailItems();
  else if(!st.sub) d.innerHTML=VIEWS[st.view].dyn();
  hydrate();
}
function hydrate(){
  $$("img[data-ref]").forEach(async im=>{ if(im.dataset.done) return; im.dataset.done="1"; try{ const u=await Store.photoUrl(JSON.parse(im.dataset.ref)); if(u) im.src=u; }catch(e){} });
}
function thumbHtml(item){ const r=item.photos&&item.photos[0]; return r?`<img class="thumb" alt="" data-ref='${esc(JSON.stringify(r))}'>`:`<span class="thumb">${ICONS.img}</span>`; }

/* ---------- SCAN view ---------- */
function ctxChips(){
  const short={distributor:"Dystrybutor",orderNo:"Zamówienie",deliveryNo:"WZ",invoiceNo:"Faktura"};
  const parts=CTX_FIELDS.filter(fOn).map(k=>`<span class="chip">${short[k]}: <b>${esc(st.ctx[k]||"—")}</b></span>`);
  return parts.length?`<div class="ctx">${parts.join("")}<button class="btn sm ghost" data-act="editCtx">Zmień</button></div>`:"";
}
const VIEWS = {
  scan:{
    shell:()=>`
      <h1>Przyjęcie uszkodzonego towaru</h1>
      <div class="scan">
        <label for="scanIn">Zeskanuj kod EAN albo wpisz SKU lub nazwę</label>
        <div class="row">
          <input id="scanIn" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" ${st.kbd?"":'inputmode="none"'} placeholder="Kod produktu">
          <button class="iconbtn" data-act="toggleKbd" aria-label="${st.kbd?"Ukryj klawiaturę":"Pokaż klawiaturę"}" title="Klawiatura ekranowa">${ICONS.kb}</button>
          ${SR?`<button class="iconbtn" data-act="voiceScan" aria-label="Wyszukaj głosowo" title="Wyszukaj głosowo">${ICONS.mic}</button>`:""}
          <button class="iconbtn" data-act="doScan" aria-label="Szukaj">${ICONS.search}</button>
        </div>
        <div class="hint">${st.products.length?`Baza: ${st.products.length.toLocaleString("pl-PL")} produktów`:"Baza produktów jest pusta. Zaimportuj plik w zakładce Produkty albo dodawaj produkty ręcznie."}</div>
      </div>
      ${ctxChips()}
      ${syncNotice()}
      <div id="dyn"></div>`,
    dyn:()=>{
      let html="";
      if(st.scanResults){
        const r=st.scanResults;
        if(!r.list.length){
          html+=`<div class="panel" style="margin-top:14px"><h3>Nie znaleziono „${esc(r.code)}”</h3><p class="muted small">Sprawdź kod albo dodaj produkt spoza bazy. Wpisz fragment nazwy, żeby wyszukać ręcznie.</p><button class="btn primary" data-act="manualProduct" data-code="${esc(r.code)}">Dodaj produkt spoza bazy</button></div>`;
        } else {
          html+=`<h2>${r.exact?"Kilka produktów z tym kodem":"Wyniki wyszukiwania"} <span class="muted small">(${r.list.length}${r.list.length>=60?"+":""})</span></h2><div class="list">${r.list.map(p=>`<button class="li" data-act="pickProduct" data-id="${esc(p[P.id])}"><div class="grow"><div class="t">${esc(p[P.name])}</div><div class="s mono">${esc(p[P.ean]||"brak EAN")} · ${esc(p[P.sku]||"")}</div></div></button>`).join("")}</div>`;
        }
      }
      const recent=[...st.items].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,6);
      html+=`<h2>Ostatnio dodane</h2>`;
      html+= recent.length?`<div class="list">${recent.map(itemRow).join("")}</div>`:`<div class="empty">Tu pojawią się zeskanowane pozycje.</div>`;
      return html;
    }
  },
  items:{
    shell:()=>`
      <h1>Pozycje reklamacyjne</h1>
      <div class="row">
        <div class="seg" role="tablist">${[["new","Do zgłoszenia"],["in_batch","W zgłoszeniach"],["all","Wszystkie"]].map(([k,l])=>`<button data-act="itemFilter" data-f="${k}" class="${st.itemFilter===k?"on":""}">${l}</button>`).join("")}</div>
        <input class="inp grow" style="max-width:340px" id="itemQ" placeholder="Filtruj: nazwa, EAN, zamówienie" value="${esc(st.itemQuery)}">
        <button class="btn sm" data-act="exportItemsCsv">${ICONS.dl}CSV</button>
      </div>
      <div id="dyn"></div>`,
    dyn:()=>{
      let items=st.items.filter(i=>st.itemFilter==="all"||i.status===st.itemFilter);
      const q=st.itemQuery.trim().toLowerCase();
      if(q) items=items.filter(i=>[i.name,i.ean,i.sku,i.orderNo,i.deliveryNo,i.defectType,i.description].join(" ").toLowerCase().includes(q));
      if(!items.length) return `<div class="empty" style="margin-top:16px">${st.itemFilter==="new"?"Brak pozycji czekających na zgłoszenie. Zeskanuj uszkodzony produkt w zakładce Skanuj.":"Brak pozycji."}</div>`;
      const groups=groupItems(items);
      return groups.map(g=>`
        <section class="group">
          <div class="ghead"><div class="grow"><div class="gt">${esc(g.distributor||"Bez dystrybutora")}</div><div class="muted small">${g.orders.length?`${g.orders.length===1?"Zamówienie":"Zamówienia"}: ${g.orders.length} · `:""}${g.items.length} poz., ${g.qty} szt.</div></div>
          ${st.itemFilter==="new"&&(st.settings.jhk||{}).enabled?`<button class="btn sm" data-act="jhkGroup" data-g="${esc(g.key)}">Przypisz zamówienia</button>`:""}
          ${st.itemFilter==="new"?`<button class="btn sm primary" data-act="createBatch" data-g="${esc(g.key)}">Utwórz zgłoszenie</button>`:""}</div>
          <div class="list">${withOrderHeads(g.items, i=>itemRow(i), i=>`<div class="ordh">${esc(orderLabel(i))}</div>`)}</div>
        </section>`).join("");
    }
  },
  batches:{
    shell:()=>`
      <h1>Zgłoszenia do dystrybutorów</h1>
      <div class="seg">${[["open","Otwarte"],["closed","Zamknięte"],["all","Wszystkie"]].map(([k,l])=>`<button data-act="batchFilter" data-f="${k}" class="${st.batchFilter===k?"on":""}">${l}</button>`).join("")}</div>
      <div id="dyn"></div>`,
    dyn:()=>{
      let b=[...st.batches].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      if(st.batchFilter==="open") b=b.filter(x=>x.status==="draft"||x.status==="sent");
      if(st.batchFilter==="closed") b=b.filter(x=>!(x.status==="draft"||x.status==="sent"));
      if(!b.length) return `<div class="empty" style="margin-top:16px">Brak zgłoszeń. Utwórz je w zakładce Pozycje z grupy produktów jednego dystrybutora.</div>`;
      return `<div class="list" style="margin-top:14px">${b.map(x=>{ const its=batchItems(x); return `<button class="li" data-act="openBatch" data-id="${esc(x.id)}"><div class="grow"><div class="t mono">${esc(x.number)}</div><div class="s">${esc(x.distributor||"Bez dystrybutora")}${x.orderNo?` · zam. ${esc(x.orderNo)}`:""} · ${its.length} poz. · ${fmtDate(x.createdAt)}</div></div><span class="pill ${esc(x.status)}">${esc(BATCH_STATUS[x.status]||x.status)}</span></button>`; }).join("")}</div>`;
    }
  },
  products:{
    shell:()=>`
      <h1>Baza produktów</h1>
      <div class="panel stack">
        <div>${st.prodMeta?`<b>${st.products.length.toLocaleString("pl-PL")}</b> produktów, w tym ${st.products.filter(p=>p[P.ean]).length.toLocaleString("pl-PL")} z kodem EAN.<br><span class="muted small">Plik: ${esc(st.prodMeta.fileName||"")}, import ${fmtDate(st.prodMeta.importedAt)}</span>`:`Baza jest pusta.`}</div>
        ${Auth.isAdmin()?`<div class="row"><label class="btn primary">${ICONS.dl}Importuj plik CSV<input type="file" accept=".csv,text/csv,.txt" class="hidden" id="csvFile"></label><span class="muted small">Eksport z Base (BaseLinker) jest rozpoznawany automatycznie. Inne pliki: wybierzesz kolumny.</span></div>`:`<p class="muted small">Bazę produktów importuje administrator.</p>`}
      </div>
      <h2>Szukaj w bazie</h2>
      <input class="inp" id="prodQ" placeholder="Nazwa, EAN albo SKU">
      <div id="dyn"></div>`,
    dyn:()=>{
      const q=($("#prodQ")||{}).value||"";
      if(!q.trim()) return `<p class="muted small">Wpisz co najmniej fragment nazwy lub kodu.</p>`;
      const r=lookup(q); const list=r.exact.length?r.exact:r.text;
      if(!list.length) return `<div class="empty" style="margin-top:10px">Brak wyników.</div>`;
      return `<div class="list" style="margin-top:10px">${list.slice(0,60).map(p=>`<button class="li" data-act="pickProduct" data-id="${esc(p[P.id])}"><div class="grow"><div class="t">${esc(p[P.name])}</div><div class="s mono">${esc(p[P.ean]||"brak EAN")} · ${esc(p[P.sku]||"")}${(supFor(p[P.sku],p[P.ean])||[])[2]?` · Subiekt: ${esc(supFor(p[P.sku],p[P.ean])[2])}`:""} · ${esc(p[P.prod]||"")}</div></div><span class="btn sm">Zgłoś wadę</span></button>`).join("")}</div>`;
    }
  },
  settings:{ shell:()=>settingsView(), dyn:()=>"" }
};

function itemRow(i){
  const b=i.batchId?st.batches.find(x=>x.id===i.batchId):null;
  return `<button class="li" data-act="openItem" data-id="${esc(i.id)}">${thumbHtml(i)}<div class="grow"><div class="t">${esc(i.name)}</div><div class="s"><span class="mono">${esc(i.ean||i.sku||"")}</span>${st.sup.rows.length&&!supSku(i)?` · <span style="color:var(--warn)">brak nazwy z Subiekta</span>`:""}${i.defectType?` · ${esc(i.defectType)}`:""}${Array.isArray(i.photos)&&i.photos.length?` · ${i.photos.length} zdj.`:""}${st.settings.base&&st.settings.base.enabled?(i.base&&i.base.err?` · <span style="color:var(--danger)">Base: błąd</span>`:(i.base&&i.base.moved>0?` · Base ✓`:"")):""}</div>${b?`<div class="s">${esc(b.number)} <span class="pill ${esc(b.status)}">${esc(BATCH_STATUS[b.status])}</span></div>`:""}</div><span class="qty">${esc(i.qty||1)}</span></button>`;
}
function orderSort(a,b){
  const ao=a.orderNo||"", bo=b.orderNo||"";
  if(!ao!==!bo) return ao?-1:1;
  if(ao!==bo){ const ad=(a.jhk&&a.jhk.date)||"", bd=(b.jhk&&b.jhk.date)||""; if(ad&&bd&&ad!==bd) return bd.localeCompare(ad); return ao.localeCompare(bo,"pl",{numeric:true}); }
  return String(a.name||"").localeCompare(String(b.name||""),"pl",{numeric:true}) || String(a.createdAt).localeCompare(String(b.createdAt));
}
function orderLabel(i){ return i.orderNo?`Zamówienie ${i.orderNo}${i.invoiceNo?`, faktura ${i.invoiceNo}`:""}`:"Bez numeru zamówienia"; }
function withOrderHeads(items, row, head){
  const multi=items.some(i=>i.orderNo); let last=null, out="";
  items.forEach((i,ix)=>{ const k=i.orderNo||""; if(multi && k!==last){ out+=head(i); last=k; } out+=row(i,ix); });
  return out;
}
function groupItems(items){
  const m=new Map();
  for(const i of items){ const key=i.distributor||""; if(!m.has(key)) m.set(key,{key,distributor:i.distributor||"",orderNo:"",items:[],qty:0}); const g=m.get(key); g.items.push(i); g.qty+=Number(i.qty)||1; }
  const gs=[...m.values()].sort((a,b)=>a.distributor.localeCompare(b.distributor,"pl"));
  gs.forEach(g=>{ g.items.sort(orderSort); g.orders=[...new Set(g.items.map(i=>i.orderNo).filter(Boolean))]; g.orderNo=g.orders.join(", "); });
  return gs;
}
function batchItems(b){ return (b.itemIds||[]).map(id=>st.items.find(i=>i.id===id)).filter(Boolean).sort(orderSort); }

function focusScan(){ const i=$("#scanIn"); if(i && !$("#layer").innerHTML) setTimeout(()=>i.focus({preventScroll:true}),30); }
function handleScan(code){
  code=String(code||"").trim(); if(!code) return;
  if(st.sub==="form"){ toast("Najpierw zapisz albo zamknij otwartą pozycję.", true); return; }
  const r=lookup(code);
  if(r.exact.length===1){ st.scanResults=null; openNewItem(r.exact[0], code); return; }
  st.scanResults={code, exact:r.exact.length>1, list:r.exact.length?r.exact:r.text};
  if(st.view!=="scan"||st.sub) go("scan"); else refresh();
  const i=$("#scanIn"); if(i){ i.value=""; }
}

/* ---------- ITEM FORM ---------- */
function openNewItem(p, code){
  const item={ id:uid(), createdAt:now(), updatedAt:now(), status:"new", batchId:null,
    productId:p?String(p[P.id]):"", ean:p?String(p[P.ean]||""):(/^\d+$/.test(code||"")?code:""), sku:p?String(p[P.sku]||""):"", name:p?p[P.name]:"", category:p?p[P.cat]||"":"", producer:p?p[P.prod]||"":"", price:p?p[P.price]:"",
    manual:!p, supplierSku:p?((supFor(p[P.sku],p[P.ean])||[])[2]||""):"", distributor:distributorFor(p), orderNo:st.ctx.orderNo||"", deliveryNo:st.ctx.deliveryNo||"", invoiceNo:st.ctx.invoiceNo||"",
    qty:1, defectType:"", description:"", photos:[], resolution:st.ctx.resolution||st.settings.resolutions[0]||"", lot:"", location:"", notes:"" };
  st.form={item, isNew:true, newPhotos:[], removed:[]};
  st.sub="form"; render(); window.scrollTo(0,0);
}
function openItem(id){ const i=st.items.find(x=>x.id===id); if(!i) return; st.form={item:clone(i), isNew:false, newPhotos:[], removed:[]}; st.sub="form"; render(); window.scrollTo(0,0); }
function req(k){ return fieldState(k)==="required"?" <i>*</i>":""; }
function formView(){
  const f=st.form, i=f.item, s=st.settings;
  const dupes=f.isNew?st.items.filter(x=>x.status==="new" && ((x.productId&&x.productId===i.productId)||(x.ean&&x.ean===i.ean)) && (x.orderNo||"")===(i.orderNo||"")):[];
  const batch=i.batchId?st.batches.find(b=>b.id===i.batchId):null;
  const list=(k,arr,cur)=>{ const opts=[...new Set([...(arr||[]), ...(cur?[cur]:[])])]; return opts; };
  let h=`<div class="row" style="margin-bottom:8px"><button class="btn ghost" data-act="closeForm">${ICONS.back}Wróć</button><span class="grow"></span>${batch?`<span class="pill ${esc(batch.status)}">${esc(batch.number)}</span>`:`<span class="pill new">${f.isNew?"Nowa pozycja":"Do zgłoszenia"}</span>`}</div>`;
  h+=`<div class="panel"><div class="prodhead"><div class="grow">`;
  if(i.manual){ h+=`<label class="field"><span>Nazwa produktu <i>*</i></span><input class="inp" name="name" value="${esc(i.name)}" placeholder="Wpisz nazwę"></label><div class="grid2" style="margin-top:10px"><label class="field"><span>EAN</span><input class="inp mono" name="ean" value="${esc(i.ean)}" inputmode="numeric"></label><label class="field"><span>SKU</span><input class="inp" name="sku" value="${esc(i.sku)}"></label></div>`; }
  else { h+=`<div class="pn">${esc(i.name)}</div><dl class="kv"><dt>EAN</dt><dd class="mono">${esc(i.ean||"—")}</dd><dt>SKU</dt><dd class="mono">${esc(i.sku||"—")}</dd>${i.category?`<dt>Kategoria</dt><dd>${esc(i.category)}</dd>`:""}${i.producer?`<dt>Producent</dt><dd>${esc(i.producer)}</dd>`:""}</dl>`; }
  h+=`</div></div></div>`;
  if(dupes.length){ const d=dupes[0]; h+=`<div class="notice" style="margin-top:12px">Ten produkt ma już otwartą pozycję (ilość ${esc(d.qty)}${d.defectType?`, ${esc(d.defectType)}`:""}).<div class="row" style="margin-top:8px"><button class="btn sm" data-act="plusOne" data-id="${esc(d.id)}">Dodaj 1 szt. do istniejącej</button><button class="btn sm ghost" data-act="openItem" data-id="${esc(d.id)}">Otwórz istniejącą</button></div></div>`; }
  h+=`<div class="stack" style="margin-top:14px" id="formFields">`;
  if(fOn("qty")) h+=`<div class="field"><span>Ilość uszkodzonych${req("qty")}</span><div class="stepper"><button type="button" data-act="qty" data-d="-1" aria-label="Mniej">−</button><input name="qty" type="number" min="1" inputmode="numeric" value="${esc(i.qty||1)}"><button type="button" data-act="qty" data-d="1" aria-label="Więcej">+</button></div></div>`;
  if(fOn("defectType")) h+=`<div class="field"><span>Rodzaj wady${req("defectType")}</span><div class="chips">${list("d",s.defectTypes,i.defectType).map(d=>`<label><input type="radio" name="defectType" value="${esc(d)}" ${d===i.defectType?"checked":""}><span>${esc(d)}</span></label>`).join("")}</div></div>`;
  if(fOn("photos")) h+=`<div class="field"><span>Zdjęcia wady${req("photos")}</span><div class="photos" id="photoGrid">${photoGridHtml()}</div><input type="file" accept="image/*" capture="environment" class="hidden" id="camIn"><input type="file" accept="image/*" multiple class="hidden" id="galIn"></div>`;
  if(fOn("description")) h+=`<label class="field"><span class="row" style="justify-content:space-between"><span>Opis wady${req("description")}</span>${SR?`<button type="button" class="btn sm" data-act="dictate">${ICONS.mic}Dyktuj</button>`:""}</span><textarea class="inp" name="description" placeholder="Gdzie jest wada, jak wygląda, czy dotyczy opakowania">${esc(i.description)}</textarea></label>`;
  const sel=(k,arr)=>`<label class="field"><span>${esc(fLabel(k))}${req(k)}</span><select class="inp" name="${k}"><option value="">Wybierz…</option>${list(k,arr,i[k]).map(o=>`<option ${o===i[k]?"selected":""}>${esc(o)}</option>`).join("")}</select></label>`;
  const txt=(k,ph="")=>`<label class="field"><span>${esc(fLabel(k))}${req(k)}</span><input class="inp" name="${k}" value="${esc(i[k])}" placeholder="${esc(ph)}"></label>`;
  if(fOn("resolution")) h+=sel("resolution", s.resolutions);
  const g=[]; if(fOn("distributor")) g.push(sel("distributor", s.distributors)); if(fOn("supplierSku")){
    if(!i.supplierSku){ const hit=(supFor(i.sku,i.ean)||[])[2]; if(hit) i.supplierSku=hit; }     // pozycje dodane przed importem z Subiekta
    let hint="";
    if(!i.supplierSku) hint=!st.sup.rows.length?"Nie zaimportowano nazw z Subiekta (Ustawienia → Nazwy z Subiekta).":!i.ean?"Pozycja nie ma EAN – wybierz towar przyciskiem „Znajdź w Subiekcie”.":`EAN ${i.ean} nie występuje w pliku z Subiekta. Kliknij „Znajdź w Subiekcie” i wybierz towar – powiązanie zostanie zapamiętane dla tego EAN.`;
    g.push(`<div class="field"><span class="row" style="justify-content:space-between;margin-bottom:5px"><span>${esc(fLabel("supplierSku"))}${req("supplierSku")}</span><button type="button" class="btn sm" data-act="linkSup">${ICONS.search}Znajdź w Subiekcie</button></span><input class="inp" name="supplierSku" value="${esc(i.supplierSku)}" placeholder="np. TSRA 190 CH M">${hint?`<p class="small" style="margin:4px 0 0;color:var(--warn)">${esc(hint)}</p>`:""}</div>`);
  } if(fOn("orderNo")) g.push(txt("orderNo","np. ZAM/2026/123")); if(fOn("deliveryNo")) g.push(txt("deliveryNo")); if(fOn("invoiceNo")) g.push(txt("invoiceNo")); if(fOn("lot")) g.push(txt("lot")); if(fOn("location")) g.push(txt("location","np. A-03-2"));
  if(g.length) h+=`<div class="grid2">${g.join("")}</div>`;
  if(fOn("notes")) h+=`<label class="field"><span>Uwagi wewnętrzne${req("notes")}</span><textarea class="inp" name="notes" style="min-height:64px" placeholder="Nie trafiają do zgłoszenia">${esc(i.notes)}</textarea></label>`;
  h+=`</div><div class="sticky-actions"><button class="btn primary grow" data-act="saveForm">${f.isNew?"Zapisz pozycję":"Zapisz zmiany"}</button>${f.isNew?"":`<button class="btn danger" data-act="deleteItem">Usuń</button>`}</div>`;
  if(!f.isNew) h+=baseStatusHtml(i);
  if(!f.isNew) h+=`<p class="muted small">Dodano ${fmtDate(i.createdAt)}${i.updatedAt!==i.createdAt?`, zmieniono ${fmtDate(i.updatedAt)}`:""}.</p>`;
  return h;
}
function photoGridHtml(){
  const f=st.form; let h="";
  (f.item.photos||[]).forEach((r,ix)=>{ h+=`<div class="ph"><img alt="Zdjęcie ${ix+1}" data-ref='${esc(JSON.stringify(r))}' data-act="zoom"><button data-act="rmPhoto" data-ix="${ix}" aria-label="Usuń zdjęcie">×</button></div>`; });
  f.newPhotos.forEach((p,ix)=>{ h+=`<div class="ph"><img alt="Nowe zdjęcie" src="${p.url}" data-act="zoom"><button data-act="rmNewPhoto" data-ix="${ix}" aria-label="Usuń zdjęcie">×</button></div>`; });
  h+=`<button type="button" class="addph" data-act="takePhoto">${ICONS.cam}Zrób zdjęcie</button><button type="button" class="addph" data-act="pickPhoto">${ICONS.img}Z galerii</button>`;
  return h;
}
function refreshPhotos(){ const g=$("#photoGrid"); if(g){ g.innerHTML=photoGridHtml(); hydrate(); } }
function collectForm(){
  const i=st.form.item, v=$("#view");
  $$("input[name],textarea[name],select[name]", v).forEach(el=>{
    if(el.type==="radio"){ if(el.checked) i[el.name]=el.value; return; }
    if(el.type==="file") return;
    i[el.name]= el.name==="qty" ? Math.max(1, parseInt(el.value,10)||1) : el.value.trim();
  });
  if(i.manual===true && !$("input[name=defectType]:checked",v) && fOn("defectType")) {/* keep */}
  return i;
}
async function addPhotos(files){
  const max=Number(st.settings.photoMax)||1600;
  for(const file of files){
    try{ const b=await compress(file,max); st.form.newPhotos.push({blob:b, url:URL.createObjectURL(b)}); }
    catch(e){ toast(e.message||"Nie udało się dodać zdjęcia", true); }
  }
  refreshPhotos();
}
async function saveForm(){
  const f=st.form; const i=collectForm();
  const missing=[];
  if(i.manual && !i.name) missing.push("Nazwa produktu");
  for(const fd of FIELDS){ if(fieldState(fd.k)!=="required") continue;
    if(fd.k==="photos"){ const n=(i.photos||[]).length+f.newPhotos.length; if(n<Math.max(1,Number(st.settings.minPhotos)||1)) missing.push(`Zdjęcia (min. ${Math.max(1,Number(st.settings.minPhotos)||1)})`); }
    else if(!String(i[fd.k]??"").trim()) missing.push(fd.label);
  }
  if(missing.length){ toast("Uzupełnij: "+missing.join(", "), true); return; }
  try{
    const tot=f.newPhotos.length; let n=0;
    while(f.newPhotos.length){ busy(`Zapisywanie zdjęcia ${++n} z ${tot}…`); const ref=await Store.putPhoto(f.newPhotos[0].blob); i.photos.push(ref); URL.revokeObjectURL(f.newPhotos[0].url); f.newPhotos.shift(); }
    busy("Zapisywanie pozycji…");
    for(const r of f.removed) await Store.delPhoto(r);
    i.updatedAt=now();
    const cur=await Local.get("items/"+i.id); if(cur) (i.photos||[]).forEach(r=>{ if(r.l&&!r.g){ const m=(cur.photos||[]).find(x=>x.l===r.l); if(m&&m.g) r.g=m.g; } });
    if(cur && cur.base) i.base=cur.base;
    await Store.set("items/"+i.id, i);
    await Sync.markBase(i.id);
    if(f.isNew){ CTX_FIELDS.forEach(k=>{ if(fOn(k)) st.ctx[k]=i[k]||""; }); if(i.resolution) st.ctx.resolution=i.resolution; saveCtx(); }
    upsertLocal(i);
    busy(); toast(f.isNew?`Zapisano: ${i.name}`:"Zapisano zmiany");
    const back=f.isNew?"scan":st.view; st.form=null; st.scanResults=null;
    if(st.returnTo==="batch" && !f.isNew){ st.returnTo=null; st.sub="batch"; render(); return; }
    go(back);
  }catch(e){ busy(); console.error(e); toast("Nie udało się zapisać: "+(e.message||e.code||"błąd"), true); }
}
function upsertLocal(i){ const ix=st.items.findIndex(x=>x.id===i.id); if(ix>=0) st.items[ix]=clone(i); else st.items.push(clone(i)); }
async function deleteItem(){
  const i=st.form.item; if(!await confirmBox(`Usunąć pozycję „${i.name}”?`, "Usuń", true)) return;
  busy("Usuwanie…");
  try{
    for(const r of (i.photos||[])) await Store.delPhoto(r);
    if(i.batchId){ const b=st.batches.find(x=>x.id===i.batchId); if(b){ const nb=clone(b); nb.itemIds=nb.itemIds.filter(x=>x!==i.id); await Store.set("batches/"+nb.id, nb); } }
    const cur=await Local.get("items/"+i.id)||i; const cb=cur.base||{};
    if(baseOn() && !(cb.shipped>0) && (cb.moved>0 || cb.pend)) await Sync.markBase(i.id,{del:true,id:i.id,productId:cur.productId,moved:cb.moved||0,pend:cb.pend||null,name:cur.name});
    else if(Sync.out.base && Sync.out.base[i.id]){ delete Sync.out.base[i.id]; await Sync.saveOut(); }
    await Store.del("items/"+i.id); st.items=st.items.filter(x=>x.id!==i.id);
    busy(); toast("Usunięto pozycję"); st.form=null; go(st.view);
  }catch(e){ busy(); toast("Nie udało się usunąć", true); }
}

/* ---------- BATCHES ---------- */
async function createBatch(key){
  const g=groupItems(st.items.filter(i=>i.status==="new")).find(x=>x.key===key); if(!g) return;
  const d=new Date(); const number=`RK-${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  if(!await confirmBox(`Utworzyć zgłoszenie ${number} dla ${g.distributor||"pozycji bez dystrybutora"} (${g.items.length} poz., ${g.qty} szt.)?`, "Utwórz zgłoszenie")) return;
  const res={}; g.items.forEach(i=>{ if(i.resolution) res[i.resolution]=(res[i.resolution]||0)+1; });
  const b={id:uid(), number, distributor:g.distributor, orderNo:g.orderNo, itemIds:g.items.map(i=>i.id), status:"draft", createdAt:now(), updatedAt:now(), sentAt:null, distributorRef:"", note:"", resolution:Object.entries(res).sort((a,b)=>b[1]-a[1])[0]?.[0]||""};
  busy("Tworzenie zgłoszenia…");
  try{
    await Store.set("batches/"+b.id, b); st.batches.push(b);
    for(const i of g.items){ const ni=clone(i); ni.status="in_batch"; ni.batchId=b.id; ni.batchNumber=b.number; ni.updatedAt=now(); await Store.set("items/"+ni.id, ni); upsertLocal(ni); }
    busy(); st.batchId=b.id; st.view="batches"; st.sub="batch"; try{history.replaceState(null,"","#batches");}catch(e){} render();
  }catch(e){ busy(); toast("Nie udało się utworzyć zgłoszenia", true); }
}
function curBatch(){ return st.batches.find(b=>b.id===st.batchId); }
function batchDetailShell(){
  const b=curBatch(); if(!b) return `<button class="btn ghost" data-act="tab" data-v="batches">${ICONS.back}Wróć</button><div class="empty">Zgłoszenie nie istnieje.</div>`;
  return `<div class="row" style="margin-bottom:8px"><button class="btn ghost" data-act="tab" data-v="batches">${ICONS.back}Zgłoszenia</button></div>
    <h1 class="mono">${esc(b.number)}</h1>
    <div class="panel stack">
      <div class="grid2">
        <div><div class="muted small">Dystrybutor</div><div style="font-weight:600">${esc(b.distributor||"—")}</div></div>
        ${b.orderNo?`<div><div class="muted small">Nr zamówienia / dokumentu</div><div class="mono" style="font-weight:600">${esc(b.orderNo)}</div></div>`:""}
      </div>
      <div class="grid2">
        <label class="field"><span>Status</span><select class="inp" id="bStatus">${Object.entries(BATCH_STATUS).map(([k,l])=>`<option value="${k}" ${b.status===k?"selected":""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span>Nr reklamacji u dystrybutora</span><input class="inp" id="bRef" value="${esc(b.distributorRef)}" placeholder="Nadany po wysłaniu"></label>
      </div>
      <label class="field"><span>Oczekiwany sposób rozpatrzenia</span><select class="inp" id="bRes"><option value="">—</option>${[...new Set([...st.settings.resolutions, ...(b.resolution?[b.resolution]:[])])].map(o=>`<option ${o===b.resolution?"selected":""}>${esc(o)}</option>`).join("")}</select></label>
      <label class="field"><span>Notatka do zgłoszenia</span><textarea class="inp" id="bNote" style="min-height:64px">${esc(b.note)}</textarea></label>
      <div class="row"><button class="btn primary" data-act="saveBatch">Zapisz zgłoszenie</button>${b.sentAt?`<span class="muted small">Wysłano ${fmtDate(b.sentAt)}</span>`:""}</div>
    </div>
    <h2>Dane do formularza dystrybutora</h2>
    <div class="row">
      <button class="btn" data-act="copyBatch">${ICONS.copy}Kopiuj opis wszystkich pozycji</button>
      <button class="btn" data-act="copyContact">${ICONS.copy}Kopiuj dane kontaktowe</button>
      ${(st.settings.jhk||{}).enabled?`<button class="btn" data-act="jhkBatch">Przypisz zamówienia dystrybutora</button>`:""}
      <button class="btn primary" data-act="pdfBatch">${ICONS.doc}Raport PDF</button>
      <button class="btn" data-act="zipBatch">${ICONS.dl}Paczka ZIP</button>
      <button class="btn" data-act="csvBatch">${ICONS.dl}CSV</button>
    </div>
    <p class="muted small">Paczka ZIP zawiera zdjęcia nazwane kodem EAN, plik CSV, gotowy opis do wklejenia i raport HTML do druku.</p>
    <div id="dyn"></div>
    <div class="row" style="margin-top:24px"><button class="btn danger" data-act="deleteBatch">Usuń zgłoszenie</button><span class="muted small">Pozycje wrócą do listy „Do zgłoszenia”.</span></div>`;
}
function batchDetailItems(){
  const b=curBatch(); if(!b) return "";
  const its=batchItems(b);
  if(!its.length) return `<div class="empty">Zgłoszenie nie ma pozycji.</div>`;
  return `<h2>Pozycje (${its.length} poz., ${its.reduce((s,i)=>s+(Number(i.qty)||1),0)} szt.)</h2>`+withOrderHeads(its, (i,ix)=>`
    <div class="panel" style="margin-bottom:10px">
      <div class="row" style="align-items:flex-start;flex-wrap:nowrap"><div class="grow"><div style="font-weight:700">${ix+1}. ${esc(i.name)}</div>
      <dl class="kv"><dt>EAN</dt><dd class="mono">${esc(i.ean||"—")}</dd><dt>SKU</dt><dd class="mono">${esc(i.sku||"—")}</dd><dt>Ilość</dt><dd>${esc(i.qty)} szt.</dd>${i.defectType?`<dt>Wada</dt><dd>${esc(i.defectType)}</dd>`:""}${i.description?`<dt>Opis</dt><dd>${esc(i.description)}</dd>`:""}${i.deliveryNo?`<dt>Dostawa</dt><dd>${esc(i.deliveryNo)}</dd>`:""}${i.invoiceNo?`<dt>Faktura</dt><dd>${esc(i.invoiceNo)}</dd>`:""}${i.lot?`<dt>Partia</dt><dd>${esc(i.lot)}</dd>`:""}</dl></div></div>
      ${(i.photos||[]).length?`<div class="photos" style="margin-top:10px">${i.photos.map((r,k)=>`<div class="ph"><img alt="Zdjęcie ${k+1}" data-ref='${esc(JSON.stringify(r))}' data-act="zoom"></div>`).join("")}</div>`:""}
      ${jhkItemHtml(i)}
      <div class="row" style="margin-top:10px"><button class="btn sm" data-act="copyItem" data-id="${esc(i.id)}">${ICONS.copy}Kopiuj opis</button><button class="btn sm" data-act="editFromBatch" data-id="${esc(i.id)}">Edytuj</button><button class="btn sm ghost" data-act="unbatch" data-id="${esc(i.id)}">Usuń ze zgłoszenia</button></div>
    </div>`, i=>`<h3 class="ordh" style="margin:16px 0 8px">${esc(orderLabel(i))}</h3>`);
}
async function saveBatch(){
  const b=clone(curBatch()); const ns=$("#bStatus").value;
  const wasShip=b.status!=="draft", willShip=ns!=="draft";
  if(baseOn() && wasShip!==willShip){
    const its=batchItems(b).filter(i=>i.productId&&!i.manual); const q=its.reduce((s,i)=>s+(Number(i.qty)||0),0);
    const msg=willShip?`Zdjąć ${q} szt. (${its.length} poz.) z magazynu „${whName(st.settings.base.to)}” w Base? Towar uznajemy za odesłany do dystrybutora.`:`Przywrócić ${q} szt. na magazyn „${whName(st.settings.base.to)}” w Base? Zgłoszenie wraca do statusu Robocze.`;
    if(!await confirmBox(msg, willShip?"Zdejmij z magazynu":"Przywróć")) { $("#bStatus").value=b.status; return; }
  }
  if(ns==="sent" && b.status!=="sent" && !b.sentAt) b.sentAt=now();
  b.status=ns; b.distributorRef=$("#bRef").value.trim(); b.note=$("#bNote").value.trim(); b.resolution=$("#bRes").value; b.updatedAt=now();
  try{ await Store.set("batches/"+b.id,b); const ix=st.batches.findIndex(x=>x.id===b.id); st.batches[ix]=b;
    if(baseOn() && wasShip!==willShip){ for(const i of batchItems(b)) await Sync.markBase(i.id); toast(willShip?"Zapisano. Zdejmuję towar z magazynu uszkodzonych w Base…":"Zapisano. Przywracam towar na magazyn uszkodzonych…"); }
    else toast("Zapisano zgłoszenie");
    render(); }catch(e){ toast("Nie udało się zapisać", true); }
}
async function unbatch(id){
  const b=clone(curBatch()); const i=st.items.find(x=>x.id===id); if(!b||!i) return;
  if(baseOn() && i.base && i.base.shipped>0 && !await confirmBox(`Usunąć pozycję ze zgłoszenia? ${i.base.shipped} szt. wróci na stan magazynu „${whName(st.settings.base.to)}” w Base.`,"Usuń ze zgłoszenia")) return;
  b.itemIds=b.itemIds.filter(x=>x!==id); b.updatedAt=now(); const ni=clone(i); ni.status="new"; ni.batchId=null; ni.batchNumber=null; ni.updatedAt=now();
  await Store.set("batches/"+b.id,b); await Store.set("items/"+id,ni); upsertLocal(ni); st.batches[st.batches.findIndex(x=>x.id===b.id)]=b; if(ni.base&&ni.base.shipped>0) await Sync.markBase(id); refresh(); toast("Pozycja wróciła do listy „Do zgłoszenia”");
}
async function deleteBatch(){
  const b=curBatch(); const sh=batchItems(b||{}).some(i=>i.base&&i.base.shipped>0);
  if(!b||!await confirmBox(`Usunąć zgłoszenie ${b.number}?${sh&&baseOn()?` Odesłany towar wróci na stan magazynu „${whName(st.settings.base.to)}” w Base.`:""}`,"Usuń",true)) return;
  busy("Usuwanie…");
  try{
    const its=batchItems(b);
    for(const i of its){ const ni=clone(i); ni.status="new"; ni.batchId=null; ni.batchNumber=null; ni.updatedAt=now(); await Store.set("items/"+ni.id,ni); upsertLocal(ni); }
    await Store.del("batches/"+b.id); st.batches=st.batches.filter(x=>x.id!==b.id);
    for(const i of its){ if(i.base&&i.base.shipped>0) await Sync.markBase(i.id); } busy(); go("batches");
  }catch(e){ busy(); toast("Nie udało się usunąć", true); }
}


/* ---------- Base: przesunięcia międzymagazynowe ---------- */
const BASE_SOFT=new Set(["limit","integration_missing","integration_error","base_off","bad_request","not_found","forbidden"]);
async function baseCall(op, payload){ try{ return await Sync.call(op, payload, 120000); }catch(e){ if(BASE_SOFT.has(e.code)) return {done:false, error:e.message}; throw e; } }
function baseOn(){ const b=st.settings.base; return !!(b && b.enabled && b.from && b.to); }
function whName(id){ const w=((st.settings.base||{}).warehouses||[]).find(x=>String(x.id)===String(id)); return w?w.name:String(id||""); }
function shipActive(item){ const b=item&&item.batchId?st.batches.find(x=>x.id===item.batchId):null; return !!(b && b.status!=="draft"); }
async function baseReconcile(t){
  const cfg=st.settings.base, out=Sync.out.base;
  let item=t.del?null:await Local.get("items/"+t.id);
  if(!t.del && !item){ delete out[t.id]; await Sync.saveOut(); return; }
  const b=item ? Object.assign({moved:0,shipped:0,docs:[],pend:null,err:""}, item.base||{}) : {moved:t.moved||0, shipped:0, docs:[], pend:t.pend||null, err:""};
  const pid=item?item.productId:t.productId; const name=item?item.name:t.name;
  const save=async()=>{ if(item){ const cur=await Local.get("items/"+item.id); if(cur){ cur.base=b; await Local.set("items/"+cur.id,cur); Sync.out.paths["items/"+cur.id]=uid(); upsertLocal(cur); item=cur; } } await Sync.saveOut(); };
  if(!pid || (item && item.manual)){ b.err="Produkt spoza bazy Base, przesuń go ręcznie."; delete out[t.id]; await save(); return; }
  const fail=async(msg)=>{ b.err=msg||"Błąd Base"; t.failed=true; t.error=b.err; if(!item){ t.pend=b.pend; t.moved=b.moved; } out[t.id]=t; await save(); };
  for(let guard=0; guard<8; guard++){
    const qty=item?Math.max(0,Number(item.qty)||0):0;
    const wantMoved=qty, wantShip=(item&&shipActive(item))?qty:0;
    // kolejność: najpierw cofnięcie wysyłki, potem przesunięcie, potem wysyłka
    let next=null;
    if(item && wantShip<b.shipped) next={kind:"ship", dir:"back", qty:b.shipped-wantShip};
    else if(wantMoved!==b.moved) next={kind:"move", dir:wantMoved>b.moved?"out":"back", qty:Math.abs(wantMoved-b.moved)};
    else if(item && wantShip>b.shipped) next={kind:"ship", dir:"out", qty:wantShip-b.shipped};
    if(b.pend && b.pend.stage<3 && (!next || (b.pend.kind||"move")!==next.kind || b.pend.dir!==next.dir || b.pend.qty!==next.qty)){
      if(b.pend.docId) b.docs.push({n:b.pend.number||("#"+b.pend.docId), id:b.pend.docId, qty:b.pend.qty, dir:b.pend.dir, kind:b.pend.kind||"move", at:now(), abandoned:true});
      b.pend=null; await save();
    }
    if(!b.pend){
      if(!next) break;
      let from="", to="", type=4;
      if(next.kind==="move"){ from=next.dir==="out"?cfg.from:cfg.to; to=next.dir==="out"?cfg.to:cfg.from; type=4; }
      else if(next.dir==="out"){ from=cfg.to; to=""; type=2; }   // wydanie z magazynu uszkodzonych
      else { from=""; to=cfg.to; type=0; }                       // zwrot na magazyn uszkodzonych
      b.pend=Object.assign(next,{from, to, type, docId:null, number:"", stage:0, mode:cfg.mode==="docs"?"docs":"stock", op:uid()});
      await save();
    }
    const p=b.pend; const isShip=p.kind==="ship";
    Sync.note=isShip?"Zdejmowanie z magazynu uszkodzonych…":"Przesunięcie w Base…"; updateChip();
    const apply=()=>{ if(isShip) b.shipped += p.dir==="out"?p.qty:-p.qty; else b.moved += p.dir==="out"?p.qty:-p.qty; };
    const label=isShip?(p.dir==="out"?"odesłano do dystrybutora":"cofnięto odesłanie"):"zmiana stanów";
    if(p.mode==="stock"){
      const r=await baseCall("baseStockMove",{opId:p.op, itemId:t.id, kind:p.kind||"move", dir:p.dir, qty:p.qty});
      if(!r.done){ b.pend=null; await fail(r.error); return; }
      apply(); b.docs.push({n:label+" "+fmtDate(now()), qty:p.qty, dir:p.dir, kind:p.kind, at:now(), stock:true, after:r.after});
      b.pend=null; b.err=""; await save(); continue;
    }
    const r=await baseCall("baseTransfer",{opId:p.op, itemId:t.id, kind:p.kind||"move", dir:p.dir, qty:p.qty, docId:p.docId, number:p.number, stage:p.stage});
    if("docId" in r){ p.docId=r.docId; p.number=r.number; p.stage=r.stage; }
    if(!r.done){ await fail(r.error); return; }
    apply(); b.docs.push({n:p.number||("#"+p.docId), id:p.docId, qty:p.qty, dir:p.dir, kind:p.kind, at:now(), draft:p.stage<3});
    b.pend=null; b.err=""; await save();
  }
  delete out[t.id]; await save();
}
function baseStatusHtml(i){
  if(!st.settings.base || !st.settings.base.enabled) return "";
  const b=i.base||{}; const task=(Sync.out.base||{})[i.id];
  let h=`<div class="notice ${b.err?"":"info"}" style="margin-top:12px"><b>Base:</b> `;
  if(b.moved>0) h+=`przesunięto ${esc(b.moved)} szt. do magazynu „${esc(whName(st.settings.base.to))}”. `;
  if(b.shipped>0) h+=`Odesłano do dystrybutora i zdjęto z tego magazynu: ${esc(b.shipped)} szt. `;
  else if(!b.err && !(b.moved>0)) h+=`towar nie został jeszcze przesunięty. `;
  else if(!b.err) h+=`Nie odesłano jeszcze do dystrybutora. `;
  if((b.docs||[]).length) h+=`<br><span class="small">${b.docs.some(d=>!d.stock)?"Dokumenty":"Historia"}: ${b.docs.map(d=>`${esc(d.n)} (${d.kind==="ship"?(d.dir==="out"?"wydano ":"zwrot "):""}${d.dir==="out"||d.kind==="ship"?"":"−"}${esc(d.qty)} szt.${d.abandoned?", niezatwierdzony szkic – usuń go w Base":d.draft?", szkic":""})`).join(", ")}</span>`;
  if(task && !task.failed) h+=`<br><span class="small">Czeka na wysłanie do Base.</span>`;
  if(b.err) h+=`<br><span style="color:var(--danger)">${esc(b.err)}</span><div style="margin-top:8px"><button class="btn sm" data-act="baseRetry" data-id="${esc(i.id)}">Ponów</button></div>`;
  return h+`</div>`;
}
function basePanel(){
  const b=st.settings.base||{}; const wh=b.warehouses||[];
  const failed=Object.values((Sync.out&&Sync.out.base)||{}).filter(t=>t.del&&t.failed);
  const opts=cur=>`<option value="">Wybierz…</option>${wh.map(w=>`<option value="${esc(w.id)}" ${String(w.id)===String(cur)?"selected":""}>${esc(w.name)}${w.isDefault?" (domyślny)":""}</option>`).join("")}`;
  return `<h2 id="base">Integracja z Base</h2>
  <div class="panel stack">
    <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="bEnabled" ${b.enabled?"checked":""} style="width:22px;height:22px"><span>Przesuwaj uszkodzony towar między magazynami w Base</span></label>
    <div class="row"><button class="btn" data-act="baseWh">Pobierz magazyny z Base</button><span class="muted small">${wh.length?`${wh.length} magazynów`:"Najpierw pobierz listę magazynów."}</span></div>
    <div class="grid2" id="baseSel">
      <label class="field"><span>Z magazynu (towar sprawny)</span><select class="inp" id="bFrom">${opts(b.from)}</select></label>
      <label class="field"><span>Do magazynu (uszkodzone / outlet)</span><select class="inp" id="bTo">${opts(b.to)}</select></label>
    </div>
    <div class="field"><span>Sposób przesunięcia</span><div class="chips">
      <label><input type="radio" name="bMode" value="stock" ${b.mode!=="docs"?"checked":""}><span>Zmiana stanów (bez dokumentów)</span></label>
      <label><input type="radio" name="bMode" value="docs" ${b.mode==="docs"?"checked":""}><span>Dokument MM (wymaga ścisłej kontroli w Base)</span></label>
    </div></div>
    <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="bConfirm" ${b.confirm!==false?"checked":""} style="width:22px;height:22px"><span>Tryb MM: zatwierdzaj dokumenty automatycznie (bez tego zostają szkicami)</span></label>
    ${failed.length?`<div class="notice">Nie udało się cofnąć przesunięć dla ${failed.length} usuniętych pozycji: ${failed.map(t=>esc(t.name)+" ("+esc(t.error||"")+")").join("; ")}<div style="margin-top:8px"><button class="btn sm" data-act="baseRetryAll">Ponów</button></div></div>`:""}
    <p class="muted small">Magazyny, produkt i dopuszczalną ilość ustala serwer na podstawie zapisanej pozycji – aplikacja nie może zlecić dowolnej zmiany stanów. Po zapisaniu pozycji aplikacja przenosi w Base dokładnie ten produkt i tę ilość do magazynu uszkodzonych: w trybie „zmiana stanów” przez aktualizację stanów obu magazynów, w trybie MM przez dokument przesunięcia. Zmiana ilości lub usunięcie pozycji robi korektę. Token Base jest wyłącznie na serwerze.</p>
  </div>`;
}


/* ---------- API dystrybutora: przypisanie zamówień i faktur (wywołania tylko przez backend) ---------- */
function jhkKey(i){ const e=normEan(i.ean); return e?"e:"+e:(supSku(i)?"c:"+supSku(i).toLowerCase().replace(/[^a-z0-9]/g,""):""); }
function jhkFmtDate(d){ if(!d) return ""; const x=new Date(d); return isNaN(x)?String(d).slice(0,10):`${pad(x.getDate())}.${pad(x.getMonth()+1)}.${x.getFullYear()}`; }
function jhkApply(it, c, cands, short){
  if(c.kind==="invoice"){   // produkt znaleziony tylko na fakturze (bez dokumentu zamówienia)
    it.jhk={orderId:c.id, order:"", kind:"invoice", date:c.d, qtyInOrder:c.q, invoices:[c.n], short:!!short, cands:(cands||[]).slice(0,10), at:now()};
    it.invoiceNo=c.n; it.updatedAt=now(); return;
  }
  it.jhk={orderId:c.id, order:c.n, date:c.d, qtyInOrder:c.q, invoices:c.inv||[], short:!!short, cands:(cands||[]).slice(0,10), at:now()};
  it.orderNo=c.n; it.invoiceNo=(c.inv||[]).join(", "); it.updatedAt=now();
}
async function jhkAssign(items){
  if(!Sync.on()){ toast("Wymaga zalogowania i internetu", true); return; }
  items=items.filter(i=>jhkKey(i)); if(!items.length){ toast("Pozycje nie mają EAN ani nazwy z Subiekta", true); return; }
  const prods={}; items.forEach(i=>{ const k=jhkKey(i); prods[k]={key:k, ean:i.ean||"", code:supSku(i)||""}; });
  busy("Szukanie w zamówieniach dystrybutora… pierwsze wyszukiwanie może potrwać do kilku minut");
  let r;
  try{
    for(let round=0; round<5; round++){      // dokumenty, których pozycje nie zdążyły się pobrać, dociągamy w kolejnych rundach
      r=await Sync.call("jhkFind",{products:Object.values(prods), months:Number((st.settings.jhk||{}).months)||6},330000);
      if(!(r.stats && r.stats.pending>0)) break;
      if(r.stats.warning) await sleep(5000);
      busy(`Pobieram pozycje dokumentów dystrybutora… zostało ${r.stats.pending}`);
    }
  }
  catch(e){ busy(); toast(e.message, true); return; }
  // ilości już zajęte przez inne pozycje (poza przypisywanymi teraz)
  const ids=new Set(items.map(i=>i.id)); const used={};
  st.items.forEach(x=>{ if(ids.has(x.id)||!x.jhk||!x.jhk.orderId) return; const k=x.jhk.orderId+"|"+jhkKey(x); used[k]=(used[k]||0)+(Number(x.qty)||1); });
  let ok=0, short=0, none=0;
  const sorted=[...items].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const candsOf=i=>{ const limit=new Date(new Date(i.createdAt).getTime()+86400000); return (r.results[jhkKey(i)]||[]).filter(c=>!c.d||new Date(c.d)<=limit); };
  const later=[];
  // przebieg 1: pozycje, które mieszczą się w ilości zamówienia (od najnowszego zamówienia)
  for(const i of sorted){
    const k=jhkKey(i), need=Number(i.qty)||1, cands=candsOf(i);
    const pick=cands.find(c=>c.q-(used[c.id+"|"+k]||0)>=need);
    if(!pick){ later.push(i); continue; }
    used[pick.id+"|"+k]=(used[pick.id+"|"+k]||0)+need;
    const it=clone(st.items.find(x=>x.id===i.id)||i); jhkApply(it, pick, cands, false); ok++;
    await Store.set("items/"+it.id, it); upsertLocal(it);
  }
  // przebieg 2: pozostałe – najnowsze zamówienie z tym produktem, z ostrzeżeniem
  for(const i of later){
    const cands=candsOf(i); const it=clone(st.items.find(x=>x.id===i.id)||i);
    if(!cands.length){ it.jhk={none:true, at:now(), cands:[]}; none++; }
    else { jhkApply(it, cands[0], cands, true); short++; }
    await Store.set("items/"+it.id, it); upsertLocal(it);
  }
  for(const b of st.batches){ const its=batchItems(b); if(!its.some(x=>ids.has(x.id))) continue;
    const nb=clone(b); nb.orderNo=[...new Set(its.map(x=>x.orderNo).filter(Boolean))].join(", "); nb.updatedAt=now(); await Store.set("batches/"+nb.id, nb); Object.assign(b,nb); }
  busy();
  const kinds=r.stats&&r.stats.kinds?Object.entries(r.stats.kinds).map(([k,v])=>`${k}: ${v}`).join(", "):"";
  const notFound=st.items.filter(x=>ids.has(x.id) && x.jhk && x.jhk.none).map(x=>x.name+(x.ean?` (${x.ean})`:""));
  modal(`<h2>Przypisano zamówienia</h2>${notFound.length?`<p class="small">Nie znaleziono: ${esc(notFound.slice(0,20).join("; "))}${notFound.length>20?"…":""}. Sprawdź je w Ustawieniach → „Sprawdź produkt w dokumentach”.</p>`:""}<p>Dopasowano: <b>${ok}</b>${short?`, z ostrzeżeniem o ilości: <b>${short}</b>`:""}${none?`, bez zamówienia: <b>${none}</b>`:""}.</p>
  ${r.stats&&r.stats.warning?`<div class="notice small">Serwer dystrybutora chwilowo nie odpowiadał (${esc(r.stats.warning)}). Użyto dokumentów już pobranych – uruchom przypisanie ponownie za kilka minut.</div>`:""}
  <p class="muted small">Przeszukano ${esc(r.stats?r.stats.docs:0)} dokumentów dystrybutora (${esc(kinds)}).${r.stats&&r.stats.pending?` ${esc(r.stats.pending)} dokumentów czeka jeszcze na pobranie pozycji – uruchom przypisanie ponownie.`:""}</p>
  ${short?`<p class="small">„Ilość większa niż w zamówieniu” oznacza, że żadne zamówienie nie miało wystarczającej liczby sztuk. Sprawdź te pozycje i w razie potrzeby wybierz inne zamówienie.</p>`:""}
  <div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="closeModal">OK</button></div>`);
  refresh();
}
function jhkItemHtml(i){
  if(!(st.settings.jhk||{}).enabled) return "";
  const j=i.jhk; if(!j) return `<div class="muted small" style="margin-top:6px">Zamówienie u dystrybutora: nie przypisano.</div>`;
  if(j.none) return `<div class="small" style="margin-top:6px;color:var(--danger)">Nie znaleziono zamówienia u dystrybutora z tym produktem.</div>`;
  const opts=(j.cands||[]).map(c=>`<option value="${esc(c.id)}" ${c.id===j.orderId?"selected":""}>${esc(c.n)} – ${esc(jhkFmtDate(c.d))}, ${esc(c.q)} szt.${c.inv&&c.inv.length?" – "+esc(c.inv.join(", ")):""}</option>`).join("");
  return `<div class="small" style="margin-top:8px"><b>Dystrybutor:</b> ${j.kind==="invoice"?`faktura ${esc((j.invoices||[])[0]||"")} (brak dokumentu zamówienia)`:`zamówienie ${esc(j.order)}`} z ${esc(jhkFmtDate(j.date))} (w dokumencie ${esc(j.qtyInOrder)} szt.)${j.invoices&&j.invoices.length?`, faktura ${esc(j.invoices.join(", "))}`:", faktura: brak"}
  ${j.short?`<br><span style="color:var(--warn);font-weight:600">Ilość większa niż w zamówieniu – sprawdź.</span>`:""}
  ${(j.cands||[]).length>1?`<label class="field" style="margin-top:6px"><span>Zmień zamówienie</span><select class="inp" data-jhkpick="${esc(i.id)}">${opts}</select></label>`:""}</div>`;
}
async function jhkPick(id, docId){
  const it=clone(st.items.find(x=>x.id===id)); if(!it||!it.jhk) return;
  const c=(it.jhk.cands||[]).find(x=>x.id===docId); if(!c) return;
  jhkApply(it, c, it.jhk.cands, (Number(c.q)||0)<(Number(it.qty)||1)); await Store.set("items/"+id, it); upsertLocal(it);
  const b=it.batchId&&st.batches.find(x=>x.id===it.batchId); if(b){ const nb=clone(b); nb.orderNo=[...new Set(batchItems(nb).map(x=>x.id===id?it.orderNo:x.orderNo).filter(Boolean))].join(", "); await Store.set("batches/"+nb.id,nb); Object.assign(b,nb); }
  toast(`Przypisano ${c.n}`); refresh();
}
function jhkPanel(){
  const j=st.settings.jhk||{};
  return `<h2 id="jhk">Zamówienia u dystrybutora (API)</h2>
  <div class="panel stack">
    <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="jEnabled" ${j.enabled?"checked":""} style="width:22px;height:22px"><span>Wyszukuj zamówienia i faktury u dystrybutora dla reklamowanych produktów</span></label>
    <label class="field" style="max-width:320px"><span>Przeszukuj zamówienia z ostatnich (miesięcy)</span><input class="inp" type="number" min="1" max="24" id="jMonths" value="${esc(j.months||6)}"></label>
    <div class="row"><button class="btn" data-act="jhkDiag">Test połączenia z API dystrybutora</button></div>
    <div class="row"><input class="inp" id="jProbe" style="max-width:260px" inputmode="numeric" placeholder="EAN produktu do sprawdzenia"><button class="btn" data-act="jhkProbe">Sprawdź produkt w dokumentach</button></div>
    <p class="muted small">Klucze API dystrybutora są wyłącznie na serwerze (Właściwości skryptu), aplikacja ich nie zna. Produkty są dopasowywane po EAN albo nazwie z Subiekta, od najnowszego zamówienia, z uwzględnieniem ilości w zamówieniu i sztuk przypisanych już do innych reklamacji.</p>
  </div>`;
}

/* ---------- texts & exports ---------- */
const EXPORT_COLS=[
  {k:"number",l:"Nr zgłoszenia",f:(i,b)=>b?b.number:"",def:1},
  {k:"bstatus",l:"Status zgłoszenia",f:(i,b)=>b?BATCH_STATUS[b.status]:"Do zgłoszenia",def:0},
  {k:"distributor",l:"Dystrybutor",def:1},
  {k:"orderNo",l:"Nr zamówienia",def:1},
  {k:"deliveryNo",l:"Nr dostawy / WZ",def:1},
  {k:"invoiceNo",l:"Nr faktury",def:1},
  {k:"ean",l:"EAN",def:1},
  {k:"sku",l:"SKU (moje)",def:1},
  {k:"supplierSku",l:"Nazwa z Subiekta",f:i=>supSku(i),def:1},
  {k:"name",l:"Nazwa produktu",f:i=>repName(i),def:1,fixed:1},
  {k:"category",l:"Kategoria",def:0},
  {k:"producer",l:"Producent",def:0},
  {k:"qty",l:"Ilość",def:1},
  {k:"defectType",l:"Rodzaj wady",def:1},
  {k:"description",l:"Opis wady",def:1},
  {k:"resolution",l:"Oczekiwane rozpatrzenie",def:1},
  {k:"lot",l:"Partia",def:1},
  {k:"location",l:"Lokalizacja",def:0},
  {k:"photos",l:"Zdjęcia",f:i=>(i.photos||[]).length,def:1},
  {k:"createdAt",l:"Data stwierdzenia wady",f:i=>fmtDate(i.createdAt),def:1},
  {k:"notes",l:"Uwagi wewnętrzne",def:0}
];
const DEFAULT_EXPORT=EXPORT_COLS.filter(c=>c.def).map(c=>c.k);
function repName(i){ return st.settings.reportName==="own" ? i.name : (supSku(i)||i.name); }
function exportOn(k){ if(st.settings.reportName!=="own" && (k==="sku"||k==="supplierSku")) return false; const c=EXPORT_COLS.find(x=>x.k===k); if(c&&c.fixed) return true; const ef=st.settings.exportFields; return Array.isArray(ef)?ef.includes(k):!!(c&&c.def); }
const colVal=(c,i,b)=>c.f?c.f(i,b):(i[c.k]??"");
function itemText(i, n, skipDoc){
  const on=exportOn; const L=[`${n?n+". ":""}${repName(i)}`]; const ss=supSku(i);
  const codes=[on("ean")&&i.ean?`EAN ${i.ean}`:"", on("sku")&&i.sku?`SKU ${i.sku}`:"", on("supplierSku")&&ss?`Subiekt: ${ss}`:""].filter(Boolean).join(", "); if(codes) L.push(`   ${codes}`);
  if(on("qty")) L.push(`   Ilość: ${i.qty} szt.`);
  if(on("defectType")&&i.defectType) L.push(`   Wada: ${i.defectType}`);
  if(on("description")&&i.description) L.push(`   Opis: ${i.description}`);
  if(!skipDoc&&on("orderNo")&&i.orderNo) L.push(`   Zamówienie: ${i.orderNo}`);
  if(!skipDoc&&on("invoiceNo")&&i.invoiceNo) L.push(`   Faktura: ${i.invoiceNo}`);
  if(on("lot")&&i.lot) L.push(`   Partia: ${i.lot}`);
  if(on("deliveryNo")&&i.deliveryNo) L.push(`   Dostawa/WZ: ${i.deliveryNo}`);
  if(on("location")&&i.location) L.push(`   Lokalizacja: ${i.location}`);
  if(on("notes")&&i.notes) L.push(`   Uwagi: ${i.notes}`);
  if(on("photos")&&i.photos&&i.photos.length) L.push(`   Zdjęcia: ${i.photos.length} w załączniku`);
  return L.join("\n");
}
function batchText(b){
  const its=batchItems(b); const sec=exportOn("orderNo") && its.some(i=>i.orderNo);
  let t=`Zgłoszenie reklamacyjne ${b.number}\n`;
  if(!sec){ const inv=[...new Set(its.map(i=>i.invoiceNo).filter(Boolean))]; if(exportOn("invoiceNo")&&inv.length) t+=`Faktura: ${inv.join(", ")}\n`; }
  t+=`Uszkodzenia stwierdzone przy przyjęciu towaru na magazyn.\n\n`;
  if(sec){ let last=null; t+=its.map((i,k)=>{ let h=""; if((i.orderNo||"")!==last){ last=i.orderNo||""; const lab=i.orderNo?`Zamówienie ${i.orderNo}${exportOn("invoiceNo")&&i.invoiceNo?`, faktura ${i.invoiceNo}`:""}`:"Bez numeru zamówienia"; h=`${k?"\n":""}=== ${lab} ===\n\n`; } return h+itemText(i,k+1,true); }).join("\n\n"); }
  else t+=its.map((i,k)=>itemText(i,k+1)).join("\n\n");
  if(exportOn("resolution")&&b.resolution) t+=`\n\nOczekiwany sposób rozpatrzenia: ${b.resolution}`;
  if(b.note) t+=`\n\n${b.note}`;
  return t;
}
function contactText(){ const c=st.settings.company; return [c.name,c.contact,c.phone,c.email].filter(Boolean).join("\n"); }
async function copyText(t){
  try{ await navigator.clipboard.writeText(t); toast("Skopiowano do schowka"); return; }catch(e){}
  const ta=document.createElement("textarea"); ta.value=t; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); let ok=false; try{ ok=document.execCommand("copy"); }catch(e){} ta.remove();
  if(ok){ toast("Skopiowano do schowka"); return; }
  modal(`<h2>Skopiuj tekst</h2><p class="muted small">Schowek jest zablokowany w tym widoku. Zaznacz tekst i skopiuj go ręcznie.</p><textarea class="inp" style="min-height:240px" readonly>${esc(t)}</textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-act="closeModal">Zamknij</button></div>`);
  setTimeout(()=>{ const x=$(".modal textarea"); x&&x.select(); },60);
}
function toCsv(items, extra){
  const cols=EXPORT_COLS.filter(c=>exportOn(c.k));
  // ochrona przed wstrzyknięciem formuł do Excela (=, +, -, @ na początku komórki)
  const q=v=>{ let x=String(v??"").replace(/\r?\n/g," "); if(/^[=+\-@\t\r]/.test(x)) x="'"+x; return `"${x.replace(/"/g,'""')}"`; };
  const head=[...cols.map(c=>c.l==="Zdjęcia"?"Liczba zdjęć":c.l), ...(extra?[extra.name]:[])];
  const lines=[head.map(q).join(";")];
  for(const i of items){ const b=i.batchId?st.batches.find(x=>x.id===i.batchId):null; lines.push([...cols.map(c=>colVal(c,i,b)), ...(extra?[extra.fn(i)]:[])].map(q).join(";")); }
  return "\ufeff"+lines.join("\r\n");
}
async function saveFile(filename, data){
  const blob=data instanceof Blob?data:new Blob([data],{type:"text/plain;charset=utf-8"}); const u=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=u; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),4000);
}
const safeName=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[łŁ]/g,"l").replace(/[^A-Za-z0-9._-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,60);
async function zipBatch(){
  const b=curBatch(); if(!b) return; if(typeof JSZip==="undefined"){ toast("Nie wczytano modułu ZIP. Sprawdź połączenie.", true); return; }
  const its=batchItems(b); const zip=new JSZip(); const dir=zip.folder("zdjecia"); const names={}; let total=its.reduce((s,i)=>s+(i.photos||[]).length,0), done=0, failed=0;
  try{
    for(let k=0;k<its.length;k++){ const i=its[k]; names[i.id]=[];
      for(let j=0;j<(i.photos||[]).length;j++){
        busy(`Pakowanie zdjęć ${++done} z ${total}…`);
        const fn=`${pad(k+1)}_${safeName(i.ean||i.sku||"bez-kodu")}_${j+1}.jpg`;
        try{ dir.file(fn, await Store.photoBlob(i.photos[j])); names[i.id].push(fn); }catch(e){ failed++; }
      }
    }
    busy("Tworzenie archiwum…");
    zip.file(`${b.number}.csv`, toCsv(its, exportOn("photos")?{name:"Pliki zdjęć",fn:i=>(names[i.id]||[]).join(", ")}:null));
    zip.file(`${b.number}_opis.txt`, batchText(b)+(contactText()?`\n\nKontakt:\n${contactText()}`:""));
    const srcs={}; for(const id in names) srcs[id]=names[id].map(n=>({src:"zdjecia/"+n, href:"zdjecia/"+n}));
    zip.file(`${b.number}_raport.html`, reportHtml(b, its, srcs, false));
    const blob=await zip.generateAsync({type:"blob"});
    busy(); await saveFile(`${safeName(b.number)}_${safeName(b.distributor)}.zip`, blob);
    if(failed) toast(`Nie udało się pobrać ${failed} zdjęć`, true);
  }catch(e){ busy(); console.error(e); toast("Nie udało się utworzyć paczki", true); }
}
async function pdfBatch(){
  const b=curBatch(); if(!b) return;
  let w=null; try{ w=window.open("","_blank"); }catch(e){}
  if(w){ try{ w.document.write("<p style='font-family:sans-serif;padding:20px'>Przygotowywanie raportu…</p>"); }catch(e){} }
  const its=batchItems(b); const srcs={}; let failed=0;
  try{
    if(exportOn("photos")){
      const total=its.reduce((s,i)=>s+(i.photos||[]).length,0); let n=0;
      for(const i of its){ srcs[i.id]=[]; for(const r of (i.photos||[])){ busy(`Przygotowywanie zdjęć ${++n} z ${total}…`);
        try{ const bl=await compress(await Store.photoBlob(r), 900, 0.78); const d=await new Promise(res=>{ const fr=new FileReader(); fr.onload=()=>res(fr.result); fr.readAsDataURL(bl); }); srcs[i.id].push({src:d}); }catch(e){ failed++; } } }
    }
    busy(); const html=reportHtml(b, its, srcs, true);
    if(w){ try{ w.document.open(); w.document.write(html); w.document.close(); const pb=w.document.getElementById("printBtn"); if(pb) pb.addEventListener("click",()=>w.print()); setTimeout(()=>{ try{ w.focus(); w.print(); }catch(_){} },500); if(failed) toast(`Pominięto ${failed} zdjęć`, true); return; }catch(e){ try{ w.close(); }catch(_){} } }
    toast("Przeglądarka zablokowała nowe okno. Pobieram raport jako plik HTML: otwórz go i wybierz Drukuj → Zapisz jako PDF.", true);
    await saveFile(`${safeName(b.number)}_raport.html`, html);
  }catch(e){ busy(); console.error(e); toast("Nie udało się przygotować raportu", true); try{ w&&w.close(); }catch(_){} }
}
function reportHtml(b, its, srcs, autoPrint){
  const c=st.settings.company; const on=exportOn;
  const meta=[];
  if(on("distributor")) meta.push(["Dystrybutor", `<b>${esc(b.distributor||"—")}</b>`]);
  if(on("orderNo")&&b.orderNo) meta.push(["Zamówienie / dokument", `<b>${esc(b.orderNo)}</b>`]);
  const inv=[...new Set(its.map(i=>i.invoiceNo).filter(Boolean))]; if(on("invoiceNo")&&inv.length) meta.push(["Faktura", esc(inv.join(", "))]);
  if(b.distributorRef) meta.push(["Nr reklamacji dystrybutora", esc(b.distributorRef)]);
  if(on("resolution")&&b.resolution) meta.push(["Oczekiwane rozpatrzenie", esc(b.resolution)]);
  meta.push(["Data zgłoszenia", fmtDate(b.createdAt)]);
  if(c.name) meta.push(["Zgłaszający", esc([c.name,c.contact,c.phone,c.email].filter(Boolean).join(", "))]);
  const detail=[["ean","EAN",i=>i.ean],["sku","SKU",i=>i.sku],["supplierSku","Nazwa z Subiekta",i=>supSku(i)],["category","Kategoria",i=>i.category],["producer","Producent",i=>i.producer],["orderNo","Zamówienie",i=>i.orderNo],["deliveryNo","Dostawa / WZ",i=>i.deliveryNo],["invoiceNo","Faktura",i=>i.invoiceNo],["lot","Partia",i=>i.lot],["location","Lokalizacja",i=>i.location],["createdAt","Stwierdzono",i=>fmtDate(i.createdAt)],["notes","Uwagi",i=>i.notes]].filter(([k])=>on(k));
  const showDef=on("defectType")||on("description"), showQty=on("qty"), showPh=on("photos");
  const sec=on("orderNo") && its.some(i=>i.orderNo); const ncol=2+(showQty?1:0)+(showDef?1:0)+(showPh?1:0);
  const detailRow=sec?detail.filter(([k])=>k!=="orderNo"&&k!=="invoiceNo"):detail;
  let lastOrd=null;
  const rows=its.map((i,k)=>`${sec&&(i.orderNo||"")!==lastOrd?(lastOrd=i.orderNo||"",`<tr class="oh"><td colspan="${ncol}">${esc(i.orderNo?`Zamówienie ${i.orderNo}${on("invoiceNo")&&i.invoiceNo?` · faktura ${i.invoiceNo}`:""}`:"Bez numeru zamówienia")}</td></tr>`):""}<tr><td>${k+1}</td><td><b>${esc(repName(i))}</b>${detailRow.map(([,l,f])=>{ const v=f(i); return v?`<br><span class="l">${l}:</span> ${esc(v)}`:""; }).join("")}</td>${showQty?`<td class="n">${esc(i.qty)}</td>`:""}${showDef?`<td>${on("defectType")?`<b>${esc(i.defectType)}</b>`:""}${on("description")&&i.description?`<br>${esc(i.description)}`:""}</td>`:""}${showPh?`<td class="ph">${(srcs[i.id]||[]).map(s=>s.href?`<a href="${esc(s.href)}"><img src="${esc(s.src)}" alt=""></a>`:`<img src="${esc(s.src)}" alt="">`).join("")}</td>`:""}</tr>`).join("");
  return `<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Zgłoszenie ${esc(b.number)}</title><style>
@page{size:A4;margin:14mm}body{font-family:Arial,Helvetica,sans-serif;margin:24px;color:#111;font-size:13px}h1{font-size:20px;margin:0 0 10px}
table{border-collapse:collapse;width:100%}.items{margin-top:14px}.items td,.items th{border:1px solid #999;padding:6px;vertical-align:top;text-align:left}.items th{background:#eee}
.oh td{background:#f3f3f3;font-weight:bold;border-top:2px solid #555}.meta{width:auto}.meta td{padding:2px 14px 2px 0}.l{color:#555}.n{text-align:center;font-weight:bold}.ph img{width:150px;height:150px;object-fit:cover;margin:2px;border:1px solid #ccc}
.bar{position:sticky;top:0;background:#fff;padding:8px 0;border-bottom:1px solid #ddd;margin-bottom:12px}.bar button{font-size:15px;padding:8px 14px}
@media print{body{margin:0}.bar{display:none}.ph img{width:115px;height:115px}tr{page-break-inside:avoid}}
</style></head><body>
${autoPrint?`<div class="bar"><button id="printBtn">Drukuj / zapisz jako PDF</button></div>`:""}
<h1>Zgłoszenie reklamacyjne ${esc(b.number)}</h1>
<table class="meta">${meta.map(([l,v])=>`<tr><td>${l}:</td><td>${v}</td></tr>`).join("")}</table>
${b.note?`<p>${esc(b.note)}</p>`:""}
<table class="items"><tr><th>Lp.</th><th>Produkt</th>${showQty?"<th>Ilość</th>":""}${showDef?"<th>Wada</th>":""}${showPh?"<th>Zdjęcia</th>":""}</tr>${rows}</table>
</body></html>`;
}

/* ---------- supplier SKU map ---------- */
const SUP_CHUNK=400;
const SUP_FIELDS=[["ean","EAN / kod kreskowy",["ean","kod kreskowy","podstawowy kod kreskowy","produkt_ean","kod ean","ean13"]],["sup","Nazwa z Subiekta (trafia do raportu)",["nazwa","nazwa towaru"]],["sym","Symbol (opcjonalnie – do wyszukiwania)",["symbol"]],["opis","Opis (opcjonalnie – do wyszukiwania)",["opis"]]];
function supIndex(){ st.sup.bySku=new Map(); st.sup.byEan=new Map(); for(const r of st.sup.rows){ if(r[0]) st.sup.bySku.set(String(r[0]).trim().toLowerCase(), r); const e=normEan(r[1]); if(e) st.sup.byEan.set(e, r); } }
async function loadSupMap(){ const meta=await Store.get("config/supmap"); let rows=[]; if(meta&&meta.chunks){ for(let i=0;i<meta.chunks;i++){ const c=await Store.get("config/supmap-"+i); if(c&&c.rows) rows=rows.concat(c.rows); } } st.sup.meta=meta; st.sup.rows=rows; supIndex(); }
/** Nazwa z Subiekta: najpierw ręczne powiązanie (links/<EAN>, wspólne dla wszystkich), potem plik z Subiekta po EAN. */
function supFor(sku, ean){ const e=normEan(ean); if(e && st.links && st.links.has(e)){ const l=st.links.get(e); return [l.symbol||"", e, l.name, ""]; } return (e && st.sup.byEan.get(e)) || null; }
function supSku(i){ return (i&&i.supplierSku) || (supFor(i&&i.sku, i&&i.ean)||[])[2] || ""; }
async function saveSupMap(rows, fileName){
  const old=st.sup.meta?st.sup.meta.chunks||0:0; const chunks=Math.ceil(rows.length/SUP_CHUNK);
  for(let c=0;c<chunks;c++){ busy(`Zapisywanie powiązań ${c+1} z ${chunks}…`); await Store.set("config/supmap-"+c,{rows:rows.slice(c*SUP_CHUNK,(c+1)*SUP_CHUNK)}); }
  for(let c=chunks;c<old;c++) await Store.del("config/supmap-"+c);
  if(rows.length) await Store.set("config/supmap",{chunks, count:rows.length, fileName:fileName||"", importedAt:now()}); else await Store.del("config/supmap");
  await loadSupMap();
}
function loadScript(src){ return new Promise((res,rej)=>{ const abs=new URL(src, location.href).href; if([...document.scripts].some(s=>s.src===abs)) return res(); const s=document.createElement("script"); s.src=src; s.onload=res; s.onerror=()=>rej(new Error("Nie udało się wczytać modułu. Sprawdź połączenie.")); document.head.appendChild(s); }); }
const EPP_TOWARY=["Typ","Symbol","Symbol u dostawcy","Kod kreskowy","Nazwa","Opis","Nazwa dla urządzeń fiskalnych","SWW/KU","PKWiU","Jednostka miary"];
function parseEpp(text){
  const lines=text.split(/\r?\n/); const blocks=[]; let sec=null, head=null, buf=null;
  const flush=()=>{ if(buf&&buf.length) blocks.push({head, rows:Papa.parse(buf.join("\n"),{delimiter:",", skipEmptyLines:"greedy"}).data}); buf=null; };
  for(let i=0;i<lines.length;i++){
    const l=lines[i].trim();
    if(/^\[[^\]]+\]$/.test(l)){ flush(); sec=l.toUpperCase();
      if(sec==="[NAGLOWEK]"){ let j=i+1; while(j<lines.length&&!lines[j].trim()) j++; const r=Papa.parse(lines[j]||"",{delimiter:","}).data[0]||[]; head=String(r[0]||"").trim().toUpperCase(); i=j; }
      if(sec==="[ZAWARTOSC]") buf=[];
      continue; }
    if(sec==="[ZAWARTOSC]" && buf && l) buf.push(lines[i]);
  }
  flush();
  let rows=blocks.filter(b=>b.head==="TOWARY").flatMap(b=>b.rows);
  let names=EPP_TOWARY;
  if(!rows.length){ rows=blocks.flatMap(b=>b.rows); names=[]; }
  if(!rows.length) throw new Error("Plik EPP nie zawiera danych towarów (brak sekcji TOWARY).");
  const n=Math.max(...rows.slice(0,200).map(r=>r.length));
  const header=Array.from({length:n},(_,k)=>{ const ex=rows.map(r=>String(r[k]??"").trim()).find(Boolean)||""; return `${names[k]||("Pole "+(k+1))}${ex?` (np. ${ex.slice(0,24)})`:""}`; });
  return [header, ...rows.map(r=>r.map(v=>String(v??"")))];
}
async function readTable(file){
  if(/\.(xlsx|xls|ods)$/i.test(file.name)){
    await loadScript("lib/xlsx.full.min.js"); if(typeof XLSX==="undefined"||!/^0\.(19\.[3-9]|2\d)/.test(XLSX.version||"")) throw new Error("Brak poprawionej biblioteki SheetJS (wymagana 0.20.x) w lib/xlsx.full.min.js");
    const wb=XLSX.read(await file.arrayBuffer(),{type:"array"}); const ws=wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:""}).map(r=>r.map(v=>typeof v==="number"?(Number.isInteger(v)?v.toFixed(0):String(v)):String(v??"")));
  }
  if(typeof Papa==="undefined") throw new Error("Nie wczytano modułu CSV. Sprawdź połączenie.");
  const buf=await file.arrayBuffer(); let text;
  try{ text=new TextDecoder("utf-8",{fatal:true}).decode(buf); }catch(e){ text=new TextDecoder("windows-1250").decode(buf); }
  if(/\.epp$/i.test(file.name) || /^\s*\[INFO\]/i.test(text)) return parseEpp(text.replace(/^\ufeff/,""));
  return Papa.parse(text.replace(/^\ufeff/,""),{skipEmptyLines:"greedy"}).data.map(r=>r.map(v=>String(v??"")));
}
async function importSup(file){
  try{
    busy("Wczytywanie pliku…"); const t=await readTable(file); busy();
    const all=SUP_FIELDS.flatMap(f=>f[2]);
    const norm=x=>x.trim().toLowerCase().replace(/\s*\(np\..*$/,"");
    let h=t.slice(0,25).findIndex(r=>r.filter(x=>x.trim()).length>=2 && r.some(x=>all.includes(norm(x))));
    if(h<0) h=t.findIndex(r=>r.filter(x=>x.trim()).length>=2); if(h<0) throw new Error("Plik nie zawiera danych");
    const headers=t[h].map((x,i)=>x.trim()||`Kolumna ${i+1}`); const data=t.slice(h+1).filter(r=>r.some(x=>String(x).trim()));
    const guess=(c,k)=>{ const low=headers.map(norm); for(const n of c){ const i=low.indexOf(n); if(i>=0) return i; } if(k==="sup"){ const i=low.findIndex(x=>/dost/.test(x)&&/(symbol|kod|sku|indeks)/.test(x)); if(i>=0) return i; } return -1; };
    const map=Object.fromEntries(SUP_FIELDS.map(([k,,c])=>[k,guess(c,k)]));
    const filled=i=>i>=0 && data.some(r=>String(r[i]??"").trim());
    for(const k of Object.keys(map)) if(!filled(map[k])) map[k]=-1;
    if(map.sup<0){ const i=headers.map(norm).indexOf("nazwa"); if(filled(i)) map.sup=i; }
    const kind=/\.epp$/i.test(file.name)?"epp":"tab"; const sig=headers.map(norm).join("|");
    let saved=null; try{ saved=JSON.parse(localStorage.getItem("rk-supmap-"+kind)||"null"); }catch(e){}
    if(saved && (kind==="epp" || saved.sig===sig)) for(const k of Object.keys(map)){ const i=saved.map[k]; if(i===-1 || (i<headers.length && filled(i))) map[k]=i; }
    st.supImp={file, headers, data, map, kind, sig};
    showSupMap();
  }catch(e){ busy(); toast(e.message||"Nie udało się odczytać pliku", true); }
}
function supRowsFromImp(){
  const im=st.supImp, m=im.map, g=(r,k)=>m[k]>=0?String(r[m[k]]??"").trim():"";
  return im.data.map(r=>[g(r,"sym"), g(r,"ean"), g(r,"sup"), g(r,"opis").slice(0,120)]).filter(r=>r[2]&&(normEan(r[1])||r[0]));
}
function showSupMap(){
  const im=st.supImp; const rows=supRowsFromImp();
  const matched=rows.filter(r=>st.eanIdx.has(normEan(r[1]))).length;
  const shortVals=rows.length && rows.filter(r=>String(r[2]).trim().length<=3).length > rows.length*0.5;
  const emptySup=im.map.sup<0||im.map.ean<0 ? `<div class="notice" style="margin:10px 0">Wskaż pole z kodem EAN i pole „Nazwa” z Subiekta.</div>` : shortVals ? `<div class="notice" style="margin:10px 0">Wybrane pole „Nazwa z Subiekta” zawiera głównie bardzo krótkie wartości (np. „${esc(rows.find(r=>String(r[2]).trim().length<=3)[2])}”) – to raczej rozmiar, nie nazwa towaru. Wybierz pole z pełną nazwą (np. „TSRA 190 CH M”).</div>` : "";
  modal(`<h2>Nazwy z Subiekta: ${esc(im.file.name)}</h2>${emptySup}<p class="muted small">${im.data.length.toLocaleString("pl-PL")} wierszy. Produkty łączą się z bazą po kodzie EAN. W raportach dla dystrybutora zamiast naszej nazwy i SKU pojawi się wybrane pole.</p>
  <div class="stack">${SUP_FIELDS.map(([k,l])=>`<label class="field"><span>${l}${k==="sup"?" <i>*</i>":""}</span><select class="inp" data-supmap="${k}"><option value="-1">— pomiń —</option>${im.headers.map((h,i)=>`<option value="${i}" ${im.map[k]===i?"selected":""}>${esc(h)}</option>`).join("")}</select></label>`).join("")}</div>
  <h3 style="margin-top:14px">Podgląd</h3><div class="tbl-wrap"><table class="tbl"><tr><th>EAN</th><th>Nazwa z Subiekta</th><th>Nasza nazwa w bazie</th></tr>${rows.slice(0,4).map(r=>{ const pr=(st.eanIdx.get(normEan(r[1]))||[])[0]; return `<tr><td class="mono">${esc(r[1])}</td><td><b>${esc(r[2])}</b></td><td class="muted">${esc(pr?pr[P.name]:"brak w bazie")}</td></tr>`; }).join("")}</table></div>
  <p class="small"><b>${rows.length.toLocaleString("pl-PL")}</b> powiązań, z czego <b>${matched.toLocaleString("pl-PL")}</b> ma ten sam EAN co produkt w bazie${st.products.length?"":" (baza produktów jest pusta)"}.</p>
  <div class="chips" style="margin:8px 0">
    <label><input type="radio" name="supMode" value="merge" ${st.supImp.mode!=="replace"?"checked":""}><span>Dopisz i zaktualizuj${st.sup.rows.length?` (obecnie ${st.sup.rows.length.toLocaleString("pl-PL")})`:""}</span></label>
    <label><input type="radio" name="supMode" value="replace" ${st.supImp.mode==="replace"?"checked":""}><span>Zastąp wszystkie dotychczasowe</span></label>
  </div>
  <p class="muted small" style="margin-top:0">„Dopisz i zaktualizuj”: towary z tego pliku są dodawane, a te same EAN-y dostają nowe nazwy – można wczytywać kilka plików po kolei.</p>
  <div class="row" style="justify-content:flex-end"><button class="btn" data-act="closeModal">Anuluj</button><button class="btn primary" data-act="runSupImport" ${rows.length?"":"disabled"}>Importuj</button></div>`);
  $$(".modal [data-supmap]").forEach(el=>el.onchange=()=>{ st.supImp.map[el.dataset.supmap]=Number(el.value); showSupMap(); });
  $$(".modal input[name=supMode]").forEach(el=>el.onchange=()=>{ st.supImp.mode=el.value; });
}
/** Łączenie z dotychczasowymi nazwami: klucz = EAN (albo symbol, gdy brak EAN); nowszy plik wygrywa. */
function mergeSupRows(oldRows, newRows){
  const key=r=>normEan(r[1])||("s:"+String(r[0]||"").trim().toLowerCase());
  const m=new Map(oldRows.map(r=>[key(r),r])); let added=0, updated=0;
  for(const r of newRows){ const k=key(r); if(m.has(k)){ const o=m.get(k); if(o[2]!==r[2]||o[0]!==r[0]||o[3]!==r[3]) updated++; } else added++; m.set(k,r); }
  return {rows:[...m.values()], added, updated};
}
async function runSupImport(){
  const fresh=supRowsFromImp(); if(!fresh.length) return;
  const mode=(($("input[name=supMode]:checked")||{}).value)||"merge"; closeModal();
  let rows=fresh, info=`Zaimportowano ${fresh.length.toLocaleString("pl-PL")} ${plural(fresh.length,"nazwę","nazwy","nazw")} z Subiekta (zastąpiono poprzednie)`;
  if(mode!=="replace"){ const r=mergeSupRows(st.sup.rows, fresh); rows=r.rows; info=`Nazwy z Subiekta: dodano ${r.added.toLocaleString("pl-PL")}, zaktualizowano ${r.updated.toLocaleString("pl-PL")}, razem ${rows.length.toLocaleString("pl-PL")}`; }
  const fileName=mode!=="replace"&&st.sup.meta&&st.sup.meta.fileName?[...new Set([...String(st.sup.meta.fileName).split(", "), st.supImp.file.name])].slice(-5).join(", "):st.supImp.file.name;
  try{ localStorage.setItem("rk-supmap-"+st.supImp.kind, JSON.stringify({sig:st.supImp.sig, map:st.supImp.map})); }catch(e){}
  try{ await saveSupMap(rows, fileName); st.supImp=null; busy(); toast(info); render(); }
  catch(e){ busy(); toast("Nie udało się zapisać: "+(e.message||e), true); return; }
  await refreshSupNames(true);
}
/* ---------- ręczne powiązanie pozycji z towarem z Subiekta ---------- */
const SUP_ABBR={premium:"prem",czekoladowy:"czek",blekitny:"blek",blekit:"blek",bialy:"bial",czarny:"czar",granatowy:"gran",czerwony:"czerw",zielony:"ziel",szary:"szar",zolty:"zolt",koszulka:"shirt",tshirt:"shirt"};
function supSearch(q){
  const toks=fold(q).replace(/t ?shirt/g,"tshirt").split(" ").filter(Boolean); if(!toks.length) return [];
  const size=toks[toks.length-1];
  const scored=[];
  for(const r of st.sup.rows){
    const hay=" "+fold([r[0],r[2],r[3]].join(" ")).replace(/t ?shirt/g,"tshirt")+" ", words=hay.trim().split(" ");
    let sc=0;
    for(const t of toks){
      if(t.length<=3 && /^(x{0,3}s|x{0,4}l|m|\d?xl)$/.test(t)) continue;                      // rozmiar liczony osobno
      const ab=SUP_ABBR[t];
      if(hay.includes(" "+t) || (t.length>=4 && hay.includes(t.slice(0,4))) || (ab && hay.includes(ab))) sc+=2;
      else if(words.some(w=>w.length>=3 && t.startsWith(w))) sc+=1;
    }
    if(!sc) continue;
    const last=words[words.length-1], symLast=fold(r[0]).split(" ").pop();
    if(/^(x{0,3}s|x{0,4}l|m|\d?xl)$/.test(size) && (last===size || symLast===size)) sc+=3;
    scored.push([sc,r]);
  }
  return scored.sort((a,b)=>b[0]-a[0]).slice(0,30).map(x=>x[1]);
}
function showSupSearch(q){
  const draw=()=>{
    const hits=st.supHits=supSearch($("#supQ").value);
    $("#supRes").innerHTML=hits.length?`<div class="list">${hits.map((r,ix)=>`<button class="li" data-act="pickSup" data-ix="${ix}"><div class="grow"><div class="t">${esc(r[2])}</div><div class="s mono">${esc([r[0],r[1]].filter(Boolean).join(" · "))}</div>${r[3]?`<div class="s">${esc(r[3])}</div>`:""}</div></button>`).join("")}</div>`:`<div class="empty">Brak wyników. Wpisz fragment nazwy, symbolu albo opisu z Subiekta (np. „TSRA 190 L” albo „premium błękit L”).</div>`;
  };
  modal(`<h2>Znajdź towar w Subiekcie</h2><p class="muted small">Wybierz towar – jego nazwa trafi do pozycji i zostanie zapamiętana dla tego EAN (także na innych urządzeniach).</p>
    <input class="inp" id="supQ" value="${esc(q)}" autocomplete="off"><div id="supRes" style="margin-top:10px;max-height:52vh;overflow:auto"></div>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-act="closeModal">Anuluj</button></div>`);
  $("#supQ").addEventListener("input", ()=>{ clearTimeout(st._sq); st._sq=setTimeout(draw,150); });
  draw();
}
async function linkSupplier(r){
  const f=st.form; if(!f) return; const i=f.item, name=String(r[2]||"").trim(); if(!name) return;
  closeModal();
  i.supplierSku=name; const inp=$("input[name=supplierSku]"); if(inp) inp.value=name;
  const e=normEan(i.ean);
  try{
    if(e){
      await Store.set("links/"+e, {ean:e, name, symbol:r[0]||""});
      st.links=st.links||new Map(); st.links.set(e,{ean:e, name, symbol:r[0]||""});
      // ta pozycja (jeśli już zapisana) i inne pozycje z tym samym EAN – od razu, bez czekania na „Zapisz zmiany”
      for(const x of st.items.filter(x=>normEan(x.ean)===e && x.supplierSku!==name)){ const ni=clone(x); ni.supplierSku=name; ni.updatedAt=now(); await Store.set("items/"+ni.id, ni); upsertLocal(ni); }
    }
    else if(!f.isNew){ const cur=st.items.find(x=>x.id===i.id); if(cur){ const ni=clone(cur); ni.supplierSku=name; ni.updatedAt=now(); await Store.set("items/"+ni.id, ni); upsertLocal(ni); } }
    toast(f.isNew?`Wpisano „${name}”. Zapisz pozycję.`:`Powiązano z „${name}” i zapisano.`);
  }catch(err){ toast("Nie udało się zapisać powiązania: "+(err.message||err), true); }
}

/** Nazwa z Subiekta jest zapisywana w pozycji przy skanowaniu – po nowym imporcie trzeba ją zaktualizować w pozycjach już dodanych. */
async function refreshSupNames(afterImport){
  const diff=st.items.map(i=>({i, n:(supFor(i.sku,i.ean)||[])[2]||""})).filter(x=>x.n && x.n!==(x.i.supplierSku||""));
  if(!diff.length){ if(!afterImport) toast("Wszystkie pozycje mają aktualne nazwy z Subiekta"); return; }
  const ex=diff[0];
  if(!await confirmBox(`${diff.length} ${plural(diff.length,"pozycja ma","pozycje mają","pozycji ma")} inną nazwę z Subiekta niż w zaimportowanym pliku (np. „${ex.i.supplierSku||"brak"}” → „${ex.n}”). Zaktualizować?`,"Zaktualizuj")) return;
  let k=0;
  try{
    for(const x of diff){ busy(`Aktualizowanie nazw ${++k} z ${diff.length}…`); const ni=clone(x.i); ni.supplierSku=x.n; ni.updatedAt=now(); await Store.set("items/"+ni.id, ni); upsertLocal(ni); }
    busy(); toast(`Zaktualizowano ${diff.length} ${plural(diff.length,"pozycję","pozycje","pozycji")}. Teraz uruchom ponownie „Przypisz zamówienia”.`); refresh();
  }catch(e){ busy(); toast("Nie udało się zaktualizować: "+(e.message||e), true); }
}

/* ---------- product import ---------- */
const MAP_FIELDS=[["name","Nazwa produktu",["produkt_nazwa","nazwa","nazwa produktu","name","title","tytul","tytuł"]],["ean","EAN",["produkt_ean","ean","kod ean","ean13","gtin","barcode","kod kreskowy"]],["sku","SKU / indeks",["produkt_sku","sku","symbol","indeks","kod produktu","kod"]],["id","ID produktu",["produkt_id","id","id produktu"]],["cat","Kategoria",["kategoria_nazwa","kategoria","category"]],["price","Cena",["cena","cena brutto","price"]],["prod","Producent / marka",["producent_nazwa","producent","marka","brand","manufacturer","dostawca"]]];
function guessCol(headers, cands){ const low=headers.map(h=>h.trim().toLowerCase()); for(const c of cands){ const i=low.indexOf(c); if(i>=0) return headers[i]; } return ""; }
function importCsv(file){
  if(typeof Papa==="undefined"){ toast("Nie wczytano modułu CSV. Sprawdź połączenie.", true); return; }
  busy("Wczytywanie pliku…");
  setTimeout(()=>{
    Papa.parse(file,{header:true, skipEmptyLines:"greedy", complete:(res)=>{
      busy();
      const headers=res.meta.fields||[]; if(!headers.length||!res.data.length){ toast("Plik nie zawiera danych", true); return; }
      st.imp={file, rows:res.data, headers, map:Object.fromEntries(MAP_FIELDS.map(([k,,c])=>[k,guessCol(headers,c)]))};
      showImportMap();
    }, error:(e)=>{ busy(); toast("Błąd odczytu CSV: "+e.message, true); }});
  },30);
}
function showImportMap(){
  const im=st.imp; const sample=im.rows.slice(0,3);
  modal(`<h2>Import: ${esc(im.file.name)}</h2><p class="muted small">${im.rows.length.toLocaleString("pl-PL")} wierszy. Sprawdź, które kolumny zawierają dane produktu.</p>
  <div class="stack">${MAP_FIELDS.map(([k,l])=>`<label class="field"><span>${l}${k==="name"?" <i>*</i>":""}</span><select class="inp" data-map="${k}"><option value="">— pomiń —</option>${im.headers.map(h=>`<option ${im.map[k]===h?"selected":""}>${esc(h)}</option>`).join("")}</select></label>`).join("")}</div>
  <h3 style="margin-top:14px">Podgląd</h3><div class="tbl-wrap"><table class="tbl"><tr><th>Nazwa</th><th>EAN</th><th>SKU</th></tr>${sample.map(r=>`<tr><td>${esc(r[im.map.name]||"")}</td><td class="mono">${esc(r[im.map.ean]||"")}</td><td>${esc(r[im.map.sku]||"")}</td></tr>`).join("")}</table></div>
  <p class="small">Import zastąpi obecną bazę produktów. Zapisane pozycje reklamacyjne pozostaną bez zmian.</p>
  <div class="row" style="justify-content:flex-end"><button class="btn" data-act="closeModal">Anuluj</button><button class="btn primary" data-act="runImport">Importuj</button></div>`);
  $$(".modal [data-map]").forEach(s=>s.onchange=()=>{ st.imp.map[s.dataset.map]=s.value; showImportMap(); });
}
async function runImport(){
  const im=st.imp; if(!im.map.name){ toast("Wskaż kolumnę z nazwą produktu", true); return; }
  closeModal(); busy("Przetwarzanie produktów…");
  const g=(r,k)=>im.map[k]?String(r[im.map[k]]??"").trim():"";
  const rows=[]; const seen=new Set(); let n=0;
  for(const r of im.rows){ const name=g(r,"name"); if(!name) continue; let id=g(r,"id")||("r"+(++n)); if(seen.has(id)) id=id+"_"+(++n); seen.add(id);
    let ean=g(r,"ean"); if(/^\d+(\.\d+)?e\+\d+$/i.test(ean)) ean=""; 
    rows.push([id,name,ean,g(r,"sku"),g(r,"cat"),g(r,"price"),g(r,"prod")]); }
  try{
    await saveProducts(rows, im.file.name); st.imp=null;
    const producers=[...new Set(rows.map(r=>r[P.prod]).filter(Boolean))];
    busy(); toast(`Zaimportowano ${rows.length.toLocaleString("pl-PL")} produktów`);
    render();
    if(producers.length) setTimeout(()=>toast(`Producenci w bazie: ${producers.slice(0,4).join(", ")}${producers.length>4?"…":""}. Przypisz ich do dystrybutorów w Ustawieniach.`),2600);
  }catch(e){ busy(); console.error(e); toast("Nie udało się zapisać bazy: "+(e.message||e.code), true); }
}

async function saveProducts(rows, fileName, importedAt, fromSync){
  const old=st.prodMeta?st.prodMeta.chunks||0:0; const chunks=Math.ceil(rows.length/CHUNK);
  for(let c=0;c<chunks;c++){ busy(`Zapisywanie bazy produktów ${c+1} z ${chunks}…`); await Store.set("products/c"+c,{rows:rows.slice(c*CHUNK,(c+1)*CHUNK)}); }
  for(let c=chunks;c<old;c++) await Store.del("products/c"+c);
  const meta={chunks, count:rows.length, importedAt:importedAt||now(), fileName:fileName||""};
  await Store.set("config/products", meta);
  st.prodMeta=meta; st.products=rows; buildIndex();
  if(!fromSync) await Sync.markProducts();
}

/* ---------- sync UI, transfer ---------- */
function syncStatusHtml(){
  if(!Sync.on()) return `<div class="notice">Brak połączenia z serwerem.</div>`;
  const n=Sync.pending();
  return `<div class="notice ${Sync.state==="error"?"":"info"}"><b>${Sync.state==="error"?"Błąd synchronizacji":Sync.state==="offline"?"Offline":"Połączono z serwerem"}</b>${Sync.lastOk?`, ostatnia synchronizacja ${fmtDate(Sync.lastOk.toISOString())}`:""}.${n?` Do wysłania: ${n}.`:" Wszystko wysłane."}${Sync.lastErr?`<br><span style="color:var(--danger)">${esc(Sync.lastErr)}</span>`:""}</div>`;
}
function accountPanel(){
  const u=Auth.user||{};
  return `<h2 id="account">Konto i synchronizacja</h2>
  <div class="panel stack">
    <div id="syncStatus">${syncStatusHtml()}</div>
    <dl class="kv"><dt>Zalogowano</dt><dd>${esc(u.name?u.name+" · ":"")}${esc(u.email)}</dd><dt>Rola</dt><dd>${u.role==="admin"?"administrator":"pracownik"}</dd><dt>${Auth.session.remembered?"Zapamiętane do":"Sesja do"}</dt><dd>${fmtDate(new Date(Auth.session.exp).toISOString())}</dd><dt>Blokada</dt><dd>${Auth.session.remembered?"wyłączona – urządzenie zapamiętane":`po ${esc(Auth.policy.idleMinutes)} min bezczynności`}</dd></dl>
    ${Auth.session.remembered?`<div class="notice info small">To urządzenie jest zapamiętane: aplikacja otwiera się bez logowania. Możesz teraz wylogować się z konta Google na tym urządzeniu – aplikacja będzie działać dalej. Przy zmianie osoby użyj „Wyloguj”.</div>`:""}
    <div class="row"><button class="btn" data-act="syncNow">Synchronizuj teraz</button><button class="btn danger" data-act="logout">Wyloguj</button></div>
    <p class="muted small">Po wylogowaniu niewysłane zmiany zostają na tym urządzeniu w postaci zaszyfrowanej i wyślą się po ponownym zalogowaniu tej samej osoby. Inne konto ich nie zobaczy.</p>
  </div>`;
}
function syncNotice(){
  if(Sync.state==="error") return `<div class="notice" style="margin:12px 0">Błąd synchronizacji: ${esc(Sync.lastErr)} <button class="btn sm" data-act="syncInfo">Szczegóły</button></div>`;
  return "";
}
async function exportFull(){
  if(!Auth.isAdmin()){ toast(API_MSG.forbidden, true); return; }
  if(typeof JSZip==="undefined"){ toast("Nie wczytano modułu ZIP. Sprawdź połączenie.", true); return; }
  try{
    const zip=new JSZip(); let n=0, fail=0, tot=st.items.reduce((s,i)=>s+(i.photos||[]).length,0);
    const items=[];
    for(const i of st.items){ const c=clone(i); const ph=[]; for(const r of (i.photos||[])){ busy(`Pakowanie zdjęć ${n+1} z ${tot}…`); try{ const b=await Store.photoBlob(r); const f=`zdjecia/p${++n}.jpg`; zip.file(f,b); ph.push({f}); }catch(e){ fail++; } } c.photos=ph; items.push(c); }
    busy("Tworzenie pakietu…");
    zip.file("dane.json", JSON.stringify({app:"reklamacje",version:3,exportedAt:now(),settings:st.settings,items,batches:st.batches,products:st.products,prodMeta:st.prodMeta,sup:st.sup.meta?{fileName:st.sup.meta.fileName||"",rows:st.sup.rows}:null,ctx:st.ctx}));
    const blob=await zip.generateAsync({type:"blob"}); busy();
    await saveFile(`reklamacje_pakiet_${new Date().toISOString().slice(0,10)}.zip`, blob);
    if(fail) toast(`Nie udało się dołączyć ${fail} zdjęć`, true);
  }catch(e){ busy(); toast("Nie udało się utworzyć pakietu", true); }
}
async function importFull(file){
  if(!Auth.isAdmin()){ toast(API_MSG.forbidden, true); return; }
  if(/\.json$/i.test(file.name)) return restore(file);
  try{
    busy("Odczyt pakietu…"); const zip=await JSZip.loadAsync(file); const df=zip.file("dane.json"); if(!df) throw new Error("brak pliku dane.json");
    const data=JSON.parse(await df.async("string")); busy();
    const ids=new Set(st.items.map(i=>i.id)); const newItems=(data.items||[]).filter(i=>!ids.has(i.id));
    if(!await confirmBox(`Wczytać pakiet z ${fmtDate(data.exportedAt)}? Nowych pozycji: ${newItems.length}. Pozycje, które już tu są, zostaną pominięte.`,"Wczytaj")) return;
    if(data.settings && await confirmBox("Zastąpić obecne ustawienia firmy (dystrybutorzy, pola, dane kontaktowe, Base) ustawieniami z pakietu?","Zastąp ustawienia")){ const cur=await Store.get("config/settings")||{}; await Store.set("config/settings", Object.assign({}, data.settings, {base:Object.assign({}, data.settings.base||{}, {enabled:false})}, cur.base?{base:cur.base}:{})); }
    if(data.products && data.products.length && (!st.prodMeta || (data.prodMeta && data.prodMeta.importedAt > st.prodMeta.importedAt))) await saveProducts(data.products, data.prodMeta&&data.prodMeta.fileName, data.prodMeta&&data.prodMeta.importedAt);
    if(data.sup && Array.isArray(data.sup.rows) && data.sup.rows.length && !st.sup.meta) await saveSupMap(data.sup.rows, data.sup.fileName);
    let k=0;
    for(const it of newItems){ busy(`Wczytywanie pozycji ${++k} z ${newItems.length}…`); const c=clone(it); const ph=[];
      for(const r of (it.photos||[])){ const zf=r.f&&zip.file(r.f); if(!zf) continue; const b=new Blob([await zf.async("arraybuffer")],{type:"image/jpeg"}); ph.push(await Store.putPhoto(b)); }
      c.photos=ph; await Store.set("items/"+c.id, c); upsertLocal(c); }
    const bids=new Set(st.batches.map(b=>b.id));
    for(const b of (data.batches||[])){ if(!bids.has(b.id)){ await Store.set("batches/"+b.id, b); st.batches.push(b); } }
    await loadSettings(); busy(); render();
    modal(`<h2>Wczytano pakiet</h2><p>Nowe pozycje: <b>${esc(newItems.length)}</b>, zdjęcia: <b>${esc(newItems.reduce((s,i)=>s+(i.photos||[]).length,0))}</b>, zgłoszenia w pakiecie: <b>${esc((data.batches||[]).length)}</b>, produkty w pakiecie: <b>${esc((data.products||[]).length)}</b>.</p><p class="muted small">Dane wysyłają się teraz na serwer. Gdy u góry pojawi się „Zsynchronizowano”, sprawdź liczniki przyciskiem „Sprawdź dane na serwerze” w Ustawieniach.</p><div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="closeModal">OK</button></div>`);
  }catch(e){ busy(); console.error(e); toast("Nie udało się wczytać pakietu: "+e.message, true); }
}

/* ---------- instalacja (PWA), pamięć trwała, link konfiguracyjny ---------- */
const App = {
  installPrompt:null, persisted:null, swOk:false,
  standalone(){ return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone===true; },
  registerSW(){
    if(!("serviceWorker" in navigator) || !window.isSecureContext || location.protocol==="file:") return;
    window.addEventListener("load", ()=>{ navigator.serviceWorker.register("sw.js").then(()=>{ App.swOk=true; }).catch(e=>console.warn("SW", e)); });
  },
  async persist(ask){
    try{
      if(!navigator.storage || !navigator.storage.persisted) return;
      this.persisted=await navigator.storage.persisted();
      if(!this.persisted && navigator.storage.persist && (ask || this.standalone())) this.persisted=await navigator.storage.persist();
      if(ask) toast(this.persisted?"Dane są chronione przed automatycznym usunięciem":"Przeglądarka jeszcze nie zgodziła się na trwałą pamięć. Zainstaluj aplikację i spróbuj ponownie.", !this.persisted);
    }catch(e){}
  }
};
window.addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); App.installPrompt=e; if(st.view==="settings"&&!st.sub) render(); });
window.addEventListener("appinstalled", ()=>{ App.installPrompt=null; App.persist(false); toast("Aplikacja zainstalowana. Uruchamiaj ją z ikony „Reklamacje”."); });

function appPanel(){
  const file=location.protocol==="file:"||location.protocol==="content:";
  const pers=App.persisted===true?"tak":App.persisted===false?"nie":"—";
  const others=Device.withPending(Local.uid);
  const L=Legacy.info;
  return `<h2 id="app">Aplikacja na tym urządzeniu</h2>
  <div class="panel stack">
    <dl class="kv"><dt>Wersja</dt><dd>${esc(APP_VERSION)}</dd><dt>Adres</dt><dd class="mono" style="font-size:13px">${esc(file?"plik lokalny":location.origin+location.pathname)}</dd><dt>Tryb</dt><dd>${App.standalone()?"zainstalowana aplikacja":"karta przeglądarki"}</dd><dt>Ekran aplikacji offline</dt><dd>${"serviceWorker" in navigator && navigator.serviceWorker.controller?"tak":"po ponownym otwarciu"}</dd><dt>Pamięć trwała</dt><dd>${pers}</dd></dl>
    <div class="row">
      ${!App.standalone()&&!file?`<button class="btn primary" data-act="installApp">${App.installPrompt?"Zainstaluj aplikację":"Jak zainstalować"}</button>`:""}
      ${App.persisted===false?`<button class="btn" data-act="requestPersist">Chroń dane przed usunięciem</button>`:""}
      <button class="btn ghost" data-act="installHelp">Autostart na skanerze</button>
    </div>
    ${others.length?`<div class="notice">Na tym urządzeniu są niewysłane, zaszyfrowane dane innych kont: ${others.map(o=>`<b>${esc(o.label||"konto")}</b> (${esc(o.pending)})`).join(", ")}. Wyślą się po zalogowaniu tych osób.${Auth.isAdmin()?`<div class="row" style="margin-top:8px">${others.map(o=>`<button class="btn sm" data-act="recoverOther" data-uid="${esc(o.uid)}">Przejmij dane ${esc(o.label||"")}</button>`).join("")}</div>`:""}</div>`:""}
    ${L&&(L.pending||L.items)?`<div class="notice">Na tym urządzeniu jest baza starej wersji aplikacji: ${esc(L.items)} pozycji, w tym niewysłanych: <b>${esc(L.pending)}</b>.${L.migrated?` Przeniesiono: ${esc(L.migrated.count)}.`:""}${Auth.isAdmin()?`<div class="row" style="margin-top:8px">${L.pending&&!L.migrated?`<button class="btn sm primary" data-act="legacyMigrate">Przenieś niewysłane do nowego systemu</button>`:""}<button class="btn sm danger" data-act="legacyRemove">Usuń starą bazę z urządzenia</button></div>`:` Przeniesienie wykonuje administrator.`}</div>`:""}
  </div>`;
}
function showInstallHelp(){
  modal(`<h2>Instalacja i autostart</h2>
  <h3>Ikona na ekranie głównym</h3>
  <p class="small">W Chrome otwórz adres aplikacji, dotknij menu ⋮ i wybierz <b>Zainstaluj aplikację</b> (albo <b>Dodaj do ekranu głównego → Zainstaluj</b>). Pojawi się ikona „Reklamacje”, która otwiera aplikację na pełnym ekranie, bez paska adresu, także bez internetu.</p>
  <h3>Uruchamianie po włączeniu skanera</h3>
  <p class="small">Zainstalowana aplikacja jest widoczna w Androidzie jak zwykła aplikacja, więc można ją wskazać tam, gdzie wybiera się program startowy:</p>
  <ul class="small" style="padding-left:18px;margin:6px 0">
    <li>launcher lub tryb kiosku producenta skanera (np. Zebra Enterprise Home Screen, Honeywell Launcher, ustawienia kiosku w Urovo / Newland / Chainway),</li>
    <li>aplikacja typu „autostart po uruchomieniu” albo przeglądarka kioskowa z adresem startowym i opcją startu po włączeniu urządzenia.</li>
  </ul>
  <p class="small">Ekran skanowania otwiera się od razu i pole kodu jest gotowe na skan.</p>
  <div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="closeModal">OK</button></div>`);
}
/* ---------- settings ---------- */
function settingsView(){
  const s=st.settings; const producers=[...new Set(st.products.map(p=>p[P.prod]).filter(Boolean))].sort();
  const head=`<h1>Ustawienia</h1>${accountPanel()}${appPanel()}`;
  if(!Auth.isAdmin()) return head+`<h2>Eksport</h2><div class="panel stack"><div class="row"><button class="btn" data-act="exportAllCsv">${ICONS.dl}Wszystkie pozycje CSV</button></div><p class="muted small">Pozostałe ustawienia zmienia administrator.</p></div><div id="dyn"></div>`;
  return head+`<h2>Pola formularza</h2>
  <p class="muted small">Wyłączone pola nie pojawiają się przy dodawaniu pozycji ani w eksporcie. Pola wymagane trzeba uzupełnić przed zapisem.</p>
  <div class="list">${FIELDS.map(f=>`<div class="li" style="cursor:default"><div class="grow" style="font-weight:600">${esc(f.label)}</div><div class="seg">${[["off","Wył."],["on","Wł."],["required","Wymagane"]].map(([v,l])=>`<button data-act="fieldState" data-k="${f.k}" data-v="${v}" class="${fieldState(f.k)===v?"on":""}">${l}</button>`).join("")}</div></div>`).join("")}</div>
  <div class="grid2" style="margin-top:12px">
    <label class="field"><span>Minimalna liczba zdjęć (gdy wymagane)</span><input class="inp" type="number" min="1" max="10" id="sMinPh" value="${esc(s.minPhotos)}"></label>
    <label class="field"><span>Rozdzielczość zapisywanych zdjęć</span><select class="inp" id="sPhMax">${[[1280,"1280 px (mniejsze pliki)"],[1600,"1600 px"],[2048,"2048 px (więcej szczegółów)"]].map(([v,l])=>`<option value="${v}" ${Number(s.photoMax)===v?"selected":""}>${l}</option>`).join("")}</select></label>
  </div>
  ${basePanel()}
  ${jhkPanel()}
  <h2>Eksport i raporty</h2>
  <div class="field"><span>Jak opisać produkt w materiałach dla dystrybutora</span><div class="chips">
    <label><input type="radio" name="repName" value="subiekt" ${st.settings.reportName!=="own"?"checked":""}><span>Tylko nazwa z Subiekta</span></label>
    <label><input type="radio" name="repName" value="own" ${st.settings.reportName==="own"?"checked":""}><span>Nasza nazwa i SKU</span></label>
  </div></div>
  <p class="muted small">Przy „Tylko nazwa z Subiekta” raport, CSV, ZIP i kopiowany opis pokazują nazwę z Subiekta zamiast naszej nazwy i SKU (pola SKU są wtedy pomijane). Jeśli produkt nie ma nazwy z Subiekta, zostaje nasza nazwa. Pozostałe dane wybierasz poniżej.</p>
  <div class="chips">${EXPORT_COLS.map(c=>`<label><input type="checkbox" data-exp="${c.k}" ${exportOn(c.k)?"checked":""} ${c.fixed?"disabled":""}><span>${esc(c.l)}</span></label>`).join("")}</div>
  <h2>Nazwy z Subiekta</h2>
  <div class="panel stack">
    <div>${st.sup.meta?`<b>${st.sup.rows.length.toLocaleString("pl-PL")}</b> produktów z nazwą z Subiekta (łączone po EAN).<br><span class="muted small">Plik: ${esc(st.sup.meta.fileName)}, import ${fmtDate(st.sup.meta.importedAt)}</span>`:"Brak danych. Zaimportuj plik EPP z Subiekta GT (albo arkusz z kolumnami EAN i Nazwa)."}</div>
    <div class="row"><label class="btn">${ICONS.dl}Importuj EPP / CSV / Excel<input type="file" accept=".csv,.txt,.xls,.xlsx,.ods,.epp" class="hidden" id="supFile"></label>${st.sup.meta?`<button class="btn" data-act="refreshSup">Zaktualizuj nazwy w pozycjach</button><button class="btn ghost" data-act="clearSup">Usuń dane</button>`:""}</div>
    <p class="muted small">Po zeskanowaniu produktu nazwa z Subiekta wpisuje się sama w pozycję (pole „Nazwa z Subiekta”). Można ją poprawić ręcznie.</p>
  </div>
  <h2>Listy wyboru</h2>
  <p class="muted small">Jedna pozycja w wierszu.</p>
  <div class="grid2">
    <label class="field"><span>Rodzaje wad</span><textarea class="inp" id="sDef" style="min-height:180px">${esc(s.defectTypes.join("\n"))}</textarea></label>
    <div class="stack">
      <label class="field"><span>Sposoby rozpatrzenia</span><textarea class="inp" id="sRes">${esc(s.resolutions.join("\n"))}</textarea></label>
      <label class="field"><span>Dystrybutorzy</span><textarea class="inp" id="sDist">${esc(s.distributors.join("\n"))}</textarea></label>
    </div>
  </div>
  <label class="field" style="margin-top:12px"><span>Domyślny dystrybutor</span><select class="inp" id="sDefDist"><option value="">—</option>${s.distributors.map(d=>`<option ${d===s.defaultDistributor?"selected":""}>${esc(d)}</option>`).join("")}</select></label>
  ${producers.length?`<h2>Producent → dystrybutor</h2><p class="muted small">Pozycja dostaje dystrybutora według producenta z bazy. Puste pole oznacza dystrybutora domyślnego.</p><div class="list">${producers.map(p=>`<div class="li" style="cursor:default"><div class="grow" style="font-weight:600">${esc(p)}</div><select class="inp" style="max-width:220px" data-pmap="${esc(p)}"><option value="">Domyślny</option>${s.distributors.map(d=>`<option ${s.producerMap[p]===d?"selected":""}>${esc(d)}</option>`).join("")}</select></div>`).join("")}</div>`:""}
  <h2>Dane kontaktowe do zgłoszeń</h2>
  <div class="grid2">
    <label class="field"><span>Firma</span><input class="inp" id="cName" value="${esc(s.company.name)}"></label>
    <label class="field"><span>Osoba kontaktowa</span><input class="inp" id="cContact" value="${esc(s.company.contact)}"></label>
    <label class="field"><span>Telefon</span><input class="inp" id="cPhone" inputmode="tel" value="${esc(s.company.phone)}"></label>
    <label class="field"><span>E-mail</span><input class="inp" id="cEmail" inputmode="email" value="${esc(s.company.email)}"></label>
  </div>
  <div class="sticky-actions"><button class="btn primary grow" data-act="saveSettings">Zapisz ustawienia</button></div>
  <h2>Pakiet przenoszenia i kontrola danych</h2>
  <div class="panel stack">
    <div class="row"><button class="btn" data-act="serverStats">Sprawdź dane na serwerze</button></div>
    <div class="row">
      <button class="btn" data-act="exportAllCsv">${ICONS.dl}Wszystkie pozycje CSV</button>
      <button class="btn" data-act="exportFull">${ICONS.dl}Pakiet przenoszenia (ZIP)</button>
      <label class="btn">Wczytaj pakiet<input type="file" accept=".zip,.json,application/zip,application/json" class="hidden" id="restoreFile"></label>
    </div>
    <p class="muted small">Pakiet zawiera wszystkie pozycje ze zdjęciami, zgłoszenia, ustawienia, bazę produktów i nazwy z Subiekta. Wczytany na innym urządzeniu dopisuje brakujące pozycje, niczego nie dubluje. Pakiet zawiera dane firmy (bez haseł i kluczy) – przechowuj go jak dokument poufny i usuń po migracji.</p>
  </div>
  <div id="dyn"></div>`;
}
async function saveSettings(){
  const s=clone(st.settings); const lines=id=>$(id).value.split("\n").map(x=>x.trim()).filter(Boolean);
  s.defectTypes=lines("#sDef"); s.resolutions=lines("#sRes"); s.distributors=lines("#sDist");
  s.defaultDistributor=$("#sDefDist").value; if(s.defaultDistributor && !s.distributors.includes(s.defaultDistributor)) s.defaultDistributor=s.distributors[0]||"";
  s.minPhotos=Math.max(1,parseInt($("#sMinPh").value,10)||1); s.photoMax=Number($("#sPhMax").value)||1600;
  $$("[data-pmap]").forEach(el=>{ if(el.value) s.producerMap[el.dataset.pmap]=el.value; else delete s.producerMap[el.dataset.pmap]; });
  s.base=Object.assign({}, st.settings.base, {enabled:$("#bEnabled").checked, mode:(($("input[name=bMode]:checked")||{}).value||"stock"), from:$("#bFrom").value, to:$("#bTo").value, confirm:$("#bConfirm").checked});
  if(s.base.enabled && (!s.base.from || !s.base.to)){ toast("Wybierz magazyn źródłowy i docelowy w Base", true); return; }
  if(s.base.enabled && s.base.from===s.base.to){ toast("Magazyn źródłowy i docelowy muszą być różne", true); return; }
  if(s.base.enabled && !Sync.on()){ toast("Integracja z Base wymaga połączenia z serwerem", true); return; }
  s.jhk={enabled:$("#jEnabled").checked, months:Math.min(24,Math.max(1,parseInt($("#jMonths").value,10)||6))};
  s.reportName=(($("input[name=repName]:checked")||{}).value)||"subiekt";
  s.exportFields=$$("[data-exp]").filter(el=>el.checked||el.disabled).map(el=>el.dataset.exp);
  s.company={name:$("#cName").value.trim(), contact:$("#cContact").value.trim(), phone:$("#cPhone").value.trim(), email:$("#cEmail").value.trim()};
  try{ await Store.set("config/settings", s); st.settings=s; toast("Zapisano ustawienia"); render(); }catch(e){ toast("Nie udało się zapisać ustawień", true); }
}
async function restore(file){
  if(!Auth.isAdmin()){ toast(API_MSG.forbidden, true); return; }
  try{
    const data=JSON.parse(await file.text()); if(!data||!Array.isArray(data.items)) throw new Error("To nie jest kopia tej aplikacji");
    if(!await confirmBox(`Wczytać kopię z ${fmtDate(data.exportedAt)}? Pozycje i zgłoszenia o tych samych identyfikatorach zostaną nadpisane.`,"Wczytaj")) return;
    busy("Wczytywanie kopii…");
    if(data.settings){ await Store.set("config/settings", data.settings); }
    for(const i of data.items){ const {id,...rest}=i; await Store.set("items/"+id, {...rest, id, photos:[]}); }
    for(const b of (data.batches||[])){ const {id,...rest}=b; await Store.set("batches/"+id, {...rest, id}); }
    await loadSettings(); st.items=await Local.list("items"); st.batches=await Local.list("batches");
    busy(); toast("Wczytano kopię"); render();
  }catch(e){ busy(); toast("Nie udało się wczytać: "+e.message, true); }
}

/* ---------- context dialog ---------- */
function editCtx(){
  const s=st.settings;
  modal(`<h2>Bieżące przyjęcie</h2><p class="muted small">Te dane wpiszą się automatycznie w każdą nową pozycję.</p><div class="stack">
  ${fOn("distributor")?`<label class="field"><span>Dystrybutor</span><select class="inp" id="xdistributor"><option value="">Według producenta / domyślny</option>${s.distributors.map(d=>`<option ${d===st.ctx.distributor?"selected":""}>${esc(d)}</option>`).join("")}</select></label>`:""}
  ${["orderNo","deliveryNo","invoiceNo"].filter(fOn).map(k=>`<label class="field"><span>${esc(fLabel(k))}</span><input class="inp" id="x${k}" value="${esc(st.ctx[k]||"")}"></label>`).join("")}
  </div><div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn ghost" data-act="clearCtx">Wyczyść</button><div class="row"><button class="btn" data-act="closeModal">Anuluj</button><button class="btn primary" data-act="saveCtx">Zapisz</button></div></div>`);
}

/* ---------- events ---------- */
const ACT={
  scrim:(el,e)=>{ if(e.target===el) closeModal(); },
  closeModal:()=>closeModal(),
  tab:(el)=>{ (st.form?.newPhotos||[]).forEach(p=>URL.revokeObjectURL(p.url)); st.form=null; st.sub=null; st.returnTo=null; if(el.dataset.v==="scan") st.scanResults=null; go(el.dataset.v); },
  toggleKbd:()=>{ st.kbd=!st.kbd; const i=$("#scanIn"); if(st.kbd) i.removeAttribute("inputmode"); else i.setAttribute("inputmode","none"); i.blur(); setTimeout(()=>i.focus(),50); },
  doScan:()=>handleScan($("#scanIn").value),
  voiceScan:(el)=>{ const inp=$("#scanIn"); const hint=$(".scan .hint"); const old=hint?hint.innerHTML:"";
    if(hint && !voiceRec) hint.textContent="Słucham… powiedz nazwę, kolor i rozmiar albo cyfry kodu EAN.";
    voiceListen(el, t=>{ inp.value=t; }, t=>{ if(hint) hint.innerHTML=old; if(!t) return; const q=voiceNorm(t); inp.value=q; handleScan(q); }); },
  dictate:(el,e)=>{ e.preventDefault(); const ta=$("textarea[name=description]"); const base=ta.value.trim();
    voiceListen(el, t=>{ ta.value=(base?base+" ":"")+t; }, t=>{ if(!t) return; const tt=t.charAt(0).toUpperCase()+t.slice(1); ta.value=(base?base.replace(/[.]?$/,". "):"")+tt; }); },
  pickProduct:(el)=>{ const p=st.byId.get(el.dataset.id); if(p){ st.scanResults=null; if(st.view!=="scan") st.view="scan"; openNewItem(p); } },
  manualProduct:(el)=>{ st.scanResults=null; openNewItem(null, el.dataset.code); },
  openItem:(el)=>openItem(el.dataset.id),
  closeForm:()=>{ (st.form?.newPhotos||[]).forEach(p=>URL.revokeObjectURL(p.url)); st.form=null; if(st.returnTo==="batch"){ st.returnTo=null; st.sub="batch"; render(); } else go(st.view); },
  qty:(el)=>{ const i=$("input[name=qty]"); i.value=Math.max(1,(parseInt(i.value,10)||1)+Number(el.dataset.d)); },
  takePhoto:()=>{ collectForm(); $("#camIn").click(); },
  pickPhoto:()=>{ collectForm(); $("#galIn").click(); },
  rmPhoto:async (el)=>{ const ix=+el.dataset.ix; const r=st.form.item.photos.splice(ix,1)[0]; if(r) st.form.removed.push(r); refreshPhotos(); },
  rmNewPhoto:(el)=>{ const p=st.form.newPhotos.splice(+el.dataset.ix,1)[0]; if(p) URL.revokeObjectURL(p.url); refreshPhotos(); },
  zoom:(el)=>{ if(!el.src) return; const l=$("#layer"); l.innerHTML=`<div class="lightbox" data-act="closeModal"><img src="${esc(el.src)}" alt=""><button class="btn" data-act="closeModal">Zamknij</button></div>`; },
  saveForm:()=>saveForm(),
  deleteItem:()=>deleteItem(),
  plusOne:async (el)=>{ const d=st.items.find(x=>x.id===el.dataset.id); if(!d) return; const n=clone(d); n.qty=(Number(n.qty)||1)+1; n.updatedAt=now(); try{ await Store.set("items/"+n.id,n); upsertLocal(n); await Sync.markBase(n.id); toast(`Ilość: ${n.qty} szt.`); st.form=null; go("scan"); }catch(e){ toast("Nie udało się zapisać", true); } },
  itemFilter:(el)=>{ st.itemFilter=el.dataset.f; render(); },
  batchFilter:(el)=>{ st.batchFilter=el.dataset.f; render(); },
  createBatch:(el)=>createBatch(el.dataset.g),
  openBatch:(el)=>{ st.batchId=el.dataset.id; st.sub="batch"; render(); window.scrollTo(0,0); },
  saveBatch:()=>saveBatch(),
  deleteBatch:()=>deleteBatch(),
  unbatch:(el)=>unbatch(el.dataset.id),
  editFromBatch:(el)=>{ st.returnTo="batch"; openItem(el.dataset.id); },
  copyItem:(el)=>{ const i=st.items.find(x=>x.id===el.dataset.id); if(i) copyText(itemText(i)); },
  copyBatch:()=>{ const b=curBatch(); if(b) copyText(batchText(b)); },
  copyContact:()=>{ const t=contactText(); if(!t){ toast("Uzupełnij dane kontaktowe w Ustawieniach", true); return; } copyText(t); },
  zipBatch:()=>zipBatch(),
  csvBatch:()=>{ const b=curBatch(); if(b) saveFile(`${safeName(b.number)}.csv`, toCsv(batchItems(b))); },
  exportItemsCsv:()=>{ const items=st.items.filter(i=>st.itemFilter==="all"||i.status===st.itemFilter); if(!items.length){ toast("Brak pozycji do eksportu", true); return; } saveFile(`pozycje_${new Date().toISOString().slice(0,10)}.csv`, toCsv(items)); },
  exportAllCsv:()=>{ if(!st.items.length){ toast("Brak pozycji do eksportu", true); return; } saveFile(`reklamacje_wszystkie_${new Date().toISOString().slice(0,10)}.csv`, toCsv(st.items)); },
  runImport:()=>runImport(),
  runSupImport:()=>runSupImport(),
  jhkBatch:()=>{ const b=curBatch(); if(b) jhkAssign(batchItems(b)); },
  jhkGroup:(el)=>{ const g=groupItems(st.items.filter(i=>i.status==="new")).find(x=>x.key===el.dataset.g); if(g) jhkAssign(g.items); },
  jhkProbe:async ()=>{ const v=($("#jProbe")||{}).value||""; const ean=v.replace(/\D/g,""); if(ean.length<8 && v.trim().length<3){ toast("Wpisz EAN (lub nazwę z Subiekta)", true); return; }
    busy("Sprawdzanie dokumentów dystrybutora… może potrwać kilka minut");
    try{ const r=await Sync.call("jhkProbe",{ean:ean.length>=8?ean:"", code:ean.length>=8?"":v.trim(), months:Number((st.settings.jhk||{}).months)||6},330000); busy();
      const t=r.trafienia||[], raw=r.wSurowychDanych||[];
      let why="";
      if(r.czekaNaPobranie>0) why+=`<li>${esc(r.czekaNaPobranie)} dokumentów czeka na pobranie pozycji – uruchom sprawdzenie jeszcze raz.</li>`;
      if(!t.length && raw.length) why+=`<li>Produkt JEST w dokumentach (pole <b>${esc(raw[0].pole)}</b>), ale nie był rozpoznawany. Po tej aktualizacji powinien być – uruchom przypisanie ponownie, a jeśli nie zadziała, prześlij zrzut tego okna.</li>`;
      if(!t.length && !raw.length) why+=`<li>Nie znaleziono produktu w dokumentach z ostatnich ${esc(r.szukano.miesiecy)} mies. Możliwe: zamówienie starsze (zwiększ okres w ustawieniach), inny EAN u dystrybutora albo zakup u innego dostawcy.</li>`;
      if(t.length && !t.some(x=>x.wOkresie)) why+=`<li>Produkt jest tylko w dokumentach starszych niż ustawiony okres – zwiększ liczbę miesięcy.</li>`;
      if(t.length && t.some(x=>x.wOkresie)) why+=`<li>Produkt jest w dokumentach. Jeśli pozycja nadal nie ma zamówienia, sprawdź datę reklamacji: zamówienia złożone <b>po</b> dacie zgłoszenia są pomijane.</li>`;
      modal(`<h2>Produkt w dokumentach dystrybutora</h2>
      <p class="small">Dokumenty w okresie: ${esc(r.dokumentyWOkresie)} (${esc(Object.entries(r.rodzaje||{}).map(([k,v])=>k+": "+v).join(", "))}).</p>
      <ul class="small" style="padding-left:18px">${why}</ul>
      ${t.length?`<div class="tbl-wrap"><table class="tbl"><tr><th>Dokument</th><th>Rodzaj</th><th>Data</th><th>Szt.</th><th>Po</th></tr>${t.map(x=>`<tr><td>${esc(x.n)}</td><td>${esc(x.rodzaj)}${x.wOkresie?"":" (poza okresem)"}</td><td>${esc(jhkFmtDate(x.data))}</td><td>${esc(x.ilosc)}</td><td>${esc(x.po)}</td></tr>`).join("")}</table></div>`:""}
      ${raw.length?`<h3 style="margin-top:12px">W surowych danych pozycji</h3><pre class="small" style="white-space:pre-wrap;max-height:160px;overflow:auto">${esc(raw.map(x=>x.n+" ("+x.rodzaj+"): "+x.pole).join("\n"))}</pre>`:""}
      <div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="closeModal">OK</button></div>`); }
    catch(e){ busy(); toast(e.message, true); } },
  jhkDiag:async ()=>{ if(!Sync.on()){ toast("Wymaga zalogowania i internetu", true); return; }
    busy("Łączenie z API dystrybutora…");
    try{ const r=await Sync.call("jhkDiag",{},120000); busy();
      modal(`<h2>Połączenie z API dystrybutora działa</h2><p>Dokumenty z ostatnich 60 dni: <b>${esc(r.count)}</b>. Typy: ${esc(Object.entries(r.types||{}).map(([k,v])=>k+": "+v).join(", ")||"—")}</p>
      <h3>Przykładowe dokumenty</h3><pre class="small" style="white-space:pre-wrap;overflow:auto;max-height:180px">${esc(JSON.stringify(r.sample,null,1))}</pre>
      <h3>Pola pozycji dokumentu</h3><pre class="small" style="white-space:pre-wrap;overflow:auto;max-height:200px">${esc(JSON.stringify(r.itemSample,null,1)||"brak pozycji")}</pre>
      <p class="muted small">Jeśli przypisywanie nie znajduje produktów, prześlij zrzut tego okna.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="closeModal">OK</button></div>`); }
    catch(e){ busy(); toast(e.message, true); } },
  baseWh:async ()=>{ if(!Sync.on()){ toast("Wymaga zalogowania i internetu", true); return; }
    busy("Pobieranie magazynów z Base…");
    try{ const r=await Sync.call("baseWarehouses"); const wh=r.warehouses||[]; busy();
      if(!wh.length){ toast("Base nie zwrócił żadnych magazynów", true); return; }
      st.settings.base.warehouses=wh; const sv=await Store.get("config/settings")||clone(st.settings); sv.base=Object.assign({}, sv.base||{}, {warehouses:wh}); await Store.set("config/settings", sv);
      const from=$("#bFrom").value, to=$("#bTo").value; const tmp=Object.assign({}, st.settings.base, {from, to}); const keep=st.settings.base; st.settings.base=tmp; $("#baseSel").outerHTML=basePanel().match(/<div class="grid2" id="baseSel">[\s\S]*?<\/label>\s*<\/div>/)[0]; st.settings.base=keep;
      toast(`Pobrano ${wh.length} magazynów`); }
    catch(e){ busy(); toast(e.message, true); } },
  baseRetry:async (el)=>{ const id=el.dataset.id; const t=(Sync.out.base||{})[id]; if(t){ t.failed=false; await Sync.saveOut(); Sync.schedule(100); } else await Sync.markBase(id); toast("Ponawiam przesunięcie w Base…"); setTimeout(()=>{ if(st.sub==="form"&&st.form&&st.form.item.id===id) openItem(id); }, 4000); },
  baseRetryAll:async ()=>{ Object.values(Sync.out.base||{}).forEach(t=>t.failed=false); await Sync.saveOut(); Sync.schedule(100); toast("Ponawiam…"); },
  pdfBatch:()=>pdfBatch(),
  refreshSup:()=>refreshSupNames(false),
  linkSup:()=>{ if(!st.sup.rows.length){ toast("Najpierw administrator musi zaimportować plik z Subiekta (Ustawienia → Nazwy z Subiekta).", true); return; } collectForm(); const i=st.form.item; showSupSearch(String((i.sku||"")+" "+(i.name||"")).replace(/[_]/g," ").trim()); },
  pickSup:async (el)=>{ const r=(st.supHits||[])[+el.dataset.ix]; if(r) await linkSupplier(r); },
  clearSup:async ()=>{ if(await confirmBox("Usunąć wszystkie nazwy z Subiekta? Nazwy zapisane już w pozycjach zostaną.","Usuń",true)){ try{ await saveSupMap([],""); busy(); render(); toast("Usunięto powiązania"); }catch(e){ busy(); toast("Nie udało się usunąć", true); } } },
  syncInfo:()=>{ st.sub=null; st.form=null; go("settings"); setTimeout(()=>{ const s=$("#account"); s&&s.scrollIntoView(); },50); },
  syncNow:()=>Sync.run(),
  logout:()=>Auth.logout(),
  recoverOther:async (el)=>{ try{ await recoverOther(el.dataset.uid); }catch(e){ busy(); toast(e.message, true); } },
  legacyMigrate:async ()=>{ try{ const r=await Legacy.migrate(); toast(`Przeniesiono ${r.n} ${plural(r.n,"dokument","dokumenty","dokumentów")} i ${r.ph} zdjęć ze starej wersji. Wysyłam…`); Sync.schedule(200); render(); }catch(e){ busy(); toast("Nie udało się przenieść: "+e.message, true); } },
  legacyRemove:async ()=>{ const L=Legacy.info||{}; if(L.pending && !L.migrated){ toast("Najpierw przenieś niewysłane dane.", true); return; } if(!await confirmBox("Usunąć bazę starej wersji z tego urządzenia? Zrób to dopiero po sprawdzeniu, że dane są na serwerze.","Usuń",true)) return; await Legacy.remove(); toast("Usunięto starą bazę"); render(); },
  serverStats:async ()=>{ busy("Sprawdzanie danych na serwerze…"); try{ const r=await Sync.call("stats",{},120000); busy(); const s=r.stats||{}; const loc={items:st.items.length, batches:st.batches.length};
    modal(`<h2>Dane na serwerze</h2><dl class="kv"><dt>Pozycje</dt><dd>${esc(s.items)} (na tym urządzeniu: ${esc(loc.items)})</dd><dt>Zgłoszenia</dt><dd>${esc(s.batches)} (na tym urządzeniu: ${esc(loc.batches)})</dd><dt>Odwołania do zdjęć</dt><dd>${esc(s.photoRefs)}</dd><dt>Pliki zdjęć</dt><dd>${esc(s.photoFiles)}</dd><dt>Produkty</dt><dd>${esc(s.products)}</dd><dt>Usunięte</dt><dd>${esc(s.deleted)}</dd><dt>Pracownicy / sesje</dt><dd>${esc(s.users)} / ${esc(s.sessions)}</dd></dl><p class="muted small">Porównaj z liczbami ze starego systemu przed jego wyłączeniem. Do wysłania z tego urządzenia: ${esc(Sync.pending())}.</p><div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="closeModal">OK</button></div>`); }
    catch(e){ busy(); toast(e.message, true); } },
  installApp:async ()=>{ const p=App.installPrompt; if(!p){ showInstallHelp(); return; } App.installPrompt=null; try{ p.prompt(); const r=await p.userChoice; if(r&&r.outcome==="accepted") toast("Zainstalowano aplikację"); }catch(e){} render(); },
  installHelp:()=>showInstallHelp(),
  requestPersist:async ()=>{ await App.persist(true); render(); },
  exportFull:()=>exportFull(),
  fieldState:async (el)=>{ if(!Auth.isAdmin()) return; const prev=st.settings.fields[el.dataset.k]; st.settings.fields[el.dataset.k]=el.dataset.v; $$(`[data-act=fieldState][data-k=${el.dataset.k}]`).forEach(b=>b.classList.toggle("on",b===el));
    try{ const s=await Store.get("config/settings")||{}; s.fields=clone(st.settings.fields); for(const k of Object.keys(DEFAULT_SETTINGS)) if(!(k in s)) s[k]=clone(st.settings[k]); await Store.set("config/settings", s); toast(`${fLabel(el.dataset.k)}: ${el.textContent}`); }
    catch(e){ st.settings.fields[el.dataset.k]=prev; toast("Nie udało się zapisać", true); } },
  saveSettings:()=>saveSettings(),
  editCtx:()=>editCtx(),
  saveCtx:()=>{ ["distributor","orderNo","deliveryNo","invoiceNo"].forEach(k=>{ const el=$("#x"+k); if(el) st.ctx[k]=el.value.trim(); }); saveCtx(); closeModal(); render(); },
  clearCtx:()=>{ st.ctx={}; saveCtx(); closeModal(); render(); }
};
document.addEventListener("click", e=>{ const el=e.target.closest("[data-act]"); if(!el) return; const f=ACT[el.dataset.act]; if(f){ if(el.tagName==="A") e.preventDefault(); f(el,e); } });
document.addEventListener("change", e=>{
  const t=e.target;
  if(t.id==="camIn"||t.id==="galIn"){ const files=[...t.files]; t.value=""; if(files.length) addPhotos(files); }
  if(t.dataset && t.dataset.jhkpick){ jhkPick(t.dataset.jhkpick, t.value); return; }
  if(t.id==="supFile"){ const f=t.files[0]; t.value=""; if(f) importSup(f); }
  if(t.id==="csvFile"){ const f=t.files[0]; t.value=""; if(f) importCsv(f); }
  if(t.id==="restoreFile"){ const f=t.files[0]; t.value=""; if(f) importFull(f); }
});
document.addEventListener("input", e=>{
  if(e.target.id==="itemQ"){ st.itemQuery=e.target.value; clearTimeout(st._qt); st._qt=setTimeout(()=>{ $("#dyn").innerHTML=VIEWS.items.dyn(); hydrate(); },150); }
  if(e.target.id==="prodQ"){ clearTimeout(st._pt); st._pt=setTimeout(()=>{ $("#dyn").innerHTML=VIEWS.products.dyn(); },150); }
});
document.addEventListener("keydown", e=>{
  if(e.key==="Escape" && $("#layer").innerHTML){ closeModal(); return; }
  const t=e.target;
  if(t.id==="scanIn" && e.key==="Enter"){ e.preventDefault(); handleScan(t.value); t.value=""; return; }
  // global wedge capture: scanner types fast and ends with Enter
  const typing = t.closest && t.closest("input,textarea,select,[contenteditable]");
  if(typing || $("#layer").innerHTML) return;
  const n=performance.now();
  if(e.key==="Enter"){ if(st.wedge && st.wedge.buf.length>=4 && n-st.wedge.t<120){ e.preventDefault(); handleScan(st.wedge.buf); } st.wedge=null; return; }
  if(e.key.length===1){ if(!st.wedge || n-st.wedge.t>120) st.wedge={buf:"",t:n}; st.wedge.buf+=e.key; st.wedge.t=n; }
});

/* ---------- ekran logowania ---------- */
function loginView(){
  let msg=""; try{ msg=sessionStorage.getItem("rk-msg")||""; }catch(e){}
  const cfgOk=API_URL_RE.test(CFG.apiUrl) && /\.apps\.googleusercontent\.com$/.test(CFG.googleClientId);
  const others=Device.withPending(null); const L=Legacy.info;
  return `<div style="max-width:440px;margin:6vh auto 0" class="stack">
    <h1>${esc(CFG.orgName||"Reklamacje magazynowe")}</h1>
    <div class="panel stack">
      <p style="margin:0">Zaloguj się kontem firmowym Google. Dostęp mają tylko pracownicy dodani przez administratora.</p>
      ${cfgOk?`<label class="row" style="flex-wrap:nowrap;gap:10px"><input type="checkbox" id="rememberMe" ${(()=>{ try{ return localStorage.getItem("rk-remember")==="0"?"":"checked"; }catch(e){ return "checked"; } })()} style="width:22px;height:22px;flex:none"><span>Zapamiętaj to urządzenie<br><span class="muted small">Aplikacja otworzy się bez logowania; potem możesz wylogować się z Google na tym urządzeniu.</span></span></label><div id="gbtn" style="min-height:44px"></div>`:`<div class="notice">Aplikacja nie jest skonfigurowana: uzupełnij <b>config.js</b> (adres backendu i Client ID).</div>`}
      <div id="loginMsg" class="small" role="status" style="${msg?"":"display:none"}">${esc(msg)}</div>
      <p class="muted small" style="margin:0">Logowanie wymaga internetu. Po zalogowaniu możesz skanować i zapisywać pozycje bez sieci do czasu wylogowania, blokady po bezczynności lub zamknięcia aplikacji.</p>
    </div>
    ${others.length?`<div class="notice small">Na tym urządzeniu czekają niewysłane, zaszyfrowane zmiany: ${others.map(o=>`${esc(o.label||"konto")} (${esc(o.pending)})`).join(", ")}. Wyślą się po zalogowaniu właściciela danych.</div>`:""}
    ${L&&L.pending&&!L.migrated?`<div class="notice small">Na tym urządzeniu są niewysłane dane ze starej wersji aplikacji (${esc(L.pending)}). Nie zostały usunięte – przeniesie je administrator po zalogowaniu.</div>`:""}
  </div>`;
}
function loginMsg(t, err){ const m=$("#loginMsg"); if(!m){ toast(t, err); return; } m.style.display=""; m.style.color=err?"var(--danger)":""; m.textContent=t; }
function loadGis(){ return new Promise((res,rej)=>{ if(window.google&&google.accounts&&google.accounts.id) return res(); const s=document.createElement("script"); s.src="https://accounts.google.com/gsi/client"; s.async=true; s.onload=res; s.onerror=()=>rej(new Error("Brak połączenia z Google – logowanie wymaga internetu.")); document.head.appendChild(s); }); }
let gisInit=false;
async function renderLogin(){
  $("#tabs").innerHTML=""; $("#view").innerHTML=loginView(); updateChip();
  const el=$("#gbtn"); if(!el) return;
  try{
    await loadGis();
    if(!gisInit){ google.accounts.id.initialize({client_id:CFG.googleClientId, callback:r=>Auth.login(r.credential), auto_select:false, cancel_on_tap_outside:true, itp_support:true}); gisInit=true; }
    google.accounts.id.renderButton(el,{theme:"filled_blue", size:"large", text:"signin_with", shape:"rectangular", locale:"pl", width:280});
  }catch(e){ loginMsg(e.message, true); }
}

/* ---------- start po zalogowaniu ---------- */
let appStarted=false;
async function startApp(){
  await Sync.load();
  st.ctx=(await Local.get("local/ctx"))||{};
  try{ await loadSettings(); }catch(e){ console.warn(e); }
  try{ await loadProducts(); }catch(e){ console.warn(e); toast("Nie udało się wczytać bazy produktów", true); }
  try{ await loadSupMap(); }catch(e){ console.warn(e); }
  st.items=await Local.list("items"); st.batches=await Local.list("batches");
  const setLinks=list=>{ st.links=new Map(list.filter(l=>l&&l.name).map(l=>[normEan(l.ean||l.id), l])); };
  setLinks(await Local.list("links"));
  Local.listeners.links=[list=>{ setLinks(list); }];
  let ready=false;
  const onData=()=>{ if(!ready) return; if(st.sub==="form") { renderTabs(); return; } if(st.view==="settings"&&!st.sub){ renderTabs(); return; } refresh(); };
  Local.listeners.items=[list=>{ st.items=list; onData(); }];
  Local.listeners.batches=[list=>{ st.batches=list; onData(); }];
  ready=true; render(); updateChip();
  if(appStarted) return; appStarted=true;
  Auth.startTimers();
  setTimeout(()=>Sync.run(), 300);
  setInterval(()=>{ if(document.visibilityState==="visible") Sync.run(); }, 30000);
  window.addEventListener("online", ()=>Sync.run());
  document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") Sync.run(); });
}

/* ---------- boot: bez logowania nie są ładowane żadne dane ---------- */
(async function boot(){
  // Stare linki konfiguracyjne (#cfg=…) są ignorowane i usuwane z paska adresu.
  if(/cfg=/.test(location.hash)){ try{ history.replaceState(null,"",location.pathname+"#scan"); }catch(e){ location.hash="scan"; } }
  const h=location.hash.slice(1); if(VIEWS[h]) st.view=h;
  App.registerSW();
  App.persist(false);
  try{ localStorage.removeItem("rk-ctx"); }catch(e){}
  if(!window.crypto || !crypto.subtle || !window.indexedDB){ $("#view").innerHTML=`<div class="notice">Ta przeglądarka nie obsługuje bezpiecznego zapisu danych. Otwórz aplikację w aktualnym Chrome z adresu https://.</div>`; return; }
  try{ await Legacy.scrub(); }catch(e){ console.warn(e); }
  const rem=await Remember.load();
  if(rem){
    try{
      await Local.openUser(rem.uid, rem.key);
      await Local.get("local/keycheck");
      Auth.session={token:rem.token, exp:rem.exp, remembered:true}; Auth.user=rem.user; Auth.policy=Object.assign(Auth.policy, rem.policy||{});
      await startApp(); return;
    }catch(e){ console.warn(e); Auth.session=null; Auth.user=null; Local.key=null; await Remember.clear(); }
  }
  updateChip();
  renderLogin();
})();
