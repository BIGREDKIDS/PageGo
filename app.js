/* ============ PageGo V3 — real content from public APIs (no demo data) ============ */
const $ = s => document.querySelector(s);
const DEVTO = 'https://dev.to/api/articles';
const HNSEARCH = 'https://hn.algolia.com/api/v1/search';
const FEED_KEY = 'pg_feed_v3';
const FEED_TTL = 10 * 60e3;

const WORLD_CATS = {
  tech:   {tag:'technology',   name:'เทคโนโลยี',       icon:'💻', grad:'g-tech'},
  code:   {tag:'programming',  name:'เขียนโปรแกรม',    icon:'⌨️', grad:'g-biz'},
  ai:     {tag:'ai',           name:'AI & ML',         icon:'🤖', grad:'g-life'},
  web:    {tag:'webdev',       name:'เว็บและแอป',      icon:'🌐', grad:'g-news'},
  mobile: {tag:'mobile',       name:'แอปมือถือ',       icon:'📱', grad:'g-sport'},
  cloud:  {tag:'devops',       name:'คลาวด์ / DevOps', icon:'☁️', grad:'g-edu'},
  secure: {tag:'security',     name:'ความปลอดภัย',     icon:'🔐', grad:'g-ent'},
  game:   {tag:'gamedev',      name:'เกม',             icon:'🎮', grad:'g-game'},
  tool:   {tag:'productivity', name:'เครื่องมือดิจิทัล', icon:'⚡', grad:'g-health'},
  career: {tag:'career',       name:'อาชีพและการเรียนรู้', icon:'🚀', grad:'g-travel'}
};
/* หมวดข่าวไทย (V3.5.0) — ใช้กลไกเดียวกับหมวดโลกทุกอย่าง (การ์ด/แนะนำ/อันดับ/ค้นหา) */
const TCATS = {
  'tn-thai':  {tag:'', name:'ข่าวไทย',  icon:'🇹🇭', grad:'g-news'},
  'tn-world': {tag:'', name:'ข่าวโลก',  icon:'🌏', grad:'g-travel'},
  'tn-biz':   {tag:'', name:'ธุรกิจไทย', icon:'💼', grad:'g-biz'},
  'tn-tech':  {tag:'', name:'ไอทีไทย',  icon:'💻', grad:'g-tech'},
  'tn-sport': {tag:'', name:'กีฬา',     icon:'⚽', grad:'g-sport'},
  'tn-ent':   {tag:'', name:'บันเทิง',   icon:'🎬', grad:'g-ent'}
};
/* หมวดโรงหนัง (V3.7.0 + V3.9.0 + V4.0.0) — 8 หมวดสาธารณสมบัติ: 6 หมวดจาก Internet Archive + 🚀 NASA + 🎞️ Wikimedia Commons ดูจบในแอป */
const MCATS = {
  'mv-film':    {tag:'', name:'หนัง',   icon:'🎬', grad:'g-ent',  sub:'movie',   q:'collection:(feature_films) AND mediatype:(movies)'},
  'mv-cartoon': {tag:'', name:'การ์ตูน', icon:'🐭', grad:'g-game', sub:'cartoon', q:'collection:(classic_cartoons) AND mediatype:(movies)'},
  'mv-series':  {tag:'', name:'ซีรีส์',  icon:'📺', grad:'g-news', sub:'series',  q:'collection:(classic_tv OR serials) AND mediatype:(movies)'},
  'mv-noir':    {tag:'', name:'ฟิล์มนัวร์', icon:'🕵️', grad:'g-news', sub:'noir',    q:'collection:(film_noir OR Film_Noir) AND mediatype:(movies)'},
  'mv-scifi':   {tag:'', name:'ไซไฟ/สยอง', icon:'👽', grad:'g-ent',  sub:'scifi',   q:'collection:(sci-fi_horror OR SciFi_Horror) AND mediatype:(movies)'},
  'mv-classic': {tag:'', name:'คลาสสิก', icon:'📽️', grad:'g-game', sub:'classic', q:'collection:(moviesandfilms) AND mediatype:(movies)'},
  'mv-space':   {tag:'', name:'สารคดีอวกาศ', icon:'🚀', grad:'g-news', sub:'space',  src:'nasa'},
  'mv-silent':  {tag:'', name:'หนังเงียบคลาสสิก', icon:'🎞️', grad:'g-ent', sub:'silent', src:'commons'}
};
const MV_CAT_BY_SUB = {movie:'mv-film', cartoon:'mv-cartoon', series:'mv-series', noir:'mv-noir', scifi:'mv-scifi', classic:'mv-classic', space:'mv-space', silent:'mv-silent'};
const MCAT_LIST = Object.values(MCATS);
const CATS = Object.assign({}, WORLD_CATS, TCATS, MCATS);
const TAG2CAT = {};
for(const k in WORLD_CATS) TAG2CAT[WORLD_CATS[k].tag] = k;

/* ---------- local state ---------- */
const DEFAULTS = {fav:[], hist:[], int:{}, recent:[], notifs:[], theme:'light', cat:'all', trendAll:false, uid:null, fontSize:'m', autoTr:false, notifsOn:true};
function loadState(){
  try{
    const r = localStorage.getItem('pagego_v3');
    if(!r) return {...DEFAULTS};
    const s = Object.assign({}, DEFAULTS, JSON.parse(r));
    /* migrate: keep only snapshot-based entries (old numeric demo ids are dropped) */
    s.fav = Array.isArray(s.fav) ? s.fav.filter(x => x && typeof x === 'object') : [];
    s.hist = Array.isArray(s.hist) ? s.hist.filter(x => x && typeof x === 'object') : [];
    s.notifs = Array.isArray(s.notifs) ? s.notifs.filter(n => n && typeof n === 'object') : [];
    return s;
  }catch(e){ return {...DEFAULTS}; }
}
let S = loadState();
function save(){ try{ localStorage.setItem('pagego_v3', JSON.stringify(S)); }catch(e){} }

/* ---------- ระบบล็อกอิน / สมัครสมาชิก (บัญชีเก็บในเครื่อง รหัสผ่านเข้ารหัส SHA-256) ---------- */
const USERS_KEY = 'pg_users_v1';
const AVATARS = ['🙂','😎','🦊','🐼','🐸','🦁','🐯','🦉','🐙','🚀','🌟','🌸','🍀','🎧','⚽','🎮','💻','📚','🍜','🇹🇭'];
function readUsers(){
  try{
    const u = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    return Array.isArray(u) ? u.filter(x => x && x.email && x.pass) : [];
  }catch(e){ return []; }
}
function writeUsers(u){ try{ localStorage.setItem(USERS_KEY, JSON.stringify(u)); }catch(e){} }
async function hashPass(pw){
  const s = 'pg::v1::' + pw;
  try{
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,'0')).join('');
  }catch(e){
    /* fallback เมื่อไม่มี crypto.subtle (เช่นเปิดไฟล์ตรง ๆ แบบ file://) */
    let h1 = 0x811c9dc5, h2 = 0x1000193;
    for(let i = 0; i < s.length; i++){
      h1 = ((h1 ^ s.charCodeAt(i)) * 16777619) >>> 0;
      h2 = (h2 + s.charCodeAt(i) * (i + 7)) >>> 0;
    }
    return 'fb' + h1.toString(16) + h2.toString(16) + s.length.toString(16);
  }
}
function curUser(){
  if(!S.uid) return null;
  return readUsers().find(u => u.id === S.uid) || null;
}
function loginAs(u){
  S.uid = u.id;
  /* ใช้ค่าตั้งค่าที่บันทึกไว้ในบัญชี (ย้ายเครื่องใหม่ก็คงค่าเดิม) */
  const p = u.prefs || {};
  S.theme = p.theme || S.theme || 'light';
  S.fontSize = p.fontSize || 'm';
  S.autoTr = !!p.autoTr;
  S.notifsOn = p.notifsOn !== false;
  save();
  applyTheme(); applyFontSize(); applyAuthUI();
  renderChips();
  if(TAB === 'me') renderMe();
  closeAuth();
  toast('ยินดีต้อนรับ ' + u.name + ' 👋');
}
function signOutUser(){
  S.uid = null; save();
  stopListen();
  closeAuth(); closePedit();
  applyAuthUI();
  if(TAB === 'me') renderMe();
  toast('ออกจากระบบแล้ว — ข้อมูลบนเครื่องยังอยู่ เข้าใหม่ได้ทุกเมื่อ');
}
function savePrefs(){
  if(!S.uid) return;
  const users = readUsers();
  const u = users.find(x => x.id === S.uid);
  if(!u) return;
  u.prefs = {theme:S.theme, fontSize:S.fontSize || 'm', autoTr:!!S.autoTr, notifsOn:S.notifsOn !== false};
  writeUsers(users);
}
async function signUp(email, name, pw){
  email = String(email || '').trim().toLowerCase();
  name = String(name || '').trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return {err:'รูปแบบอีเมลไม่ถูกต้อง ลองตรวจอีกครั้ง'};
  if(name.length < 2) return {err:'ชื่อที่แสดงต้องมีอย่างน้อย 2 ตัวอักษร'};
  if(String(pw || '').length < 6) return {err:'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'};
  const users = readUsers();
  if(users.some(u => u.email === email)) return {err:'อีเมลนี้สมัครไว้แล้ว — เปลี่ยนไปเข้าสู่ระบบแทน'};
  const u = {id:'u' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), email, name,
    pass: await hashPass(pw), avatar:'🙂', bio:'', joined: Date.now(),
    prefs:{theme:S.theme || 'light', fontSize:'m', autoTr:false, notifsOn:true}};
  users.push(u);
  writeUsers(users);
  loginAs(u);
  return {ok:true};
}
async function signIn(email, pw){
  email = String(email || '').trim().toLowerCase();
  const u = readUsers().find(x => x.email === email);
  if(!u) return {err:'ไม่พบบัญชีนี้ในเครื่อง — ตรวจอีเมลหรือสมัครสมาชิกก่อน'};
  if((await hashPass(pw)) !== u.pass) return {err:'รหัสผ่านไม่ถูกต้อง ลองอีกครั้ง'};
  loginAs(u);
  return {ok:true};
}
/* ---------- ตั้งค่าที่ใช้ทั้งแอป ---------- */
function applyFontSize(){ document.documentElement.dataset.font = S.fontSize || 'm'; }
function applyAuthUI(){
  const u = curUser();
  const b = $('#hdr-av');
  if(b) b.innerHTML = u ? avatarHTML(u) : '👤';
}
/* แสดงอวตาร: รูปจากเครื่องมาก่อน ถ้าไม่มีใช้อิโมจิ */
function avatarHTML(u){
  return (u && u.photo) ? `<img class="av-img" src="${u.photo}" alt="">` : esc((u && u.avatar) || '🙂');
}

/* ---------- content pool (real fetched articles) ---------- */
let POOL = [];
const byId = {};
function registerItem(i){ if(i && i.id && !byId[i.id]) byId[i.id] = i; return i; }
function poolReady(){ return POOL.length > 0; }

function normDevto(a){
  let cat = 'tech';
  for(const t of (a.tag_list || [])){ if(TAG2CAT[t]){ cat = TAG2CAT[t]; break; } }
  return {
    id:'d' + a.id, site:'Dev.to', cat,
    title: a.title || '(ไม่มีหัวข้อ)',
    desc: a.description || '',
    url: a.url || ('https://dev.to/articles/' + a.id),
    img: a.cover_image || a.social_image || '',
    author: (a.user && (a.user.name || a.user.username)) || 'Dev.to',
    tags: (a.tag_list || []).slice(0, 6),
    reactions: a.public_reactions_count || 0,
    comments: a.comments_count || 0,
    mins: a.reading_time_minutes || 0,
    ts: Date.parse(a.published_at || '') || 0
  };
}
function normHN(h){
  const url = h.url || (h.story_url) || ('https://news.ycombinator.com/item?id=' + h.objectID);
  return {
    id:'h' + h.objectID, site:'Hacker News', cat:'tech', external:true,
    title: h.title || h.story_title || '(ไม่มีหัวข้อ)',
    desc: '',
    url,
    img: '',
    author: h.author || 'HN',
    tags: [],
    reactions: h.points || 0,
    comments: h.num_comments || 0,
    mins: 0,
    ts: Date.parse(h.created_at || '') || 0
  };
}
function scoreOf(i){ return i.thai || i.movie ? (i.score || 0) : (i.reactions || 0) + (i.comments || 0) * 3; }

async function fetchJSON(url, ms){
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || 12000);
  try{
    const r = await fetch(url, {signal: ctrl.signal, cache: 'no-store'});
    if(!r.ok) throw new Error('http ' + r.status);
    return await r.json();
  }finally{ clearTimeout(t); }
}

/* ---------- อ่านเนื้อหาฉบับเต็มในแอป (Dev.to body_html / HN text+comments) ---------- */
const ART_KEY = 'pg_art_v1';
const ART_TTL = 7 * 864e5;
const HNITEM = 'https://hn.algolia.com/api/v1/items/';
function readArtCache(){
  try{ return JSON.parse(localStorage.getItem(ART_KEY) || '{}'); }catch(e){ return {}; }
}
function writeArtCache(id, html){
  try{
    const c = readArtCache();
    c[id] = {ts: Date.now(), html};
    const keys = Object.keys(c);
    if(keys.length > 30){
      keys.sort((a,b) => (c[a].ts || 0) - (c[b].ts || 0)).slice(0, keys.length - 30).forEach(k => delete c[k]);
    }
    localStorage.setItem(ART_KEY, JSON.stringify(c));
  }catch(e){}
}
function isHN(i){ return !!(i.external || /^h\d+$/.test(String(i.id))); }
function absURL(v, base){
  try{
    const u = new URL(String(v || '').trim(), base || undefined);
    return (/^https?:$/i).test(u.protocol) ? u.href : '';
  }catch(e){ return ''; }
}
const ART_OK = {
  A:['href','title'], IMG:['src','alt'], VIDEO:['src','poster','controls'], AUDIO:['src','controls'],
  SOURCE:['src','type'], BLOCKQUOTE:[], PRE:[], CODE:['class'], P:[], BR:[], HR:[], H1:[], H2:[], H3:[],
  H4:[], H5:[], H6:[], UL:[], OL:[], LI:[], STRONG:[], EM:[], B:[], I:[], U:[], S:[], DEL:[], INS:[],
  SUP:[], SUB:[], KBD:[], MARK:[], SMALL:[], TIME:['datetime'], TABLE:[], THEAD:[], TBODY:[], TFOOT:[],
  TR:[], TH:[], TD:[], FIGURE:[], FIGCAPTION:[], DIV:[], SPAN:[], DETAILS:[], SUMMARY:[], FOOTER:[]
};
const ART_DROP = ['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','LINK','META','SVG','CANVAS','FORM','INPUT','BUTTON','SELECT','TEXTAREA','NAV','HEADER','ASIDE','MAIN','SECTION','ARTICLE','TEMPLATE','DIALOG','PICTURE'];
function sanitizeArticleHTML(html, base){
  if(!html) return '';
  const doc = new DOMParser().parseFromString('<div id="pg-root">' + html + '</div>', 'text/html');
  const root = doc.getElementById('pg-root');
  if(!root) return '';
  root.querySelectorAll(ART_DROP.join(',')).forEach(el => el.remove());
  let guard = 0;
  while(guard++ < 12){
    const stray = Array.from(root.querySelectorAll('*')).filter(el => !ART_OK[el.tagName]);
    if(!stray.length) break;
    stray.forEach(el => {
      const frag = doc.createDocumentFragment();
      while(el.firstChild) frag.appendChild(el.firstChild);
      el.replaceWith(frag);
    });
  }
  root.querySelectorAll('*').forEach(el => {
    const keep = ART_OK[el.tagName];
    if(!keep) return;
    Array.from(el.attributes).forEach(a => { if(keep.indexOf(a.name) < 0) el.removeAttribute(a.name); });
    if(el.tagName === 'A'){
      const href = absURL(el.getAttribute('href'), base);
      if(href){ el.setAttribute('href', href); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
      else el.removeAttribute('href');
    }
    if(el.tagName === 'IMG'){
      const src = absURL(el.getAttribute('src'), base);
      if(src){ el.setAttribute('src', src); el.setAttribute('loading', 'lazy'); el.setAttribute('referrerpolicy', 'no-referrer'); }
      else el.remove();
    }
    if((el.tagName === 'VIDEO' || el.tagName === 'AUDIO') && el.hasAttribute('src')){
      const s = absURL(el.getAttribute('src'), base);
      if(s) el.setAttribute('src', s); else el.remove();
    }
  });
  return root.innerHTML;
}
function hnCommentsHTML(list, out){
  (list || []).forEach(c => {
    if(out.n >= 12) return;
    const txt = sanitizeArticleHTML(c.text || '', '');
    if(txt || c.author){
      out.n++;
      out.h += `<div class="cm"><div class="cm-h"><b>${esc(c.author || 'HN')}</b><span>▲ ${fmtN(c.points || 0)}</span><span>${timeAgo(Date.parse(c.created_at || '') || 0)}</span></div>${txt ? `<div class="cm-b">${txt}</div>` : ''}</div>`;
    }
    hnCommentsHTML((c.children || []).slice(0, 2), out);
  });
}
/* ---------- V3.6.0: ดึงเนื้อหาฉบับเต็มจากหน้าต้นฉบับมาอ่านในแอป (แค่ระบุแหล่งที่มา) ---------- */
function hostOf(u){
  const m = String(u || '').match(/^https?:\/\/([^\/]+)/);
  return m ? m[1] : '';
}
/* ผ่าน CORS proxy ทีละตัวจนได้ HTML ของหน้าเว็บ (ใช้ดึงบทความจากหน้าต้นฉบับ) */
async function fetchViaProxies(url){
  const enc = encodeURIComponent(url);
  const ways = [
    () => fetchText('https://api.allorigins.win/raw?url=' + enc, 12000),
    () => fetchText('https://api.codetabs.com/v1/proxy?quest=' + enc, 12000),
    () => fetchText('https://api.allorigins.win/get?url=' + enc, 12000).then(t => { try{ return (JSON.parse(t).contents) || ''; }catch(e){ return ''; } })
  ];
  let err = null;
  for(const w of ways){
    try{
      const t = await w();
      if(t && t.length > 500) return t;
      err = err || new Error('proxy empty');
    }catch(e){ err = e; }
  }
  throw err || new Error('all proxies failed');
}
/* ลิงก์ Google News เป็น redirect — แกะ URL บทความจริงจากหน้าที่ proxy ส่งกลับมา (พยายามเร็ว ๆ ครั้งเดียว) */
async function resolveGN(url){
  if(!/news\.google\.com\/rss\/articles\//.test(String(url))) return url;
  try{
    const html = await fetchText('https://api.allorigins.win/raw?url=' + encodeURIComponent(url), 10000);
    const m = html.match(/data-n-au="(https?:\/\/[^"]+)"/) || html.match(/<a[^>]+href="(https?:\/\/[^"]+)"[^>]*rel="nofollow"/i);
    if(m && m[1]){
      const real = m[1].replace(/&amp;/g, '&');
      if(!/news\.google\.|accounts\.google\./.test(real)) return real;
    }
  }catch(e){ /* ไม่แกะได้ก็ใช้ลิงก์ redirect เดิม — เปิดในเบราว์เซอร์ผู้ใช้ก็ไปถึงบทความจริง */ }
  return url;
}
/* คัดเฉพาะเนื้อหาบทความจาก HTML ทั้งหน้า: ตัดเมนู/โฆษณา/คอมเมนต์ เหลือเนื้อหา + จัดรูป lazy-load */
function extractArticleHTML(html, baseUrl){
  try{
    const doc = new DOMParser().parseFromString(html, 'text/html');
    /* ห้ามลบ html/body เด็ดขาด — ธีม CMS มักใส่ class เช่น sidebar-right บน body แล้วกฎ junk จับทั้งหน้า */
    doc.querySelectorAll('script,style,noscript,iframe,svg,form,button,input,select,textarea,nav,header,footer,aside,[role="navigation"],[role="banner"],[role="complementary"],.ad,.ads,[id*="ad-"],[class*="-ad"],[class*="advert"],[class*="banner"],[class*="share"],[class*="social"],[class*="related"],[class*="recommend"],[class*="comment"],[class*="sidebar"],[class*="menu"],[class*="nav-"],[class*="newsletter"],[class*="subscribe"],[class*="cookie"],[class*="footer"],[class*="breadcrumb"],[class*="popular"]').forEach(el => {
      const t = el.tagName;
      if(t !== 'HTML' && t !== 'BODY') el.remove();
    });
    /* เลือก container ตามลำดับความสำคัญ ไม่ใช่ document order (กัน <article> เปล่าของคอมเมนต์ Drupal) */
    let root = null;
    const sels = ['[itemprop="articleBody"]', '.entry-content', '.post-content', '.article-content', '.article-body', '.article-detail', '.content-detail', '.detail-content', '.news-detail', '#article-body', '#article-content', '.node-content', 'article', 'main'];
    for(const sel of sels){
      const el = doc.querySelector(sel);
      if(el && (el.textContent || '').replace(/\s+/g, ' ').trim().length > 250){ root = el; break; }
    }
    if(!root){
      let best = null, bestLen = 0;
      doc.querySelectorAll('div, section').forEach(d => {
        const ps = d.querySelectorAll('p').length;
        const t = (d.textContent || '').replace(/\s+/g, ' ').trim();
        if(ps >= 3 && t.length > bestLen){ best = d; bestLen = t.length; }
      });
      root = best;
    }
    if(!root) return '';
    root.querySelectorAll('img').forEach(img => {
      const lazy = img.getAttribute('data-src') || img.getAttribute('data-original') || img.getAttribute('data-lazy-src') || img.getAttribute('data-ll-src') || '';
      let s = img.getAttribute('src') || '';
      if(lazy) s = lazy;
      s = absURL(s, baseUrl);
      if(/^https?:/.test(s)){ img.setAttribute('src', s); img.removeAttribute('srcset'); img.removeAttribute('data-src'); }
      else img.remove();
    });
    const frag = document.createElement('div');
    let texts = 0;
    Array.from(root.querySelectorAll('p, h2, h3, h4, blockquote, ul, ol, figure')).slice(0, 150).forEach(el => {
      if(el.tagName === 'P' && (el.textContent || '').trim().length < 2) return;
      if(el.tagName === 'P' || el.tagName === 'BLOCKQUOTE') texts += (el.textContent || '').replace(/\s+/g, ' ').trim().length;
      frag.appendChild(el.cloneNode(true));
    });
    if(texts < 200) return '';
    return sanitizeArticleHTML(frag.innerHTML, baseUrl);
  }catch(e){ return ''; }
}
/* ทางถอยหลังสุด: ผ่าน r.jina.ai (reader แบบ markdown) แล้วแปลงเป็น HTML เรียบ ๆ */
function mdToHtml(md){
  const out = [];
  let buf = [];
  const flush = () => { if(buf.length){ const t = esc(buf.join(' ').trim()); if(t) out.push(`<p class="d-p">${t}</p>`); buf = []; } };
  String(md).split('\n').slice(0, 500).forEach(ln => {
    const l = ln.trim();
    if(!l){ flush(); return; }
    const m = l.match(/^!\[[^\]]*\]\((https?:[^)\s]+)/);
    if(m){ flush(); out.push(`<figure><img src="${esc(m[1])}" alt=""></figure>`); return; }
    if(/^#{1,4}\s/.test(l)){ flush(); out.push(`<h3>${esc(l.replace(/^#{1,4}\s/, ''))}</h3>`); return; }
    buf.push(l.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1'));
  });
  flush();
  return out.join('');
}
/* รวมทุกวิธีดึงฉบับเต็ม: proxy HTML → ตัดเนื้อหา → r.jina.ai */
async function fetchFullText(url){
  let html = '';
  try{ html = await fetchViaProxies(url); }catch(e){ html = ''; }
  if(html){
    const out = extractArticleHTML(html, url);
    if(out) return out;
  }
  try{
    const md = await fetchText('https://r.jina.ai/' + url, 15000);
    if(md && md.length > 400){ const out = mdToHtml(md); if(out.length > 300) return out; }
  }catch(e){}
  return '';
}
async function fetchArticleBody(i){
  /* โรงหนัง (V3.7.0): เลือกไฟล์เล่นได้จาก metadata ของ archive.org — เป็น <video> ในแอป ถ้าหาไฟล์ไม่ได้ใช้ player ฝังตัวของ archive.org */
  if(i.movie){
    const cached = readArtCache()[i.id];
    if(cached && cached.html && Date.now() - cached.ts < ART_TTL) return cached.html;
    let html = '';
    if(i.src === 'nasa'){ html = await nasaPlayerHTML(i); writeArtCache(i.id, html); return html; }
    if(i.src === 'commons'){ html = commonsPlayerHTML(i); writeArtCache(i.id, html); return html; }
    try{
      const m = await fetchJSON('https://archive.org/metadata/' + encodeURIComponent(i.iaId), 12000);
      const files = (m && m.files) || [];
      const mp4s = files.filter(x => /\.(mp4|m4v)$/i.test(String(x.name || '')));
      const pick = mp4s.find(x => /512kb/i.test(String(x.format || '') + String(x.name || ''))) ||
                   mp4s.find(x => /h\.264/i.test(String(x.format || ''))) || mp4s[0];
      const rt = String((m && m.metadata && m.metadata.runtime) || '');
      if(!i.mins && rt){
        const hm = rt.match(/(\d+)\s*h/i), mm = rt.match(/(\d+)\s*m/i);
        i.mins = ((hm ? parseInt(hm[1], 10) * 60 : 0) + (mm ? parseInt(mm[1], 10) : 0)) || 0;
      }
      const src = pick ? 'https://archive.org/download/' + encodeURIComponent(i.iaId) + '/' + encodeURIComponent(String(pick.name)) : '';
      const player = src
        ? `<video class="pgplayer" controls playsinline preload="metadata" poster="${esc(i.img)}" src="${esc(src)}"></video>`
        : `<iframe class="pgplayer" src="https://archive.org/embed/${encodeURIComponent(i.iaId)}" allowfullscreen frameborder="0" allow="autoplay; fullscreen; encrypted-media; picture-in-picture"></iframe>`;
      const mdDesc = String((m && m.metadata && m.metadata.description) || '') || i.desc || '';
      const descText = mdDesc.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const descPart = !descText ? '' : (descText.length > 80 ? sanitizeArticleHTML(mdDesc, '') : `<p class="d-p">${esc(descText.slice(0, 420))}</p>`);
      /* V3.9.0: ไม่แสดงแหล่งที่มาและไม่มีลิงก์ออกต้นฉบับ — ดูจบในแอป (งานสาธารณสมบัติไม่บังคับระบุแหล่ง) */
      html = `<div class="art-src">🎬 ${i.author ? esc(i.author) : 'ภาพยนตร์สาธารณสมบัติ'}${i.year ? ' · ปี ' + (i.year + 543) : ''}</div>` +
        player +
        (descPart ? `<div style="margin-top:14px">${descPart}</div>` : '');
      writeArtCache(i.id, html);
      return html;
    }catch(e){
      html = `<iframe class="pgplayer" src="https://archive.org/embed/${encodeURIComponent(i.iaId)}" allowfullscreen frameborder="0" allow="autoplay; fullscreen; encrypted-media; picture-in-picture"></iframe>
        <div class="art-src">🎬 ภาพยนตร์สาธารณสมบัติ${i.year ? ' · ปี ' + (i.year + 543) : ''}</div>
        ${i.desc ? `<p class="d-p">${esc(i.desc)}</p>` : ''}
        <div class="d-note">โหลดรายละเอียดไม่สำเร็จ แต่ยังดูได้ในแอปผ่าน player ฝังตัวด้านบน</div>`;
      writeArtCache(i.id, html);
      return html;
    }
  }
  /* ข่าวไทย: เนื้อเต็มมากับฟีดอยู่แล้ว (WordPress content) — ส่วนที่ยังไม่มี ดึงจากหน้าต้นฉบับให้อัตโนมัติ (V3.6.0) */
  if(i.thai){
    let fullHtml = i.fullHtml || '';
    if(!fullHtml){ const c = readArtCache()[i.id]; if(c && c.html) fullHtml = c.html; }
    if(i.fullHtml) writeArtCache(i.id, i.fullHtml);
    if(!fullHtml){
      const real = await resolveGN(i.url);
      if(real && real !== i.url) i.url = real;
      const ext = await fetchFullText(real);
      if(ext){ fullHtml = ext; writeArtCache(i.id, ext); }
    }
    const full = fullHtml ? sanitizeArticleHTML(fullHtml, i.url) : '';
    const story = i.desc ? `<p class="d-p">${esc(i.desc)}</p>` : '';
    return `<div class="art-src">📰 เนื้อหาจาก ${esc(i.site)}${i.author && i.author !== i.site ? ' · ' + esc(i.author) : ''}</div>` +
      (full || story || '') +
      `<div class="d-note">${full ? 'อ่านจบในแอปได้เลย — แหล่งที่มา: ' + esc(i.site) : 'ดึงฉบับเต็มอัตโนมัติไม่สำเร็จ (เว็บนี้บล็อกการดึงเนื้อหา) — เปิดอ่านที่ต้นฉบับ'}</div>
      <a class="d-open" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">เปิดหน้าต้นฉบับ (${esc(i.site)}) ↗</a>`;
  }
  const cached = readArtCache()[i.id];
  if(cached && cached.html && Date.now() - cached.ts < ART_TTL) return cached.html;
  let html = '';
  if(isHN(i)){
    const it = await fetchJSON(HNITEM + String(i.id).replace(/^h/, ''), 12000);
    const story = sanitizeArticleHTML(it.text || '', '');
    const out = {n: 0, h: ''};
    hnCommentsHTML(it.children, out);
    /* เรื่องลิงก์ภายนอกที่ไม่มีข้อความ: ดึงเนื้อหาจากหน้าต้นฉบับมาอ่านในแอป (V3.6.0) */
    let ext = '';
    let srcNote = '';
    if(!story && i.url && /^https?:/.test(i.url) && hostOf(i.url).indexOf('news.ycombinator.com') !== 0){
      ext = await fetchFullText(i.url);
      if(ext) srcNote = `<div class="d-note">ดึงเนื้อหาจากหน้าต้นฉบับ (${esc(hostOf(i.url))}) โดยอัตโนมัติ — <a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">เปิดต้นฉบับ ↗</a></div>`;
    }
    html = (ext ? `<div class="art-src">🔗 เนื้อหาจาก ${esc(hostOf(i.url))}</div>` + ext + srcNote : '') +
      (story ? `<div class="art-story">${story}</div>` : '') +
      (out.h ? `<div class="cm-grp"><div class="grp">💬 ความคิดเห็นบน Hacker News (${fmtN((it.children || []).length)} รายการ)</div>${out.h}</div>` : (ext ? '' : `<div class="d-note">ยังไม่มีข้อความหรือความคิดเห็นสำหรับเรื่องนี้บน Hacker News</div>`));
  }else{
    const a = await fetchJSON(DEVTO + '/' + String(i.id).replace(/^d/, ''), 12000);
    const body = sanitizeArticleHTML(a.body_html || '', a.url || i.url);
    if(!body) throw new Error('empty body');
    const by = (a.user && (a.user.name || a.user.username)) || i.author || 'Dev.to';
    html = `<div class="art-src">เนื้อหาโดย ${esc(by)} · Dev.to</div>` + body;
  }
  writeArtCache(i.id, html);
  return html;
}

/* ---------- ระบบแปลภาษา (อ่านฉบับแปลไทยในแอป) ---------- */
const TR_KEY = 'pg_tr_v1';
const TR_TTL = 7 * 864e5;
function readTrCache(){
  try{ return JSON.parse(localStorage.getItem(TR_KEY) || '{}'); }catch(e){ return {}; }
}
function writeTrCache(id, html){
  try{
    const c = readTrCache();
    c[id] = {ts: Date.now(), html};
    const keys = Object.keys(c);
    if(keys.length > 10){
      keys.sort((a,b) => (c[a].ts || 0) - (c[b].ts || 0)).slice(0, keys.length - 10).forEach(k => delete c[k]);
    }
    localStorage.setItem(TR_KEY, JSON.stringify(c));
  }catch(e){}
}
async function gTranslate(text, tries){
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=th&dt=t&q=' + encodeURIComponent(text);
  for(let a = 0; a < tries; a++){
    try{
      const d = await fetchJSON(url, 15000);
      const segs = ((d && d[0]) || []).map(s => (s && s[0]) || '').join('');
      if(segs) return segs;
      throw new Error('empty translation');
    }catch(e){
      if(a === tries - 1) throw e;
      await sleep(1200 * (a + 1));
    }
  }
}
async function mmTranslate(text){
  const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 460)) + '&langpair=en|th';
  const d = await fetchJSON(url, 12000);
  const t = (d && d.responseData && d.responseData.translatedText) || '';
  if(!t || /MYMEMORY WARNING/i.test(t)) throw new Error('mm unavailable');
  return t;
}
async function translateText(text){
  try{ return await gTranslate(text, 2); }
  catch(e){
    if(text.length <= 440){ try{ return await mmTranslate(text); }catch(e2){} }
    throw e;
  }
}
function isSkipBlock(el){
  const t = el.tagName;
  return t === 'PRE' || t === 'CODE' || !!el.closest('pre');
}
function collectBlocks(root){
  const sel = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, figcaption, td, th, summary, .cm-b, .art-story';
  return Array.from(root.querySelectorAll(sel)).filter(el => {
    if(isSkipBlock(el)) return false;
    if(el.querySelector(sel)) return false; /* มีบล็อกลูก — แปลที่บล็อกลูกแทน */
    const t = (el.textContent || '').trim();
    return t.length > 2 && /[A-Za-z\u00C0-\u024F]/.test(t); /* ข้ามบล็อกตัวเลข/สัญลักษณ์ล้วน */
  });
}
let trOn = false;
let trBusy = false;
let origHTML = '';
function trBtnUI(){
  const b = $('#d-tr'); if(!b) return;
  b.classList.toggle('on', trOn);
  $('#d-tr-n').textContent = trBusy ? 'กำลังแปล…' : (trOn ? 'ฉบับต้นฉบับ' : 'แปลไทย');
}
async function runTranslate(){
  if(trBusy || !cur) return;
  const box = $('#d-article');
  if(!box || !box.firstChild) return;
  if(trOn){ /* toggle กลับต้นฉบับ */
    if(origHTML) box.innerHTML = origHTML;
    trOn = false;
    trBtnUI();
    updateListenText();
    return;
  }
  const trc = readTrCache()[cur.id];
  if(trc && trc.html && Date.now() - trc.ts < TR_TTL){ /* มีแคชฉบับแปล */
    if(!origHTML) origHTML = box.innerHTML;
    box.innerHTML = trc.html;
    trOn = true;
    trBtnUI();
    updateListenText();
    toast('แสดงฉบับแปลไทยที่บันทึกไว้ ✅');
    return;
  }
  const blocks = collectBlocks(box);
  if(!blocks.length){ toast('ไม่มีเนื้อหาข้อความที่ต้องแปล'); return; }
  trBusy = true; trOn = true;
  origHTML = box.innerHTML;
  stopListen();
  trBtnUI();
  const groups = [];
  let curGrp = [], curLen = 0;
  blocks.forEach(el => {
    const t = (el.textContent || '').trim();
    if(curLen + t.length > 1400 && curGrp.length){ groups.push(curGrp); curGrp = []; curLen = 0; }
    curGrp.push({el, t});
    curLen += t.length;
  });
  if(curGrp.length) groups.push(curGrp);
  let ok = 0, fail = 0;
  for(let g = 0; g < groups.length; g++){
    const grp = groups[g];
    let done = false;
    if(grp.length > 1){
      try{ /* รวมหลายบล็อกส่งครั้งเดียว — เร็วและประหยัดโควตา */
        const joined = grp.map(b => b.t).join('\n\n@@PG@@\n\n');
        const out = await gTranslate(joined, 1);
        const parts = String(out).split(/\s*@@\s*PG\s*@@\s*/).map(s => s.trim());
        if(parts.length === grp.length){
          grp.forEach((b, idx) => { b.el.innerHTML = esc(parts[idx] || b.t); });
          ok += grp.length;
          done = true;
        }
      }catch(e){ /* ลองทีละบล็อกด้านล่าง */ }
    }
    if(!done){
      for(const b of grp){
        try{
          b.el.innerHTML = esc(await translateText(b.t));
          ok++;
        }catch(e2){
          fail++;
          if(ok === 0) break; /* ผู้ให้แปลล่มทั้งระบบ — หยุดทันที ไม่ต้องลองทุกบล็อก */
        }
        await sleep(220);
      }
    }
    trBtnUI();
    toast('กำลังแปล ' + (g + 1) + '/' + groups.length + ' ส่วน…');
    await sleep(260);
  }
  trBusy = false;
  trBtnUI();
  updateListenText();
  if(ok){
    if(fail) toast('แปลแล้ว ' + ok + ' ส่วน (อีก ' + fail + ' ส่วนคงต้นฉบับ) ✅');
    else toast('แปลเป็นภาษาไทยแล้ว ✅');
    writeTrCache(cur.id, box.innerHTML);
  }else{
    trOn = false;
    if(origHTML) box.innerHTML = origHTML;
    trBtnUI();
    updateListenText();
    toast('แปลไม่สำเร็จ — บริการแปลอาจจำกัดการใช้งานชั่วคราว ลองอีกครั้งภายหลัง');
  }
  const db = $('#d-body'); if(db) db.scrollTop = 0;
}

function readFeedCache(){
  try{
    const c = JSON.parse(localStorage.getItem(FEED_KEY) || 'null');
    if(c && Array.isArray(c.items) && c.items.length) return c;
  }catch(e){}
  return null;
}
function writeFeedCache(items){
  try{ localStorage.setItem(FEED_KEY, JSON.stringify({ts: Date.now(), items: items.slice(0, 300)})); }catch(e){}
}

let loading = null;
function applyPool(items, rerender){
  const thai = POOL.filter(i => i.thai); /* ฟีดโลกมาแทนที่ไหนก็ห้ามทำข่าวไทยหาย */
  POOL = items.filter(i => !i.thai).map(registerItem).concat(thai);
  if(rerender && TAB === 'home') renderHome();
}
function loadFeeds(force){
  if(loading && !force) return loading;
  loading = (async () => {
    const cache = readFeedCache();
    if(cache && !force){
      POOL = cache.items.map(registerItem);
      renderHome();
      /* stale? refresh progressively in background */
      if(Date.now() - cache.ts > FEED_TTL) refreshFeeds(items => applyPool(items, true)).catch(() => {});
      loadThaiFeeds(false).catch(() => {});
      loadFilms(false).catch(() => {});
      return POOL;
    }
    const fresh = await refreshFeeds(items => applyPool(items, true));
    if(fresh.length){ applyPool(fresh, true); loadThaiFeeds(false).catch(() => {}); loadFilms(false).catch(() => {}); return POOL; }
    if(cache){ applyPool(cache.items, true); loadThaiFeeds(false).catch(() => {}); loadFilms(false).catch(() => {}); return POOL; }
    throw new Error('offline and no cache');
  })();
  return loading;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchJSONRetry(url, tries){
  for(let a = 0; a < tries; a++){
    try{ return await fetchJSON(url); }
    catch(e){
      if(a === tries - 1) throw e;
      await sleep(1400 * (a + 1)); /* 429 rate limit: back off and retry */
    }
  }
}
async function refreshFeeds(onProgress){
  const seen = {};
  const out = [];
  const push = list => (Array.isArray(list) ? list : []).forEach(a => {
    const it = normDevto(a);
    if(seen[it.id]) return;
    seen[it.id] = 1;
    out.push(it);
  });
  /* 1) overall top stories first -> fastest possible real content */
  try{
    push(await fetchJSONRetry(DEVTO + '?top=7&per_page=40', 3));
    if(out.length){ writeFeedCache(out); if(onProgress) onProgress(out.slice()); }
  }catch(e){}
  /* 2) then fill categories one-by-one (sequential: Dev.to rate-limits bursts) */
  for(const k of Object.keys(WORLD_CATS)){
    try{
      push(await fetchJSONRetry(DEVTO + '?tag=' + CATS[k].tag + '&top=7&per_page=15', 2));
      if(out.length){ writeFeedCache(out); if(onProgress) onProgress(out.slice()); }
    }catch(e){ /* one failing tag must not break the whole feed */ }
    await sleep(400);
  }
  return out;
}

/* ---------- ข่าวไทย (V3.5.0): RSS ของสำนักไทย + Google News ไทย ผ่าน rss2json และ fallback CORS proxy ---------- */
const TH_KEY = 'pg_th_v1';
const TH_TTL = 30 * 60e3;
const RSS2JSON = 'https://api.rss2json.com/v1/api.json?rss_url=';
const TH_GN = 'https://news.google.com/rss';
const TH_GNQ = '?hl=th&gl=TH&ceid=TH:th';
const TH_SOURCES = [
  {key:'khaosod',   name:'ข่าวสด',          cat:'tn-thai',  feed:'https://www.khaosod.co.th/feed'},
  {key:'thairath',  name:'ไทยรัฐ',          cat:'tn-thai',  feed:'https://www.thairath.co.th/rss/news'},
  {key:'blognone',  name:'Blognone',        cat:'tn-tech',  feed:'https://www.blognone.com/atom.xml'},
  {key:'beartai',   name:'BEARTAI',         cat:'tn-tech',  feed:'https://www.beartai.com/feed'},
  {key:'workpoint', name:'Workpoint TODAY', cat:'tn-ent',   feed:'https://workpointtoday.com/feed/'},
  {key:'gn-top',    name:'Google News',     cat:'tn-thai',  gn:true, feed:TH_GN + TH_GNQ},
  {key:'gn-nation', name:'Google News',     cat:'tn-thai',  gn:true, feed:TH_GN + '/headlines/section/topic/NATION' + TH_GNQ},
  {key:'gn-world',  name:'Google News',     cat:'tn-world', gn:true, feed:TH_GN + '/headlines/section/topic/WORLD' + TH_GNQ},
  {key:'gn-biz',    name:'Google News',     cat:'tn-biz',   gn:true, feed:TH_GN + '/headlines/section/topic/BUSINESS' + TH_GNQ},
  {key:'gn-tech',   name:'Google News',     cat:'tn-tech',  gn:true, feed:TH_GN + '/headlines/section/topic/TECHNOLOGY' + TH_GNQ},
  {key:'gn-sport',  name:'Google News',     cat:'tn-sport', gn:true, feed:TH_GN + '/headlines/section/topic/SPORTS' + TH_GNQ},
  {key:'gn-ent',    name:'Google News',     cat:'tn-ent',   gn:true, feed:TH_GN + '/headlines/section/topic/ENTERTAINMENT' + TH_GNQ}
];
function hash32(s){
  let h = 5381;
  s = String(s);
  for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
async function fetchText(url, ms){
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || 12000);
  try{
    const r = await fetch(url, {signal: ctrl.signal, cache: 'no-store'});
    if(!r.ok) throw new Error('http ' + r.status);
    return await r.text();
  }finally{ clearTimeout(t); }
}
/* หัวข้อของ Google News ลงท้ายด้วย " - ชื่อสำนัก" — ตัดออกเพื่อใช้เป็นชื่อแหล่งจริง */
function gnTrim(t0, keepName){
  const m = String(t0).match(/\s-\s([^-]{2,60})$/);
  if(!m) return {title: String(t0), site: keepName};
  return {title: String(t0).slice(0, m.index).trim(), site: m[1].trim()};
}
/* ข่าวไทยไม่มียอดถูกใจจริง — จัดอันดับด้วยความสดใหม่ (เสื่อมค่าตามอายุ) */
function thaiScore(ts){ return Math.max(15, 1000 - Math.floor(Math.max(0, Date.now() - ts) / 3600e3) * 8); }
function thaiItemFrom(src, it){
  const t0 = String((it && it.title) || '').trim();
  const url = String((it && it.link) || '');
  if(!t0 || !url) return null;
  let title = t0, site = src.name;
  if(src.gn){ const g = gnTrim(t0, src.name); title = g.title; site = g.site; }
  const ts = Date.parse((it && it.pubDate) || '') || Date.now();
  const content = String((it && it.content) || '');
  const descHtml = String((it && it.description) || content || '');
  const desc = descHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
  let img = String((it && it.thumbnail) || '');
  if(!img && it && it.enclosure && it.enclosure.link) img = String(it.enclosure.link);
  if(!/^https?:/.test(img)) img = '';
  return {
    id: 't' + hash32(url), thai: true, site, cat: src.cat, title, desc, url, img,
    author: site, tags: (it && Array.isArray(it.categories) ? it.categories : []).slice(0, 3).map(String).filter(Boolean),
    reactions: 0, comments: 0, mins: 0, ts, external: true,
    score: thaiScore(ts),
    fullHtml: (!src.gn && content.length > 700) ? content : ''
  };
}
function parseFeedXML(xml, src){
  let doc;
  try{ doc = new DOMParser().parseFromString(xml, 'text/xml'); }catch(e){ return []; }
  if(doc.querySelector('parsererror')) return [];
  const nodes = Array.from(doc.querySelectorAll('item, entry')).slice(0, 30);
  const out = [];
  nodes.forEach(n => {
    const get = t => { const el = n.getElementsByTagName(t)[0]; return el ? el.textContent.trim() : ''; };
    const t0 = get('title');
    if(!t0) return;
    let link = get('link');
    const la = n.getElementsByTagName('link')[0];
    if(!link && la && la.getAttribute('href')) link = la.getAttribute('href');
    if(!link) link = get('guid');
    if(!link) return;
    let title = t0, site = src.name;
    if(src.gn){ const g = gnTrim(t0, src.name); title = g.title; site = g.site; }
    const ts = Date.parse(get('pubDate') || get('published') || get('updated') || '') || Date.now();
    const content = get('content:encoded') || get('content') || '';
    const descHtml = get('description') || get('summary') || content;
    let img = '';
    const mt = n.getElementsByTagName('media:thumbnail')[0] || n.getElementsByTagName('media:content')[0];
    if(mt && mt.getAttribute('url')) img = mt.getAttribute('url');
    const enc = n.getElementsByTagName('enclosure')[0];
    if(!img && enc && enc.getAttribute('url') && /^image/i.test(enc.getAttribute('type') || '')) img = enc.getAttribute('url');
    out.push({
      id: 't' + hash32(link), thai: true, site, cat: src.cat, title,
      desc: descHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220),
      url: link, img: /^https?:/.test(img) ? img : '', author: site, tags: [],
      reactions: 0, comments: 0, mins: 0, ts, external: true,
      score: thaiScore(ts),
      fullHtml: (!src.gn && content.length > 700) ? content : ''
    });
  });
  return out;
}
/* ดึง RSS หนึ่งแหล่ง — rss2json ก่อน แล้วสลับไป CORS proxy อีก 2 ตัวหากล้มเหลว */
async function fetchThaiSource(src){
  let lastErr = null;
  for(let a = 0; a < 2; a++){
    try{
      const d = await fetchJSON(RSS2JSON + encodeURIComponent(src.feed), 15000);
      if(d && d.status === 'ok' && Array.isArray(d.items)){
        const items = d.items.map(it => thaiItemFrom(src, it)).filter(Boolean);
        if(items.length) return items;
        lastErr = new Error('rss2json empty');
      }else lastErr = new Error((d && d.message) || 'rss2json error');
    }catch(e){ lastErr = e; }
    try{
      const items = parseFeedXML(await fetchText('https://api.allorigins.win/raw?url=' + encodeURIComponent(src.feed), 15000), src);
      if(items.length) return items;
    }catch(e){ lastErr = e; }
    try{
      const items = parseFeedXML(await fetchText('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(src.feed), 15000), src);
      if(items.length) return items;
    }catch(e){ lastErr = e; }
    if(a === 0) await sleep(1600);
  }
  if(lastErr) console.warn('PageGo: Thai feed failed', src.key, (lastErr && lastErr.message) || lastErr);
  return [];
}
function thaiCacheRead(){
  try{
    const c = JSON.parse(localStorage.getItem(TH_KEY) || 'null');
    if(c && Array.isArray(c.items) && c.items.length) return c;
  }catch(e){}
  return null;
}
function thaiCacheWrite(items){
  try{ localStorage.setItem(TH_KEY, JSON.stringify({ts: Date.now(), items: items.slice(0, 200)})); }catch(e){}
}
function mergeThai(items){
  const world = POOL.filter(i => !i.thai);
  const prev = {};
  POOL.filter(i => i.thai).forEach(i => { prev[i.id] = i; });
  (items || []).forEach(i => { prev[i.id] = i; });
  const thai = Object.values(prev).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 200);
  POOL = world.concat(thai).map(registerItem);
}
let thLoading = null;
function loadThaiFeeds(force){
  if(thLoading && !force) return thLoading;
  thLoading = (async () => {
    const cache = thaiCacheRead();
    if(cache){ mergeThai(cache.items); if(TAB === 'home') renderHome(); }
    if(cache && !force && Date.now() - cache.ts < TH_TTL) return POOL.filter(i => i.thai);
    const seen = new Set((cache ? cache.items : []).map(i => i.id));
    const got = cache ? cache.items.slice() : [];
    for(let s = 0; s < TH_SOURCES.length; s++){
      const src = TH_SOURCES[s];
      let items = [];
      try{ items = await fetchThaiSource(src); }catch(e){ items = []; }
      const fresh = items.filter(i => !seen.has(i.id));
      if(fresh.length){
        fresh.forEach(i => seen.add(i.id));
        got.push(...fresh);
        mergeThai(got);
        thaiCacheWrite(got);
        if(TAB === 'home') renderHome();
      }
      await sleep(1100); /* เว้นจังหวะระหว่างแหล่ง กัน feed host rate limit */
    }
    return POOL.filter(i => i.thai);
  })();
  return thLoading;
}

/* ---------- โรงหนังในแอป (V3.7.0): หนัง/การ์ตูน/ซีรีส์สาธารณสมบัติจาก Internet Archive ---------- */
const MV_KEY = 'pg_mv_v1';
const MV_TTL = 6 * 3600e3;
const IA_SEARCH = 'https://archive.org/advancedsearch.php?q=';
const IA_TAIL = '&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=year&fl%5B%5D=creator&fl%5B%5D=description&fl%5B%5D=downloads&rows=30&page=1&output=json&sort%5B%5D=downloads+desc';
/* API ของ archive.org เปิด CORS ใช้ตรงได้ — ถ้าเครือข่ายบล็อก สลับผ่าน CORS proxy chain เหมือนระบบฟีด */
function iaOne(v){ return Array.isArray(v) ? String(v[0] || '') : String(v == null ? '' : v); }
function normMovie(d, sub){
  const iaId = String(d.identifier || '').trim();
  if(!iaId) return null;
  const title = iaOne(d.title).trim();
  if(!title) return null;
  const ym = String(iaOne(d.year) || iaOne(d.date)).match(/\d{4}/);
  const year = ym ? parseInt(ym[0], 10) : 0;
  const creator = iaOne(d.creator).trim();
  const desc = iaOne(d.description).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420);
  const dl = parseInt(iaOne(d.downloads), 10) || 0;
  return {
    id: 'm' + iaId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 44),
    iaId, movie: true, msub: sub, cat: MV_CAT_BY_SUB[sub] || 'mv-film',
    title, desc, year,
    author: creator,
    site: 'Internet Archive',
    url: 'https://archive.org/details/' + iaId,
    img: 'https://archive.org/services/img/' + iaId,
    tags: [], reactions: dl, comments: 0, mins: 0,
    ts: year ? new Date(year, 0, 1).getTime() : 0,
    external: false,
    /* คะแนนจากยอดดูจริงของ archive.org แบบ log-scale — โด่งดังจริงก็ขึ้นอันดับ แต่ไม่โค่นกระดานอันดับฮิต */
    score: Math.min(600, Math.round(Math.log10(dl + 1) * 120))
  };
}
/* ---------- แหล่งหนังอื่น (V4.0.0): ดึงแบบไปป์ไลน์บทความจากเว็บอื่น — NASA (สารคดีอวกาศ) + Wikimedia Commons (หนังเงียบคลาสสิก) ----------
   NASA: images-api.nasa.gov (CORS เปิด * ยืนยันจริงแล้ว) — เนื้อหาของหน่วยงานรัฐสหรัฐฯ เป็นสาธารณสมบัติ 100%
   Commons: commons.wikimedia.org/w/api.php (origin=* CORS) — เลือกเฉพาะไฟล์วิดีโอหนังเงียบยุคบุกเบิก (เมลียส ลูมิแยร์ ปอร์เตอร์ ฯลฯ) ที่เป็นสาธารณสมบัติ */
const NASA_API = 'https://images-api.nasa.gov/search?media_type=video&page_size=10&q=';
const NASA_TERMS = ['apollo mission', 'mars rover', 'hubble telescope', 'space station', 'space shuttle', 'solar system'];
const WS_API = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url%7Csize%7Cmime&iiurlwidth=420&gsrsearch=';
const WS_TERMS = ['filetype:video Georges Méliès', 'filetype:video Edwin S. Porter', 'filetype:video Lumière', 'filetype:video Alice Guy', 'filetype:video Segundo de Chomón'];
function normNASAFilm(dd, thumb){
  const nasaId = String(dd.nasa_id || '').trim();
  const title = iaOne(dd.title).trim();
  if(!nasaId || !title) return null;
  const desc = iaOne(dd.description).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420);
  const ym = String(dd.date_created || '').match(/\d{4}/);
  const year = ym ? parseInt(ym[0], 10) : 0;
  return {
    id: 'n' + nasaId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 44),
    iaId: nasaId, movie: true, msub: 'space', cat: 'mv-space', src: 'nasa',
    title, desc, year,
    author: 'NASA',
    site: 'NASA',
    url: 'https://images.nasa.gov/details/' + encodeURIComponent(nasaId),
    img: String(thumb || '').split('?')[0],
    tags: [], reactions: 0, comments: 0, mins: 0,
    ts: year ? new Date(year, 0, 1).getTime() : 0,
    external: false, score: 0
  };
}
function normCommonsFilm(p){
  const ii = (p.imageinfo && p.imageinfo[0]) || null;
  if(!ii) return null;
  const mime = String(ii.mime || '');
  if(!/^video\/(webm|ogg|mp4)$/i.test(mime)) return null;
  const title = String(p.title || '').replace(/^File:/, '').replace(/\.(webm|ogv|ogg|mp4)$/i, '').trim();
  if(!title) return null;
  const ym = title.match(/\d{4}/);
  const year = ym ? parseInt(ym[0], 10) : 0;
  const dur = parseFloat(ii.duration) || 0;
  return {
    id: 'w' + p.pageid,
    movie: true, msub: 'silent', cat: 'mv-silent', src: 'commons',
    title, desc: '', year,
    author: '',
    site: 'Wikimedia Commons',
    url: String(ii.descriptionurl || '').split('?')[0],
    img: (String(ii.thumburl || '').split('?')[0]) || (String(ii.url || '').split('?')[0]),
    file: String(ii.url || '').split('?')[0],
    tags: [], reactions: 0, comments: 0,
    mins: dur ? Math.max(1, Math.round(dur / 60)) : 0,
    ts: year ? new Date(year, 0, 1).getTime() : 0,
    external: false, score: 0
  };
}
async function fetchNASAFilms(mc){
  const out = [];
  for(const t of NASA_TERMS){
    try{
      const d = JSON.parse(await fetchText(NASA_API + encodeURIComponent(t), 15000));
      (((d && d.collection) && d.collection.items) || []).slice(0, 8).forEach(it => {
        const dd = (it.data && it.data[0]) || {};
        const th = (it.links && it.links[0] && it.links[0].href) || '';
        const m = normNASAFilm(dd, th);
        if(m) out.push(m);
      });
    }catch(e){ /* ข้ามคำค้นที่ขัดข้อง */ }
    await sleep(350);
  }
  return out;
}
async function fetchCommonsFilms(mc){
  const out = [];
  for(const t of WS_TERMS){
    try{
      const d = JSON.parse(await fetchText(WS_API + encodeURIComponent(t), 15000));
      const pages = (d && d.query && d.query.pages) || {};
      Object.keys(pages).forEach(k => { const m = normCommonsFilm(pages[k]); if(m) out.push(m); });
    }catch(e){ /* ข้ามคำค้นที่ขัดข้อง */ }
    await sleep(350);
  }
  return out;
}
async function nasaPlayerHTML(i){
  let src = '';
  try{
    const d = JSON.parse(await fetchText('https://images-api.nasa.gov/asset/' + encodeURIComponent(i.iaId), 15000));
    const hrefs = (((d && d.collection) && d.collection.items) || []).map(x => String(x.href || '').replace(/^http:\/\//, 'https://'));
    src = (hrefs.find(h => /~mobile\.mp4$/i.test(h)) || hrefs.find(h => /~medium\.mp4$/i.test(h)) || hrefs.find(h => /\.mp4$/i.test(h)) || '').split('?')[0];
  }catch(e){ /* เหลือหน้าว่างแจ้งผู้ใช้ */ }
  if(!src) return `<div class="empty"><div class="em">🎬</div><p>โหลดไฟล์วิดีโอไม่สำเร็จ — ลองเปิดใหม่อีกครั้ง</p></div>`;
  return `<div class="art-src">🎬 ${esc(i.author || 'ภาพยนตร์สาธารณสมบัติ')}${i.year ? ' · ปี ' + (i.year + 543) : ''}</div>
    <video class="pgplayer" controls playsinline preload="metadata" poster="${esc(i.img)}" src="${esc(src)}"></video>` +
    (i.desc ? `<div style="margin-top:14px"><p class="d-p">${esc(i.desc)}</p></div>` : '');
}
function commonsPlayerHTML(i){
  return `<div class="art-src">🎬 ${i.author ? esc(i.author) : 'ภาพยนตร์สาธารณสมบัติ'}${i.year ? ' · ปี ' + (i.year + 543) : ''}${i.mins ? ' · ' + i.mins + ' นาที' : ''}</div>
    <video class="pgplayer" controls playsinline preload="metadata" poster="${esc(i.img)}" src="${esc(i.file)}"></video>` +
    (i.desc ? `<div style="margin-top:14px"><p class="d-p">${esc(i.desc)}</p></div>` : '');
}
async function fetchMoviesCat(mc){
  if(mc.src === 'nasa') return fetchNASAFilms(mc);
  if(mc.src === 'commons') return fetchCommonsFilms(mc);
  const url = IA_SEARCH + encodeURIComponent(mc.q) + IA_TAIL;
  const parse = t => { const d = JSON.parse(t); return (((d && d.response) && d.response.docs) || []).map(x => normMovie(x, mc.sub)).filter(Boolean); };
  let lastErr = null;
  for(let a = 0; a < 2; a++){
    try{ const docs = parse(await fetchText(url, 15000)); if(docs.length) return docs; lastErr = lastErr || new Error('empty'); }catch(e){ lastErr = e; }
    try{ const docs = parse(await fetchText('https://api.allorigins.win/raw?url=' + encodeURIComponent(url), 15000)); if(docs.length) return docs; }catch(e){ lastErr = e; }
    try{ const docs = parse(await fetchText('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(url), 15000)); if(docs.length) return docs; }catch(e){ lastErr = e; }
    if(a === 0) await sleep(1600);
  }
  console.warn('PageGo: movies failed', mc.sub, lastErr && lastErr.message);
  return [];
}
function mvCacheRead(){
  try{ const c = JSON.parse(localStorage.getItem(MV_KEY) || 'null'); if(c && Array.isArray(c.items) && c.items.length) return c; }catch(e){}
  return null;
}
function mvCacheWrite(items){
  try{ localStorage.setItem(MV_KEY, JSON.stringify({ts: Date.now(), items: items.slice(0, 120)})); }catch(e){}
}
function mergeMovies(items){
  const rest = POOL.filter(i => !i.movie);
  const prev = {};
  POOL.filter(i => i.movie).forEach(i => { prev[i.id] = i; });
  (items || []).forEach(i => { prev[i.id] = i; });
  const mv = Object.values(prev).sort((a, b) => (b.reactions || 0) - (a.reactions || 0)).slice(0, 120);
  POOL = rest.concat(mv).map(registerItem);
}
let mvLoading = null;
function loadFilms(force){
  if(mvLoading && !force) return mvLoading;
  mvLoading = (async () => {
    const cache = mvCacheRead();
    if(cache){ mergeMovies(cache.items); if(TAB === 'home') renderHome(); }
    if(cache && !force && Date.now() - cache.ts < MV_TTL) return POOL.filter(i => i.movie);
    const seen = new Set((cache ? cache.items : []).map(i => i.id));
    const got = cache ? cache.items.slice() : [];
    const ordered = MCAT_LIST.filter(c => c.src).concat(MCAT_LIST.filter(c => !c.src)); /* V4.0.1: แหล่ง API ตรง (NASA/Commons) มาก่อน — เนื้อหาพร้อมเร็วและไม่ถูกค้างเมื่อ archive.org ช้าหรือใช้งานไม่ได้ */
    for(let s = 0; s < ordered.length; s++){
      const mc = ordered[s];
      let items = [];
      try{ items = await fetchMoviesCat(mc); }catch(e){ items = []; }
      const fresh = items.filter(i => !seen.has(i.id));
      if(fresh.length){
        fresh.forEach(i => seen.add(i.id));
        got.push(...fresh);
        mergeMovies(got);
        mvCacheWrite(got);
        if(TAB === 'home') renderHome();
      }
      await sleep(900); /* เว้นจังหวะระหว่างหมวด กัน archive.org rate limit */
    }
    return POOL.filter(i => i.movie);
  })();
  return mvLoading;
}

/* ---------- หน้าโรงหนัง (V3.8.0): ทางเข้าเฉพาะ UI แบบโรงหนัง — hero เรื่องฮิต + ตารางโปสเตอร์แนวตั้ง ---------- */
let cineSub = 'all';
function cineChipsHTML(){
  const defs = [['all', 'ทั้งหมด', '✨'], ['mv-film', 'หนัง', '🎬'], ['mv-cartoon', 'การ์ตูน', '🐭'], ['mv-series', 'ซีรีส์', '📺'], ['mv-noir', 'ฟิล์มนัวร์', '🕵️'], ['mv-scifi', 'ไซไฟ/สยอง', '👽'], ['mv-classic', 'คลาสสิก', '📽️'], ['mv-space', 'สารคดีอวกาศ', '🚀'], ['mv-silent', 'หนังเงียบคลาสสิก', '🎞️']];
  return defs.map(d => `<button class="chip ${cineSub === d[0] ? 'on' : ''}" data-act="cine-sub" data-cat="${d[0]}">${d[2]} ${d[1]}</button>`).join('');
}
function cineCard(i){
  const c = CATS[i.cat], seen = seenSet().has(i.id);
  return `<div class="pcard" data-act="open" data-id="${esc(i.id)}">
    <div class="pimg">${coverHTML(i, 'pcv')}<span class="pplay">▶</span>${seen?'<span class="pseen">ดูแล้ว</span>':''}</div>
    <div class="pbody"><b>${esc(i.title)}</b>
      <div class="pmeta">${c.icon} ${c.name}${i.year ? ' · พ.ศ. ' + (i.year + 543) : ''}</div>
      <div class="pmeta pm2">${i.reactions ? '▶ ' + fmtN(i.reactions) + ' ครั้งที่ดู' : 'ดูได้ในแอปทันที'}</div></div></div>`;
}
function cineHero(i){
  if(!i) return '';
  return `<div class="chero" data-act="open" data-id="${esc(i.id)}">
    <div class="chbg">${coverHTML(i, 'chimg')}</div>
    <div class="chover">
      <span class="ctag">เรื่องฮิตในโรงหนัง</span>
      <b>${esc(i.title)}</b>
      <div class="pmeta">${CATS[i.cat].name}${i.year ? ' · พ.ศ. ' + (i.year + 543) : ''}${i.reactions ? ' · ▶ ' + fmtN(i.reactions) + ' ครั้งที่ดู' : ''}</div>
      <button class="cplay" data-act="open" data-id="${esc(i.id)}">▶ เล่นเลย</button>
    </div></div>`;
}
function renderCine(){
  const chips = $('#cine-chips'); if(chips) chips.innerHTML = cineChipsHTML();
  const el = $('#cine-body'); if(!el) return;
  const all = POOL.filter(i => i.movie);
  const list = (cineSub === 'all' ? all : all.filter(i => i.cat === cineSub)).slice().sort((a,b) => (b.reactions||0) - (a.reactions||0));
  if(!list.length){
    el.innerHTML = `<div class="empty"><div class="em">🎬</div><p>${all.length ? 'ยังไม่มีเรื่องในหมวดนี้' : 'กำลังดึงรายการหนังจาก Internet Archive…<br>ถ้านานเกินไป อาจเป็นเพราะเครือข่ายของคุณเข้าถึง archive.org ไม่ได้ — ลองกดโหลดใหม่'}</p><button data-act="load-films">↻ ลองโหลดใหม่</button></div>`;
    return;
  }
  const hero = cineHero(list[0]);
  const grid = list.slice(1, 25).map(cineCard).join('');
  el.innerHTML = hero +
    `<div class="sec"><div class="sec-h"><h2>${list.length} เรื่องเลือกดูได้เลย</h2><span class="secsub">เล่นในแอป ไม่ต้องออกไปไหน</span></div>
    <div class="pgrid">${grid}</div>
    <div class="hint" style="padding:6px 16px 10px">เนื้อหาสาธารณสมบัติจาก Internet Archive (ถูกกฎหมาย 100%) — แอปนี้ไม่ดึงสตรีมที่ละเมิดลิขสิทธิ์ · หนังใหม่ที่ยังมีลิขสิทธิ์ดูได้ผ่านบริการที่ถือลิขสิทธิ์เท่านั้น</div></div>`;
}

/* ---------- helpers ---------- */
function fmtN(v){
  if(v >= 1e6) return (v/1e6).toFixed(1).replace(/\.0$/,'') + 'M';
  if(v >= 1e3) return (v/1e3).toFixed(1).replace(/\.0$/,'') + 'K';
  return String(v || 0);
}
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
const MTH = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
function fmtDT(ts){
  const d = new Date(ts);
  return d.getDate() + ' ' + MTH[d.getMonth()] + ' ' + (d.getFullYear() + 543) + ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
}
function timeAgo(ts){
  if(!ts) return '';
  const m = Math.floor((Date.now() - ts)/6e4);
  if(m < 1) return 'เมื่อสักครู่';
  if(m < 60) return m + ' นาทีที่แล้ว';
  const h = Math.floor(m/60);
  if(h < 24) return h + ' ชม.ที่แล้ว';
  const d = Math.floor(h/24);
  if(d < 8) return d + ' วันที่แล้ว';
  return fmtDT(ts).split(' ').slice(0, 3).join(' ');
}
let toastT = null;
function toast(msg){
  const t = $('#toast'); if(!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
}
function applyTheme(){ document.documentElement.dataset.theme = S.theme; }
function bumpInt(cat, n){ if(!CATS[cat]) return; S.int[cat] = Math.min(999, (S.int[cat] || 0) + n); }
function seenSet(){ return new Set(S.hist.map(h => h.id)); }

/* ---------- tabs ---------- */
let TAB = 'home';
function switchTab(tab){
  TAB = tab;
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
  const scr = $('#scr-' + tab); if(scr) scr.classList.add('on');
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if(tab === 'home') renderHome();
  if(tab === 'cine') renderCine();
  if(tab === 'search'){ const qv = $('#q').value; qv.trim() ? doSearch(qv) : renderSearchDefault(); }
  if(tab === 'history') renderHistory();
  if(tab === 'favs') renderFavs();
  if(tab === 'me') renderMe();
  const el = $('#scr-' + tab); if(el) el.scrollTop = 0;
}

/* ---------- rendering pieces ---------- */
function coverHTML(i, cls){
  if(i.img) return `<img class="${cls}" src="${esc(i.img)}" alt="" loading="lazy" onerror="this.remove()">`;
  return '';
}
function cardHTML(i){
  const c = CATS[i.cat], seen = seenSet().has(i.id);
  const meta = i.movie
    ? `${i.reactions ? `<span class="dv">▶ ${fmtN(i.reactions)} ครั้งที่ดู</span>·` : ''}${i.year ? `<span class="dv">พ.ศ. ${i.year + 543}</span>·` : ''}<span class="dv">ดูในแอปได้</span>`
    : `<span class="dv">${esc(i.site)}</span>·${i.reactions?`<span class="dv">❤ ${fmtN(i.reactions)}</span>·`:''}<span class="dv">${timeAgo(i.ts)}</span>`;
  return `<div class="gcard" data-act="open" data-id="${esc(i.id)}">
    <div class="cv ${c.grad}">${c.icon}${coverHTML(i, 'cvimg')}<span class="bdg">${i.movie ? '▶ ' + c.name : c.name}</span>${seen?'<span class="bdg seen">ดูแล้ว</span>':''}</div>
    <div class="gc-body"><div class="gc-t">${esc(i.title)}</div>
    <div class="gc-m">${meta}</div></div></div>`;
}
function miniCard(i){
  const c = CATS[i.cat];
  const meta = i.movie
    ? `${i.reactions?`<span class="dv">▶ ${fmtN(i.reactions)}</span>·`:''}<span class="dv">${i.year ? 'พ.ศ. ' + (i.year + 543) : 'ดูในแอป'}</span>`
    : `${i.reactions?`<span class="dv">❤ ${fmtN(i.reactions)}</span>·`:''}<span class="dv">${esc(i.site)}</span>·<span class="dv">${timeAgo(i.ts)}</span>`;
  return `<div class="hcard" data-act="open" data-id="${esc(i.id)}">
    <div class="cv ${c.grad}">${c.icon}${coverHTML(i, 'cvimg')}</div>
    <div class="gc-body"><div class="gc-t">${esc(i.title)}</div>
    <div class="gc-m">${meta}</div></div></div>`;
}
function rowHTML(i, mark, extra){
  const c = CATS[i.cat];
  const t = mark ? esc(i.title).replace(new RegExp(mark.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'), m => `<span class="mark">${m}</span>`) : esc(i.title);
  const meta = i.movie
    ? `${i.reactions ? `<span>▶ ${fmtN(i.reactions)} ครั้งที่ดู</span><span>·</span>` : ''}${i.year ? `<span>พ.ศ. ${i.year + 543}</span><span>·</span>` : ''}<span>🎬 ดูในแอป</span>`
    : `<span>${esc(i.site)}</span><span>·</span>${i.reactions?`<span>❤ ${fmtN(i.reactions)}</span><span>·</span>`:''}${i.comments?`<span>💬 ${fmtN(i.comments)}</span><span>·</span>`:''}${i.thai?`<span>${timeAgo(i.ts)}</span>`:''}`;
  return `<div class="lrow" data-act="open" data-id="${esc(i.id)}">
    <div class="lthumb ${c.grad}">${c.icon}${coverHTML(i, 'cvimg')}</div>
    <div class="tt"><b>${t}</b>
      <div class="lmeta">${meta}</div></div>${extra||''}</div>`;
}
function skeletonHTML(){
  let rows = '';
  for(let x = 0; x < 6; x++) rows += `<div class="skel-card"><div class="skel skel-cv"></div><div class="skel skel-l1"></div><div class="skel skel-l2"></div></div>`;
  return `<div class="sec"><div class="sec-h"><h2>กำลังโหลดเนื้อหาจริง…</h2></div><div class="grid">${rows}</div></div>`;
}

/* ---------- home ---------- */
function renderChips(){
  const c = $('#chips');
  let h = `<button class="chip ${S.cat==='all'?'on':''}" data-act="cat" data-cat="all">แนะนำ</button>`;
  for(const k in WORLD_CATS) h += `<button class="chip ${S.cat===k?'on':''}" data-act="cat" data-cat="${k}">${CATS[k].icon} ${CATS[k].name}</button>`;
  h += `<span class="chipdiv"></span>`;
  for(const k in TCATS) h += `<button class="chip ${S.cat===k?'on':''}" data-act="cat" data-cat="${k}">${CATS[k].icon} ${CATS[k].name}</button>`;
  h += `<span class="chipdiv"></span>`;
  for(const k in MCATS) h += `<button class="chip ${S.cat===k?'on':''}" data-act="cat" data-cat="${k}">${CATS[k].icon} ${CATS[k].name}</button>`;
  c.innerHTML = h;
}
function arrowHTML(score, med){
  const cls = score > med*1.15 ? 'up' : (score < med*0.75 ? 'down' : 'same');
  const ch = cls === 'up' ? '▲' : (cls === 'same' ? '▬' : '▼');
  return `<span class="tarrow ${cls}">${ch}</span>`;
}
function trendHTML(){
  const ranked = [...POOL].sort((a,b) => scoreOf(b) - scoreOf(a)).slice(0, 10);
  const med = ranked.length ? ranked.reduce((s,i) => s + scoreOf(i), 0)/ranked.length : 0;
  const list = S.trendAll ? ranked : ranked.slice(0, 6);
  const rows = list.map((i, n) => `<div class="trow" data-act="open" data-id="${esc(i.id)}">
      <div class="trk r${n+1}">${n+1}</div>
      <div class="tt">${esc(i.title)}</div>
      <div class="th">${arrowHTML(scoreOf(i), med)}<span>🔥 ${fmtN(scoreOf(i))}</span></div>
    </div>`).join('');
  return `<div class="sec"><div class="sec-h"><h2>🔥 อันดับหัวข้อฮิต</h2><span class="secsub">จากยอดถูกใจและคอมเมนต์จริง</span>
    <span class="link" data-act="trend-toggle">${S.trendAll?'ย่อลง':'ดูทั้งหมด'}</span></div>
    <div class="trend">${rows}</div></div>`;
}
function topInterests(){
  return Object.entries(S.int).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]).slice(0,2).map(([k]) => CATS[k] ? CATS[k].name : k);
}
function recScore(i){
  return (S.int[i.cat] || 0)*12 + scoreOf(i)*0.05 + (i.ts > Date.now() - 864e5 ? 8 : 0);
}
function recHTML(){
  const top = [...POOL].sort((a,b) => recScore(b) - recScore(a)).slice(0, 12);
  if(!top.length) return '';
  const ints = topInterests();
  const sub = ints.length ? `เพราะคุณสนใจหมวด ${ints.join(' และ ')} <span class="link" data-act="reset-int" style="margin-left:6px">รีเซ็ต</span>`
                          : 'ยังไม่มีข้อมูล — เริ่มแตะเนื้อหาที่ชอบ เราจะแนะนำให้ตรงใจขึ้นเรื่อย ๆ';
  const cards = top.map(miniCard).join('');
  return `<div class="sec"><div class="sec-h"><h2>✨ แนะนำสำหรับคุณ</h2></div><div class="hint">${sub}</div>
    <div class="hrow" style="margin-top:10px">${cards}</div></div>`;
}
function thaiNewsHTML(){
  const all = POOL.filter(i => i.thai);
  const list = all.sort((a,b) => (b.ts||0) - (a.ts||0)).slice(0, 10);
  if(!list.length) return '';
  return `<div class="sec"><div class="sec-h"><h2>🇹🇭 ข่าวไทยวันนี้</h2><span class="secsub">${all.length} เรื่องจากแหล่งไทย</span></div>
    <div class="grid">${list.map(cardHTML).join('')}</div>
    <div class="hint" style="padding:4px 2px 10px">แหล่งไทย: ไทยรัฐ · ข่าวสด · Workpoint TODAY · Blognone · BEARTAI · Google News ไทย (เรื่องเด่น/ไทย/โลก/ธุรกิจ/เทคโนโลยี/กีฬา/บันเทิง) — เลือกหมวดได้จากชิปด้านบน</div></div>`;
}
function moviesHTML(){
  const all = POOL.filter(i => i.movie);
  if(!all.length) return '';
  const list = all.slice().sort((a,b) => (b.reactions||0) - (a.reactions||0)).slice(0, 10);
  return `<div class="sec"><div class="sec-h"><h2>🎬 โรงหนังในแอป</h2><span class="secsub">สาธารณสมบัติ ${all.length} เรื่อง เล่นในแอปได้ทันที</span><span class="link" data-act="go-cine">เข้าโรงหนัง</span></div>
    <div class="grid">${list.map(cardHTML).join('')}</div>
    <div class="hint" style="padding:4px 2px 10px">หนัง · การ์ตูน · ซีรีส์คลาสสิกจาก Internet Archive (สาธารณสมบัติ) — กดดูได้ในแอปเลย หรือเลือกหมวดจากชิป 🎬 หนัง / 🐭 การ์ตูน / 📺 ซีรีส์ด้านบน</div></div>`;
}
function latestHTML(){
  const list = [...POOL].sort((a,b) => (b.ts||0) - (a.ts||0));
  return `<div class="sec"><div class="sec-h"><h2>🆕 เนื้อหาใหม่ล่าสุด</h2><span class="secsub">${list.length} เรื่องจากแหล่งจริง</span></div>
    <div class="grid">${list.slice(0, 30).map(cardHTML).join('')}</div>
    <div class="hint" style="padding:4px 2px 10px">แสดง 30 เรื่องล่าสุด — กด 🔄 ด้านบนเพื่อโหลดเนื้อหาใหม่</div></div>`;
}
function errorHTML(){
  return `<div class="empty"><div class="em">📡</div><p>โหลดเนื้อหาไม่สำเร็จ<br>ไม่พบข้อมูลที่บันทึกไว้ในเครื่อง — โปรดตรวจการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง</p><button data-act="refresh">ลองอีกครั้ง</button></div>`;
}
function renderHome(){
  const el = $('#home-content');
  if(!poolReady()){ el.innerHTML = skeletonHTML(); return; }
  let h = '';
  if(S.cat === 'all'){ h = trendHTML() + recHTML() + thaiNewsHTML() + moviesHTML() + latestHTML(); }
  else{
    const c = CATS[S.cat];
    const list = POOL.filter(i => i.cat === S.cat).sort((a,b) => scoreOf(b) - scoreOf(a));
    h = `<div class="sec"><div class="sec-h"><h2>${c.icon} หมวด${c.name} <span class="secsub">${list.length} เรื่องจริง</span></h2><span class="link" data-act="cat-all">ดูทุกหมวด</span></div>
      <div class="grid">${list.map(cardHTML).join('')}</div></div>` + recHTML();
  }
  el.innerHTML = h;
}
function setCat(cat){
  S.cat = cat;
  bumpInt(cat !== 'all' ? cat : 'tech', cat !== 'all' ? 1 : 0);
  save(); renderChips(); renderHome();
  const el = $('#scr-home'); if(el) el.scrollTop = 0;
}

/* ---------- detail (hash routing #/a/<id>) ---------- */
let cur = null;
function permalink(i){ return location.href.split('#')[0] + '#/a/' + i.id; }
function openArticle(item){
  cur = item;
  const last = S.hist[0];
  if(last && last.id === item.id){ last.ts = Date.now(); }
  else{ const snap = Object.assign({}, item); delete snap.fullHtml; /* กัน localStorage พอง — เนื้อเต็มเก็บในแคชบทความแทน */ S.hist.unshift({id: item.id, snap, ts: Date.now()}); if(S.hist.length > 120) S.hist.pop(); }
  if(!item.external) bumpInt(item.cat, 2);
  save();
  renderDetail();
  const d = $('#detail'); d.classList.add('show');
}
function openDetail(id){
  registerSearchItems();
  const i = byId[id]; if(!i) return;
  const h = '#/a/' + id;
  if(location.hash !== h){ location.hash = h; }
  else openArticle(i);
}
function closeDetailUI(){
  const d = $('#detail'); if(d) d.classList.remove('show');
  cur = null;
  stopListen();
}
function closeDetail(){
  if(location.hash.indexOf('#/a/') === 0){
    if(history.length > 1) history.back();
    else { location.hash = ''; closeDetailUI(); }
  } else closeDetailUI();
}
window.addEventListener('hashchange', () => {
  const h = location.hash;
  if(h.indexOf('#/a/') === 0){
    const id = h.slice(4);
    registerSearchItems();
    if(byId[id] && (!cur || cur.id !== id)) openArticle(byId[id]);
  } else if(cur){ closeDetailUI(); }
});
function renderDetail(){
  const i = cur, c = CATS[i.cat] || CATS.tech, fav = S.fav.some(f => f.id === i.id);
  stopListen();
  lastArtText = '';
  trOn = false; trBusy = false; origHTML = '';
  trBtnUI();
  const hero = $('#d-hero');
  hero.className = 'd-hero ' + c.grad;
  hero.innerHTML = `${i.img ? coverHTML(i, 'cvimg') : c.icon}<span class="bdg">${c.icon} หมวด${c.name}</span>`;
  const stats = i.movie ? `
    ${i.reactions ? `<div><b>${fmtN(i.reactions)}</b><span>ครั้งที่ดู</span></div>` : ''}
    <div><b>${i.year ? i.year + 543 : '-'}</b><span>พ.ศ. ที่ออกฉาย</span></div>
    <div><b>${esc(c.name)}</b><span>ประเภท</span></div>` : `
    <div><b>${fmtN(i.reactions)}</b><span>ถูกใจ</span></div>
    <div><b>${fmtN(i.comments)}</b><span>คอมเมนต์</span></div>
    <div><b>${i.mins || '-'}</b><span>นาทีที่อ่าน</span></div>`;
  const rel = i.external ? [] : POOL.filter(x => x.cat === i.cat && x.id !== i.id).sort((a,b) => scoreOf(b) - scoreOf(a)).slice(0, 6);
  $('#d-body').innerHTML = `
    <h1 class="d-title">${esc(i.title)}</h1>
    <div class="d-meta"><span class="cat">${c.icon} ${c.name}</span><span>โดย ${esc(i.author)}</span><span>·</span><span>${esc(i.site)}</span><span>·</span><span>${fmtDT(i.ts)}</span></div>
    <div class="d-stats">${stats}</div>
    <div class="d-srcline">📚 แหล่งที่มา <b>${esc(i.site)}</b> · ${esc(i.author)}<a class="d-src-link" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">เปิดต้นฉบับ ↗</a></div>
    <div class="d-article" id="d-article"><div class="art-load">${skeletonList()}<p class="art-note">กำลังดึงเนื้อหาฉบับเต็มจาก ${esc(i.site)}…</p></div></div>
    ${i.tags.length ? `<div class="d-tags">${i.tags.map(t => `<span class="tg">#${esc(t)}</span>`).join('')}</div>` : ''}
    ${rel.length ? `<div class="sec-h" style="margin-top:22px"><h2>เนื้อหาที่เกี่ยวข้อง</h2><span class="secsub">จากหมวด${c.name}</span></div>
    <div class="hrow">${rel.map(miniCard).join('')}</div>` : ''}`;
  loadArticleInto(i);
  const fb = $('#d-fav');
  fb.dataset.id = i.id;
  fb.classList.toggle('liked', fav);
  $('#d-fav-n').textContent = fav ? 'ถูกใจแล้ว' : 'ถูกใจ';
  const db = $('#d-body'); if(db) db.scrollTop = 0;
  const trb = $('#d-tr');
  if(trb) trb.style.display = (i.thai || i.movie) ? 'none' : ''; /* ข่าวไทย/หนังไม่ต้องแปล */
}
let artSeq = 0;
let lastArtText = '';
async function loadArticleInto(i){
  const seq = ++artSeq;
  const box = $('#d-article');
  if(!box) return;
  const cachedNow = readArtCache()[i.id];
  const needFetch = !cachedNow && ((i.thai && !i.fullHtml) || (isHN(i) && /^https?:/.test(i.url || '') && String(i.url).indexOf('news.ycombinator.com') !== 0));
  if(needFetch) box.innerHTML = '<div class="d-note">⏳ กำลังดึงเนื้อหาฉบับเต็มจากหน้าต้นฉบับมาอ่านในแอป… (ราว 5-40 วินาที แล้วแต่เว็บที่มา)</div>';
  try{
    const html = await fetchArticleBody(i);
    if(seq !== artSeq || !cur || cur.id !== i.id) return;
    box.innerHTML = html;
    updateListenText();
    const trc = readTrCache()[i.id];
    if(trc && trc.html && Date.now() - trc.ts < TR_TTL){ /* เคยแปลไว้ — แสดงฉบับแปลทันที */
      origHTML = html;
      box.innerHTML = trc.html;
      trOn = true;
      updateListenText();
      trBtnUI();
    } else if(S.autoTr && !i.thai && !i.movie && !trOn && !trBusy){ /* แปลอัตโนมัติเฉพาะบทความต่างประเทศ — ข่าวไทย/หนังข้าม */
      setTimeout(() => {
        if(cur && cur.id === i.id && !trOn && !trBusy) runTranslate();
      }, 700);
    }
  }catch(e){
    if(seq !== artSeq || !cur || cur.id !== i.id) return;
    lastArtText = '';
    box.innerHTML = `${i.desc ? `<p class="d-p">${esc(i.desc)}</p>` : ''}
      <a class="d-open" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">เปิดอ่านบทความต้นฉบับ ↗</a>
      <div class="d-note">โหลดเนื้อหาฉบับเต็มไม่สำเร็จ — อาจออฟไลน์อยู่หรือแหล่งที่มาขัดข้องชั่วคราว ลองกดโหลดใหม่ หรือเปิดต้นฉบับจากลิงก์ด้านบน</div>
      <button class="retrybtn" data-act="art-retry">↻ ลองโหลดเนื้อหาใหม่</button>`;
  }
}
function toggleFav(id){
  const i = byId[id]; if(!i) return;
  const n = S.fav.findIndex(f => f.id === id);
  if(n >= 0){ S.fav.splice(n, 1); toast('นำออกจากรายการโปรดแล้ว'); }
  else{ S.fav.unshift(i); if(!i.external) bumpInt(i.cat, 4); toast('เพิ่มในรายการโปรดแล้ว ❤️'); }
  save();
  if(cur && cur.id === id) renderDetail();
  if(TAB === 'favs') renderFavs();
}
function shareCur(){
  if(!cur) return;
  const data = {title: cur.title, text: cur.title, url: cur.url};
  if(navigator.share){ navigator.share(data).catch(() => {}); }
  else copyText(cur.url);
}
function copyText(t){
  const done = () => toast('คัดลอกลิงก์บทความแล้ว ✅');
  if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(done).catch(() => fallbackCopy(t, done)); }
  else fallbackCopy(t, done);
}
function fallbackCopy(t, done){
  const ta = document.createElement('textarea');
  ta.value = t; ta.style.cssText = 'position:fixed;top:-999px;opacity:0';
  document.body.appendChild(ta); ta.select();
  try{ document.execCommand('copy'); done(); }catch(e){ toast('คัดลอกไม่สำเร็จ ลองแชร์แทน'); }
  ta.remove();
}

/* ---------- ฟังบทความ (Text-to-Speech ของระบบ) ---------- */
let listenOn = false;
function listenBtnUI(on){
  listenOn = on;
  const b = $('#d-listen'); if(!b) return;
  b.classList.toggle('on', on);
  $('#d-listen-n').textContent = on ? 'กำลังอ่าน…' : 'ฟังบทความ';
}
function stopListen(){
  if('speechSynthesis' in window) speechSynthesis.cancel();
  listenBtnUI(false);
}
function toggleListen(){
  if(!cur) return;
  if(!('speechSynthesis' in window)){ toast('อุปกรณ์นี้ไม่รองรับการอ่านออกเสียง'); return; }
  if(listenOn || speechSynthesis.speaking || speechSynthesis.pending){ stopListen(); return; }
  const box = $('#d-article');
  const bodyText = box ? (box.innerText || '').replace(/\s+/g, ' ').trim() : '';
  const full = [cur.title, cur.author ? 'โดย ' + cur.author : '', bodyText || lastArtText || cur.desc || ''].join(' ').trim().slice(0, 8000);
  if(!full){ toast('บทความนี้ไม่มีข้อความสำหรับอ่านออกเสียง'); return; }
  /* ตัดเป็นช่วงตามภาษา (ไทย/ละติน) เพื่อเลือกเสียงที่ออกเสียงถูกต้อง */
  const runs = [];
  let buf = '', mode = null;
  for(const ch of full){
    const m = /[\u0E00-\u0E7F]/.test(ch) ? 'th' : 'en';
    if(m !== mode && buf){ runs.push({m, t: buf}); buf = ''; }
    mode = m; buf += ch;
  }
  if(buf) runs.push({m: mode, t: buf});
  const thV = pickVoice('th'), enV = pickVoice('en');
  speechSynthesis.cancel();
  let started = false;
  runs.forEach(r => {
    const txt = r.t.trim();
    if(txt.length < 2) return;
    const u = new SpeechSynthesisUtterance(txt);
    u.rate = 1; u.pitch = 1;
    if(r.m === 'th'){ u.lang = 'th-TH'; if(thV) u.voice = thV; }
    else{ u.lang = 'en-US'; if(enV) u.voice = enV; }
    u.onend = () => { if(!speechSynthesis.speaking && !speechSynthesis.pending) listenBtnUI(false); };
    u.onerror = () => listenBtnUI(false);
    speechSynthesis.speak(u);
    started = true;
  });
  if(!started){ toast('ไม่พบชุดเสียงในเครื่องนี้ ลองติดตั้งชุดเสียงภาษาไทย/อังกฤษแล้วลองอีกครั้ง'); return; }
  listenBtnUI(true);
  toast(trOn ? 'เริ่มอ่านฉบับแปลไทย 🔊 กดปุ่มเดิมเพื่อหยุด' : 'เริ่มอ่านบทความ 🔊 เลือกเสียงตามภาษาอัตโนมัติ');
}
function pickVoice(prefix){
  const vs = ('speechSynthesis' in window) ? speechSynthesis.getVoices() : [];
  if(!vs.length) return null;
  const p = String(prefix || '').toLowerCase();
  const match = vs.filter(v => (v.lang || '').toLowerCase().replace('_', '-').indexOf(p) === 0);
  if(!match.length) return null;
  return match.find(v => /google|natural|premium/i.test(v.name)) || match[0];
}
function updateListenText(){
  const box = $('#d-article');
  if(!box) return;
  lastArtText = (box.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 8000);
}
window.addEventListener('pagehide', () => { if('speechSynthesis' in window) speechSynthesis.cancel(); });

/* ---------- รีเฟรชเนื้อหาจริง ---------- */
function swRefresh(){
  return new Promise(res => {
    if(!(navigator.serviceWorker && navigator.serviceWorker.controller)){ res(false); return; }
    const ch = new MessageChannel();
    ch.port1.onmessage = e => { if(e.data === 'pg-refreshed') res(true); };
    setTimeout(() => res(false), 8000);
    navigator.serviceWorker.controller.postMessage('pg-refresh', [ch.port2]);
  });
}
async function checkUpdates(){
  toast('กำลังโหลดเนื้อหาใหม่จากแหล่งจริง…');
  $('#home-content').innerHTML = skeletonHTML();
  const fresh = await refreshFeeds(items => applyPool(items, true)).catch(() => []);
  if(fresh.length){
    applyPool(fresh, true);
    renderHome();
    toast('อัปเดตแล้ว ✅ ได้เนื้อหาจริง ' + fresh.length + ' เรื่อง');
  } else if(poolReady()){
    renderHome();
    toast('โหลดเพิ่มไม่สำเร็จ — แสดงเนื้อหาที่มีอยู่');
  } else {
    renderHome();
  }
  swRefresh().catch(() => {});
  loadThaiFeeds(true).catch(() => {});
  loadFilms(true).catch(() => {});
}

/* ---------- ศูนย์แจ้งเตือน (จากเนื้อหาจริงที่ยังไม่ได้ดู) ---------- */
function seedNotifs(){
  if(!Array.isArray(S.notifs)) S.notifs = [];
  const seen = seenSet();
  const dayKey = new Date().toISOString().slice(0, 10);
  const fresh = (S.notifsOn === false ? [] : POOL.filter(i => i.ts > Date.now() - 36*3600e3 && !seen.has(i.id)).sort((a,b) => scoreOf(b) - scoreOf(a)).slice(0, 4));
  fresh.forEach(i => {
    const k = 'fresh-' + i.id + '-' + dayKey;
    if(!S.notifs.some(n => n.k === k)){
      S.notifs.unshift({k, id: i.id, title: 'มีเนื้อหาใหม่ในหมวด' + CATS[i.cat].name, body: i.title, ts: i.ts || Date.now(), read: false});
    }
  });
  if(S.hist.length === 0 && !S.notifs.some(n => n.k === 'welcome')){
    S.notifs.unshift({k: 'welcome', id: null, title: 'ยินดีต้อนรับสู่ PageGo 👋', body: 'เริ่มสำรวจเนื้อหาจริงจากแหล่งทั่วโลกได้เลย ระบบจะเรียนรู้ความสนใจของคุณและแนะนำสิ่งที่ตรงใจขึ้นเรื่อย ๆ', ts: Date.now(), read: false});
  }
  S.notifs = S.notifs.slice(0, 20);
  save();
}
function unreadCount(){ return (S.notifs || []).filter(n => !n.read).length; }
function updateBell(){
  const dot = $('#bell-dot'); if(!dot) return;
  dot.style.display = unreadCount() > 0 ? '' : 'none';
}
function renderNotifs(){
  const el = $('#notif-list');
  const list = S.notifs || [];
  if(!list.length){
    el.innerHTML = `<div class="empty"><div class="em">🔔</div><p>ไม่มีการแจ้งเตือน<br>การแจ้งเตือนจะเกิดขึ้นเมื่อมีเนื้อหาใหม่ที่คุณยังไม่ได้ดู</p></div>`;
    return;
  }
  el.innerHTML = list.map((n, idx) => `<div class="nrow ${n.read ? '' : 'unread'}" data-act="notif-open" data-idx="${idx}">
    <div class="nic">${n.id != null && byId[n.id] ? CATS[byId[n.id].cat].icon : '👋'}</div>
    <div class="nt"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><div class="ntime">${timeAgo(n.ts)}</div></div></div>`).join('');
}
function openNotif(){ renderNotifs(); $('#notif').classList.add('show'); }
function closeNotif(){ $('#notif').classList.remove('show'); }

/* ---------- search (จริงผ่าน HN Algolia + ค้นในคลังที่โหลดไว้) ---------- */
let searchItemsCache = [];
function registerSearchItems(){ searchItemsCache.forEach(registerItem); }
function localSearch(q){
  q = q.toLowerCase();
  return POOL.filter(i => (i.title + ' ' + i.desc + ' ' + (i.tags || []).join(' ') + ' ' + i.site).toLowerCase().includes(q));
}
async function remoteSearch(q){
  const hn = fetchJSON(HNSEARCH + '?query=' + encodeURIComponent(q) + '&tags=story&hitsPerPage=20', 9000)
    .then(d => (d.hits || []).filter(h => h.title || h.story_title).map(normHN))
    .catch(() => []);
  /* ค้นข่าวไทยพร้อมกันผ่าน Google News ไทย (best effort — ถ้า rate limit ก็ยังมีผลจาก HN + คลังในเครื่อง) */
  const th = fetchJSON(RSS2JSON + encodeURIComponent(TH_GN + '/search?q=' + encodeURIComponent(q) + '&hl=th&gl=TH&ceid=TH:th'), 14000)
    .then(d => ((d && d.status === 'ok' && Array.isArray(d.items)) ? d.items.map(it => thaiItemFrom({name:'Google News', cat:'tn-thai', gn:true}, it)).filter(Boolean) : []))
    .catch(() => []);
  /* ค้นหนัง/การ์ตูน/ซีรีส์จาก Internet Archive (V3.7.0) */
  const mv = fetchJSON(IA_SEARCH + encodeURIComponent(q + ' AND mediatype:(movies)') + IA_TAIL, 12000)
    .then(d => (((d && d.response) && d.response.docs) || []).slice(0, 10).map(x => normMovie(x, 'movie')).filter(Boolean))
    .catch(() => []);
  const res = await Promise.all([hn, th, mv]);
  return res[0].concat(res[1]).concat(res[2]);
}
function renderSearchDefault(){
  const hot = [...POOL].sort((a,b) => scoreOf(b) - scoreOf(a)).slice(0, 6);
  const kws = [];
  hot.forEach(i => (i.tags || []).slice(0, 1).concat([i.title.split(/[-:|]/)[0]]).forEach(w => {
    const t = String(w).trim().toLowerCase();
    if(t && t.length > 2 && t.length < 24 && !kws.includes(t)) kws.push(t);
  }));
  const kw = kws.slice(0, 8).map(t => `<button class="chip" data-act="kw" data-kw="${esc(t)}">🔥 ${esc(t)}</button>`).join('');
  const cats = Object.keys(CATS).map(k => `<button class="chip" data-act="cat-kw" data-cat="${k}">${CATS[k].icon} ${CATS[k].name}</button>`).join('');
  const rec = S.recent.length ? S.recent.map(r => `<button class="chip" data-act="kw" data-kw="${esc(r)}">🕘 ${esc(r)}</button>`).join('') +
    `<button class="chip" data-act="recent-clear" style="color:var(--accent);font-weight:700">ล้างประวัติค้นหา</button>` : '';
  $('#search-body').innerHTML = `
    ${rec ? `<div class="grp">ประวัติการค้นหา</div><div class="kw">${rec}</div>` : ''}
    <div class="grp">คำค้นยอดนิยม (จากเนื้อหาจริง)</div><div class="kw">${kw}</div>
    <div class="grp">ค้นหาตามหมวดหมู่</div><div class="kw">${cats}</div>
    <div class="pgsub">การค้นหาทำงานกับฐานข้อมูล Hacker News ทั่วโลก + คลังหนัง/การ์ตูน/ซีรีส์ของ Internet Archive พร้อมค้นในคลังเนื้อหาที่แอปโหลดไว้</div>`;
}
let searchSeq = 0;
async function doSearch(q, record){
  q = (q || '').trim();
  const body = $('#search-body');
  if(!q){ $('#qclear').style.display = 'none'; renderSearchDefault(); return; }
  $('#qclear').style.display = 'block';
  if(record && !S.recent.includes(q)){ S.recent.unshift(q); S.recent = S.recent.slice(0, 8); save(); }
  const seq = ++searchSeq;
  body.innerHTML = `<div class="grp">กำลังค้นหา “${esc(q)}”…</div><div style="padding:0 16px">${skeletonList()}</div>`;
  const [remote, local] = await Promise.all([remoteSearch(q), Promise.resolve(localSearch(q))]);
  if(seq !== searchSeq) return;
  const seen = {}; const res = [];
  local.concat(remote).forEach(i => { if(!seen[i.id]){ seen[i.id] = 1; res.push(i); } });
  searchItemsCache = res.slice(0, 60); /* V3.9.0: 60 แถว — กันแถวหนังท้ายคิวถูกตัดเมื่อผลจาก HN/ข่าวไทยเยอะ */
  registerSearchItems();
  body.innerHTML = res.length
    ? `<div class="grp">พบ ${res.length} เนื้อหาสำหรับ “${esc(q)}”</div><div style="padding:0 16px 8px">${searchItemsCache.map(i => rowHTML(i, q)).join('')}</div>`
    : `<div class="empty"><div class="em">🔍</div><p>ไม่พบผลลัพธ์สำหรับ “${esc(q)}”<br>ลองคำอื่น หรือเลือกคำค้นยอดนิยมด้านบน</p></div>`;
}
function skeletonList(){
  let rows = '';
  for(let x = 0; x < 4; x++) rows += `<div class="lrow"><div class="skel skel-thumb"></div><div class="tt" style="flex:1"><div class="skel skel-l1"></div><div class="skel skel-l2"></div></div></div>`;
  return rows;
}

/* ---------- history ---------- */
function renderHistory(){
  const el = $('#history-body');
  $('#hist-count').textContent = S.hist.length ? S.hist.length + ' รายการ' : '';
  $('#hist-clear').style.display = S.hist.length ? '' : 'none';
  if(!S.hist.length){
    el.innerHTML = `<div class="empty"><div class="em">🕐</div><p>ยังไม่มีประวัติการดู<br>เริ่มสำรวจเนื้อหาได้เลย เราจะจดจำสิ่งที่คุณดูล่าสุดไว้ที่นี่</p><button data-act="go-home">ไปหน้าแรก</button></div>`;
    return;
  }
  const oneDay = 864e5, now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const groups = {'วันนี้':[], 'เมื่อวาน':[], 'ก่อนหน้านี้':[]};
  S.hist.forEach(h => {
    if(h.ts >= startToday) groups['วันนี้'].push(h);
    else if(h.ts >= startToday - oneDay) groups['เมื่อวาน'].push(h);
    else groups['ก่อนหน้านี้'].push(h);
  });
  let h = '';
  for(const g in groups){
    if(!groups[g].length) continue;
    h += `<div class="grp">${g}</div>` + groups[g].map(x => {
      if(!x.snap) return '';
      registerItem(x.snap);
      return rowHTML(x.snap, null, `<span class="lmeta" style="flex:0 0 auto"><span>ดูเมื่อ ${timeAgo(x.ts)}</span></span>`);
    }).join('');
  }
  el.innerHTML = `<div style="padding:0 16px 8px">${h}</div>`;
}
let pend = null;
function confirmTap(btn, fn){
  const key = btn.dataset.act;
  if(pend && pend.key === key){ pend = null; fn(); return; }
  pend = {key, exp: Date.now() + 3000};
  toast('แตะอีกครั้งเพื่อยืนยัน');
  setTimeout(() => { if(pend && pend.key === key) pend = null; }, 3100);
}

/* ---------- favorites ---------- */
function renderFavs(){
  const el = $('#favs-body');
  $('#fav-count').textContent = S.fav.length ? S.fav.length + ' รายการ' : '';
  if(!S.fav.length){
    el.innerHTML = `<div class="empty"><div class="em">🤍</div><p>ยังไม่มีเนื้อหาในรายการโปรด<br>กด ❤️ ถูกใจในหน้าเนื้อหา เพื่อเก็บไว้อ่านภายหลัง</p><button data-act="go-home">สำรวจเนื้อหา</button></div>`;
    return;
  }
  S.fav.forEach(registerItem);
  el.innerHTML = `<div style="padding:0 16px 8px">` + S.fav.map(i => rowHTML(i, null, `<button class="xbtn" data-act="unfav" data-id="${esc(i.id)}" title="เอาออก">✕</button>`)).join('') + `</div>`;
}

/* ---------- me (โปรไฟล์ผู้ใช้ + ระบบล็อกอิน + การตั้งค่า) ---------- */
function meStatsHTML(){
  return `<div class="me-stats">
      <div><b>${S.hist.length}</b><span>ดูแล้ว</span></div>
      <div><b>${S.fav.length}</b><span>รายการโปรด</span></div>
      <div><b>${S.recent.length}</b><span>คำค้นล่าสุด</span></div>
      <div><b>${POOL.length}</b><span>เนื้อหาในคลัง</span></div>
    </div>`;
}
function renderMe(){
  const u = curUser();
  let top;
  if(u){
    top = `<div class="me-card"><div class="me-top">
      <div class="avatar">${avatarHTML(u)}</div>
      <div style="min-width:0;flex:1"><b>${esc(u.name)}</b><div class="sub">${esc(u.email)}</div>
      ${u.bio ? `<div class="sub">${esc(u.bio)}</div>` : ''}
      <div class="sub">สมาชิกเมื่อ ${fmtDT(u.joined).split(' ').slice(0,3).join(' ')}</div></div>
      <button class="edtbtn" data-act="edit-profile">แก้ไข</button></div>
    ${meStatsHTML()}</div>`;
  }else{
    top = `<div class="me-card"><div class="me-top">
      <div class="avatar">👤</div>
      <div style="min-width:0;flex:1"><b>โหมดผู้เยี่ยมชม</b><div class="sub">เข้าใช้งานด้วยเครื่องนี้ · ข้อมูลเก็บไว้ในเบราว์เซอร์ของคุณเท่านั้น</div></div></div>
      <button class="wbtn" data-act="auth-open" data-mode="in">เข้าสู่ระบบ / สมัครสมาชิก</button>
    ${meStatsHTML()}</div>`;
  }
  const ints = Object.entries(S.int).sort((a,b) => b[1]-a[1]).slice(0,3)
    .map(([k,v]) => `${CATS[k] ? CATS[k].name : k} (${v})`).join(', ');
  $('#me-body').innerHTML = top + `
    <div class="grp">การแนะนำส่วนตัว</div>
    ${ints ? `<div class="hint" style="margin:0 16px 6px">ความสนใจของคุณ: ${esc(ints)}</div>` : `<div class="hint" style="margin:0 16px 6px">ยังไม่มีข้อมูลความสนใจ — ยิ่งใช้งาน ยิ่งแนะนำตรงใจ</div>`}
    <div class="set">
      <div class="row" data-act="reset-int"><span class="em">♻️</span><div class="grow">รีเซ็ตการแนะนำส่วนตัว<div class="sub">ล้างคะแนนความสนใจทั้งหมด ระบบจะเริ่มเรียนรู้ใหม่</div></div></div>
    </div>
    <div class="grp">การตั้งค่า</div>
    <div class="set">
      <div class="row" data-act="theme"><span class="em">🌗</span><div class="grow">โหมดมืด (Dark mode)<div class="sub">สลับธีมสีของแอป — บันทึกไว้ในบัญชีของคุณ</div></div><div class="sw ${S.theme==='dark'?'on':''}" id="sw-theme"></div></div>
      <div class="row" data-act="font"><span class="em">🔠</span><div class="grow">ขนาดตัวอักษรบทความ<div class="sub">ปรับขนาดตัวอักษรหน้าอ่านฉบับเต็ม</div></div>
        <div class="seg">${['s','m','l'].map(f => `<button class="${(S.fontSize||'m')===f?'on':''}" data-fs="${f}">${f === 's' ? 'เล็ก' : (f === 'm' ? 'กลาง' : 'ใหญ่')}</button>`).join('')}</div></div>
      <div class="row" data-act="autotr"><span class="em">🌐</span><div class="grow">แปลไทยอัตโนมัติ<div class="sub">เปิดบทความต่างประเทศแล้วแปลเป็นไทยให้ทันที</div></div><div class="sw ${S.autoTr?'on':''}"></div></div>
      <div class="row" data-act="notifs-toggle"><span class="em">🔔</span><div class="grow">แจ้งเตือนเนื้อหาใหม่<div class="sub">แจ้งเมื่อมีเนื้อหาใหม่ยอดนิยมที่คุณยังไม่ได้ดู</div></div><div class="sw ${S.notifsOn!==false?'on':''}"></div></div>
    </div>
    ${u ? `
    <div class="grp">บัญชีของฉัน</div>
    <div class="set">
      <div class="row" data-act="edit-profile"><span class="em">✏️</span><div class="grow">แก้ไขโปรไฟล์ / เปลี่ยนรหัสผ่าน<div class="sub">ชื่อ รูปโปรไฟล์ ชีวประวัติ และรหัสผ่าน</div></div><span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>
      <div class="row" data-act="signout"><span class="em">🚪</span><div class="grow">ออกจากระบบ<div class="sub">เข้ากลับได้ด้วยอีเมลเดิมในเครื่องนี้</div></div><span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>
      <div class="row danger" data-act="del-account"><span class="em">🗑️</span><div class="grow">ลบบัญชีนี้<div class="sub">ลบบัญชีถาวรจากเครื่องนี้ (ข้อมูลการใช้งานคงอยู่)</div></div><span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>
    </div>` : ''}
    <div class="grp">ข้อมูลการใช้งาน</div>
    <div class="set">
      <div class="row" data-act="clear-hist"><span class="em">🧹</span><div class="grow">ล้างประวัติการดู</div><span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>
      <div class="row" data-act="clear-favs"><span class="em">🗑️</span><div class="grow">ล้างรายการโปรด</div><span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>
    </div>
    <div class="grp">แอปและแหล่งเนื้อหา</div>
    <div class="set">
      <div class="row" data-act="install-app"><span class="em">📲</span><div class="grow">ติดตั้งแอปลงเครื่อง<div class="sub">เพิ่ม PageGo ไว้ในหน้าจอหลัก ใช้งานได้แม้ออฟไลน์</div></div><span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>
      <div class="row" data-act="about-src"><span class="em">🌐</span><div class="grow">แหล่งเนื้อหาของแอป<div class="sub">เนื้อหาโลก: Dev.to · Hacker News — ข่าวไทย: ไทยรัฐ · ข่าวสด · Workpoint TODAY · Blognone · BEARTAI · Google News ไทย</div></div><span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>
    </div>
    <div style="text-align:center;color:var(--muted);font-size:11px;padding:16px 0 4px">PageGo V4.0.1</div>`;
}

/* ---------- UI ของระบบล็อกอิน + แก้ไขโปรไฟล์ ---------- */
let authMode = 'in';
function openAuth(mode){
  setAuthMode(mode === 'up' ? 'up' : 'in');
  $('#auth-err').textContent = '';
  $('#auth').classList.add('show');
  setTimeout(() => { try{ $('#af-email').focus(); }catch(e){} }, 120);
}
function closeAuth(){ const a = $('#auth'); if(a) a.classList.remove('show'); }
function setAuthMode(m){
  authMode = m;
  const up = m === 'up';
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.toggle('on', t.dataset.amode === m));
  $('#af-name-l').style.display = up ? '' : 'none';
  $('#af-pass2-l').style.display = up ? '' : 'none';
  $('#auth-title').textContent = up ? 'สมัครสมาชิก PageGo' : 'เข้าสู่ระบบ PageGo';
  $('#auth-sub').textContent = up ? 'สร้างบัญชีของคุณ — รหัสผ่านถูกเข้ารหัส SHA-256 ก่อนเก็บในเครื่อง' : 'บัญชีของคุณเก็บในเบราว์เซอร์นี้เท่านั้น ไม่มีการส่งข้อมูลออก';
  $('#auth-go').textContent = up ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  $('#auth-err').textContent = '';
}
async function doAuthGo(){
  const em = $('#af-email').value, pw = $('#af-pass').value;
  const err = $('#auth-err');
  const btn = $('#auth-go');
  err.textContent = '';
  btn.disabled = true;
  btn.textContent = authMode === 'up' ? 'กำลังสร้างบัญชี…' : 'กำลังตรวจสอบ…';
  let res;
  if(authMode === 'up'){
    if(pw !== $('#af-pass2').value){
      btn.disabled = false; btn.textContent = 'สมัครสมาชิก';
      err.textContent = 'รหัสผ่านสองช่องไม่ตรงกัน';
      return;
    }
    res = await signUp(em, $('#af-name').value, pw);
  }else{
    res = await signIn(em, pw);
  }
  btn.disabled = false;
  btn.textContent = authMode === 'up' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  if(res && res.err){ err.textContent = res.err; return; }
}
/* แก้ไขโปรไฟล์ */
let peAvatar = '🙂';
let pePhoto = '';
function openPedit(){
  const u = curUser(); if(!u) return;
  peAvatar = u.avatar || '🙂';
  pePhoto = u.photo || '';
  $('#pe-name').value = u.name || '';
  $('#pe-bio').value = u.bio || '';
  $('#pe-cur').value = ''; $('#pe-new').value = '';
  $('#pe-err').textContent = '';
  renderPeditAv();
  $('#pedit').classList.add('show');
}
function closePedit(){ const p = $('#pedit'); if(p) p.classList.remove('show'); }
function renderPeditAv(){
  const box = $('#pedit-av');
  if(box) box.innerHTML = AVATARS.map(a => `<button type="button" class="${!pePhoto && a === peAvatar ? 'on' : ''}" data-act="avatar-pick" data-av="${a}">${a}</button>`).join('');
  const pv = $('#pe-photo-prev');
  if(pv) pv.innerHTML = pePhoto
    ? `<div class="pe-photo-wrap"><img class="pe-photo" src="${pePhoto}" alt="รูปโปรไฟล์จากเครื่อง"><button type="button" class="pe-photo-del" data-act="pe-photo-del" title="ลบรูปจากเครื่อง">✕</button></div>`
    : '';
}
/* รูปโปรไฟล์จากเครื่อง — ครอบกึ่งกลางเป็นจัตุรัส 128×128 (JPEG ~3KB) แล้วเก็บเป็น data URL ในบัญชี */
function fileToPhoto(file){
  if(!file) return;
  if(!/^image\//.test(file.type || '')){ toast('เลือกไฟล์รูปภาพ (JPG / PNG / WebP)'); return; }
  const fr = new FileReader();
  fr.onerror = () => toast('อ่านไฟล์ไม่สำเร็จ ลองไฟล์อื่น');
  fr.onload = () => {
    const img = new Image();
    img.onerror = () => toast('เปิดรูปนี้ไม่ได้ ลองไฟล์อื่น');
    img.onload = () => {
      try{
        const s = Math.min(img.width, img.height);
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        c.getContext('2d').drawImage(img, (img.width - s)/2, (img.height - s)/2, s, s, 0, 0, 128, 128);
        pePhoto = c.toDataURL('image/jpeg', 0.85);
        renderPeditAv();
        toast('ใส่รูปแล้ว — กด "บันทึกโปรไฟล์" เพื่อใช้งาน ✅');
      }catch(e){ toast('ประมวลผลรูปไม่สำเร็จ'); }
    };
    img.src = String(fr.result || '');
  };
  fr.readAsDataURL(file);
}
document.addEventListener('change', e => {
  if(e.target && e.target.id === 'pe-file'){
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if(f) fileToPhoto(f);
  }
});
async function savePedit(){
  const u = curUser(); if(!u) return;
  const err = $('#pe-err');
  const name = $('#pe-name').value.trim();
  const bio = $('#pe-bio').value.trim();
  err.textContent = '';
  if(name.length < 2){ err.textContent = 'ชื่อแสดงต้องมีอย่างน้อย 2 ตัวอักษร'; return; }
  const users = readUsers();
  const t = users.find(x => x.id === u.id);
  if(!t){ err.textContent = 'ไม่พบบัญชีนี้แล้ว'; return; }
  const curPw = $('#pe-cur').value, newPw = $('#pe-new').value;
  if(curPw || newPw){
    if((await hashPass(curPw)) !== t.pass){ err.textContent = 'รหัสผ่านปัจจุบันไม่ถูกต้อง'; return; }
    if(newPw.length < 6){ err.textContent = 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร'; return; }
    t.pass = await hashPass(newPw);
  }
  t.name = name; t.bio = bio; t.avatar = peAvatar; t.photo = pePhoto || '';
  writeUsers(users);
  applyAuthUI();
  closePedit();
  renderMe();
  toast('บันทึกโปรไฟล์แล้ว ✅');
}
function deleteAccount(){
  const users = readUsers();
  const i = users.findIndex(x => x.id === S.uid);
  if(i >= 0){ users.splice(i, 1); writeUsers(users); }
  S.uid = null; save();
  applyAuthUI();
  if(TAB === 'me') renderMe();
  toast('ลบบัญชีนี้ออกจากเครื่องแล้ว');
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const nav = e.target.closest('[data-tab]');
  if(nav){ switchTab(nav.dataset.tab); return; }
  const el = e.target.closest('[data-act]');
  if(!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  switch(act){
    case 'open': openDetail(id); break;
    case 'cat': setCat(el.dataset.cat); break;
    case 'cat-all': setCat('all'); break;
    case 'cat-kw': switchTab('home'); setCat(el.dataset.cat); break;
    case 'goto-search': switchTab('search'); $('#q').focus(); break;
    case 'refresh': checkUpdates(); break;
    case 'bell': openNotif(); break;
    case 'notif-close': closeNotif(); break;
    case 'notif-clear': S.notifs = []; save(); updateBell(); renderNotifs(); break;
    case 'notif-open': {
      const n = (S.notifs || [])[+el.dataset.idx];
      if(!n) break;
      if(!n.read){ n.read = true; save(); updateBell(); }
      if(n.id != null && byId[n.id]){ closeNotif(); openDetail(String(n.id)); }
      else renderNotifs();
      break;
    }
    case 'trend-toggle': S.trendAll = !S.trendAll; save(); renderHome(); break;
    case 'fav': toggleFav(id); break;
    case 'unfav': toggleFav(id); break;
    case 'd-close': closeDetail(); break;
    case 'd-share': shareCur(); break;
    case 'listen': toggleListen(); break;
    case 'tr': runTranslate(); break;
    case 'copy-link': if(cur) copyText(cur.url); break;
    case 'kw': $('#q').value = el.dataset.kw; doSearch(el.dataset.kw, true); break;
    case 'recent-clear': S.recent = []; save(); renderSearchDefault(); break;
    case 'go-home': switchTab('home'); break;
    /* ---- โรงหนัง (V3.8.0) ---- */
    case 'go-cine': switchTab('cine'); break;
    case 'cine-sub': cineSub = el.dataset.cat; renderCine(); break;
    case 'load-films': toast('กำลังโหลดรายการหนังจาก Internet Archive…'); loadFilms(true).then(() => renderCine()).catch(() => renderCine()); break;
    case 'reset-int': S.int = {}; save(); toast('รีเซ็ตการแนะนำส่วนตัวแล้ว'); renderMe(); break;
    case 'theme': S.theme = S.theme === 'dark' ? 'light' : 'dark'; save(); savePrefs(); applyTheme(); renderMe(); break;
    /* ---- บัญชีผู้ใช้ + การตั้งค่า ---- */
    case 'hdr-user': curUser() ? switchTab('me') : openAuth('in'); break;
    case 'auth-open': openAuth(el.dataset.mode === 'up' ? 'up' : 'in'); break;
    case 'auth-close': closeAuth(); break;
    case 'auth-tab': setAuthMode(el.dataset.amode === 'up' ? 'up' : 'in'); break;
    case 'auth-go': doAuthGo(); break;
    case 'auth-guest': closeAuth(); toast('เข้าชมแบบผู้เยี่ยมชม — สมัครสมาชิกได้ทุกเมื่อที่หน้า “ฉัน”'); break;
    case 'font': {
      const sb = e.target.closest('.seg button');
      if(sb && sb.dataset.fs){ S.fontSize = sb.dataset.fs; save(); savePrefs(); applyFontSize(); renderMe(); toast('ขนาดตัวอักษร: ' + (sb.dataset.fs === 's' ? 'เล็ก' : (sb.dataset.fs === 'm' ? 'กลาง' : 'ใหญ่'))); }
      break;
    }
    case 'autotr': S.autoTr = !S.autoTr; save(); savePrefs(); renderMe(); toast(S.autoTr ? 'เปิดแปลไทยอัตโนมัติแล้ว ✅' : 'ปิดแปลอัตโนมัติแล้ว'); break;
    case 'notifs-toggle': S.notifsOn = !(S.notifsOn !== false); save(); savePrefs(); renderMe(); toast(S.notifsOn ? 'เปิดการแจ้งเตือนแล้ว 🔔' : 'ปิดการแจ้งเตือนแล้ว'); break;
    case 'signout': confirmTap(el, signOutUser); break;
    case 'edit-profile': openPedit(); break;
    case 'pedit-close': closePedit(); break;
    case 'pedit-save': savePedit(); break;
    case 'avatar-pick': peAvatar = el.dataset.av || peAvatar; pePhoto = ''; renderPeditAv(); break;
    case 'pe-photo': { const f = $('#pe-file'); if(f) f.click(); break; }
    case 'pe-photo-del': pePhoto = ''; renderPeditAv(); break;
    case 'del-account': confirmTap(el, deleteAccount); break;
    case 'hist-clear': confirmTap(el, () => { S.hist = []; save(); renderHistory(); toast('ล้างประวัติการดูแล้ว'); }); break;
    case 'clear-hist': confirmTap(el, () => { S.hist = []; save(); renderMe(); toast('ล้างประวัติการดูแล้ว'); }); break;
    case 'clear-favs': confirmTap(el, () => { S.fav = []; save(); renderMe(); toast('ล้างรายการโปรดแล้ว'); }); break;
    case 'install-app': doInstall(); break;
    case 'about-src': toast('เนื้อหาโลก: Dev.to + Hacker News · ข่าวไทย: ไทยรัฐ ข่าวสด Workpoint TODAY Blognone BEARTAI และ Google News ไทย'); break;
    case 'art-retry': {
      const it = cur;
      if(!it) break;
      const box = $('#d-article');
      if(box) box.innerHTML = `<div class="art-load">${skeletonList()}<p class="art-note">กำลังดึงเนื้อหาฉบับเต็มจาก ${esc(it.site)}…</p></div>`;
      loadArticleInto(it);
      break;
    }
  }
});
document.addEventListener('keydown', e => {
  if(e.key !== 'Escape') return;
  if($('#auth').classList.contains('show')) closeAuth();
  else if($('#pedit') && $('#pedit').classList.contains('show')) closePedit();
  else if($('#notif').classList.contains('show')) closeNotif();
  else closeDetail();
});
$('#q').addEventListener('input', e => doSearch(e.target.value));
$('#q').addEventListener('keydown', e => { if(e.key === 'Enter'){ e.target.blur(); doSearch(e.target.value, true); } });
$('#qclear').addEventListener('click', () => { $('#q').value = ''; doSearch(''); $('#q').focus(); });
['af-email','af-pass','af-pass2','af-name'].forEach(id => {
  const el = document.getElementById(id);
  if(el) el.addEventListener('keydown', ev => { if(ev.key === 'Enter'){ ev.preventDefault(); doAuthGo(); } });
});
$('#pe-name').addEventListener('keydown', ev => { if(ev.key === 'Enter'){ ev.preventDefault(); savePedit(); } });

/* ---------- PWA install & offline ---------- */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; });
window.addEventListener('appinstalled', () => { deferredPrompt = null; toast('ติดตั้ง PageGo สำเร็จ 🎉 ไอคอนอยู่ที่หน้าจอหลัก'); });
function doInstall(){
  if(deferredPrompt){
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => { deferredPrompt = null; }).catch(() => { deferredPrompt = null; });
  }else if(/iPhone|iPad|iPod/.test(navigator.userAgent)){
    toast('iOS: กดปุ่มแชร์ ▲ แล้วเลือก "เพิ่มลงใน Home Screen"');
  }else{
    toast('Android Chrome: เมนู ⋮ มุมขวาบน แล้วเลือก "เพิ่มไว้ในหน้าจอหลัก"');
  }
}
if('serviceWorker' in navigator && location.protocol.indexOf('http') === 0){
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

/* ---------- init ---------- */
function hideSplash(){
  const sp = $('#splash'); if(!sp) return;
  sp.classList.add('off');
  setTimeout(() => { const x = $('#splash'); if(x) x.remove(); }, 600);
}
function applyHash(){
  const h = location.hash;
  if(h.indexOf('#/a/') === 0){
    const id = h.slice(4);
    registerSearchItems();
    if(byId[id]) openArticle(byId[id]);
  }
}
(async function init(){
  applyTheme();
  applyFontSize();
  applyAuthUI();
  if('speechSynthesis' in window){ try{ speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => {}; }catch(e){} } /* warm-up รายชื่อเสียง */
  renderChips();
  renderSearchDefault();
  seedNotifs();
  updateBell();
  renderHome();
  try{
    await loadFeeds(false);
    seedNotifs(); updateBell();
    renderHome();
    applyHash();
    toast('โหลดเนื้อหาแล้ว ✅ ' + POOL.length + ' เรื่อง (โลก + ไทย)');
  }catch(err){
    $('#home-content').innerHTML = errorHTML();
    toast('เชื่อมต่อแหล่งเนื้อหาไม่สำเร็จ');
  }
  if(document.readyState === 'complete') hideSplash();
  else window.addEventListener('load', hideSplash);
  setTimeout(hideSplash, 6000);
})();
