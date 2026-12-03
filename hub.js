/* ============ PageGo V4.3.0 — PromoterHub (แท็บโปรโมชั่น) ============
   ระบบใหม่แทนตำแหน่งแท็บ "โรงหนัง" เดิม: รวมแคมเปญเกม/โฆษณา + คูปองพิเศษ
   - สไลด์แคมเปญแนะนำ (เล่นอัตโนมัติ + ปุ่มลูกศร + จุด)
   - กรองหมวด: ทั้งหมด / เกม / โฆษณาทั่วไป / กำลังฮิต
   - การ์ดแคมเปญ: นับคลิกจริง เปิดลิงก์แท็บใหม่
   - คูปอง: โค้ดคัดลอกได้ / ดีลลิงก์ + สถานะอายุอัตโนมัติ
   - แผงจัดการของผู้ดูแล (เพิ่ม/แก้ไข/ลบ แคมเปญ + คูปอง) ใช้รหัสผู้ดูแลเดียวกับทั้งแอป
   โค้ดทั้งหมดอยู่ใน IIFE นี้ ใช้ data-ph สำหรับอีเวนต์ (ไม่ชนกับ data-act ของ app.js)
   ที่เก็บข้อมูล: localStorage (ph_campaigns_v1 / ph_coupons_v1) — ไม่มีเซิร์ฟเวอร์ */
(function(){
'use strict';
const PH_VER = '4.3.0';
const LS = { c:'ph_campaigns_v1', cp:'ph_coupons_v1' };
const SS_ADMIN = 'ph_admin_ok';   /* เซสชันแอดมินของ PromoterHub (ตายเมื่อปิดแท็บ) */

const $ph = s => document.querySelector(s);
function esc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function fmtN(n){
  n = +n || 0;
  if(n >= 1000000) return (n/1000000).toFixed(1).replace(/\.0$/,'') + 'M';
  if(n >= 1000) return (n/1000).toFixed(1).replace(/\.0$/,'') + 'k';
  return String(n);
}
function phToast(m){ try{ toast(m); }catch(e){ console.log('[PromoterHub]', m); } }
function normUrl(u){
  u = String(u || '').trim();
  if(!u) return '';
  return (/^https?:\/\//i.test(u) ? u : 'https://' + u);
}
function today0(){ const d = new Date(); d.setHours(0,0,0,0); return d; }

/* ---------- ปกอัตโนมัติ SVG (ไม่ต้องพึ่งไฟล์รูปภายนอก) ---------- */
function makeCover(o){
  o = o || {};
  const em = o.emoji || '🎯', from = o.from || '#e5091a', to = o.to || '#7a050d';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="' + from + '"/><stop offset="1" stop-color="' + to + '"/></linearGradient></defs>' +
    '<rect width="640" height="360" fill="url(#g)"/>' +
    '<circle cx="90" cy="70" r="150" fill="#fff" opacity="0.07"/>' +
    '<circle cx="580" cy="320" r="180" fill="#fff" opacity="0.08"/>' +
    '<circle cx="566" cy="46" r="24" fill="#fff" opacity="0.12"/>' +
    '<text x="320" y="212" font-size="120" text-anchor="middle">' + em + '</text>' +
    '<text x="614" y="342" font-size="15" font-weight="700" fill="#fff" opacity="0.5" text-anchor="end" letter-spacing="4">PROMOTERHUB</text></svg>';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
const AUTO = {
  games:   [{emoji:'🎮',from:'#e5091a',to:'#7a050d'},{emoji:'🕹️',from:'#ff5252',to:'#8e0e1a'},{emoji:'⚔️',from:'#455a64',to:'#121212'},{emoji:'🏎️',from:'#7c4dff',to:'#1e88e5'}],
  general: [{emoji:'📢',from:'#1e88e5',to:'#0d47a1'},{emoji:'🛍️',from:'#039be5',to:'#01579b'},{emoji:'💻',from:'#5e35b1',to:'#311b92'},{emoji:'🍜',from:'#f4511e',to:'#bf360c'}]
};
function autoCover(cat, seed){
  const pool = AUTO[cat] || AUTO.general;
  return makeCover(pool[Math.abs(seed || 0) % pool.length]);
}

/* ---------- ข้อมูลตัวอย่าง (สมมุติ — ลิงก์ชี้ example.com) ---------- */
const SEED_C = [
  {id:'g-neon-legends', title:'Neon Legends — MOBA ไซเบอร์ 5v5', desc:'ฤดูกาล "Volt Uprising" เปิดแล้ว! สกินลีเจนดารี รางวัลแรงค์ และดับเบิล XP ทั้งเดือน', cat:'games', genre:'MOBA', url:'https://example.com/neon-legends', ctaText:'', active:true, hot:true, clicks:24860, img:''},
  {id:'g-sky-quest', title:'Sky Quest Online', desc:'บินระหว่างเกาะลอยฟ้าในโลกเปิดสุดอลังการ พรีจิสเตอร์ตอนนี้รับ mount เฉพาะกิจตอนเปิดตัว', cat:'games', genre:'Open-World', url:'https://example.com/sky-quest', ctaText:'', active:true, hot:true, clicks:15420, img:''},
  {id:'g-turbo-drift', title:'Turbo Drift X — แข่งรถนีออน', desc:'ดริฟท์สุดขีดฤดูกาล 3 มีสนามกลางคืนใหม่ — ลงทะเบียน early รับลายรถนีออนจำกัด', cat:'games', genre:'Racing', url:'https://example.com/turbo-drift-x', ctaText:'', active:true, hot:false, clicks:12750, img:''},
  {id:'g-pirate-realms', title:'Pirate Realms — ศึกเครเกน', desc:'เชิญธงดำปกครองท้องทะเล อีเวนต์ล่าเครเกน x2 ทองทั้งสัปดาห์นี้', cat:'games', genre:'Adventure', url:'https://example.com/pirate-realms', ctaText:'', active:true, hot:false, clicks:9310, img:''},
  {id:'a-foodhub', title:'FoodHub — ลด 50% ออเดอร์แรก', desc:'หิวอะไรก็สั่ง! ลดครึ่งราคาออเดอร์แรกจากร้านหลายพันแห่ง สำหรับผู้ใช้แอปใหม่', cat:'general', genre:'Food Delivery', url:'https://example.com/foodhub-offer', ctaText:'', active:true, hot:true, clicks:31270, img:''},
  {id:'a-travelgo', title:'TravelGo — เทศกาลทะเลซัมเมอร์', desc:'ตั๋วเครื่องบิน + โรงแรมลดสูงสุด 40% เมืองยอดนิยมหมดไว จอง early-bird ดีกว่า', cat:'general', genre:'Travel', url:'https://example.com/travelgo-summer', ctaText:'', active:true, hot:false, clicks:11890, img:''},
  {id:'a-gadgetzone', title:'GadgetZone — เทศกาลแกดเจ็ต', desc:'หูฟัง นาฬิกา เครื่องเล่นเกม ลดสูงสุด 60% ฟล้าชดีลทุกคืน 20:00', cat:'general', genre:'E-Commerce', url:'https://example.com/gadgetzone-sale', ctaText:'', active:true, hot:true, clicks:18640, img:''},
  {id:'a-cinemax', title:'CineMax+ — ฟรี 30 วัน', desc:'หนังบล็อกบัสเตอร์ ซีรีส์รางวัล และกีฬาสด 4K เริ่มทดลองใช้ฟรี 30 วัน ยกเลิกได้ทุกเมื่อ', cat:'general', genre:'Streaming', url:'https://example.com/cinemax-trial', ctaText:'', active:true, hot:false, clicks:8730, img:''},
  {id:'a-fitpro', title:'FitPro — ชาเลนจ์ 30 วัน', desc:'เป้าหมายปีใหม่ให้เป็นจริง แจกแผนคอชพรีเมียมฟรี 1,000 คนแรกของเดือนนี้', cat:'general', genre:'Fitness', url:'https://example.com/fitpro-challenge', ctaText:'', active:false, hot:false, clicks:5120, img:''}
];
const SEED_CP = [
  {id:'cp-foodhub', store:'FoodHub', off:'-50%', kind:'code', code:'FOOD50', url:'', desc:'ลดครึ่งราคาออเดอร์แรก ทุกร้านในแอป — เฉพาะสมาชิกใหม่', from:'2026-11-01', to:'2026-12-31', active:true},
  {id:'cp-gadgetzone', store:'GadgetZone — เทศกาล 12.12', off:'-25%', kind:'code', code:'GZTECH25', url:'', desc:'ลดเพิ่ม 25% หูฟัง นาฬิกา และอุปกรณ์เกมมิ่ง ในเทศกาลวอร์มอัพ 12.12', from:'2026-10-26', to:'2026-12-05', active:true},
  {id:'cp-turbo', store:'Turbo Drift X — เล่นฟรีเสาร์-อาทิตย์', off:'FREE', kind:'link', code:'', url:'https://example.com/turbo-free-weekend', desc:'เล่นเกมเต็มฟรีทั้งเสาร์-อาทิตย์ ไม่ต้องใช้โค้ด กดปุ่มดีลได้เลย', from:'2026-12-04', to:'2026-12-07', active:true},
  {id:'cp-cinemax', store:'CineMax+ Streaming', off:'30 วัน', kind:'code', code:'CINE30', url:'', desc:'ต่ออายุทดลองฟรี 30 วัน หนัง 4K + กีฬาสด สำหรับสมาชิกใหม่', from:'2026-11-15', to:'2026-12-15', active:true},
  {id:'cp-travelgo', store:'TravelGo — แพ็กเกจทะเล', off:'-10%', kind:'code', code:'TRAVEL10', url:'', desc:'ลดเพิ่ม 10% ทับราคา early-bird ทุกแพ็กเกจทะเล', from:'2026-09-01', to:'2026-10-31', active:true},
  {id:'cp-neon', store:'Neon Legends — สกินปีใหม่', off:'-30%', kind:'code', code:'NEONNEW30', url:'', desc:'ลด 30% สกินคอลเลกชันปีใหม่ทั้งชุด ใช้ได้ถึงสิ้นปี', from:'2026-12-20', to:'2027-01-10', active:true}
];

/* ---------- ที่เก็บข้อมูล ---------- */
function loadC(){
  try{ const r = localStorage.getItem(LS.c); if(r){ const a = JSON.parse(r); if(Array.isArray(a) && a.length) return a; } }catch(e){}
  const seed = SEED_C.map(c => Object.assign({}, c));
  saveC(seed); return seed;
}
function saveC(l){ try{ localStorage.setItem(LS.c, JSON.stringify(l)); }catch(e){} }
function loadCp(){
  try{ const r = localStorage.getItem(LS.cp); if(r){ const a = JSON.parse(r); if(Array.isArray(a) && a.length) return a; } }catch(e){}
  const seed = SEED_CP.map(c => Object.assign({}, c));
  saveCp(seed); return seed;
}
function saveCp(l){ try{ localStorage.setItem(LS.cp, JSON.stringify(l)); }catch(e){} }
function resetAll(){ try{ localStorage.removeItem(LS.c); localStorage.removeItem(LS.cp); }catch(e){} }

/* ---------- สถานะ ---------- */
let camps = [], cps = [], filter = 'all', slideI = 0, slideT = null;
let editing = null, editingCp = null, pendingCover = null, adminOK = false;

function sAdmin(){ try{ return sessionStorage.getItem(SS_ADMIN) === '1'; }catch(e){ return false; } }
function setAdmin(on){ adminOK = !!on; try{ on ? sessionStorage.setItem(SS_ADMIN,'1') : sessionStorage.removeItem(SS_ADMIN); }catch(e){} }

/* ---------- ตรรกะแคมเปญ/คูปอง ---------- */
function shown(){ return camps.filter(c => c.active); }
function featured(){ return shown().filter(c => c.hot); }
function forFilter(f){
  if(f === 'all') return shown();
  if(f === 'hot') return shown().filter(c => c.hot);
  return shown().filter(c => c.cat === f);
}
function ctaText(c){ return c.ctaText || (c.cat === 'games' ? 'เล่นเลย' : 'เปิดดูโปร'); }
function catLab(c){ return c.cat === 'games' ? '🎮 เกม' : '📢 โฆษณา'; }
function parseD(s){ if(!s) return null; const d = new Date(s + 'T00:00:00'); return isNaN(d) ? null : d; }
function cpStatus(c){
  if(!c.active) return 'inactive';
  const t = today0(), f = parseD(c.from), u = parseD(c.to);
  if(f && t < f) return 'upcoming';
  if(u && t > u) return 'expired';
  if(u && (u - t) <= 3 * 864e5) return 'expiring';
  return 'active';
}
const ST_LABEL = {active:'ใช้ได้', expiring:'ใกล้หมดอายุ', upcoming:'ยังไม่เริ่ม', expired:'หมดอายุ', inactive:'ซ่อนอยู่'};
const ST_ORDER = {active:0, expiring:1, upcoming:2, expired:3, inactive:4};
function validText(c){
  if(!c.from && !c.to) return 'ไม่จำกัดอายุ';
  if(c.from && c.to) return c.from + ' → ' + c.to;
  if(c.to) return 'ถึง ' + c.to;
  return 'เริ่ม ' + c.from;
}
function addClick(id){
  const c = camps.find(x => x.id === id); if(!c) return;
  c.clicks = (+c.clicks || 0) + 1; saveC(camps);
}

/* ---------- เรนเดอร์: สไลด์ ---------- */
function renderHero(){
  const box = $ph('#ph-slides'), dots = $ph('#ph-dots');
  if(!box) return;
  const fs = featured();
  if(!fs.length){ box.closest('.ph-hero').hidden = true; dots.innerHTML = ''; return; }
  box.closest('.ph-hero').hidden = false;
  if(slideI >= fs.length) slideI = 0;
  box.innerHTML = fs.map((c, i) =>
    '<div class="ph-slide' + (i === slideI ? ' on' : '') + '" data-ph="c-open" data-id="' + esc(c.id) + '" role="button" tabindex="0">' +
    '<img src="' + esc(c.img || autoCover(c.cat, i + c.id.length)) + '" alt="">' +
    '<div class="ph-sh"></div><div class="ph-cap"><div><b>' + esc(c.title) + '</b><small>' + esc(c.desc) + '</small></div>' +
    '<span class="ph-go">' + esc(ctaText(c)) + '</span></div></div>').join('');
  dots.innerHTML = fs.map((c, i) => '<button data-ph="slide-dot" data-i="' + i + '" class="' + (i === slideI ? 'on' : '') + '" aria-label="สไลด์ ' + (i+1) + '"></button>').join('');
}
function goTo(i){
  const fs = featured(); if(!fs.length) return;
  slideI = (i + fs.length) % fs.length;
  renderHero(); restartAuto();
}
function restartAuto(){
  if(slideT) clearInterval(slideT);
  slideT = setInterval(() => { if(document.hidden) return; if(featured().length > 1) goTo(slideI + 1); }, 5500);
}
document.addEventListener('visibilitychange', () => { if(!document.hidden){ const h = $ph('#scr-hub'); if(h && h.classList.contains('on')) restartAuto(); } });

/* ---------- เรนเดอร์: ชิปกรอง + ตาราง ---------- */
function renderFilters(){
  const el = $ph('#ph-filters'); if(!el) return;
  const defs = [['all','ทั้งหมด'],['games','🎮 เกม'],['general','📢 โฆษณา'],['hot','🔥 กำลังฮิต']];
  el.innerHTML = defs.map(d => '<button class="chip' + (filter === d[0] ? ' on' : '') + '" data-ph="f" data-f="' + d[0] + '">' + d[1] + '</button>').join('');
}
function renderGrid(){
  const grid = $ph('#ph-grid'), empty = $ph('#ph-empty');
  if(!grid) return;
  const list = forFilter(filter);
  empty.hidden = list.length > 0;
  grid.innerHTML = list.map((c, i) =>
    '<div class="ph-card" data-ph="c-open" data-id="' + esc(c.id) + '" role="button" tabindex="0">' +
    '<div class="ph-cv"><img src="' + esc(c.img || autoCover(c.cat, i + c.id.length)) + '" alt="" loading="lazy">' +
    '<span class="ph-tag">' + catLab(c) + '</span>' + (c.hot ? '<span class="ph-hot">🔥 ฮิต</span>' : '') + '</div>' +
    '<div class="ph-bd"><b>' + esc(c.title) + '</b><span>👆 ' + fmtN(c.clicks) + ' คลิก · ' + esc(c.genre) + '</span></div>' +
    '<button class="ph-cta" data-ph="c-open" data-id="' + esc(c.id) + '">' + esc(ctaText(c)) + ' ↗</button></div>').join('');
}

/* ---------- เรนเดอร์: คูปอง ---------- */
function renderCoupons(){
  const grid = $ph('#ph-coupons'), empty = $ph('#ph-cp-empty');
  if(!grid) return;
  const live = cps.filter(c => { const s = cpStatus(c); return s === 'active' || s === 'expiring'; });
  const list = cps.slice().sort((a, b) => ST_ORDER[cpStatus(a)] - ST_ORDER[cpStatus(b)]);
  empty.hidden = live.length > 0;
  grid.innerHTML = list.map(c => {
    const st = cpStatus(c);
    const mid = st === 'inactive' ? '' :
      (c.kind === 'code' && c.code
        ? '<span class="ph-code">' + esc(c.code) + '</span><button class="ph-copy" data-ph="cp-copy" data-id="' + esc(c.id) + '">คัดลอกโค้ด</button>'
        : (c.url ? '<a class="ph-open" href="' + esc(normUrl(c.url)) + '" target="_blank" rel="noopener noreferrer" data-ph="cp-link" data-id="' + esc(c.id) + '">เปิดดีล ↗</a>' : ''));
    return '<div class="ph-cp"><div class="ph-cp-off"><b>' + esc(c.off) + '</b><i>ลดทันที</i></div>' +
      '<div class="ph-cp-bd"><b>' + esc(c.store) + '</b><p>' + esc(c.desc) + '</p>' +
      '<div class="ph-cp-row"><span class="ph-st ' + st + '">' + ST_LABEL[st] + '</span>' + mid +
      '<span class="ph-valid">' + validText(c) + '</span></div></div></div>';
  }).join('');
}

/* ---------- เรนเดอร์ทั้งหมด ---------- */
function renderAll(){
  camps = loadC(); cps = loadCp();
  renderHero(); renderFilters(); renderGrid(); renderCoupons(); renderAdmin();
  restartAuto();
}

/* ---------- แผงผู้ดูแล (ในแท็บ) ---------- */
function renderAdmin(){
  const box = $ph('#ph-admin'); if(!box) return;
  if(!adminOK){
    box.hidden = false;
    box.innerHTML = '<div class="ph-login"><div class="ph-lock">🔐</div><h2>จัดการแคมเปญ & คูปอง</h2>' +
      '<p>เฉพาะผู้ดูแลระบบ — ใช้รหัสผู้ดูแลเดียวกับทั้งแอป</p>' +
      '<label class="ph-f"><span>รหัสผู้ดูแลระบบ</span><input id="ph-pass" type="password" placeholder="รหัสเริ่มต้นครั้งแรก: admin1234" autocomplete="current-password"></label>' +
      '<p class="ph-err" id="ph-err"></p>' +
      '<button class="ph-btn go" data-ph="a-login">เข้าสู่โหมดจัดการ</button></div>';
    return;
  }
  const liveC = shown().length, clicks = camps.reduce((s, c) => s + (+c.clicks || 0), 0);
  const liveCp = cps.filter(c => { const s = cpStatus(c); return s === 'active' || s === 'expiring'; }).length;
  box.hidden = false;
  box.innerHTML =
    '<div class="ph-stats">' +
    '<div class="ph-stat"><i>🎯</i><b>' + camps.length + '</b><span>แคมเปญทั้งหมด</span></div>' +
    '<div class="ph-stat"><i>✅</i><b>' + liveC + '</b><span>แสดงบนหน้าเว็บ</span></div>' +
    '<div class="ph-stat"><i>👆</i><b>' + fmtN(clicks) + '</b><span>คลิกรวม</span></div>' +
    '<div class="ph-stat"><i>🎟️</i><b>' + liveCp + '</b><span>คูปองใช้ได้</span></div></div>' +

    '<div class="ph-panel"><h3>' + (editing ? '✏️ แก้ไขแคมเปญ' : '➕ เพิ่มแคมเปญใหม่') +
    (editing ? '<button class="ph-btn sm" data-ph="a-ced">ยกเลิกแก้ไข</button>' : '') + '</h3>' +
    '<form id="ph-cf" class="ph-form">' +
    '<label class="ph-f w2"><span>ชื่อแคมเปญ *</span><input id="ph-cf-t" maxlength="120" placeholder="เช่น Dragon Siege — อีเวนต์บอสรัช" required></label>' +
    '<label class="ph-f w2"><span>ลิงก์ปลายทาง (CTA) *</span><input id="ph-cf-u" type="url" placeholder="https://เว็บหรือเกมของคุณ" required></label>' +
    '<label class="ph-f w2"><span>คำอธิบายสั้น</span><textarea id="ph-cf-d" rows="2" maxlength="240" placeholder="1-2 บรรทัดอธิบายโปรโมชั่น"></textarea></label>' +
    '<label class="ph-f"><span>หมวด *</span><select id="ph-cf-c"><option value="games">🎮 เกม</option><option value="general">📢 โฆษณาทั่วไป</option></select></label>' +
    '<label class="ph-f"><span>ข้อความปุ่ม CTA</span><input id="ph-cf-b" maxlength="40" placeholder="ว่าง = อัตโนมัติ (เล่นเลย/เปิดดูโปร)"></label>' +
    '<div class="ph-covrow"><div class="ph-covprev" id="ph-cf-prev">ปกอัตโนมัติ</div>' +
    '<div class="ph-covact"><label class="ph-btn sm" for="ph-cf-file">🖼️ เลือกรูปปก…</label>' +
    '<input type="file" id="ph-cf-file" accept="image/*" hidden>' +
    '<button type="button" class="ph-btn sm" data-ph="a-cauto">ใช้ปกอัตโนมัติ</button>' +
    '<small>JPG/PNG/WebP — ย่อขนาดให้อัตโนมัติ</small></div></div>' +
    '<label class="ph-f"><span>สถานะ</span><select id="ph-cf-s"><option value="active">🟢 เปิด — แสดงบนเว็บ</option><option value="inactive">🔴 ปิด — ซ่อนจากเว็บ</option></select></label>' +
    '<label class="ph-check"><input type="checkbox" id="ph-cf-h"> 🔥 แสดงในหมวด "กำลังฮิต" + สไลด์หน้าแรก</label>' +
    '<div class="w2"><button type="submit" class="ph-btn go">💾 บันทึกแคมเปญ</button></div></form></div>' +

    '<div class="ph-panel"><h3>🗂️ จัดการแคมเปญ (' + camps.length + ')</h3><div class="ph-twrap"><table class="ph-table"><thead><tr>' +
    '<th>แคมเปญ</th><th>หมวด</th><th>คลิก</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>' +
    camps.map(c => '<tr><td><b>' + esc(c.title) + '</b><small>' + esc(c.genre) + '</small></td>' +
      '<td>' + catLab(c) + '</td><td>' + fmtN(c.clicks) + '</td>' +
      '<td><button class="ph-btn sm' + (c.active ? '' : ' red') + '" data-ph="a-ctog" data-id="' + esc(c.id) + '">' + (c.active ? 'เปิด' : 'ปิด') + '</button></td>' +
      '<td><div class="ph-acts"><button class="ph-btn sm" data-ph="a-ced" data-id="' + esc(c.id) + '">แก้ไข</button>' +
      '<button class="ph-btn sm red" data-ph="a-cdel" data-id="' + esc(c.id) + '">ลบ</button></div></td></tr>').join('') +
    '</tbody></table></div></div>' +

    '<div class="ph-panel"><h3>' + (editingCp ? '✏️ แก้ไขคูปอง' : '➕ เพิ่มคูปอง / ดีลใหม่') +
    (editingCp ? '<button class="ph-btn sm" data-ph="a-cped">ยกเลิกแก้ไข</button>' : '') + '</h3>' +
    '<form id="ph-pf" class="ph-form">' +
    '<label class="ph-f"><span>ร้าน / พาร์ทเนอร์ *</span><input id="ph-pf-s" maxlength="80" placeholder="เช่น FoodHub" required></label>' +
    '<label class="ph-f"><span>ป้ายส่วนลด *</span><input id="ph-pf-o" maxlength="24" placeholder="เช่น -50% / ฟรี / ซื้อ 1 แถม 1" required></label>' +
    '<label class="ph-f"><span>ประเภทดีล</span><select id="ph-pf-k"><option value="code">🎟️ โค้ดคูปอง — ผู้ใช้กดคัดลอก</option><option value="link">🔗 ดีลลิงก์ — ปุ่มเปิดข้อเสนอ</option></select></label>' +
    '<label class="ph-f"><span>สถานะ</span><select id="ph-pf-st"><option value="active">🟢 เปิด — แสดงบนเว็บ</option><option value="inactive">🔴 ปิด — ซ่อนจากเว็บ</option></select></label>' +
    '<label class="ph-f"><span>โค้ดคูปอง</span><input id="ph-pf-c" maxlength="24" placeholder="เช่น FOOD50"></label>' +
    '<label class="ph-f"><span>ลิงก์ดีล</span><input id="ph-pf-u" type="url" placeholder="https://เว็บพาร์ทเนอร์/ข้อเสนอ"></label>' +
    '<label class="ph-f"><span>ใช้ได้ตั้งแต่</span><input id="ph-pf-f" type="date"></label>' +
    '<label class="ph-f"><span>ใช้ได้ถึง</span><input id="ph-pf-t" type="date"></label>' +
    '<label class="ph-f w2"><span>คำอธิบายส่วนลด</span><textarea id="ph-pf-d" rows="2" maxlength="240" placeholder="อธิบายสั้น ๆ ว่าคูปองให้อะไร"></textarea></label>' +
    '<div class="w2"><button type="submit" class="ph-btn go">💾 บันทึกคูปอง</button></div>' +
    '<small class="ph-w2" style="grid-column:1/-1;font-size:10.5px;color:var(--muted)">โค้ดคูปองต้องมีโค้ด · ดีลลิงก์ต้องมีลิงก์ · เว้นวันที่ว่าง = ไม่จำกัดอายุ</small></form></div>' +

    '<div class="ph-panel"><h3>🎟️ จัดการคูปอง (' + cps.length + ')</h3><div class="ph-twrap"><table class="ph-table"><thead><tr>' +
    '<th>คูปอง</th><th>โค้ด / ดีล</th><th>อายุ</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>' +
    cps.map(c => '<tr><td><b>' + esc(c.store) + '</b><small>' + esc(c.off) + '</small></td>' +
      '<td>' + (c.kind === 'code' ? esc(c.code || '—') : '🔗 ลิงก์') + '</td><td><small>' + validText(c) + '</small></td>' +
      '<td><button class="ph-btn sm' + (c.active ? '' : ' red') + '" data-ph="a-ptog" data-id="' + esc(c.id) + '">' + (c.active ? 'เปิด' : 'ปิด') + '</button></td>' +
      '<td><div class="ph-acts"><button class="ph-btn sm" data-ph="a-cped" data-id="' + esc(c.id) + '">แก้ไข</button>' +
      '<button class="ph-btn sm red" data-ph="a-pdel" data-id="' + esc(c.id) + '">ลบ</button></div></td></tr>').join('') +
    '</tbody></table></div>' +
    '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
    '<button class="ph-btn sm" data-ph="a-reset">↺ รีเซ็ตข้อมูลตัวอย่าง</button>' +
    '<button class="ph-btn sm" data-ph="a-out">🚪 ออกจากโหมดจัดการ</button></div>' +
    '<p class="ph-warn">⚠️ เพิ่มเฉพาะแคมเปญ/คูปองที่คุณมีสิทธิ์โฆษณาจริง และอย่าใส่เนื้อหาละเมิดลิขสิทธิ์ — ข้อมูลทั้งหมดเก็บในเครื่องนี้เท่านั้น</p></div>';
  fillForm();
}
function fillForm(){
  const set = (id, v) => { const e = $ph(id); if(e) e.value = v; };
  if(editing){
    const c = camps.find(x => x.id === editing); if(!c) return;
    set('#ph-cf-t', c.title); set('#ph-cf-u', c.url); set('#ph-cf-d', c.desc);
    set('#ph-cf-c', c.cat); set('#ph-cf-b', c.ctaText || ''); set('#ph-cf-s', c.active ? 'active' : 'inactive');
    const h = $ph('#ph-cf-h'); if(h) h.checked = !!c.hot;
    pendingCover = c.img || null; covPrev();
  }else{
    const h = $ph('#ph-cf-h'); if(h) h.checked = false;
    pendingCover = null; covPrev();
  }
  if(editingCp){
    const c = cps.find(x => x.id === editingCp); if(!c) return;
    set('#ph-pf-s', c.store); set('#ph-pf-o', c.off); set('#ph-pf-k', c.kind);
    set('#ph-pf-st', c.active ? 'active' : 'inactive'); set('#ph-pf-c', c.code || '');
    set('#ph-pf-u', c.url || ''); set('#ph-pf-f', c.from || ''); set('#ph-pf-t', c.to || '');
    set('#ph-pf-d', c.desc);
  }
}
function covPrev(){
  const p = $ph('#ph-cf-prev'); if(!p) return;
  if(pendingCover){ p.innerHTML = '<img src="' + esc(pendingCover) + '" alt="ปก">'; }
  else p.textContent = 'ปกอัตโนมัติ';
}
function fileToCover(file){
  const fr = new FileReader();
  fr.onload = () => {
    const im = new Image();
    im.onload = () => {
      const max = 720, sc = Math.min(1, max / Math.max(im.width, im.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      pendingCover = cv.toDataURL('image/jpeg', 0.82);
      covPrev();
    };
    im.src = fr.result;
  };
  fr.readAsDataURL(file);
}

/* ---------- ผู้ดูแล: เข้า/ออก (ใช้รหัสเดียวกับทั้งแอป) ---------- */
async function phLogin(){
  const err = $ph('#ph-err'), inp = $ph('#ph-pass');
  if(!inp) return;
  const pw = (inp.value || '').trim();
  if(pw.length < 6){ err.textContent = 'รหัสต้องมีอย่างน้อย 6 ตัวอักษร'; return; }
  let stored = null;
  try{ stored = (JSON.parse(localStorage.getItem('pg_admin_v1')) || {}).passHash || null; }catch(e){}
  const h = await hashPass(pw);
  if(!stored){ /* ครั้งแรกต้องใช้รหัสเริ่มต้น admin1234 เท่านั้น */ const def = await hashPass('admin1234'); if(h !== def){ err.textContent = 'รหัสผู้ดูแลไม่ถูกต้อง (รหัสเริ่มต้นคือ admin1234)'; return; } try{ const a = JSON.parse(localStorage.getItem('pg_admin_v1')) || {}; a.passHash = def; localStorage.setItem('pg_admin_v1', JSON.stringify(a)); stored = def; }catch(e){} }
  if(stored !== h){ err.textContent = 'รหัสผู้ดูแลไม่ถูกต้อง'; return; }
  setAdmin(true);
  renderAdmin();
  phToast('เข้าโหมดจัดการ PromoterHub แล้ว 🎯');
}
function phLogout(){ setAdmin(false); editing = null; editingCp = null; renderAdmin(); phToast('ออกจากโหมดจัดการแล้ว'); }

/* ---------- คลิปบอร์ด ---------- */
function copyText(t){
  const fb = () => new Promise(res => {
    const ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try{ document.execCommand('copy'); }catch(e){}
    document.body.removeChild(ta); res();
  });
  if(navigator.clipboard && navigator.clipboard.writeText){
    return navigator.clipboard.writeText(t).catch(fb);
  }
  return fb();
}

/* ---------- อีเวนต์ (data-ph) ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-ph]');
  if(!el) return;
  const a = el.dataset.ph, id = el.dataset.id;
  switch(a){
    case 'f': filter = el.dataset.f || 'all'; renderFilters(); renderGrid(); break;
    case 'slide-prev': goTo(slideI - 1); break;
    case 'slide-next': goTo(slideI + 1); break;
    case 'slide-dot': goTo(+el.dataset.i || 0); break;
    case 'c-open': {
      const c = camps.find(x => x.id === id); if(!c || !c.url) break;
      addClick(id); renderGrid();
      window.open(normUrl(c.url), '_blank', 'noopener');
      phToast('เปิด: ' + c.title);
      break;
    }
    case 'cp-copy': {
      const c = cps.find(x => x.id === id); if(!c) break;
      copyText(c.code).then(() => phToast('คัดลอกโค้ด ' + c.code + ' แล้ว 🎟️'));
      break;
    }
    case 'cp-link': { const c = cps.find(x => x.id === id); if(c) phToast('เปิดดีล: ' + c.store); break; }
    case 'a-login': phLogin(); break;
    case 'open-admin': openAdminPanel(); break;
    case 'a-out': phLogout(); break;
    case 'a-cauto': pendingCover = null; covPrev(); break;
    case 'a-ced':
      if(el.dataset.id){ editing = el.dataset.id; }
      else { editing = null; pendingCover = null; }
      renderAdmin();
      break;
    case 'a-cdel': {
      if(!confirm('ลบแคมเปญนี้ถาวร?')) break;
      camps = camps.filter(x => x.id !== id); saveC(camps);
      if(editing === id) editing = null;
      renderAll(); phToast('ลบแคมเปญแล้ว');
      break;
    }
    case 'a-ctog': {
      const c = camps.find(x => x.id === id); if(!c) break;
      c.active = !c.active; saveC(camps); renderAll();
      phToast(c.active ? 'เปิดแสดงแคมเปญแล้ว' : 'ซ่อนแคมเปญแล้ว');
      break;
    }
    case 'a-cped':
      if(el.dataset.id){ editingCp = el.dataset.id; }
      else editingCp = null;
      renderAdmin();
      break;
    case 'a-pdel': {
      if(!confirm('ลบคูปองนี้ถาวร?')) break;
      cps = cps.filter(x => x.id !== id); saveCp(cps);
      if(editingCp === id) editingCp = null;
      renderAll(); phToast('ลบคูปองแล้ว');
      break;
    }
    case 'a-ptog': {
      const c = cps.find(x => x.id === id); if(!c) break;
      c.active = !c.active; saveCp(cps); renderAll();
      phToast(c.active ? 'เปิดแสดงคูปองแล้ว' : 'ซ่อนคูปองแล้ว');
      break;
    }
    case 'a-reset': {
      if(!confirm('รีเซ็ตข้อมูลตัวอย่างทั้งหมด (แคมเปญ + คูปองกลับค่าเริ่มต้น)?')) break;
      resetAll(); editing = null; editingCp = null; slideI = 0;
      renderAll(); phToast('รีเซ็ตข้อมูลตัวอย่างแล้ว ↺');
      break;
    }
  }
});
document.addEventListener('change', e => {
  if(e.target && e.target.id === 'ph-cf-file' && e.target.files && e.target.files[0]) fileToCover(e.target.files[0]);
});
document.addEventListener('keydown', e => {
  if(e.key === 'Enter' && e.target && e.target.id === 'ph-pass'){ e.preventDefault(); phLogin(); }
  if(e.key === 'Enter' && e.target && e.target.closest && e.target.closest('.ph-slide')){ e.target.closest('.ph-slide').click(); }
  /* V4.3.0 polish: เลื่อนสไลด์ด้วยลูกศรเมื่อโฟกัสอยู่ใน hero */
  if((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && document.activeElement && document.activeElement.closest && document.activeElement.closest('.ph-hero')){
    e.preventDefault(); goTo(slideI + (e.key === 'ArrowRight' ? 1 : -1));
  }
});
document.addEventListener('submit', e => {
  if(e.target && e.target.id === 'ph-cf'){
    e.preventDefault();
    const g = id => (($ph(id) || {}).value || '').trim();
    const title = g('#ph-cf-t'), url = g('#ph-cf-u');
    if(!title || !url){ phToast('กรอกชื่อแคมเปญและลิงก์ก่อน'); return; }
    const hEl = $ph('#ph-cf-h');
    const data = {
      title, url: normUrl(url), desc: g('#ph-cf-d'),
      cat: g('#ph-cf-c') || 'games', ctaText: g('#ph-cf-b'),
      active: g('#ph-cf-s') !== 'inactive', hot: !!(hEl && hEl.checked),
      img: pendingCover || '', genre: editing ? ((camps.find(x => x.id === editing) || {}).genre || 'Promo') : 'Promo'
    };
    if(editing){
      const c = camps.find(x => x.id === editing);
      if(c) Object.assign(c, data);
      phToast('บันทึกการแก้ไขแล้ว ✏️');
    }else{
      data.id = 'c-' + Date.now().toString(36);
      data.clicks = 0;
      camps.unshift(data);
      phToast('เพิ่มแคมเปญใหม่แล้ว 🎯');
    }
    editing = null; pendingCover = null;
    saveC(camps); renderAll();
    return;
  }
  if(e.target && e.target.id === 'ph-pf'){
    e.preventDefault();
    const g = id => (($ph(id) || {}).value || '').trim();
    const store = g('#ph-pf-s'), off = g('#ph-pf-o'), kind = g('#ph-pf-k') || 'code';
    const code = g('#ph-pf-c'), url = g('#ph-pf-u');
    if(kind === 'code' && !code){ phToast('โค้ดคูปองต้องระบุโค้ด'); return; }
    if(kind === 'link' && !url){ phToast('ดีลลิงก์ต้องระบุลิงก์ปลายทาง'); return; }
    const data = {
      store, off, kind, code: kind === 'code' ? code : '',
      url: kind === 'link' ? normUrl(url) : (url ? normUrl(url) : ''),
      desc: g('#ph-pf-d'), from: g('#ph-pf-f'), to: g('#ph-pf-t'),
      active: g('#ph-pf-st') !== 'inactive'
    };
    if(editingCp){
      const c = cps.find(x => x.id === editingCp);
      if(c) Object.assign(c, data);
      phToast('บันทึกการแก้ไขคูปองแล้ว ✏️');
    }else{
      data.id = 'cp-' + Date.now().toString(36);
      cps.unshift(data);
      phToast('เพิ่มคูปองใหม่แล้ว 🎟️');
    }
    editingCp = null;
    saveCp(cps); renderAll();
  }
});

/* ---------- เข้าสู่แท็บ: ครอบ switchTab ของ app.js ---------- */
function openAdminPanel(){
  renderAll();
  const b = $ph('#ph-admin'); if(!b) return;
  if(!adminOK){ const i = $ph('#ph-pass'); if(i) setTimeout(() => i.focus(), 120); }
  try{ b.scrollIntoView({behavior:'smooth', block:'start'}); }catch(e){}
}
(function wrapSwitchTab(){
  try{
    const _st = switchTab;
    switchTab = function(tab){
      _st(tab);
      if(tab === 'hub') renderAll();
    };
  }catch(e){ console.warn('PageGo hub: switchTab patch failed', e); }
})();

/* ---------- API สำหรับทดสอบ/คอนโซล ---------- */
window.PGHUB = {
  version: PH_VER,
  render: renderAll,
  openAdmin: openAdminPanel,
  isAdmin: () => adminOK,
  login: phLogin, logout: phLogout,
  campaigns: () => camps.map(c => Object.assign({}, c)),
  coupons: () => cps.map(c => Object.assign({}, c)),
  filter: f => { filter = f; renderFilters(); renderGrid(); }
};

/* ---------- เริ่มต้น: เรนเดอร์ครั้งแรกเมื่อ DOM พร้อม ---------- */
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try{ camps = loadC(); cps = loadCp(); }catch(e){} });
else { try{ camps = loadC(); cps = loadCp(); }catch(e){} }
})();
