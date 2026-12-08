import {vietQrPayload,wifiPayload,vcardPayload} from './data-core.js';

export function qrSvg(qr) {
 const count=qr.getModuleCount(),size=count+8;let path='';
 for(let y=0;y<count;y++)for(let x=0;x<count;x++)if(qr.isDark(y,x))path+=`M${x+4} ${y+4}h1v1h-1z`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size*8}" height="${size*8}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
export async function makeQr(text) {
 const{qrcode}=await import('../extra-vendor/data/qrcode.mjs');
 qrcode.stringToBytes=value=>Array.from(new TextEncoder().encode(value));
 const bytes=new TextEncoder().encode(text);if(!bytes.length)throw new Error('Nhập nội dung để tạo QR.');if(bytes.length>1800)throw new Error('Nội dung QR tối đa 1.800 byte UTF-8. Hãy rút ngắn văn bản.');
 const qr=qrcode(0,'M');qr.addData(text,'Byte');qr.make();return qr;
}
const styles=`<style>.pk-qr{display:grid;gap:17px}.pk-qr label{font-size:14px;font-weight:600;display:grid;gap:7px}.pk-qr input:not([type=checkbox]),.pk-qr select,.pk-qr textarea{font:inherit;font-size:16px;min-height:44px;padding:10px 12px;border:1px solid #d9e2ec;border-radius:9px;background:var(--surface,#fff);color:inherit;width:100%;box-sizing:border-box}.pk-qr textarea{min-height:110px;resize:vertical}.pk-qr .pk-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}.pk-qr .pk-actions{display:flex;flex-wrap:wrap;gap:9px}.pk-qr .pk-note{font-size:13px;color:#64748b;line-height:1.6}.pk-qr .pk-check{display:flex;align-items:center;gap:8px}.pk-qr .pk-result{display:grid;gap:13px;padding:16px;border:1px solid #e2e8f0;border-radius:12px}.pk-qr canvas{max-width:320px;width:100%;height:auto;background:#fff;image-rendering:pixelated}.pk-qr .pk-error{color:#b91c1c;white-space:pre-wrap}.pk-qr pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto;font-size:13px}.pk-qr [hidden]{display:none!important}</style>`;

export async function mountQrTool(id,host,context,initialFiles=[]) {
 const e=context.escape;let closed=false,busy=false,result=null,canvas=null,generation=0;
 const field=(name,label,placeholder='',value='',type='text')=>`<label for="${id}-${name}">${e(label)}<input id="${id}-${name}" aria-label="${e(label)}" data-input="${name}" type="${type}" placeholder="${e(placeholder)}" value="${e(value)}" autocomplete="off"></label>`;
 const area=(name,label,placeholder='')=>`<label for="${id}-${name}">${e(label)}<textarea id="${id}-${name}" aria-label="${e(label)}" data-input="${name}" placeholder="${e(placeholder)}"></textarea></label>`;
 let fields='';
 switch(id){
  case'qr-general':fields=area('text','Văn bản hoặc đường dẫn','https://example.com');break;
  case'qr-wifi':fields=field('ssid','Tên mạng (SSID)')+field('password','Mật khẩu Wi-Fi','','','password')+'<label for="pk-qr-wifi-security">Bảo mật<select id="pk-qr-wifi-security" aria-label="Bảo mật" data-input="security"><option value="WPA">WPA / WPA2 / WPA3 cá nhân</option><option value="WEP">WEP</option><option value="nopass">Không mật khẩu</option></select></label><label class="pk-check" for="pk-qr-wifi-hidden"><input id="pk-qr-wifi-hidden" aria-label="Mạng ẩn" data-input="hidden" type="checkbox"> Mạng ẩn</label><p class="pk-note">QR chứa mật khẩu Wi-Fi. Chỉ chia sẻ với người bạn muốn cấp quyền truy cập.</p>';break;
  case'qr-vcard':fields=field('name','Họ tên')+field('phone','Điện thoại','+84901234567')+field('email','Email','','','email')+field('organization','Công ty')+field('address','Địa chỉ')+field('url','Website');break;
  case'qr-email':fields=field('email','Email người nhận','ten@example.com','','email')+field('subject','Tiêu đề')+area('body','Nội dung email')+'<p class="pk-note">Quét mã để mở ứng dụng email với nội dung điền sẵn. Bạn vẫn quyết định việc gửi.</p>';break;
  case'qr-sms':fields=field('phone','Số điện thoại','+84901234567')+area('body','Nội dung tin nhắn')+'<p class="pk-note">Quét mã để mở trình soạn SMS. Không gửi tin nhắn tự động; mức hỗ trợ phụ thuộc điện thoại.</p>';break;
  case'qr-vietqr':fields='<label for="pk-qr-vietqr-bank">Ngân hàng<select id="pk-qr-vietqr-bank" aria-label="Ngân hàng" data-input="bank"><option value="">Chọn ngân hàng hoặc nhập BIN bên dưới</option></select></label>'+field('bin','BIN ngân hàng (6 số)','Ví dụ: 970436')+field('account','Số tài khoản (6–19 số)')+field('recipient','Tên người nhận (chỉ ghi chú)')+field('amount','Số tiền VND (để trống nếu không cố định)','Ví dụ: 250000')+field('description','Nội dung (không dấu, tối đa 25 ký tự)','Ví dụ: Thanh toan don hang')+'<p class="pk-note">Tạo VietQR NAPAS với CRC tại máy. Công cụ không tra cứu tài khoản và không thực hiện chuyển tiền. Tên người nhận là ghi chú, không nằm trong mã chuyển khoản. Hãy quét thử bằng ứng dụng ngân hàng và kiểm tra tên chủ tài khoản trước khi dùng.</p>';break;
  case'qr-read':fields='<label for="pk-qr-read-image">Ảnh có mã QR<input id="pk-qr-read-image" aria-label="Ảnh có mã QR" data-input="image" type="file" accept="image/png,image/jpeg,image/webp,image/bmp"></label><p class="pk-note">Chọn ảnh rõ nét chứa một QR. Giới hạn 20 MB và 16 megapixel. Nội dung được hiển thị dưới dạng chữ, đường dẫn không tự mở.</p>';break;
 }
 host.innerHTML=styles+`<div class="pk-qr pk-form"><div class="pk-note">Xử lý ngay trên thiết bị · thư viện QR được đóng gói cùng ứng dụng.</div><div class="pk-row">${fields}</div>${id==='qr-read'?'':'<div class="pk-actions"><button type="button" class="button primary" data-action="generate">Tạo mã QR</button></div>'}<div data-zone="status" class="pk-note" role="status" aria-live="polite"></div><div data-zone="result"></div></div>`;
 const $=name=>host.querySelector(`[data-input="${name}"]`),zone=name=>host.querySelector(`[data-zone="${name}"]`),value=name=>$(name)?.value||'';
 const status=(message,error=false)=>{if(closed)return;zone('status').textContent=message;zone('status').className=error?'pk-error':'pk-note';};
 const setBusy=state=>{busy=state;host.querySelectorAll('button').forEach(b=>b.disabled=state);};
 function payload(){
  if(id==='qr-general')return value('text');
  if(id==='qr-wifi')return wifiPayload(value('ssid'),value('password'),value('security'),$('hidden').checked);
  if(id==='qr-vcard')return vcardPayload(Object.fromEntries(['name','phone','email','organization','address','url'].map(name=>[name,value(name)])));
  if(id==='qr-vietqr')return vietQrPayload({bin:value('bin'),account:value('account'),amount:value('amount'),description:value('description')});
  if(id==='qr-email'){const email=value('email').trim();if(!/^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(email))throw new Error('Nhập một địa chỉ email hợp lệ.');return`mailto:${email}?subject=${encodeURIComponent(value('subject'))}&body=${encodeURIComponent(value('body'))}`;}
  if(id==='qr-sms'){const phone=value('phone').replace(/[\s()-]/g,'');if(!/^\+?\d{3,20}$/.test(phone))throw new Error('Nhập số điện thoại gồm số và dấu + đầu số nếu có.');return`sms:${phone}?body=${encodeURIComponent(value('body'))}`;}
  throw new Error('Chưa có nội dung QR.');
 }
 async function generate(){
  const token=++generation,text=payload(),qr=await makeQr(text);if(closed||token!==generation)return;
  result={text,svg:qrSvg(qr)};const count=qr.getModuleCount(),scale=8,size=(count+8)*scale;
  zone('result').innerHTML=`<div class="pk-result"><strong>QR đã tạo</strong><canvas width="${size}" height="${size}" aria-label="Mã QR đã tạo"></canvas>${id==='qr-vietqr'&&value('recipient')?`<div>${e(value('recipient'))} <span class="pk-note">(ghi chú do bạn nhập)</span></div>`:''}<div class="pk-actions"><button type="button" class="button primary" data-action="png">Tải PNG</button><button type="button" class="button secondary" data-action="svg">Tải SVG</button><button type="button" class="button secondary" data-action="txt">Tải nội dung</button></div><details><summary>Nội dung được mã hóa</summary><pre>${e(text)}</pre></details></div>`;
  canvas=zone('result').querySelector('canvas');const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.fillStyle='#000';for(let y=0;y<count;y++)for(let x=0;x<count;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
  status('Đã tạo QR. Bạn có thể tải PNG hoặc SVG để in và chia sẻ.');
 }
 async function decode(file){
  if(!file)return;const token=++generation;setBusy(true);status('Đang đọc mã QR tại máy…');
  try{
   if(file.size>20*1024*1024)throw new Error('Ảnh vượt 20 MB.');
   const bitmap=await createImageBitmap(file);try{
    if(bitmap.width*bitmap.height>16000000)throw new Error('Ảnh vượt 16 megapixel. Giảm kích thước hoặc cắt vùng QR trước.');
    const work=document.createElement('canvas');work.width=bitmap.width;work.height=bitmap.height;const ctx=work.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);
    const jsQR=await context.loadScript(new URL('../extra-vendor/data/jsQR.js',import.meta.url).href,'jsQR'),pixels=ctx.getImageData(0,0,work.width,work.height);
    const qr=jsQR(pixels.data,work.width,work.height,{inversionAttempts:'attemptBoth'});work.width=1;work.height=1;
    if(!qr)throw new Error('Chưa tìm thấy mã QR đọc được. Hãy cắt sát mã, giữ đủ viền trắng và dùng ảnh rõ hơn.');
    if(closed||token!==generation)return;result={text:qr.data};zone('result').innerHTML=`<div class="pk-result"><strong>Nội dung QR</strong><pre>${e(qr.data)}</pre><div class="pk-actions"><button type="button" class="button primary" data-action="txt">Tải nội dung TXT</button><button type="button" class="button secondary" data-action="copy">Sao chép nội dung</button></div></div>`;status('Đã đọc mã QR.');
   }finally{bitmap.close();}
  }catch(error){status(error.message||String(error),true);}finally{if(!closed&&token===generation)setBusy(false);}
 }
 const click=async event=>{
  const button=event.target.closest('[data-action]');if(!button||!host.contains(button)||busy)return;
  setBusy(true);try{
   const action=button.dataset.action;
   if(action==='generate')await generate();
   else if(!result)throw new Error('Tạo hoặc đọc mã QR trước.');
   else if(action==='svg')context.download(new Blob([result.svg],{type:'image/svg+xml'}),'phuckit-'+id+'.svg');
   else if(action==='png'){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('Không thể xuất PNG.');context.download(blob,'phuckit-'+id+'.png');}
   else if(action==='txt')context.download(new Blob([result.text],{type:'text/plain;charset=utf-8'}),'phuckit-'+id+'.txt');
   else if(action==='copy'){await navigator.clipboard.writeText(result.text);status('Đã sao chép nội dung.');}
  }catch(error){status(error.message||String(error),true);}finally{if(!closed)setBusy(false);}
 };
 const change=event=>{if(event.target===$('bank')){$('bin').value=value('bank');}if(event.target===$('image'))decode(event.target.files[0]);};
 host.addEventListener('click',click);host.addEventListener('change',change);
 if(id==='qr-vietqr'){
  try{const response=await fetch(new URL('../extra-vendor/data/banks.json',import.meta.url));if(response.ok){const data=await response.json();if(!closed&&Array.isArray(data.data))$('bank').insertAdjacentHTML('beforeend',data.data.filter(b=>/^\d{6}$/.test(b.bin)).sort((a,b)=>String(a.shortName||a.name).localeCompare(String(b.shortName||b.name),'vi')).map(bank=>`<option value="${e(bank.bin)}">${e(bank.shortName||bank.name)} · ${e(bank.bin)}</option>`).join(''));}}catch{status('Danh sách ngân hàng chưa tải được. Bạn vẫn có thể nhập BIN 6 số.');}
 }
 if(id==='qr-read'&&initialFiles.length)await decode(initialFiles[0]);
 return()=>{closed=true;++generation;result=null;canvas=null;host.removeEventListener('click',click);host.removeEventListener('change',change);};
}
