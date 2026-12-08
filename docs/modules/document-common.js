// Shared local file helpers for the Kitora PDF and image modules.
export const MAX_FILE = 30 * 1024 * 1024;
export const MAX_PIXELS = 32_000_000;
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const baseName = value => String(value || 'Kitora').replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 90) || 'Kitora';
export const bytesLabel = n => n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`;
export function numberIn(value, min, max, label = 'Giá trị', integer = false) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) throw new Error(`${label} phải ${integer?'là số nguyên ':''}từ ${min} đến ${max}.`);
  return n;
}
export function selectedPages(value, count, { ordered = false, duplicates = false, limit = 200 } = {}) {
  const text = String(value ?? '').trim();
  if (!text) { if (count > limit) throw new Error(`Tối đa ${limit} trang mỗi lượt. Nhập khoảng trang ngắn hơn.`); return Array.from({length:count}, (_,i)=>i); }
  const result = [];
  for (const part of text.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Trang chưa hợp lệ. Ví dụ: 1-3, 5.');
    const a=Number(match[1]), b=match[2]?Number(match[2]):a;
    if (a<1 || b<a || b>count) throw new Error(`Trang phải nằm trong 1–${count}; khoảng trang phải tăng dần.`);
    if (b-a+1>limit) throw new Error(`Tối đa ${limit} trang mỗi lượt.`);
    for(let i=a;i<=b;i++) { if(duplicates || !result.includes(i-1)) result.push(i-1); if(result.length>limit)throw new Error(`Tối đa ${limit} trang mỗi lượt.`); }
  }
  return ordered ? result : result.sort((a,b)=>a-b);
}
export function assertSize(file) { if (!file?.size) throw new Error('Hãy chọn tệp có nội dung.'); if(file.size>MAX_FILE)throw new Error(`Mỗi tệp tối đa 30 MB: ${file.name||'tệp'}.`); }
export function canvas(width,height) {
  width=Math.round(width);height=Math.round(height);
  if(width<1||height<1||width>16000||height>16000||width*height>MAX_PIXELS)throw new Error('Ảnh kết quả quá lớn. Giới hạn 32 megapixel và 16.000 px mỗi cạnh.');
  const c=document.createElement('canvas');c.width=width;c.height=height;return c;
}
export function canvasBlob(c,type='image/png',quality=.9){return new Promise((resolve,reject)=>c.toBlob(blob=>{if(!blob)reject(new Error('Không tạo được tệp ảnh.'));else if(blob.type!==type)reject(new Error('Trình duyệt chưa hỗ trợ định dạng xuất này.'));else resolve(blob);},type,quality));}
export async function decodeImage(file) {
  assertSize(file);
  const lead=new TextDecoder().decode(await file.slice(0,512).arrayBuffer()).trim();
  if(/<svg[\s>]|<\?xml|<!doctype/i.test(lead)||/\.svg$/i.test(file.name||''))throw new Error('Dùng công cụ SVG sang PNG để xử lý SVG an toàn. Công cụ này nhận ảnh PNG, JPG, WEBP hoặc BMP.');
  const url=URL.createObjectURL(file), img=new Image();
  try{img.src=url;await img.decode();if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>MAX_PIXELS)throw new Error('Ảnh vượt 32 megapixel. Giảm kích thước nguồn trước.');return {image:img,width:img.naturalWidth,height:img.naturalHeight};}
  finally{URL.revokeObjectURL(url);}
}
export function drawContain(ctx,img,x,y,width,height){const scale=Math.min(width/img.width,height/img.height);ctx.drawImage(img,x+(width-img.width*scale)/2,y+(height-img.height*scale)/2,img.width*scale,img.height*scale);}
export function imageCanvas(image,width=image.naturalWidth,height=image.naturalHeight){const c=canvas(width,height);c.getContext('2d').drawImage(image,0,0,width,height);return c;}

const CRC_TABLE=(()=>{const a=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;a[n]=c>>>0;}return a;})();
export function crc32(data){let c=0xffffffff;for(const b of data)c=CRC_TABLE[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
export async function makeZip(files){
  if(!files.length||files.length>500)throw new Error('Gói ZIP cần từ 1 đến 500 tệp.');
  const locals=[],centrals=[];let offset=0;
  for(const f of files){const name=new TextEncoder().encode(f.name.replace(/[\\]/g,'/'));const data=f.data instanceof Blob?new Uint8Array(await f.data.arrayBuffer()):f.data instanceof Uint8Array?f.data:new TextEncoder().encode(String(f.data));const crc=crc32(data);
    const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(12,0x5821,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);h.set(name,30);locals.push(h,data);
    const c=new Uint8Array(46+name.length),d=new DataView(c.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x0800,true);d.setUint16(14,0x5821,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);c.set(name,46);centrals.push(c);offset+=h.length+data.length;
  }
  const length=centrals.reduce((n,c)=>n+c.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,length,true);e.setUint32(16,offset,true);return new Blob([...locals,...centrals,end],{type:'application/zip'});
}

let formSerial=0;
const STYLES=`[data-docs-tool] .docs-files{display:grid;gap:7px;margin:12px 0}[data-docs-tool] .docs-file{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#f4f7fc;border:1px solid #e2e9f4;border-radius:8px;font-size:13px;overflow-wrap:anywhere}[data-docs-tool] .docs-file span{flex:1;min-width:0}[data-docs-tool] .docs-file button{padding:5px;font-size:12px;color:#607592}[data-docs-tool] .docs-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}[data-docs-tool] .docs-field{min-width:0}[data-docs-tool] .docs-field label{display:block;font-size:14px;font-weight:600;margin-bottom:7px;color:#536981}[data-docs-tool] input,[data-docs-tool] select,[data-docs-tool] textarea{font-size:16px;width:100%;padding:10px 12px;box-sizing:border-box;border:1px solid #d9e3f0;border-radius:7px;background:white;color:#283b53}[data-docs-tool] input[type=file]{font-size:14px;padding:15px;border-style:dashed}[data-docs-tool] input[type=color]{height:46px;padding:5px}[data-docs-tool] textarea{min-height:110px;line-height:1.7;resize:vertical}[data-docs-tool] .docs-wide{grid-column:1/-1}[data-docs-tool] .docs-actions{display:flex;gap:10px;flex-wrap:wrap;margin:20px 0 12px}[data-docs-tool] .docs-note{font-size:14px;line-height:1.8;color:#667b94;margin:8px 0 16px}[data-docs-tool] .docs-status{font-size:14px;line-height:1.7;color:#527196;white-space:pre-wrap;overflow-wrap:anywhere}[data-docs-tool] .docs-error{color:#a94747}[data-docs-tool] .docs-result{margin-top:16px;padding:16px;background:#f7faff;border:1px solid #e0e9f7;border-radius:10px;overflow:auto}[data-docs-tool] .docs-result canvas,[data-docs-tool] .docs-result img{max-width:100%;height:auto;max-height:440px;object-fit:contain;display:block;margin:auto}[data-docs-tool] .docs-result pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.7 'Segoe UI',Arial;margin:0}[data-docs-tool] .docs-signature{width:100%;height:180px;border:1px dashed #a9bfdf;border-radius:10px;touch-action:none;background:#fff}[data-docs-tool] .docs-swatches{display:flex;flex-wrap:wrap;gap:10px;margin:15px 0}[data-docs-tool] .docs-swatch{width:88px;border:1px solid #dbe4f2;border-radius:7px;overflow:hidden;background:#fff;font-size:12px;text-align:center}[data-docs-tool] .docs-swatch span{height:54px;display:block}[data-docs-tool] .docs-swatch b{display:block;padding:8px 3px;font-weight:500}@media(max-width:600px){[data-docs-tool] .docs-fields{grid-template-columns:1fr}[data-docs-tool] .docs-actions>.button{flex:1}[data-docs-tool] .docs-result{padding:10px}}`;

export function createToolUI(host,context,{description='',accept='',multiple=false,fields=[],runLabel='Tạo kết quả',note='',files=true,initialFiles=[],onFiles,onRun,extra=''}){
  const prefix='docs'+(++formSerial)+'-',q=s=>host.querySelector(s);let currentFiles=[],closed=false,busy=false,result=null;const urls=[];
  host.dataset.docsTool='';
  host.innerHTML=`<style>${STYLES}</style><div class="pk-form"><p class="docs-note">${esc(description)}</p>${files?`<label class="pk-field" for="${prefix}files">Tệp của bạn</label><input id="${prefix}files" data-files type="file" accept="${esc(accept)}" ${multiple?'multiple':''}><div class="docs-files" data-list></div>`:''}<div class="docs-fields">${fields.map(f=>`<div class="docs-field ${f.wide||f.type==='textarea'?'docs-wide':''}"><label for="${prefix+f.key}">${esc(f.label)}</label>${f.type==='select'?`<select id="${prefix+f.key}" data-key="${f.key}">${f.options.map(o=>{const value=Array.isArray(o)?o[0]:o,label=Array.isArray(o)?o[1]:o;return `<option value="${esc(value)}" ${String(f.value)===String(value)?'selected':''}>${esc(label)}</option>`;}).join('')}</select>`:f.type==='textarea'?`<textarea id="${prefix+f.key}" data-key="${f.key}" placeholder="${esc(f.placeholder||'')}">${esc(f.value||'')}</textarea>`:`<input id="${prefix+f.key}" data-key="${f.key}" type="${f.type||'text'}" value="${esc(f.value??'')}" ${f.min!==undefined?`min="${f.min}"`:''} ${f.max!==undefined?`max="${f.max}"`:''} ${f.step?`step="${f.step}"`:''} ${f.placeholder?`placeholder="${esc(f.placeholder)}"`:''}>`}</div>`).join('')}</div>${extra}${note?`<p class="docs-note">${esc(note)}</p>`:''}<div class="docs-actions"><button class="button primary" data-run>${esc(runLabel)}</button><button class="button secondary" data-download hidden>Tải kết quả</button></div><div class="docs-status" data-status aria-live="polite"></div><div class="docs-result" data-result hidden></div></div>`;
  const status=(message,error=false)=>{if(closed)return;q('[data-status]').textContent=message;q('[data-status]').classList.toggle('docs-error',error);};
  const values=()=>Object.fromEntries([...host.querySelectorAll('[data-key]')].map(el=>[el.dataset.key,el.value]));
  const clearResult=()=>{result=null;q('[data-result]').replaceChildren();q('[data-result]').hidden=true;q('[data-download]').hidden=true;};
  const renderFiles=()=>{if(!files)return;q('[data-list]').innerHTML=currentFiles.map((file,i)=>`<div class="docs-file"><span>${esc(file.name||'Ảnh')} · ${bytesLabel(file.size)}</span>${multiple?`<button type="button" data-up="${i}" aria-label="Chuyển tệp lên" ${i===0?'disabled':''}>Lên</button><button type="button" data-down="${i}" aria-label="Chuyển tệp xuống" ${i===currentFiles.length-1?'disabled':''}>Xuống</button>`:''}<button type="button" data-remove="${i}" aria-label="Bỏ tệp">Bỏ</button></div>`).join('');};
  async function assignFiles(incoming){if(closed||busy)return;try{for(const f of incoming)assertSize(f);const next=multiple?[...currentFiles,...incoming]:incoming.slice(0,1);if(next.length>30)throw new Error('Tối đa 30 tệp mỗi lượt.');if(next.reduce((n,f)=>n+f.size,0)>150*1024*1024)throw new Error('Tổng dung lượng tối đa 150 MB mỗi lượt.');currentFiles=next;renderFiles();clearResult();status('');await onFiles?.(currentFiles,api);}catch(error){status(error.message,true);}}
  const api={q,values,status,get files(){return currentFiles;},get closed(){return closed;},get busy(){return busy;},setResult(value){if(closed)return;result=value;q('[data-result]').replaceChildren();if(value.canvas)q('[data-result]').append(value.canvas);if(value.text){const p=document.createElement('pre');p.textContent=value.text;q('[data-result]').append(p);}if(value.element)q('[data-result]').append(value.element);q('[data-result]').hidden=!q('[data-result]').childNodes.length;q('[data-download]').hidden=!value.blob;if(value.note)status(value.note);},clearResult,assignFiles};
  if(files){q('[data-files]').addEventListener('change',e=>{assignFiles([...e.target.files]);e.target.value='';});q('[data-list]').addEventListener('click',async e=>{if(busy)return;const target=e.target.closest('button');if(!target)return;const up=target.dataset.up,down=target.dataset.down,remove=target.dataset.remove;if(up!==undefined){const i=Number(up);[currentFiles[i-1],currentFiles[i]]=[currentFiles[i],currentFiles[i-1]];}if(down!==undefined){const i=Number(down);[currentFiles[i+1],currentFiles[i]]=[currentFiles[i],currentFiles[i+1]];}if(remove!==undefined)currentFiles.splice(Number(remove),1);renderFiles();clearResult();await onFiles?.(currentFiles,api);});}
  q('[data-run]').addEventListener('click',async()=>{if(busy)return;busy=true;clearResult();status('Đang xử lý trên thiết bị…');q('[data-run]').disabled=true;host.querySelectorAll('input,select,textarea,[data-list] button').forEach(el=>el.disabled=true);try{if(files&&!currentFiles.length)throw new Error('Hãy chọn tệp trước.');const value=await onRun(currentFiles,values(),api);if(value)api.setResult(value);if(!closed&&!value?.note)status('Đã tạo kết quả. Bạn có thể xem và tải tệp.');}catch(error){status(error.message||'Không xử lý được tệp này.',true);}finally{busy=false;if(!closed){q('[data-run]').disabled=false;host.querySelectorAll('input,select,textarea,[data-list] button').forEach(el=>el.disabled=false);renderFiles();}}});
  q('[data-download]').addEventListener('click',()=>{if(result?.blob)context.download(result.blob,result.name||'Kitora');});
  host.querySelectorAll('[data-key]').forEach(el=>el.addEventListener('input',()=>{if(!busy){clearResult();status('');}}));
  if(initialFiles?.length)assignFiles(initialFiles.filter(f=>!accept||accept==='image/*'||accept.split(',').some(s=>s.trim().startsWith('.')?f.name.toLowerCase().endsWith(s.trim().toLowerCase()):s.endsWith('/*')?f.type.startsWith(s.slice(0,-1)):f.type===s)));
  api.cleanup=()=>{closed=true;urls.forEach(URL.revokeObjectURL);currentFiles=[];result=null;};return api;
}

export function quantizedPalette(data,maxColors=8){const counts=new Map();let total=0;for(let i=0;i<data.length;i+=4){if(data[i+3]<100)continue;const rgb=[data[i],data[i+1],data[i+2]].map(n=>Math.min(255,Math.round(n/24)*24));const key=rgb.join(',');counts.set(key,(counts.get(key)||0)+1);total++;}return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,maxColors).map(([key,count])=>({rgb:key.split(',').map(Number),hex:'#'+key.split(',').map(n=>Number(n).toString(16).padStart(2,'0')).join(''),percent:total?Math.round(count/total*1000)/10:0}));}
export function alphaBounds(data,width,height){let left=width,top=height,right=-1,bottom=-1;for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}return right<0?null:{x:left,y:top,width:right-left+1,height:bottom-top+1};}
