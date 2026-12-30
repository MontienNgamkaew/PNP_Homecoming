function shirtSizeClosed(size){return (settings.sold_out_sizes||[]).includes(size);}
function closedShirtSelections(){return [...new Set(lines.filter(l=>l.qty>0&&shirtSizeClosed(l.size)).map(l=>l.size))];}
function updateShirtStockControls(){
 const form=document.querySelector('#shirt-form');if(!form)return;const all=sizes.every(shirtSizeClosed),closed=closedShirtSelections(),notice=form.querySelector('#shirt-stock-notice');
 form.querySelector('[type=submit]').disabled=all||closed.length>0;const add=document.querySelector('#shirt-add-line');if(add)add.disabled=all;
 if(notice){notice.hidden=!all&&!closed.length;notice.textContent=all?'ขณะนี้เสื้อหมดทุกไซส์ ยังไม่เปิดรับจองเพิ่ม':'ไซส์ '+closed.join(', ')+' หมดแล้ว กรุณาเลือกไซส์อื่น';}
}
async function renderShirtStockAdmin(body){
 body.innerHTML='<section class="card ui-card"><h2>สถานะไซส์เสื้อ</h2><p role="status">กำลังโหลดสถานะล่าสุด…</p></section>';
 try{await loadSettings();if(!body.isConnected)return;
 body.innerHTML=`<section class="card ui-card"><h2>สถานะไซส์เสื้อ</h2><p class="muted">เลือก “หมด” เพื่อปิดรับจองไซส์นั้น ทั้งเงินโอนและเงินสด · รายการจองเดิมยังคงอยู่</p><form id="shirt-stock-form"><div class="shirt-stock-grid">${sizes.map(s=>`<label class="shirt-stock-size"><strong>${s}</strong><span><input type="checkbox" name="sold_out_sizes" value="${s}" ${shirtSizeClosed(s)?'checked':''}> หมด</span><small data-stock-state>${shirtSizeClosed(s)?'หมด / ปิดจอง':'เปิดจอง'}</small></label>`).join('')}</div><div class="shirt-stock-actions"><button type="submit" class="ui-btn ui-btn-primary">บันทึกสถานะไซส์</button><button type="button" id="shirt-stock-reload" class="ui-btn ui-btn-outline">โหลดสถานะล่าสุด</button></div><p id="shirt-stock-status" role="status"></p></form></section>`;
 const form=body.querySelector('#shirt-stock-form');let revision=settings.revision;
 form.onchange=e=>{const input=e.target;if(input.type==='checkbox')input.closest('label').querySelector('[data-stock-state]').textContent=input.checked?'หมด / ปิดจอง':'เปิดจอง';};
 body.querySelector('#shirt-stock-reload').onclick=()=>renderShirtStockAdmin(body);
 form.onsubmit=async e=>{e.preventDefault();const stock=[...form.querySelectorAll('input:checked')].map(i=>i.value);for(const el of form.elements)el.disabled=true;
 try{const d=await adminUserRequest('shirt-availability',{sold_out_sizes:stock,revision});if(!form.isConnected)return;settings=d;revision=d.revision;form.querySelector('#shirt-stock-status').textContent='บันทึกแล้ว · '+(stock.length?'ไซส์ที่หมด: '+stock.join(', '):'เปิดจองทุกไซส์');}
 catch(error){if(form.isConnected)form.querySelector('#shirt-stock-status').textContent=error.message;}
 finally{if(form.isConnected)for(const el of form.elements)el.disabled=false;}};
 }catch(error){if(body.isConnected)body.innerHTML=`<p class="notice">${esc(error.message)}</p>`;}
}
