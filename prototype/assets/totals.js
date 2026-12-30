let totalsTimer = null, totalsController = null;
function stopTotals() {
  clearInterval(totalsTimer); totalsTimer = null;
  totalsController?.abort(); totalsController = null;
}
const obsTypes = new Map([
  ['total','ยอดรวมทุกหมวด'],
  ['donate','ยอดผ้าป่าเพื่อการศึกษา'],
  ['shirts','ยอดเสื้อที่ระลึก'],
  ['tables','ยอดโต๊ะจีน'],
  ['fund','ยอดกองทุนช่างกลโรงงาน']
]);
function totals() {
  const categories = [['donate','01','ทอดผ้าป่าเพื่อการศึกษา','♡'],['fund','02','กองทุนช่างกลโรงงาน','⚙'],['tables','03','จองโต๊ะจีน','◉'],['shirts','04','เสื้อที่ระลึก','✦']];
  app.innerHTML = `<section class="totals-board" id="totals-board" aria-label="ยอดร่วมงานอย่างไม่เป็นทางการ">
    <div class="totals-toolbar"><a href="#home">← หน้าหลัก</a><button type="button" id="obs-select">เลือกยอด OBS</button><button class="totals-screen" type="button">⛶ เต็มหน้าจอ</button></div>
    <div class="totals-title"><img class="totals-event-logo" src="assets/totals/event-logo-cutout-v1.webp" alt="คืนสู่เหย้าศิษย์เก่า การอาชีพพนมไพร ครั้งที่ 2" width="480" height="270"><h1>ขอบคุณทุกน้ำใจ ที่ร่วมสร้างอนาคตให้น้อง ๆ</h1><p>คืนสู่เหย้า การอาชีพพนมไพร ครั้งที่ 2</p></div>
    <div class="totals-grand"><span>ยอดรวม</span><strong id="totals-grand-value">—</strong><span class="totals-unit">บาท</span><p class="totals-confirmed">ยืนยันแล้ว <b id="totals-confirmed-value">—</b> บาท</p></div>
    <div class="totals-categories">${categories.map(([key,n,title,icon])=>`<article class="totals-category totals-${key}"><div class="totals-category-top"><span>${n}</span><span aria-hidden="true">${icon}</span></div><h2>${title}</h2><div><strong id="totals-${key}-value">—</strong><small>บาท</small></div></article>`).join('')}</div>
    <div class="totals-foot"><span>ยอดแจ้งเงินโอนและเงินสด · ไม่รวมรายการยกเลิก / ไม่ผ่าน</span><button type="button" class="totals-refresh">↻ อัปเดตยอด</button><div class="totals-timestamp"><span id="totals-update">กำลังโหลดวันและเวลาของยอด…</span><small id="totals-connection" role="status">อัปเดตอัตโนมัติทุก 5 วินาที</small></div></div>
  </section>`;
  const board = document.getElementById('totals-board');
  const picker = document.createElement('dialog');
  picker.style.cssText='margin:auto;width:min(92vw,400px);padding:22px;border:1px solid #dfb561;border-radius:20px;background:#fffaf0;color:#641015;text-align:left;font:16px Prompt,sans-serif';
  picker.innerHTML = `<form method="dialog" style="display:grid;gap:16px">
    <div style="display:flex;justify-content:space-between"><strong>เลือกยอดสำหรับ OBS</strong><button aria-label="ปิด">✕</button></div>
    <select aria-label="ประเภทยอด" style="padding:10px;background:white;border:1px solid #be9344;border-radius:8px">
      ${[...obsTypes].map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}
    </select>
    <input readonly aria-label="ลิงก์ OBS" style="width:100%;font-size:14px;color:#60493b">
    <button type="button" style="background:#861b24;color:white;border-radius:10px;padding:10px">คัดลอกลิงก์ OBS</button>
    <a target="_blank" rel="noopener" style="color:#81151d;text-align:center;text-decoration:underline">เปิดป้ายในแท็บใหม่ ↗</a>
  </form>`;
  board.append(picker);
  const select = picker.querySelector('select'), link = picker.querySelector('a');
  const url = picker.querySelector('input'), copy = picker.querySelector('button[type=button]');
  function updateLink() {
    link.href = '#obs?type='+select.value;
    url.value = link.href;
    copy.textContent='คัดลอกลิงก์ OBS';
  }
  select.onchange=updateLink;
  updateLink();
  board.querySelector('#obs-select').onclick=()=>picker.showModal();
  copy.onclick=async()=>{
    try { await navigator.clipboard.writeText(url.value); copy.textContent='คัดลอกแล้ว ✓'; }
    catch { url.select(); copy.textContent='กด Ctrl+C หรือ ⌘C เพื่อคัดลอก'; }
  };
  const format = cents => (cents / 100).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
  let busy = false;
  async function refresh() {
    if (busy || !board.isConnected) return;
    busy = true; const controller = new AbortController(); totalsController = controller;
    const timeout = setTimeout(()=>controller.abort(),12000);
    try {
      const response = await fetch('/api/totals',{cache:'no-store',signal:controller.signal});
      if(!response.ok) throw new Error('unavailable');
      const data = await response.json();
      const validTotals=(total,byType)=>Number.isSafeInteger(total)&&total>=0&&categories.every(([key])=>Number.isSafeInteger(byType?.[key])&&byType[key]>=0)&&categories.reduce((sum,[key])=>sum+byType[key],0)===total;
      if(!validTotals(data.total_cents,data.by_type)||!validTotals(data.reported_total_cents,data.reported_by_type)||categories.some(([key])=>data.by_type[key]>data.reported_by_type[key]))throw new Error('invalid totals');
      const asOf = new Date(data.updated_at || Date.now());
      if(!Number.isFinite(asOf.getTime())) throw new Error('invalid timestamp');
      if(!board.isConnected) return;
      document.getElementById('totals-grand-value').textContent = format(data.reported_total_cents);
      document.getElementById('totals-confirmed-value').textContent = format(data.total_cents);
      for(const [key] of categories) document.getElementById(`totals-${key}-value`).textContent = format(data.reported_by_type[key]);
      board.classList.remove('totals-stale');
      document.getElementById('totals-update').textContent = 'ยอด ณ '+asOf.toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'long',year:'numeric'})+' เวลา '+asOf.toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' น.';
      document.getElementById('totals-connection').textContent='เวลาไทย · อัปเดตทุก 5 วินาที';
    } catch(error) {
      if(board.isConnected) {board.classList.add('totals-stale'); document.getElementById('totals-connection').textContent='เชื่อมต่อไม่สำเร็จ · กำลังแสดงยอดล่าสุดที่โหลดได้';}
    } finally { clearTimeout(timeout); busy=false; if(totalsController===controller) totalsController=null; }
  }
  const screen = board.querySelector('.totals-screen');
  screen.addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else if(board.requestFullscreen) await board.requestFullscreen();
      else {board.classList.toggle('totals-expanded'); screen.textContent=board.classList.contains('totals-expanded')?'✕ ปิดเต็มจอ':'⛶ เต็มหน้าจอ';}
    } catch(error) {board.classList.toggle('totals-expanded'); screen.textContent=board.classList.contains('totals-expanded')?'✕ ปิดเต็มจอ':'⛶ เต็มหน้าจอ';}
  });
  board.addEventListener('fullscreenchange',()=>{screen.textContent=document.fullscreenElement?'✕ ออกจากเต็มจอ':'⛶ เต็มหน้าจอ';});
  board.addEventListener('keydown',event=>{if(event.key==='Escape'){board.classList.remove('totals-expanded');screen.textContent='⛶ เต็มหน้าจอ';}});
  board.querySelector('.totals-refresh').addEventListener('click',refresh);
  refresh(); totalsTimer=setInterval(()=>{if(!document.hidden) refresh();},5000);
}

function donationOverlay(amount) {
  const type = new URLSearchParams(location.hash.split('?')[1]).get('type') || 'donate';
  if (!obsTypes.has(type)) { app.textContent='ไม่พบประเภทยอด OBS'; return; }
  const title = obsTypes.get(type);
  app.innerHTML = `<style>
    html.obs-mode, .obs-mode body {background:transparent!important;overflow:hidden}
    .obs-mode body > :not(#app), .obs-mode body::before, .obs-mode body::after {display:none!important}
    .obs-mode #app {position:fixed;inset:0;margin:0;padding:0;max-width:none;width:100%;height:100%;display:grid;place-items:center}
    #obs-banner {width:100%;height:100%;font:bold 55px Arial,sans-serif;fill:#77090a;text-anchor:middle}
  </style>
  <svg id="obs-banner" viewBox="0 0 720 405" role="img" aria-label="${title}">
    <image href="assets/totals/donation.png" width="720" height="405" preserveAspectRatio="none"/>
    ${type==='donate' ? '' : `<defs>
      <linearGradient id="obs-red" x2="0" y2="1"><stop stop-color="#ae1013"/><stop offset="1" stop-color="#530006"/></linearGradient>
      <linearGradient id="obs-gold" x2="0" y2="1"><stop stop-color="#fff8ca"/><stop offset=".65" stop-color="#ffcf54"/><stop offset="1" stop-color="#e08616"/></linearGradient>
    </defs>
    <g><rect x="56" y="103" width="608" height="77" rx="25" fill="url(#obs-red)" stroke="url(#obs-gold)" stroke-width="3"/>
      <rect x="61" y="108" width="598" height="67" rx="21" fill="none" stroke="#edb44d"/>
      <text x="360" y="158" fill="url(#obs-gold)" style="font:800 43px Prompt,sans-serif">${title}</text>
    </g>`}
    ${[263,315.5,368,443,495.5,548.5].map(x=>`<text x="${x}" y="293">-</text>`).join('')}
    <g visibility="hidden"><rect x="237" y="244" width="337" height="58" rx="8" fill="white" stroke="#77090a" stroke-width="3"/>
      <text x="405.5" y="291" style="font-size:48px"></text></g>
  </svg>`;
  const banner = document.getElementById('obs-banner');
  const digits = banner.querySelectorAll(':scope > text');
  const wide = banner.querySelector('g[visibility]');
  function show(baht) {
    const value = baht.toLocaleString('en-US');
    banner.setAttribute('aria-label', title+' '+value+' บาท');
    wide.setAttribute('visibility', baht > 999999 ? 'visible' : 'hidden');
    if (baht > 999999) {
      const label = wide.querySelector('text');
      label.style.fontSize = Math.min(48, 535/value.length)+'px';
      label.textContent = value;
    } else {
      const padded = String(baht).padStart(6);
      digits.forEach((digit,i)=>digit.textContent=padded[i]);
    }
  }
  if (amount !== null) {
    if (/^[0-9]+$/.test(amount) && Number.isSafeInteger(Number(amount))) show(Number(amount));
    return;
  }
  async function refresh() {
    if (totalsController || !banner.isConnected) return;
    const controller = totalsController = new AbortController();
    const timeout = setTimeout(()=>controller.abort(), 12000);
    try {
      const response = await fetch('/api/totals',{cache:'no-store',signal:controller.signal});
      if (!response.ok) throw new Error('Totals unavailable');
      const data = await response.json();
      const cents = type === 'total' ? data.reported_total_cents : data.reported_by_type?.[type];
      if (banner.isConnected && Number.isSafeInteger(cents) && cents >= 0) show(Math.floor(cents/100));
    } catch (error) {
      // Keep the last successful amount on air during connection failures.
      if (!controller.signal.aborted) console.warn(error);
    } finally {
      clearTimeout(timeout);
      if (totalsController === controller) totalsController = null;
    }
  }
  refresh();
  totalsTimer = setInterval(refresh, 5000);
}
