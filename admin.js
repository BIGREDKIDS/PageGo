/* ============ PageGo V4.3.0 — แดชบอร์ดผู้ดูแลระบบ (Admin Dashboard) ============
   ควบคุมทุกอย่างในระบบ: ผู้ใช้ · เนื้อหา · หมวดหมู่ · ประกาศ · โหมดบำรุงรักษา ·
   ธงฟีเจอร์สำหรับการพัฒนาต่อ · ศูนย์อัปเดต (version.json) · สำรอง/กู้คืน · บันทึกการทำงาน
   V4.3.0: ย้ายโรงหนังไปไว้ในหน้า “ฉัน” แบบล็อครหัสผู้ดูแล + เปิดตัว PromoterHub แทนแท็บโรงหนังเดิม
   ข้อมูลทั้งหมดเก็บใน localStorage ของเครื่องนี้ (ไม่มีการส่งข้อมูลออก)
   หมายเหตุ: ไฟล์นี้โหลดหลัง app.js และใช้ตัวแปร global ของ app.js โดยตรง ($ esc toast fmtDT
   hashPass readUsers writeUsers renderChips renderHome renderCine CATS WORLD_CATS TCATS MCATS S save POOL TAB switchTab) */
(function(){
'use strict';
const APPVER = '4.3.1';
const CHANGELOG = [
  {v:'4.3.1', d:'ซ่อนโรงหนังจากผู้ใช้ทั่วไป 100% — แถวเข้าโรงหนังในหน้า “ฉัน” แสดงเฉพาะหลังปลดล็อคด้วยรหัสผู้ดูแล เพิ่มปุ่ม “เปิดโรงหนัง” ในแดชบอร์ดผู้ดูแล และผู้ใช้ทั่วไปไม่โหลดคลังหนังเลย (บูตเร็วขึ้น)'},
  {v:'4.3.0', d:'ย้ายโรงหนังไปหน้า “ฉัน” ล็อคด้วยรหัสผู้ดูแล + เปิดตัวแท็บ PromoterHub (แคมเปญเกม/โฆษณา + คูปอง) แทนตำแหน่งเดิม'},
  {v:'4.2.0', d:'แดชบอร์ดผู้ดูแลระบบ: ควบคุมผู้ใช้ เนื้อหา หมวดหมู่ ประกาศ โหมดบำรุงรักษา ธงฟีเจอร์ ศูนย์อัปเดต สำรอง/กู้คืน และบันทึกการทำงาน'},
  {v:'4.0.1', d:'โรงหนัง 8 หมวดจาก Internet Archive + NASA + Wikimedia Commons — เล่นจบในแอป'},
  {v:'3.9.0', d:'หนังเงียบคลาสสิกจาก Wikimedia Commons'},
  {v:'3.8.0', d:'ทางเข้าโรงหนังเฉพาะ UI (hero + ตารางโปสเตอร์)'},
  {v:'3.6.0', d:'ดึงบทความฉบับเต็มจากหน้าต้นฉบับมาอ่านในแอป'},
  {v:'3.5.0', d:'ข่าวไทยจริง: ไทยรัฐ · ข่าวสด · Workpoint TODAY · Blognone · BEARTAI · Google News ไทย'}
];
const FLAGS = [
  {k:'forceAutoTr', n:'บังคับแปลไทยอัตโนมัติ', d:'เปิดให้ทุกบัญชีบนเครื่องนี้อ่านบทความต่างประเทศแบบแปลไทยทันที', real:true},
  {k:'cinemaFirst', n:'การ์ดชวนเข้า PromoterHub', d:'แทรกการ์ดโปรโมทแคมเปญ & คูปองของแท็บโปรโมชั่นไว้บนสุดของหน้าแรก', real:true},
  {k:'betaAI',      n:'แนะนำด้วย AI (เบตา)', d:'โมเดลจัดอันดับตามรสนิยมรายบุคคล — เตรียมโครงสร้าง config ไว้แล้ว รอเปิดในอัปเดตถัดไป', real:false},
  {k:'betaPodcast', n:'โหมดพอดแคสต์ (เบตา)', d:'แปลงบทความเป็นรายการเสียงต่อเนื่อง — รอเปิดในอัปเดตถัดไป', real:false},
  {k:'betaKids',    n:'โหมดเด็ก (เบตา)', d:'กรองเนื้อหาสยอง/นัวร์และภาษาแรง — รอเปิดในอัปเดตถัดไป', real:false}
];
const GROUPS = () => ({ ...WORLD_CATS, ...TCATS, ...MCATS });
const catName = k => { const g = GROUPS()[k]; return g ? (g.icon + ' ' + g.name) : k; };

/* ---------- state (pg_admin_v1) ---------- */
function read(){ try{ return JSON.parse(localStorage.getItem('pg_admin_v1')) || {}; }catch(e){ return {}; } }
function write(a){ try{ localStorage.setItem('pg_admin_v1', JSON.stringify(a)); }catch(e){} }
function ensure(){
  const a = read();
  if(!a.cfg) a.cfg = {};
  if(!a.cfg.disabledCats) a.cfg.disabledCats = [];
  if(!a.cfg.flags) a.cfg.flags = {};
  if(!Array.isArray(a.customItems)) a.customItems = [];
  if(!Array.isArray(a.logs)) a.logs = [];
  return a;
}
function log(act){
  const a = ensure();
  a.logs.unshift({t: Date.now(), act});
  a.logs = a.logs.slice(0, 120);
  write(a);
}

/* ---------- apply admin effects to the whole app ---------- */
function applyEffects(){
  const a = ensure(), c = a.cfg;
  const ban = $('#pg-ban'); /* ประกาศบนหน้าแรก */
  if(ban){
    if(c.announcement && c.announcement.title){
      ban.hidden = false;
      ban.innerHTML = `<div class="pg-ban-in"><b>📢 ${esc(c.announcement.title)}</b>${c.announcement.body ? `<span>${esc(c.announcement.body)}</span>` : ''}</div><button class="pg-ban-x" data-act="admin-ban-x" title="ปิดประกาศ">✕</button>`;
    }else{ ban.hidden = true; ban.innerHTML = ''; }
  }
  document.body.classList.toggle('pg-maint', !!c.maintenance); /* โหมดบำรุงรักษา */
  if(c.flags.forceAutoTr && S && !S.autoTr){ S.autoTr = true; save(); } /* ธงฟีเจอร์: บังคับแปลไทย */
  if(!c.flags.cinemaFirst){ ['ad-ph-promo','ad-cine-promo'].forEach(id => { const p = $('#' + id); if(p) p.remove(); }); }
}
setInterval(() => { /* ธงฟีเจอร์: การ์ดโปรโมท PromoterHub — แทรกใหม่อัตโนมัติหลังหน้าแรกเรนเดอร์ทุกครั้ง */
  try{
    const a = ensure();
    if(a.cfg.flags.cinemaFirst && TAB === 'home' && !$('#ad-ph-promo')){
      const hc = $('#home-content');
      if(hc && hc.children.length) hc.insertAdjacentHTML('afterbegin',
        `<div class="ad-promo" id="ad-ph-promo" data-act="go-hub"><span class="ad-promo-ic">🎯</span><div><b>PromoterHub — โปร & คูปองรวมที่เดียว</b><span>แคมเปญเกม · โฆษณา · คูปองเด็ด ๆ — แตะเพื่อเข้าแท็บโปรโมชั่น</span></div><i>▶</i></div>`);
    }
  }catch(e){}
}, 1500);

/* ---------- open / close / login ---------- */
let unlocked = false;
function openAdmin(){
  const a = $('#admin'); if(!a) return;
  a.classList.add('show');
  applyEffects();
  if(unlocked){ $('#ad-login').hidden = true; $('#ad-main').hidden = false; renderTab(); }
  else { $('#ad-login').hidden = false; $('#ad-main').hidden = true; $('#ad-pass').value = ''; setTimeout(() => { try{ $('#ad-pass').focus(); }catch(e){} }, 150); }
}
function closeAdmin(){ const a = $('#admin'); if(a) a.classList.remove('show'); const p = $('#ad-pass'); if(p) p.value = ''; }
async function tryLogin(){
  const err = $('#ad-err'); err.textContent = '';
  const pw = ($('#ad-pass').value || '').trim();
  if(pw.length < 6){ err.textContent = 'รหัสต้องมีอย่างน้อย 6 ตัวอักษร'; return; }
  const a = ensure();
  const h = await hashPass(pw);
  if(!a.passHash){ /* ครั้งแรกต้องใช้รหัสเริ่มต้น admin1234 เท่านั้น — กันคนแปลกหน้าตั้งรหัสเอง */ const def = await hashPass('admin1234'); if(h !== def){ err.textContent = 'รหัสผู้ดูแลไม่ถูกต้อง (รหัสเริ่มต้นคือ admin1234)'; log('พยายามเข้าแดชบอร์ดด้วยรหัสผิด'); return; } a.passHash = def; write(a); log('ตั้งรหัสผู้ดูแลครั้งแรก (ค่าเริ่มต้น)'); }
  else if(a.passHash !== h){ err.textContent = 'รหัสผู้ดูแลไม่ถูกต้อง'; log('พยายามเข้าแดชบอร์ดด้วยรหัสผิด'); return; }
  unlocked = true;
  try{ renderMe(); }catch(e){} /* V4.3.1: รีเฟรชแถวผู้ดูแล/โรงหนังในหน้า “ฉัน” ทันทีหลังเข้าระบบ */
  if(cineIntent){ /* เข้ามาเพราะแตะ “โรงหนัง (ล็อค)” ในหน้าฉัน → พาเข้าโรงหนังทันที */
    cineIntent = false;
    log('ปลดล็อคโรงหนังด้วยรหัสผู้ดูแล');
    openCine();
    return;
  }
  $('#ad-login').hidden = true; $('#ad-main').hidden = false;
  renderTab();
  toast('เข้าแดชบอร์ดผู้ดูแลแล้ว 🛡️');
}
function lockAdmin(){ unlocked = false; cineIntent = false; closeAdmin(); toast('ล็อกแดชบอร์ดแล้ว — เข้าใหม่ต้องใช้รหัสผู้ดูแล'); }

/* ---------- V4.3.0: โรงหนัง — ล็อคสำหรับผู้ดูแลเท่านั้น ----------
   ผู้ใช้ทั่วไปเข้าไม่ได้ทุกทาง (แท็บถูกถอด ปุ่มหน้าแรกถูกถอด)
   ทางเข้าเดียวคือหน้า “ฉัน” → ต้องปลดล็อคด้วยรหัสผู้ดูแลก่อน */
let cineIntent = false;
function cineOK(){
  if(unlocked) return true;
  try{ return sessionStorage.getItem('pg_cine_ok') === '1'; }catch(e){ return false; }
}
function openCine(){
  try{ sessionStorage.setItem('pg_cine_ok', '1'); }catch(e){}
  closeAdmin();
  switchTab('cine');
  /* V4.3.1: คลังหนังถูกกั้นไม่ให้โหลดขณะล็อค — เปิดโรงหนังเมื่อไหร่ค่อยโหลดและวาดผลใหม่ */
  try{ loadFilms(false).then(() => { try{ renderCine(); }catch(e){} }).catch(() => {}); }catch(e){}
  toast('เปิดโรงหนังแล้ว 🎬 (โหมดผู้ดูแล — ปิดแท็บแล้วจะล็อคใหม่)');
}
function requestCine(){
  if(cineOK()){ openCine(); return; }
  cineIntent = true;
  openAdmin();
  toast('โรงหนังเฉพาะผู้ดูแล — ใส่รหัสผู้ดูแลเพื่อปลดล็อค 🔐');
}

/* ---------- tabs ---------- */
let ADT = 'dash';
function renderTab(){
  const body = $('#ad-body'); if(!body) return;
  document.querySelectorAll('.admin-tabs button').forEach(b => b.classList.toggle('on', b.dataset.adt === ADT));
  body.innerHTML = ({dash:vDash, users:vUsers, content:vContent, system:vSystem, update:vUpdate, logs:vLogs}[ADT] || vDash)();
  body.scrollTop = 0;
}
function statBox(ic, n, l){ return `<div class="ad-stat"><i>${ic}</i><b>${n}</b><span>${l}</span></div>`; }
function vDash(){
  const a = ensure(), c = a.cfg;
  const users = readUsers();
  let bytes = 0;
  try{ ['pagego_v3','pg_users_v1','pg_admin_v1','pg_feed_v3','pg_art_v1','ph_campaigns_v1','ph_coupons_v1'].forEach(k => bytes += ((localStorage.getItem(k) || '').length * 2)); }catch(e){}
  return `
  <div class="ad-grp">ภาพรวมระบบ — ข้อมูลทั้งหมดอยู่บนเครื่องนี้</div>
  <div class="ad-stats">
    ${statBox('👥', users.length, 'บัญชีผู้ใช้')}
    ${statBox('🎬', a.customItems.length, 'เนื้อหาที่แอดมินเพิ่ม')}
    ${statBox('📰', (typeof POOL !== 'undefined' ? POOL.length : 0), 'รายการในฟีด')}
    ${statBox('📢', c.announcement ? 'เปิด' : 'ปิด', 'ประกาศ')}
    ${statBox('🚧', c.maintenance ? 'เปิด' : 'ปิด', 'โหมดบำรุงรักษา')}
    ${statBox('🚩', Object.keys(c.flags).filter(k => c.flags[k]).length + '/' + FLAGS.length, 'ธงฟีเจอร์เปิด')}
    ${statBox('💾', (bytes/1024).toFixed(0) + ' KB', 'พื้นที่จัดเก็บ')}
    ${statBox('🛡️', 'V' + APPVER, 'เวอร์ชันปัจจุบัน')}
  </div>
  <div class="ad-grp">การควบคุมด่วน</div>
  <div class="ad-list">
    <button class="ad-btn" data-act="ad-tab" data-adt="users">👥 จัดการสมาชิกทั้งหมด</button>
    <button class="ad-btn" data-act="ad-tab" data-adt="content">🎬 เพิ่มหนัง/บทความเข้าระบบ</button>
    <button class="ad-btn" data-act="ad-tab" data-adt="system">📢 ออกประกาศ / ตั้งค่าระบบ</button>
    <button class="ad-btn" data-act="ad-tab" data-adt="update">🚀 ตรวจสอบอัปเดต / สำรองข้อมูล</button>
    <button class="ad-btn" data-act="dash-cine">🎬 เปิดโรงหนัง (โหมดผู้ดูแล — ทางเข้าเดียวของระบบหนัง)</button>
  </div>
  <div class="ad-hint">ทุกการเปลี่ยนแปลงมีผลทันทีกับแอปบนเครื่องนี้ และบันทึกลง “📜 บันทึก” เสมอ</div>`;
}
function vUsers(){
  const users = readUsers();
  let h = `<div class="ad-grp">สมาชิกทั้งหมด (${users.length}) — เก็บในเครื่องนี้เท่านั้น</div>`;
  if(!users.length) h += `<div class="ad-hint">ยังไม่มีสมาชิก — ผู้ใช้สมัครได้ที่แท็บ “ฉัน”</div>`;
  else{
    h += `<div class="ad-list">` + users.map(u => `
      <div class="ad-row">
        <span class="ad-av">${u.photo ? `<img src="${esc(u.photo)}" alt="">` : esc(u.avatar || '🙂')}</span>
        <div class="ad-grow"><b>${esc(u.name || '(ไม่มีชื่อ)')}${u.admin ? ' <i class="ad-badge">ADMIN</i>' : ''}</b>
          <span>${esc(u.email)} · สมัคร ${u.joined ? fmtDT(u.joined) : '-'}</span></div>
        <div class="ad-acts">
          <button class="ad-mini" data-act="ad-u-admin" data-id="${esc(u.id)}">${u.admin ? 'ถอนสิทธิ์แอดมิน' : 'ตั้งเป็นแอดมิน'}</button>
          <button class="ad-mini danger" data-act="ad-u-del" data-id="${esc(u.id)}">ลบบัญชี</button>
        </div></div>`).join('') + `</div>`;
  }
  h += `<div class="ad-hint">บทบาทแอดมินของสมาชิกเป็นการกำหนดสิทธิ์ในระบบนี้ — การเข้าแดชบอร์ดยังต้องใช้รหัสผู้ดูแลเสมอ</div>`;
  return h;
}
function vContent(){
  const a = ensure(), G = GROUPS(), cs = a.customItems;
  let h = `<div class="ad-grp">เพิ่มเนื้อหาเข้าระบบ (บทความข่าว หรือ หนัง/การ์ตูน/ซีรีส์)</div>
  <div class="ad-form">
    <label>ประเภท<select id="ad-ci-type">
      <option value="article">📰 บทความ/ข่าว (อ่านในแอป)</option>
      <option value="movie">🎬 หนัง</option><option value="cartoon">🐭 การ์ตูน</option><option value="series">📺 ซีรีส์</option>
    </select></label>
    <label>ชื่อเรื่อง<input id="ad-ci-title" placeholder="เช่น วิเคราะห์ตลาดหุ้นไทยต้นปี 2569"></label>
    <label id="ad-ci-cat-l">หมวด<select id="ad-ci-cat">${Object.keys(G).map(k => `<option value="${k}">${G[k].icon} ${G[k].name}</option>`).join('')}</select></label>
    <label>เนื้อหา / เรื่องย่อ<textarea id="ad-ci-body" rows="4" placeholder="พิมพ์เนื้อหาได้เลย รองรับ &lt;p&gt; &lt;h3&gt; &lt;ul&gt; — ถ้าเป็นหนังใช้ช่องนี้เป็นเรื่องย่อ"></textarea></label>
    <label>แหล่งที่มา (source)<input id="ad-ci-site" placeholder="เช่น Thairath / ทีมงาน PageGo"></label>
    <label>ลิงก์ต้นฉบับ (แสดงเท่านั้น)<input id="ad-ci-url" placeholder="https://…"></label>
    <label>รูปปก (URL)<input id="ad-ci-img" placeholder="https://…jpg (ไม่ใส่ก็ได้)"></label>
    <label id="ad-ci-video-l" style="display:none">ลิงก์วิดีโอหลัก (mp4/webm)<input id="ad-ci-video" placeholder="https://…mp4 — ใช้แหล่งสาธารณสมบัติ/ของคุณเองเท่านั้น"></label>
    <label id="ad-ci-eps-l" style="display:none">ตอนทั้งหมด (บรรทัดละ 1 ตอน: ชื่อตอน|ลิงก์วิดีโอ)<textarea id="ad-ci-eps" rows="3" placeholder="ตอนที่ 1|https://…mp4&#10;ตอนที่ 2|https://…mp4"></textarea></label>
    <div class="ad-form-btns"><button class="ad-btn prime" data-act="ad-ci-add">＋ เพิ่มเข้าระบบทันที</button></div>
  </div>
  <div class="ad-grp">เนื้อหาที่แอดมินเพิ่มแล้ว (${cs.length})</div>`;
  if(!cs.length) h += `<div class="ad-hint">ยังไม่มี — เนื้อหาที่เพิ่มจะโผล่ในฟีด/โรงหนังทันที พร้อมป้าย “เพิ่มโดยผู้ดูแลระบบ”</div>`;
  else h += `<div class="ad-list">` + cs.map((it, n) => `
    <div class="ad-row"><span class="ad-av">${it.movie ? '🎬' : '📰'}</span>
      <div class="ad-grow"><b>${esc(it.title)}</b><span>${catName(it.cat)} · ${it.movie ? ((it.episodes || []).length ? (it.episodes.length + ' ตอน') : 'ตัวอย่างเดียว') : 'บทความ'} · ${esc(it.site || 'ไม่ระบุแหล่ง')}</span></div>
      <div class="ad-acts"><button class="ad-mini danger" data-act="ad-ci-del" data-n="${n}">ลบ</button></div></div>`).join('') + `</div>`;
  h += `<div class="ad-hint">⚠️ ระบบรับเฉพาะลิงก์วิดีโอที่ถูกกฎหมาย (สาธารณสมบัติ/CC/ผลงานของคุณเอง) — แอปไม่สตรีมเนื้อหาละเมิดลิขสิทธิ์</div>`;
  return h;
}
function vSystem(){
  const a = ensure(), c = a.cfg, G = GROUPS();
  const ann = c.announcement || {};
  return `
  <div class="ad-grp">📢 ประกาศถึงผู้ใช้ทุกคน (โชว์บนหน้าแรก)</div>
  <div class="ad-form">
    <label>หัวข้อประกาศ<input id="ad-ann-t" value="${esc(ann.title || '')}" placeholder="เช่น อัปเดตใหม่: โรงหนัง 8 หมวด"></label>
    <label>รายละเอียด<input id="ad-ann-b" value="${esc(ann.body || '')}" placeholder="อธิบายสั้น ๆ (ไม่ใส่ก็ได้)"></label>
    <div class="ad-form-btns"><button class="ad-btn prime" data-act="ad-ann-save">ออกประกาศ</button><button class="ad-btn" data-act="ad-ann-clear">ยกเลิกประกาศ</button></div>
  </div>
  <div class="ad-grp">🚧 โหมดบำรุงรักษา</div>
  <div class="ad-list"><div class="ad-row"><div class="ad-grow"><b>ปิดแอปชั่วคราวสำหรับผู้ใช้ทั่วไป</b><span>ผู้ใช้จะเห็นหน้าบำรุงรักษา — เฉพาะแอดมินเข้าแดชบอร์ดได้</span></div>
    <button class="ad-mini ${c.maintenance ? '' : 'danger'}" data-act="ad-maint">${c.maintenance ? 'ปิดโหมดบำรุงรักษา' : 'เปิดโหมดบำรุงรักษา'}</button></div></div>
  <div class="ad-grp">🗂️ หมวดหมู่ที่แสดงในแอป (แตะเพื่อซ่อน/แสดง)</div>
  <div class="ad-cats">${Object.keys(G).map(k => `<button class="ad-chip ${(c.disabledCats || []).indexOf(k) < 0 ? 'on' : ''}" data-act="ad-cat" data-k="${k}">${G[k].icon} ${G[k].name}</button>`).join('')}</div>
  <div class="ad-hint">หมวดที่ปิดจะถูกซ่อนจากแถบหมวดหน้าแรกและโรงหนัง (ค้นหายังเจอเนื้อหาเดิมได้)</div>
  <div class="ad-grp">🔐 รหัสผู้ดูแลระบบ</div>
  <div class="ad-form">
    <label>รหัสใหม่ (อย่างน้อย 6 ตัว)<input id="ad-np" type="password" placeholder="ตั้งรหัสผู้ดูแลใหม่"></label>
    <div class="ad-form-btns"><button class="ad-btn prime" data-act="ad-pass">เปลี่ยนรหัส</button><button class="ad-btn" data-act="ad-lock">🔒 ล็อกแดชบอร์ด</button></div>
  </div>`;
}
function vUpdate(){
  const fl = ensure().cfg.flags;
  return `
  <div class="ad-grp">🚀 ศูนย์อัปเดต — กลไกสำหรับการพัฒนาต่อในอนาคต</div>
  <div class="ad-list"><div class="ad-row"><div class="ad-grow"><b>เวอร์ชันที่กำลังใช้: V${APPVER}</b><span>ตรวจจากไฟล์ version.json บนเซิร์ฟเวอร์เดียวกับแอป — เมื่ออัปโค้ดใหม่ขึ้น GitHub ผู้ใช้จะกดอัปเดตได้ที่นี่</span></div>
    <button class="ad-btn prime" data-act="ad-check">ตรวจสอบอัปเดต</button></div></div>
  <div id="ad-upd-out"></div>
  <div class="ad-grp">🏷️ ธงฟีเจอร์ (Feature flags) — วางรากฐานการพัฒนาต่อ</div>
  <div class="ad-list">${FLAGS.map(f => `
    <div class="ad-row"><div class="ad-grow"><b>${esc(f.n)}</b><span>${esc(f.d)}</span></div>
    <button class="ad-mini ${f.real ? 'prime' : ''}" data-act="ad-flag" data-k="${f.k}">${fl[f.k] ? 'เปิดอยู่ ✓' : 'ปิด'}</button></div>`).join('')}</div>
  <div class="ad-hint">ธงที่ยัง “รอเปิด” จะถูกใช้ทันทีเมื่อโค้ดฟีเจอร์มาถึงในอัปเดตถัดไป — ค่าถูกเก็บในระบบแล้ว</div>
  <div class="ad-grp">🕰️ ประวัติการเปลี่ยนแปลง (Changelog)</div>
  <div class="ad-list">${CHANGELOG.map(c => `<div class="ad-row"><span class="ad-av">v</span><div class="ad-grow"><b>V${esc(c.v)}</b><span>${esc(c.d)}</span></div></div>`).join('')}</div>
  <div class="ad-grp">💾 สำรอง / กู้คืน / รีเซ็ต</div>
  <div class="ad-list">
    <button class="ad-btn" data-act="ad-export">⬇️ ส่งออกข้อมูลทั้งระบบ (ไฟล์ .json)</button>
    <button class="ad-btn" data-act="ad-import">⬆️ กู้คืนจากไฟล์สำรอง</button>
    <input type="file" id="ad-impfile" accept="application/json,.json" hidden>
    <button class="ad-btn danger" data-act="ad-reset">⚠️ รีเซ็ตระบบทั้งหมด (ล้างทุกอย่าง)</button>
  </div>
  <div class="ad-hint">สำรองได้ทั้ง: บัญชีสมาชิก · ประวัติ/รายการโปรด · ค่าตั้งค่าแอดมิน · เนื้อหาที่เพิ่ม · ประกาศ · ธงฟีเจอร์</div>`;
}
function vLogs(){
  const a = ensure();
  let h = `<div class="ad-grp">📜 บันทึกการทำงานของผู้ดูแล (${a.logs.length})</div>`;
  h += a.logs.length
    ? `<div class="ad-list">` + a.logs.map(l => `<div class="ad-row"><span class="ad-av">•</span><div class="ad-grow"><b>${esc(l.act)}</b><span>${fmtDT(l.t)}</span></div></div>`).join('') + `</div>`
    : `<div class="ad-hint">ยังไม่มีบันทึก</div>`;
  h += `<div class="ad-form-btns" style="margin-top:10px"><button class="ad-btn danger" data-act="ad-logs-clear">ล้างบันทึกทั้งหมด</button></div>`;
  return h;
}

/* ---------- actions ---------- */
function refreshApp(){
  try{
    renderChips();
    if(TAB === 'home') renderHome();
    if(TAB === 'cine') renderCine();
  }catch(e){}
  applyEffects();
}
function addItem(){
  const type = $('#ad-ci-type').value, title = ($('#ad-ci-title').value || '').trim();
  const body = ($('#ad-ci-body').value || '').trim();
  const site = ($('#ad-ci-site').value || '').trim();
  const url = ($('#ad-ci-url').value || '').trim();
  const img = ($('#ad-ci-img').value || '').trim();
  const video = ($('#ad-ci-video').value || '').trim();
  const epsRaw = ($('#ad-ci-eps').value || '').trim();
  if(title.length < 3){ toast('ชื่อเรื่องต้องมีอย่างน้อย 3 ตัวอักษร'); return; }
  const movie = type !== 'article';
  let cat = $('#ad-ci-cat').value;
  if(movie && ['mv-film','mv-cartoon','mv-series'].indexOf(cat) < 0){
    cat = type === 'cartoon' ? 'mv-cartoon' : (type === 'series' ? 'mv-series' : 'mv-film');
  }
  const episodes = movie ? epsRaw.split('\n').map(l => { const p = l.split('|'); return p.length >= 2 && p[1].trim() ? {name: p[0].trim(), url: p[1].trim()} : null; }).filter(Boolean) : [];
  if(movie && !video && !episodes.length){ toast('หนัง/การ์ตูน/ซีรีส์ต้องมีลิงก์วิดีโออย่างน้อย 1 รายการ'); return; }
  if(!movie && !body){ toast('บทความต้องมีเนื้อหา'); return; }
  const a = ensure();
  const it = {
    id: 'ad' + Date.now().toString(36),
    title, cat, src: 'custom', movie,
    msub: cat === 'mv-cartoon' ? 'cartoon' : (cat === 'mv-series' ? 'series' : 'movie'),
    desc: movie ? body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420) : '',
    fullHtml: movie ? '' : body,
    author: site || 'ผู้ดูแลระบบ',
    site: site || 'PageGo Admin',
    url, img, file: video,
    episodes,
    year: new Date().getFullYear() - 543,
    tags: [], reactions: 0, comments: 0,
    mins: movie ? 0 : Math.max(1, Math.round(body.replace(/<[^>]*>/g, ' ').split(/\s+/).length / 200)),
    ts: Date.now(), external: false, score: 0
  };
  a.customItems.unshift(it);
  a.customItems = a.customItems.slice(0, 60);
  write(a);
  log('เพิ่มเนื้อหา: ' + title);
  try{ mergeCustom(); }catch(e){}
  refreshApp();
  renderTab();
  toast('เพิ่ม “' + title + '” เข้าระบบแล้ว ✅');
}
function cmpVer(a, b){
  const p = s => String(s).split('.').map(x => parseInt(x, 10) || 0);
  const A = p(a), B = p(b);
  for(let i = 0; i < 3; i++){ if((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0) ? 1 : -1; }
  return 0;
}
function checkUpdate(){
  const out = $('#ad-upd-out'); if(!out) return;
  out.innerHTML = `<div class="ad-hint">⏳ กำลังตรวจสอบ…</div>`;
  fetch('./version.json?_=' + Date.now(), {cache: 'no-store'}).then(r => {
    if(!r.ok) throw new Error('http ' + r.status);
    return r.json();
  }).then(v => {
    const rv = String(v.version || '').trim();
    const newer = cmpVer(rv, APPVER) > 0;
    out.innerHTML = newer
      ? `<div class="ad-upd new"><b>🎉 มีเวอร์ชันใหม่: V${esc(rv)}</b><span>${esc((v.notes || []).join(' · '))}</span><button class="ad-btn prime" data-act="ad-do-update">อัปเดตแอปตอนนี้</button></div>`
      : `<div class="ad-hint">✅ ใช้เวอร์ชันล่าสุดแล้ว (V${esc(rv || APPVER)}) — เมื่อพัฒนาเวอร์ชันใหม่เสร็จ แค่อัปไฟล์ + แก้ version.json บน GitHub แล้วกด “ตรวจสอบอัปเดต” ที่นี่</div>`;
  }).catch(() => {
    out.innerHTML = `<div class="ad-hint">ตรวจสอบไม่สำเร็จ — เปิดแบบออฟไลน์อยู่ หรือเซิร์ฟเวอร์ยังไม่มี version.json (อัปโหลดพร้อมไฟล์แอปได้เลย)</div>`;
  });
}
function doUpdate(){
  try{ if(navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage('pg-refresh'); }catch(e){}
  toast('กำลังอัปเดต… แอปจะรีโหลดอัตโนมัติ');
  setTimeout(() => location.reload(), 900);
}
function exportData(){
  const dump = {app: 'PageGo', ver: APPVER, at: Date.now(), data: {}};
  ['pagego_v3','pg_users_v1','pg_admin_v1'].forEach(k => { try{ dump.data[k] = JSON.parse(localStorage.getItem(k) || 'null'); }catch(e){} });
  const blob = new Blob([JSON.stringify(dump, null, 1)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pagego-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  log('ส่งออกข้อมูลสำรองทั้งระบบ');
  toast('ส่งออกไฟล์สำรองแล้ว ⬇️');
}
function importData(file){
  const r = new FileReader();
  r.onload = () => {
    try{
      const d = JSON.parse(String(r.result));
      const dd = d.data || d;
      if(!dd.pagego_v3 && !dd.pg_users_v1 && !dd.pg_admin_v1) throw new Error('no keys');
      if(!confirm('กู้คืนข้อมูลนี้จะแทนที่ข้อมูลปัจจุบันทั้งหมด — ดำเนินการต่อ?')) return;
      Object.keys(dd).forEach(k => { try{ localStorage.setItem(k, JSON.stringify(dd[k])); }catch(e){} });
      log('กู้คืนข้อมูลจากไฟล์สำรอง');
      toast('กู้คืนสำเร็จ — กำลังโหลดใหม่');
      setTimeout(() => location.reload(), 800);
    }catch(e){ toast('ไฟล์สำรองไม่ถูกต้อง'); }
  };
  r.readAsText(file);
}
function resetAll(){
  if(!confirm('ยืนยันรีเซ็ต? จะล้างสมาชิก ประวัติ รายการโปรด การตั้งค่า และแดชบอร์ดทั้งหมดบนเครื่องนี้')) return;
  if(!confirm('ครั้งสุดท้าย — ล้างทุกอย่างจริง ๆ ใช่ไหม?')) return;
  const kill = [];
  for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && (k.indexOf('pg_') === 0 || k === 'pagego_v3')) kill.push(k); }
  kill.forEach(k => localStorage.removeItem(k));
  toast('รีเซ็ตระบบแล้ว — กำลังโหลดใหม่');
  setTimeout(() => location.reload(), 700);
}

/* ---------- event wiring ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if(!el) return;
  const act = el.dataset.act;
  if(act === 'admin-open'){ e.preventDefault(); e.stopPropagation(); openAdmin(); return; }
  if(act === 'admin-close'){ closeAdmin(); return; }
  if(act === 'admin-ban-x'){ const a = ensure(); a.cfg.announcement = null; write(a); log('ผู้ใช้ปิดประกาศ'); applyEffects(); return; }
  if(act === 'cine-open'){ e.preventDefault(); e.stopPropagation(); requestCine(); return; } /* หน้าฉัน: โรงหนัง (ล็อค) */
  if(act === 'go-hub'){ e.preventDefault(); e.stopPropagation(); switchTab('hub'); return; } /* การ์ดโปรโมทบนหน้าแรก */
  const adm = $('#admin');
  if(!adm || !adm.classList.contains('show')) return;
  switch(act){
    case 'ad-tab': ADT = el.dataset.adt || 'dash'; renderTab(); break;
    case 'admin-go': tryLogin(); break;
    case 'dash-cine': log('เปิดโรงหนังจากแดชบอร์ดผู้ดูแล'); openCine(); break;
    case 'ad-lock': lockAdmin(); break;
    case 'ad-u-admin': {
      const users = readUsers(); const u = users.find(x => x.id === el.dataset.id);
      if(u){ u.admin = !u.admin; writeUsers(users); log((u.admin ? 'ตั้ง' : 'ถอน') + 'สิทธิ์แอดมิน: ' + (u.email || u.id)); renderTab(); toast(u.admin ? 'ตั้งเป็นแอดมินแล้ว' : 'ถอนสิทธิ์แอดมินแล้ว'); }
      break;
    }
    case 'ad-u-del': {
      if(!confirm('ลบบัญชีนี้ออกจากเครื่องถาวร?')) break;
      const users = readUsers(); const i = users.findIndex(x => x.id === el.dataset.id);
      if(i >= 0){ log('ลบบัญชี: ' + (users[i].email || users[i].id)); users.splice(i, 1); writeUsers(users); renderTab(); toast('ลบบัญชีแล้ว'); }
      break;
    }
    case 'ad-ci-add': addItem(); break;
    case 'ad-ci-del': {
      const n = +el.dataset.n; const a = ensure();
      if(a.customItems[n]){
        log('ลบเนื้อหา: ' + a.customItems[n].title);
        const id = a.customItems[n].id;
        a.customItems.splice(n, 1); write(a);
        try{ POOL = POOL.filter(i => i.id !== id); }catch(e2){}
        refreshApp(); renderTab(); toast('ลบเนื้อหาแล้ว');
      }
      break;
    }
    case 'ad-ann-save': {
      const t = ($('#ad-ann-t').value || '').trim();
      if(!t){ toast('ใส่หัวข้อประกาศก่อน'); break; }
      const a = ensure(); a.cfg.announcement = {title: t, body: ($('#ad-ann-b').value || '').trim(), ts: Date.now()};
      write(a); log('ออกประกาศ: ' + t); applyEffects(); renderTab(); toast('ประกาศแสดงบนหน้าแรกแล้ว 📢');
      break;
    }
    case 'ad-ann-clear': { const a = ensure(); a.cfg.announcement = null; write(a); log('ยกเลิกประกาศ'); applyEffects(); renderTab(); toast('ยกเลิกประกาศแล้ว'); break; }
    case 'ad-maint': {
      const a = ensure(); a.cfg.maintenance = !a.cfg.maintenance; write(a);
      log(a.cfg.maintenance ? 'เปิดโหมดบำรุงรักษา' : 'ปิดโหมดบำรุงรักษา');
      applyEffects(); renderTab();
      toast(a.cfg.maintenance ? 'เปิดโหมดบำรุงรักษาแล้ว 🚧' : 'ปิดโหมดบำรุงรักษาแล้ว');
      break;
    }
    case 'ad-cat': {
      const k = el.dataset.k, a = ensure(), d = a.cfg.disabledCats;
      const i = d.indexOf(k);
      if(i >= 0) d.splice(i, 1); else d.push(k);
      write(a); log((i >= 0 ? 'แสดง' : 'ซ่อน') + 'หมวด: ' + catName(k));
      refreshApp(); renderTab();
      break;
    }
    case 'ad-pass': {
      const np = ($('#ad-np').value || '');
      if(np.length < 6){ toast('รหัสใหม่ต้องมีอย่างน้อย 6 ตัวอักษร'); break; }
      hashPass(np).then(h => { const a = ensure(); a.passHash = h; write(a); log('เปลี่ยนรหัสผู้ดูแล'); renderTab(); toast('เปลี่ยนรหัสผู้ดูแลแล้ว 🔐'); });
      break;
    }
    case 'ad-flag': {
      const k = el.dataset.k, a = ensure();
      a.cfg.flags[k] = !a.cfg.flags[k]; write(a);
      log('ธงฟีเจอร์ ' + k + ': ' + (a.cfg.flags[k] ? 'เปิด' : 'ปิด'));
      applyEffects(); renderTab();
      toast('บันทึกธงฟีเจอร์แล้ว 🚩');
      break;
    }
    case 'ad-check': checkUpdate(); break;
    case 'ad-do-update': doUpdate(); break;
    case 'ad-export': exportData(); break;
    case 'ad-import': { const f = $('#ad-impfile'); if(f) f.click(); break; }
    case 'ad-reset': resetAll(); break;
    case 'ad-logs-clear': { const a = ensure(); a.logs = []; write(a); renderTab(); toast('ล้างบันทึกแล้ว'); break; }
  }
});
document.addEventListener('click', e => { /* สลับตอนในซีรีส์/การ์ตูนที่แอดมินเพิ่ม */
  const b = e.target.closest('.ep-btn[data-vsrc]');
  if(!b) return;
  const v = document.querySelector('#d-article video.pgplayer');
  if(v){ v.src = b.dataset.vsrc; const p = v.play(); if(p && p.catch) p.catch(() => {}); toast('เล่น: ' + b.textContent.trim()); }
});
document.addEventListener('change', e => {
  if(e.target && e.target.id === 'ad-impfile' && e.target.files && e.target.files[0]) importData(e.target.files[0]);
  if(e.target && e.target.id === 'ad-ci-type'){
    const mv = e.target.value !== 'article';
    const cl = $('#ad-ci-cat-l'), vl = $('#ad-ci-video-l'), el2 = $('#ad-ci-eps-l');
    if(cl) cl.style.display = mv ? 'none' : '';
    if(vl) vl.style.display = mv ? '' : 'none';
    if(el2) el2.style.display = (e.target.value === 'series') ? '' : 'none';
  }
});
document.addEventListener('keydown', e => {
  const adm = $('#admin');
  if(e.key === 'Escape' && adm && adm.classList.contains('show')){ closeAdmin(); return; }
  if(e.key === 'Enter' && e.target && e.target.id === 'ad-pass'){ e.preventDefault(); tryLogin(); }
});
window.addEventListener('hashchange', () => { if(location.hash === '#admin') openAdmin(); });

/* ---------- V4.2.0 app-integration patches ----------
   ทั้งหมดทำที่นี่โดยไม่แก้ app.js เดิม: ครอบ renderChips / renderCine / renderMe /
   applyPool / mergeMovies / mergeThai และเพิ่มช่องทางเนื้อหาของแอดมิน (custom items) */
function customBodyHTML(i){
  const play = src => `<video class="pgplayer" controls playsinline preload="metadata" poster="${esc(i.img || '')}" src="${esc(src)}"></video>`;
  let h = `<div class="art-src">🛡️ เนื้อหาที่เพิ่มโดยผู้ดูแลระบบ · ${esc(i.site || 'PageGo Admin')}</div>`;
  if(i.movie){
    const eps = (Array.isArray(i.episodes) ? i.episodes : []).filter(e => e && e.url);
    if(eps.length > 1){
      h += play(eps[0].url) + `<div class="grp" style="margin-top:16px">📺 ตอนทั้งหมด ${eps.length} ตอน</div><div class="ep-list">` +
        eps.map((e, n) => `<button type="button" class="ep-btn" data-vsrc="${esc(e.url)}">ตอนที่ ${n + 1}${e.name ? ': ' + esc(e.name) : ''}</button>`).join('') + '</div>';
    }else if(eps.length === 1) h += play(eps[0].url);
    else if(i.file) h += play(i.file);
    else h += '<div class="d-note">ยังไม่ได้ใส่ลิงก์วิดีโอสำหรับเรื่องนี้</div>';
  }else{
    h += (i.fullHtml ? sanitizeArticleHTML(i.fullHtml, i.url || '') : (i.desc ? `<p class="d-p">${esc(i.desc)}</p>` : '<div class="d-note">ยังไม่มีเนื้อหา</div>')) +
      (i.url ? `<a class="d-open" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">เปิดแหล่งที่มา (${esc(i.site || 'ต้นฉบับ')}) ↗</a>` : '');
  }
  return h;
}
function mergeCustom(){
  const cs = ensure().customItems; if(!cs.length) return false;
  const have = new Set(POOL.map(i => i.id));
  let added = 0;
  cs.forEach(i => { if(i && i.id && !have.has(i.id)){ POOL.unshift(registerItem(i)); added++; } });
  return added > 0;
}
/* V4.3.1: แถว “โรงหนัง” แสดงเฉพาะหลังปลดล็อค — ผู้ใช้ทั่วไปมองไม่เห็นโรงหนังเลยสักจุด */
function adminRowsHTML(){
  let h = '<div class="grp">ผู้ดูแลระบบ (V4.3.1)</div>' +
    '<div class="set">' +
    '<div class="row" data-act="admin-open"><span class="em">🛡️</span>' +
    '<div class="grow">แดชบอร์ดผู้ดูแลระบบ (Admin)<div class="sub">ควบคุมผู้ใช้ เนื้อหา หมวดหมู่ ประกาศ ธงฟีเจอร์ อัปเดต และสำรองข้อมูลทั้งระบบ</div></div>' +
    '<span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>';
  if(cineOK()){
    h += '<div class="row" data-act="cine-open"><span class="em">🎬</span>' +
      '<div class="grow">โรงหนัง (โหมดผู้ดูแล)<div class="sub">ปลดล็อคแล้ว — แตะเพื่อเข้าหน้าโรงหนัง (ปิดแท็บ/เบราว์เซอร์แล้วจะล็อคใหม่)</div></div>' +
      '<span class="chev"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>';
  }
  return h + '</div>';
}
(function patchApp(){
  try{
    /* ฟีด: ห้ามเนื้อหาของแอดมินหายเมื่อโหลด/รีเฟรชทุกแหล่ง */
    const _applyPool = applyPool;
    applyPool = function(items, rerender){ _applyPool(items, rerender); mergeCustom(); };
    const _mergeMovies = mergeMovies;
    mergeMovies = function(items){ _mergeMovies(items); mergeCustom(); };
    const _mergeThai = mergeThai;
    mergeThai = function(items){ _mergeThai(items); mergeCustom(); };
    /* หน้าอ่าน/โรงหนัง: เนื้อหาของแอดมินเล่น-อ่านจากข้อมูลในเครื่องทั้งหมด */
    const _fetchArticleBody = fetchArticleBody;
    fetchArticleBody = function(i){ return (i && i.src === 'custom') ? Promise.resolve(customBodyHTML(i)) : _fetchArticleBody(i); };
    /* V4.3.1: คลังหนังเป็นของผู้ดูแลเท่านั้น — ผู้ใช้ทั่วไปไม่โหลดหนังเลย (บูตเร็วขึ้น ประหยัดเน็ต) */
    const _loadFilms = loadFilms;
    loadFilms = function(force){
      if(!cineOK()) return Promise.resolve([]);
      return _loadFilms(force);
    };
    /* ชิปหมวดหน้าแรก: ซ่อนหมวดที่แอดมินปิด */
    const _renderChips = renderChips;
    renderChips = function(){
      _renderChips();
      const off = ensure().cfg.disabledCats || [];
      off.forEach(k => { const el = document.querySelector('#chips .chip[data-cat="' + k + '"]'); if(el) el.remove(); });
    };
    /* โรงหนัง: ซ่อนชิปหมวดที่ปิด */
    const _renderCine = renderCine;
    renderCine = function(){
      _renderCine();
      const off = ensure().cfg.disabledCats || [];
      off.forEach(k => { const el = document.querySelector('#cine-chips .chip[data-cat="' + k + '"]'); if(el) el.remove(); });
    };
    /* V4.3.0: ล็อคโรงหนัง — ไม่ว่าใครเรียก switchTab('cine') ผู้ใช้ทั่วไปจะโดนพาไปหน้าปลดล็อคเสมอ */
    const _switchTab = switchTab;
    switchTab = function(tab){
      if(tab === 'cine' && !cineOK()){ requestCine(); return; }
      _switchTab(tab);
    };
    /* หน้า “ฉัน”: แทรกทางเข้าแดชบอร์ด + อัปเดตเลขเวอร์ชันท้ายหน้า */
    const _renderMe = renderMe;
    renderMe = function(){
      _renderMe();
      const body = $('#me-body'); if(!body) return;
      /* V4.3.1: สร้าง/รีเฟรชกล่องแถวผู้ดูแลทุกครั้ง — แถวโรงหนังโผล่เฉพาะเมื่อ cineOK() เท่านั้น */
      let box = body.querySelector('#ad-me-rows');
      if(!box){
        box = document.createElement('div'); box.id = 'ad-me-rows';
        const anchor = Array.from(body.querySelectorAll('.grp')).find(g => g.textContent.indexOf('แอปและแหล่งเนื้อหา') >= 0);
        if(anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
        else body.appendChild(box);
      }
      box.innerHTML = adminRowsHTML();
      const foot = Array.from(body.querySelectorAll('div')).find(d => !d.children.length && /PageGo V\d/.test(d.textContent));
      if(foot) foot.textContent = 'PageGo V' + APPVER;
    };
    /* เผื่อกรณีฟีดจากแคชโหลดก่อน patch: ยัดเนื้อหาของแอดมินซ้ำอีกครั้งหลังบูต */
    setTimeout(() => { try{ if(mergeCustom() && TAB === 'home') renderHome(); }catch(e){} }, 2200);
    setInterval(() => { try{ mergeCustom(); }catch(e){} }, 8000);
  }catch(e){ console.warn('PageGo admin patch failed', e); }
})();

/* ---------- V4.3.0 polish: บันทึกข้อผิดพลาดรันไทม์ลงบันทึกผู้ดูแล (จำกัดไม่ให้ล้น) ---------- */
let _errN = 0;
window.addEventListener('unhandledrejection', ev => { if(_errN++ > 30) return; try{ log('Promise error: ' + String((ev.reason && ev.reason.message) || ev.reason || '').slice(0, 80)); }catch(e){} });
window.addEventListener('error', ev => { if(_errN++ > 30) return; try{ if(ev.message) log('JS error: ' + String(ev.message).slice(0, 80)); }catch(e){} });

/* ---------- boot ---------- */
applyEffects();
if(location.hash === '#admin') setTimeout(openAdmin, 500);
/* debug/test handle (ใช้ในคอนโซลได้: PGADMIN.open() / PGADMIN.tab('users')) */
window.PGADMIN = {version: APPVER, open: openAdmin, close: closeAdmin, ensure, log, tab: t => { ADT = t; renderTab(); }, cine: requestCine, cineOK};
})();
