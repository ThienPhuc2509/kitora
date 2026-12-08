import * as engine from './engine.js';
import {attachPdfInlineReview} from './modules/pdf-inline-review.js';
import * as output from './exports.js';
import * as textTools from './utilities.js';
import { createCatalog, categories } from './catalog.js';

const $ = (id) => document.getElementById(id);
const iconPaths = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  scan:'<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M3 12h18M8 7h8M8 17h8"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  files:'<path d="M14 6H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12z"/><path d="M14 6v6h6M3 16V4a2 2 0 0 1 2-2h9"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  type:'<path d="M4 6V3h16v3M12 3v18M8 21h8"/>',
  code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
  shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-6"/>',
  settings:'<path d="m12 3 2 3 3-.3.3 3L21 12l-3.7 3.3-.3 3-3-.3-2 3-2-3-3 .3-.3-3L3 12l3.7-3.3.3-3 3 .3z"/><circle cx="12" cy="12" r="3"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/>',
  upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  text:'<path d="M4 5h16M4 10h16M4 15h11M4 20h8"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  sparkles:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM20 2v4m-2-2h4"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 15v2"/>',
  languages:'<path d="M2 5h12M8 2v3M4 5c0 6 6 10 9 10M12 5c0 6-6 10-9 10m10 6 4-12 5 12m-7-4h5"/>',
  columns:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M6 8h3m-3 4h3m6-4h3m-3 4h3"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  edit:'<path d="m16 3 5 5M3 21l5-1 13-13a2 2 0 0 0-5-5L3 15z"/>',
  rotate:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  alert:'<path d="m12 3 10 18H2zM12 9v5m0 3v.1"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  'chevron-left':'<path d="m15 5-7 7 7 7"/>',
  'chevron-right':'<path d="m9 5 7 7-7 7"/>',
  merge:'<path d="M5 3v4c0 4 7 4 7 8v6M19 3v4c0 4-7 4-7 8"/><path d="m9 18 3 3 3-3"/>',
  split:'<path d="M12 21v-5c0-4-7-4-7-8V3m7 13c0-4 7-4 7-8V3M2 6l3-3 3 3m8 0 3-3 3 3"/>',
  resize:'<rect x="4" y="8" width="12" height="12" rx="2"/><path d="M11 3h10v10m0-10-9 9"/>',
  compress:'<path d="M4 4l6 6m0-6v6H4m16 10-6-6m0 6v-6h6"/>',
  refresh:'<path d="M21 4v6h-6M3 20v-6h6M5 8a8 8 0 0 1 13-4l3 6M3 14l3 6a8 8 0 0 0 13-4"/>',
  hash:'<path d="m10 3-4 18M18 3l-4 18M3 8h18M2 16h18"/>',
  key:'<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-4-4 3-3m-6 0 3-3"/>',
  wifi:'<path d="M2 8a17 17 0 0 1 20 0M5 12a12 12 0 0 1 14 0m-11 4a6 6 0 0 1 8 0M12 20h.01"/>',
};
Object.assign(iconPaths,{
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
 table:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 9v12"/>',
 film:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4m10 0h4M3 16h4m10 0h4m-10-8 5 4-5 4z"/>',
 music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="18" cy="16" rx="3" ry="3"/>',
 qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4h-7zM20 14h1"/>',
 briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12a22 22 0 0 0 18 0M10 12v4h4v-4"/>',
 calculator:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 10h1m6 0h1M8 14h1m6 0h1M8 18h1m6 0h1"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
 network:'<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
 'arrow-right':'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 chart:'<path d="M4 3v18h18M8 16v-4m5 4V8m5 8V5"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
 receipt:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 7h8M8 11h8M8 15h5"/>',
 filter:'<path d="M3 4h18l-7 8v7l-4 2v-9z"/>'
});
function icon(name) { return `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name] || iconPaths.file}</svg>`; }
function hydrateIcons(root=document) { root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML=icon(el.dataset.icon); }); }
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
function formatBytes(bytes) { return bytes < 1024*1024 ? `${(bytes/1024).toFixed(0)} KB` : `${(bytes/1024/1024).toFixed(1)} MB`; }
function filenameBase(name='phuckit') { return name.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,100) || 'phuckit'; }
function downloadBlob(blob,name) { const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000); }
function toast(message,error=false) { const el=document.createElement('div');el.className='toast'+(error?' error':'');el.innerHTML=icon(error?'alert':'check');const span=document.createElement('span');span.textContent=message;el.append(span);$('toastContainer').append(el);setTimeout(()=>el.remove(),error?8500:5000); }

const state = { files:[],pages:[],current:0,busy:false,preparing:false,engine:'browser',controller:null,local:null,filter:'all',viewRotation:0,dirty:false,sw:null,offline:false,installEvent:null };
let fileId=0;
let engineSelection=0;
const baseTools=[
 {id:'ocr',title:'Scan & OCR tiếng Việt',description:'Đọc chữ từ ảnh, PDF scan và xuất Word, Excel.',category:'pdf',icon:'scan',tag:'Nổi bật'},
 {id:'merge',title:'Ghép PDF',description:'Gộp nhiều tài liệu thành một file theo thứ tự bạn chọn.',category:'pdf',icon:'merge'},
 {id:'split',title:'Tách trang PDF',description:'Chọn trang hoặc khoảng trang để tạo một PDF mới.',category:'pdf',icon:'split'},
 {id:'compress-image',title:'Nén hình ảnh',description:'Điều chỉnh chất lượng JPG hoặc WEBP để giảm dung lượng.',category:'image',icon:'compress'},
 {id:'resize-image',title:'Đổi kích thước ảnh',description:'Chỉnh chiều rộng, giữ tỷ lệ gốc của hình ảnh.',category:'image',icon:'resize'},
 {id:'convert-image',title:'Đổi định dạng ảnh',description:'Chuyển ảnh sang PNG, JPG hoặc WEBP ngay trên máy.',category:'image',icon:'refresh'},
 {id:'unaccent',title:'Bỏ dấu tiếng Việt',description:'Chuyển văn bản có dấu sang không dấu nhanh chóng.',category:'text',icon:'languages'},
 {id:'case',title:'Đổi chữ hoa, chữ thường',description:'Chuyển kiểu chữ cho tiêu đề và nội dung của bạn.',category:'text',icon:'type'},
 {id:'count',title:'Đếm từ & ký tự',description:'Thống kê từ, ký tự, dòng và đoạn trong văn bản.',category:'text',icon:'hash'},
 {id:'spaces',title:'Chuẩn hóa khoảng trắng',description:'Dọn dấu cách dư thừa, giữ các dòng trong văn bản.',category:'text',icon:'text'},
 {id:'json',title:'Định dạng JSON',description:'Kiểm tra cú pháp, căn lề hoặc thu gọn dữ liệu JSON.',category:'dev',icon:'code'},
 {id:'password',title:'Tạo mật khẩu',description:'Tạo mật khẩu ngẫu nhiên trên thiết bị, không lưu lại.',category:'security',icon:'key'},
];

for(const tool of baseTools) tool.accept=tool.id==='ocr'?['pdf','image']:tool.category==='pdf'?['pdf']:tool.category==='image'?['image']:tool.category==='text'?['text']:tool.id==='json'?['json','text']:[];
const catalog=createCatalog(baseTools,{icon,escape:escapeHtml,notify:toast,onOpen:openTool});
const toolsList=catalog.tools;
let activeModalCleanup=null,modalEpoch=0;
const scriptPromises=new Map();
async function loadScript(path,globalName){
 if(globalName&&globalThis[globalName])return globalThis[globalName];
 const url=new URL(path,import.meta.url);if(url.origin!==location.origin)throw new Error('Bộ xử lý phải được tải từ ứng dụng này.');
 if(!scriptPromises.has(url.href))scriptPromises.set(url.href,new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=url.href;script.onload=resolve;script.onerror=()=>{script.remove();scriptPromises.delete(url.href);reject(new Error('Không tải được bộ xử lý. Kết nối mạng hoặc tải đủ gói offline.'));};document.head.append(script);}));
 await scriptPromises.get(url.href);return globalName?globalThis[globalName]:undefined;
}
function cleanModal(){modalEpoch++;const cleanup=activeModalCleanup;activeModalCleanup=null;try{cleanup?.();}catch{}}
function route() {
 const parts=(location.hash.slice(1)||'home').split('/');const home=parts[0]!=='ocr';
 $('ocrView').hidden=home;$('homeView').hidden=!home;
 $('breadcrumbCurrent').textContent=home?(parts[1]==='favorites'?'Yêu thích':parts[1]==='recent'?'Vừa sử dụng':parts[0]==='home'&&parts[1]?catalog.categoryName(parts[1]):'Tất cả công cụ'):'Scan & OCR';
 document.querySelectorAll('.main-nav a').forEach(el=>el.classList.toggle('active',home ? (parts[1] ? el.dataset.category===parts[1] : el.dataset.route==='home') : el.dataset.route==='ocr'));
 if(home)catalog.setFilter(parts[0]==='home'?parts[1]||'all':'all');
 closeSidebar();window.scrollTo({top:0,behavior:'auto'});
 if(parts[0]==='tool'&&catalog.getTool(parts[1]))openTool(parts[1]);
}
function renderTools(){catalog.render();}
function closeSidebar(){ $('sidebar').classList.remove('open');$('menuButton').setAttribute('aria-expanded','false'); }
function showModal(title,content,eyebrow='KITORA') {cleanModal();$('modal').classList.remove('wide-modal');$('modalTitle').textContent=title;$('modalEyebrow').textContent=eyebrow;$('modalBody').innerHTML=content;hydrateIcons($('modalBody'));if(!$('modal').open)$('modal').showModal();}

async function addFiles(files) {
 if(state.busy){toast('Hãy dừng lượt nhận dạng hiện tại trước khi thêm tài liệu.',true);return;}
 for(const file of files){
  if(state.files.length>=20){toast('Mỗi lượt tối đa 20 tài liệu. Hãy xử lý xong rồi thêm lượt mới.',true);break;}
  if(!file.size){toast(`${file.name}: file trống.`,true);continue;}
  if(file.size>30*1024*1024){toast(`${file.name}: vượt 30 MB. Hãy tách hoặc giảm kích thước.`,true);continue;}
  if(!/\.(pdf|jpe?g|png|webp|bmp)$/i.test(file.name)&&!['application/pdf','image/jpeg','image/png','image/webp','image/bmp'].includes(file.type)){toast(`${file.name}: hỗ trợ PDF, JPG, PNG, WEBP hoặc BMP.`,true);continue;}
  if(state.files.some(e=>e.file.name===file.name&&e.file.size===file.size&&e.file.lastModified===file.lastModified))continue;
  state.files.push({id:++fileId,file,rotation:0,status:'Sẵn sàng',error:false});
 }
 renderFiles();
}
function renderFiles(){
 $('fileCount').textContent=state.files.length;$('clearButton').hidden=!state.files.length&&!state.pages.length;$('startButton').disabled=!state.files.length||state.busy;
 $('fileList').innerHTML=state.files.map(entry=>`<div class="file-item"><span class="file-item-icon">${icon(/\.pdf$/i.test(entry.file.name)?'file':'image')}</span><div><strong title="${escapeHtml(entry.file.name)}">${escapeHtml(entry.file.name)}</strong><small${entry.error?' style="color:#b45b5b"':''}>${formatBytes(entry.file.size)} · ${escapeHtml(entry.status)}${entry.rotation?` · Xoay ${entry.rotation}°`:''}</small></div><button class="icon-button" data-rotate-file="${entry.id}" aria-label="Xoay ${escapeHtml(entry.file.name)} 90 độ trước khi OCR" ${state.busy?'disabled':''}>${icon('rotate')}</button><button class="icon-button" data-remove-file="${entry.id}" aria-label="Bỏ ${escapeHtml(entry.file.name)}" ${state.busy?'disabled':''}>${icon('close')}</button></div>`).join('');
 $('chooseFilesButton').disabled=state.busy;$('sampleButton').disabled=state.busy;$('fileInput').disabled=state.busy;$('clearButton').disabled=state.busy;
}
function setBusy(busy){state.busy=busy;renderFiles();$('cancelButton').hidden=!busy;['languageSelect','pageRange','preprocessToggle'].forEach(id=>$(id).disabled=busy);document.querySelectorAll('[name=engine]').forEach(el=>el.disabled=busy);$('startButton').innerHTML=icon('scan')+(busy?'Đang nhận dạng...':'Bắt đầu nhận dạng');}
function progress(message,value,detail){$('progressPanel').hidden=false;$('progressMessage').textContent=message;const percent=Math.max(0,Math.min(100,Math.round(value*100)));$('progressPercent').textContent=`${percent}%`;$('progressBar').style.width=percent+'%';if(detail)$('progressDetail').textContent=detail;}
function clearSession(){ if(state.busy)return;state.files=[];state.pages=[];state.current=0;state.dirty=false;state.viewRotation=0;$('fileInput').value='';$('progressPanel').hidden=true;$('resultsSection').hidden=true;$('resultText').value='';$('previewImage').removeAttribute('src');$('wordHighlights').replaceChildren();$('resultCount').textContent='0';$('resultsTab').disabled=true;$('aiReviewPanel').hidden=true;engine.dispose();renderFiles();toast('Đã xóa tài liệu và kết quả khỏi phiên này.'); }
function confirmClear(){if(!state.pages.length){clearSession();return;}showModal('Xóa phiên làm việc?',`<div class="modal-copy"><p>Tài liệu và kết quả đang sửa sẽ được xóa khỏi bộ nhớ trình duyệt. Hãy tải kết quả cần giữ trước khi xóa.</p></div><div class="modal-actions"><button class="button secondary" id="keepSession">Giữ lại</button><button class="button primary" id="confirmClear">Xóa phiên</button></div>`);$('keepSession').onclick=()=>$('modal').close();$('confirmClear').onclick=()=>{$('modal').close();clearSession();};}

async function sampleFile(){
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1550;const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,1200,1550);ctx.fillStyle='#14243a';ctx.textAlign='center';
 ctx.font='bold 31px Arial';ctx.fillText('PHUCKIT — TÀI LIỆU MẪU',600,105);ctx.font='23px Arial';ctx.fillText('Dữ liệu minh họa để thử nhận dạng tiếng Việt',600,150);ctx.strokeStyle='#aebacc';ctx.beginPath();ctx.moveTo(100,190);ctx.lineTo(1100,190);ctx.stroke();
 ctx.font='bold 40px Arial';ctx.fillText('PHIẾU ĐỀ NGHỊ THANH TOÁN',600,300);ctx.font='25px Arial';ctx.fillText('Ngày 07 tháng 12 năm 2026',600,355);ctx.textAlign='left';
 const lines=['Họ và tên: Nguyễn Văn An','Bộ phận: Văn phòng','Nội dung: Thanh toán chi phí văn phòng phẩm','Mã tham chiếu: 079012345678','Số tiền: 1.250.000 đồng','Bằng chữ: Một triệu hai trăm năm mươi nghìn đồng.'];
 ctx.font='29px Arial';lines.forEach((line,index)=>ctx.fillText(line,100,480+index*83));ctx.font='25px Arial';ctx.fillText('Kính đề nghị xem xét và thanh toán theo nội dung trên.',100,1080);ctx.font='bold 27px Arial';ctx.fillText('Người đề nghị',830,1210);ctx.font='26px Arial';ctx.fillText('Nguyễn Văn An',820,1320);ctx.fillStyle='#8794a8';ctx.font='21px Arial';ctx.fillText('Mẫu minh họa của Kitora, không phải hồ sơ thật.',100,1460);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));canvas.width=1;canvas.height=1;if(!blob)throw new Error('Không tạo được mẫu.');return new File([blob],'Kitora-mau-tieng-Viet.png',{type:'image/png'});
}

async function checkLocal(){
 if(!['127.0.0.1','localhost','[::1]'].includes(location.hostname))return null;
 try{const response=await fetch('./api/health',{cache:'no-store',signal:AbortSignal.timeout(4000)});if(!response.ok)return null;const data=await response.json();if(data.local_only&&data.session_token){state.local=data;$('aiStatusText').textContent=data.installed?`${data.model} · sẵn sàng khởi tạo`:'Cần cài mô hình PaddleOCR-VL';return data;}}catch{}
 return null;
}
async function selectEngine(value){
 const selection=++engineSelection;
 if(state.busy)return;
 if(value==='local'&&!state.local?.installed){await checkLocal();if(selection!==engineSelection||state.busy)return;if(!state.local?.installed){document.querySelector('[name=engine][value=browser]').checked=true;showLocalHelp();value='browser';}}
 if(selection!==engineSelection||state.busy)return;
 state.engine=value;$('browserModeCard').classList.toggle('selected',value==='browser');$('aiModeCard').classList.toggle('selected',value==='local');
 $('preprocessToggle').disabled=value==='local';$('aiReviewButton').hidden=!state.local||!state.pages.length;
}
async function getPdfLib(){if(globalThis.PDFLib)return globalThis.PDFLib;await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('./vendor/pdf-lib.min.js',import.meta.url).href;script.onload=resolve;script.onerror=()=>reject(new Error('Không tải được bộ PDF. Hãy tải gói offline hoặc thử lại khi có mạng.'));document.head.append(script);});return globalThis.PDFLib;}
async function subsetPdf(file,pages,rotation=0){const lib=await getPdfLib();const src=await lib.PDFDocument.load(await file.arrayBuffer());const doc=await lib.PDFDocument.create();for(const page of await doc.copyPages(src,pages.map(n=>n-1))){if(rotation)page.setRotation(lib.degrees((page.getRotation().angle+rotation)%360));doc.addPage(page);}return new File([await doc.save()],file.name,{type:'application/pdf'});}
async function postLocal(path,body,signal){const response=await fetch(path,{method:'POST',headers:{'X-Kitora-Token':state.local.session_token},body,signal});let data;try{data=await response.json();}catch{throw new Error('Bộ AI không trả kết quả hợp lệ. Kiểm tra cửa sổ chương trình trên máy.');}if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:'Bộ AI chưa xử lý được tài liệu.');return data;}

async function runOCR(){
 if(state.busy||!state.files.length)return;
 if(state.dirty){showModal('Nhận dạng lại tài liệu?',`<div class="modal-copy"><p>Bạn đã chỉnh sửa kết quả. Lượt OCR mới sẽ thay nội dung đang hiển thị. Hãy tải file nếu muốn giữ bản chỉnh sửa.</p></div><div class="modal-actions"><button class="button secondary" id="keepEdits">Giữ bản đang sửa</button><button class="button primary" id="rerunOCR">Nhận dạng lại</button></div>`);$('keepEdits').onclick=()=>$('modal').close();$('rerunOCR').onclick=()=>{$('modal').close();state.dirty=false;runOCR();};return;}
 const previous={pages:state.pages,current:state.current,dirty:state.pages.some(p=>p.edited)};
 setBusy(true);state.controller=new AbortController();const signal=state.controller.signal;let success=0;let failed=0;let stopped=false;

 try{
  const selections=[];let total=0;
  for(const entry of state.files){
   if(signal.aborted)throw new DOMException('Đã dừng.','AbortError');
   progress('Đang kiểm tra tài liệu...',0,entry.file.name);const info=await engine.inspectFile(entry.file);const pages=engine.parsePageRange(info.type==='pdf'?$('pageRange').value:'',info.pageCount,20);total+=pages.length;
   if(total>20)throw new Error('Tổng số trang vượt 20 trong một lượt. Chọn ít file hơn hoặc nhập khoảng trang ngắn hơn.');
   selections.push({entry,info,pages});
  }
  if(state.engine==='local'){const health=await checkLocal();if(!health?.installed)throw new Error('Bộ PaddleOCR-VL chưa được cài. Mở Thiết lập AI chuyên sâu để cài trên máy.');}
 state.pages=[];state.current=0;state.dirty=false;$('resultsSection').hidden=true;$('resultCount').textContent='0';$('resultsTab').disabled=true;$('aiReviewPanel').hidden=true;
  let done=0;
  for(const {entry,info,pages:selected} of selections){
   if(signal.aborted)throw new DOMException('Đã dừng.','AbortError');entry.status='Đang nhận dạng';entry.error=false;renderFiles();
   try{
    const addPage=async page=>{page.sourceId=entry.id;page.rotation=entry.rotation;page.sourceName=entry.file.name;state.pages.push(page);success++;$('resultCount').textContent=state.pages.length;$('resultsTab').disabled=false;if(state.pages.length===1)await showPage(0);};
    if(state.engine==='browser'){
     await engine.recognizeFile(entry.file,{language:$('languageSelect').value,preprocess:$('preprocessToggle').checked,pageRange:info.type==='pdf'?$('pageRange').value:'',maxPages:20,rotation:entry.rotation,signal,
      onProgress:event=>progress(event.message,(done+event.progress*selected.length)/total,`${entry.file.name} · ${done}/${total} trang hoàn tất`),onPage:addPage});
    }else{
     progress('PaddleOCR-VL đang đọc tài liệu...',done/total,'Lần đầu có thể cần tải mô hình. Xem trạng thái trong cửa sổ chương trình trên máy.');
     let file=entry.file;
     if(info.type==='pdf'&&(selected.length!==info.pageCount||entry.rotation))file=await subsetPdf(file,selected,entry.rotation);
     if(info.type==='image'&&entry.rotation){const preview=await engine.renderPreview(file,{rotation:entry.rotation,maxEdge:3000});const blob=await(await fetch(preview.imageDataUrl)).blob();file=new File([blob],'rotated.jpg',{type:'image/jpeg'});}
     const body=new FormData();body.append('file',file);body.append('engine','paddleocr-vl');const data=await postLocal('./api/ocr',body,signal);
     if(!Array.isArray(data.pages)||!data.pages.length)throw new Error('Bộ AI chưa trả được trang nào.');
     for(let i=0;i<data.pages.length;i++){if(signal.aborted)throw new DOMException('Đã dừng.','AbortError');const p=data.pages[i];p.page=selected[i]||p.page;p.engine=data.model;p.words=[];p.confidence=null;await addPage(p);}
    }
    done+=selected.length;entry.status=`Đã đọc ${selected.length} trang`;
   }catch(error){if(error.name==='AbortError')throw error;failed++;done+=selected.length;entry.error=true;entry.status=error.message;toast(`${entry.file.name}: ${error.message}`,true);}
   renderFiles();
  }
  progress(failed?`Hoàn tất ${success} trang · ${failed} file cần kiểm tra`:`Đã nhận dạng ${success} trang`,1,success?'Đối chiếu với bản gốc bên dưới, chỉnh sửa rồi tải kết quả.':'Kiểm tra thông báo ở từng file rồi thử lại.');
 }catch(error){stopped=error.name==='AbortError';progress(stopped?'Đã dừng nhận dạng':error.message,0,stopped&&state.engine==='local'?'Đã ngừng chờ; bộ AI trên máy có thể còn xử lý tác vụ hiện tại.':'Các trang đã hoàn tất vẫn được giữ trong phiên.');if(!stopped)toast(error.message,true);}
 finally{if(!state.pages.length&&previous.pages.length){state.pages=previous.pages;state.current=previous.current;state.dirty=previous.dirty;}$('resultCount').textContent=state.pages.length;$('resultsTab').disabled=!state.pages.length;state.controller=null;setBusy(false);$('preprocessToggle').disabled=state.engine==='local';if(state.pages.length){await showPage(Math.min(state.current,state.pages.length-1));$('resultsSection').scrollIntoView({behavior:'smooth',block:'start'});if(!stopped&&success)toast(`Đã có ${state.pages.length} trang để đối chiếu và xuất file.`);else if(!success&&previous.pages.length)toast('Kết quả lượt trước được giữ lại.');}}
}

async function showPage(index){
 if(!state.pages.length)return;state.current=index;state.viewRotation=0;const page=state.pages[index];$('resultsSection').hidden=false;$('resultText').value=page.text||'';$('pageIndicator').textContent=`Trang ${index+1} / ${state.pages.length}`;$('pageIndicator').title=`${page.sourceName} · trang ${page.page}`;$('prevPage').disabled=index===0;$('nextPage').disabled=index===state.pages.length-1;
 $('engineBadge').textContent=page.engine||'OCR';$('confidenceBadge').textContent=page.edited?'Văn bản đã chỉnh sửa':page.confidence==null?'Không có điểm tin cậy':`Tin cậy OCR ${Math.round(page.confidence)}%`;$('editStatus').textContent=page.edited?'Đã sửa trong phiên':'Có thể chỉnh sửa';$('previewImageWrap').style.transform='none';$('wordHighlights').replaceChildren();$('aiReviewPanel').hidden=true;$('aiReviewButton').hidden=!state.local;
 $('reviewHint').textContent=page.tables?.length?'Excel có thêm bảng do AI trích xuất. Kiểm tra ô gộp và số liệu; sửa bản chữ sẽ bỏ bảng gốc để tránh xuất lệch nội dung.':'Kiểm tra tên riêng và số liệu. Excel xuất theo dòng; dùng phím Tab để chia cột. Bố cục trang không được tái tạo nguyên bản.';
 updateTextStats();
 if(!page.imageDataUrl){const entry=state.files.find(f=>f.id===page.sourceId);if(entry){try{const image=await engine.renderPreview(entry.file,{page:page.page,rotation:page.rotation||0});page.imageDataUrl=image.imageDataUrl;if(!page.width)page.width=image.width;if(!page.height)page.height=image.height;}catch{}}}
 if(state.current!==index||state.pages[index]!==page)return;if(page.imageDataUrl)$('previewImage').src=page.imageDataUrl;else $('previewImage').removeAttribute('src');
 const uncertain=(page.words||[]).filter(word=>word.confidence!=null&&word.confidence<70&&word.text.trim()).slice(0,45);$('uncertainPanel').hidden=!uncertain.length;$('uncertainWords').replaceChildren();
 for(const word of uncertain){const button=document.createElement('button');button.textContent=`${word.text} · ${Math.round(word.confidence)}%`;button.addEventListener('click',()=>{highlightWord(word,page);const match=$('resultText').value.indexOf(word.text);if(match>=0){$('resultText').focus();$('resultText').setSelectionRange(match,match+word.text.length);}});$('uncertainWords').append(button);}
}
function highlightWord(word,page){$('wordHighlights').replaceChildren();if(!word.bbox||!page.width||!page.height||state.viewRotation)return;const b=word.bbox;const box=document.createElement('span');box.className='word-box';Object.assign(box.style,{left:b.x0/page.width*100+'%',top:b.y0/page.height*100+'%',width:(b.x1-b.x0)/page.width*100+'%',height:(b.y1-b.y0)/page.height*100+'%'});$('wordHighlights').append(box);}
function updateTextStats(){const stats=textTools.wordStats($('resultText').value);$('textStats').textContent=`${stats.words} từ · ${stats.characters} ký tự`;}
async function exportResults(){if(!state.pages.length)return;const base=state.files.length===1?filenameBase(state.files[0].file.name)+'-OCR':'Kitora-OCR';const functions={txt:output.downloadText,json:output.downloadJson,csv:output.downloadCsv,docx:output.downloadDocx,xlsx:output.downloadXlsx};try{await functions[$('exportFormat').value](state.pages,base);toast('Đã tạo file. Kiểm tra mục tải xuống của trình duyệt.');}catch(error){toast(error.message,true);}}
async function reviewWithAI(){
 const page=state.pages[state.current];if(!state.local||!page)return;const reviewedText=page.text;const button=$('aiReviewButton');button.disabled=true;$('aiReviewPanel').hidden=false;$('aiReviewPanel').textContent='Qwen đang đối chiếu ảnh và bản chữ trên máy...';
 try{const health=await checkLocal();if(!health)throw new Error('Chưa kết nối được bộ AI trên máy.');if(!page.imageDataUrl)throw new Error('Chưa có ảnh trang để đối chiếu.');const image=await(await fetch(page.imageDataUrl)).blob();const body=new FormData();body.append('file',new File([image],'trang-ocr.jpg',{type:'image/jpeg'}));body.append('text',reviewedText);const data=await postLocal('./api/review',body,AbortSignal.timeout(200000));if(state.pages[state.current]!==page)return;if(page.text!==reviewedText){$('aiReviewPanel').textContent='Bản chữ đã thay đổi trong lúc đối chiếu. Bấm đối chiếu lại để nhận gợi ý cho nội dung mới.';return;}
 const suggestions=Array.isArray(data.suggestions)?data.suggestions:[];$('aiReviewPanel').textContent=suggestions.length?`${data.model} · ${suggestions.length} gợi ý, chưa áp dụng vào văn bản\n\n`+suggestions.map((s,i)=>`${i+1}. Đoạn gốc: ${s.quote}\nĐề xuất: ${s.suggestion||'Kiểm tra lại bản gốc'}\nLý do: ${s.reason}`).join('\n\n'):'Qwen chưa đưa ra gợi ý hợp lệ. Điều này không xác nhận bản OCR đã chính xác; hãy đối chiếu bản gốc.';
 }catch(error){$('aiReviewPanel').textContent=error.message;}finally{button.disabled=false;}
}

function showLocalHelp(){
 const local=!!state.local;
 showModal('Bộ AI trên máy tính',`<div class="modal-copy"><p><strong>PaddleOCR-VL-1.8</strong> đọc bố cục và bảng biểu. <strong>Qwen3-VL</strong> có thể đối chiếu ảnh với bản chữ, đưa gợi ý để bạn xem lại.</p><div class="modal-notice">${local?(state.local.installed?'Đã thấy gói PaddleOCR trên máy. Lần nhận dạng đầu sẽ khởi tạo và có thể tải mô hình.':'Ứng dụng local đã chạy. Bạn cần cài PaddleOCR trước khi chọn chế độ AI.'):'Bản website hiện xử lý bằng Tesseract trong trình duyệt. Bộ AI cần được cài và chạy trên máy tính của bạn.'}</div><ol><li><strong>Tải và giải nén bộ Kitora</strong>, giữ thư mục <code>dist</code> và <code>companion</code> cạnh nhau.</li><li>Trên Windows, cài Python 3.11 bản 64 bit. Mở <code>companion/setup-windows.cmd</code>, sau đó <code>install-ai-windows.cmd</code> để cài bản CPU.</li><li>Chạy <code>start-windows.cmd</code>, mở <code>http://127.0.0.1:8765</code> rồi chọn <strong>AI trên máy tính</strong>.</li></ol><p>Muốn dùng Qwen: cài Ollama, chạy <code>ollama pull qwen3-vl:4b</code>. Qwen chỉ đưa gợi ý, không tự sửa tên riêng hoặc số liệu.</p><p>Máy có GPU cần chọn bộ cài phù hợp theo README. Mô hình được tải khi có mạng; cần chạy thử sau khi ngắt mạng để xác nhận đã đủ dữ liệu offline.</p><p><strong>Bộ AI chưa được kiểm thử suy luận trên máy của bạn.</strong> Gói tải về có mã kết nối, hướng dẫn và bộ OCR trình duyệt; không kèm trọng số PaddleOCR/Qwen.</p></div><div class="modal-actions"><a class="button primary" href="./downloads/kitora-local.zip" download><span data-icon="download"></span>Tải bộ Kitora</a><a class="button secondary" href="./huong-dan-ai.html" target="_blank" rel="noopener">Hướng dẫn chi tiết</a>${local?'<button class="button secondary" id="recheckAI">Kiểm tra lại bộ AI</button>':''}</div>`,'PADDLEOCR-VL + QWEN');
 if($('recheckAI'))$('recheckAI').onclick=async()=>{await checkLocal();showLocalHelp();};
}
function showPrivacy(){showModal('Tài liệu được xử lý ở đâu?',`<div class="modal-copy"><h3>Trên website</h3><p>Ảnh và PDF bạn chọn được đọc trong bộ nhớ trình duyệt. OCR, PDF, bảng tính, ảnh, video, âm thanh và xuất file chạy trên thiết bị. Ứng dụng không có API tải hồ sơ lên máy chủ, không gắn công cụ phân tích truy cập.</p><h3>Khi xóa nền ảnh</h3><p>Bộ AI được tải từ chính website khi bạn dùng lần đầu. Ảnh và mặt nạ chỉnh sửa chỉ được xử lý trong bộ nhớ thiết bị. Chỉ thư viện và mô hình được lưu để dùng lại; ảnh của bạn không được đưa vào bộ nhớ đệm.</p><h3>Khi dùng bộ AI OCR</h3><p>Giao diện local gửi tài liệu đến chương trình trên chính máy bạn, tại <code>127.0.0.1</code>. PaddleOCR và Ollama xử lý ở đó; file tạm được xóa sau tác vụ. Bản website không tự kết nối đến máy bạn.</p><h3>Những gì được lưu</h3><p>Tính năng offline lưu mã ứng dụng, các thư viện xử lý và mô hình OCR. Mục yêu thích và vừa sử dụng chỉ lưu mã công cụ trên thiết bị; không lưu tên file hoặc nội dung. Tài liệu, bản OCR và mã phiên AI không được lưu vào cache hoặc localStorage. Đóng/tải lại trang có thể làm mất kết quả chưa tải về.</p><p>Trình duyệt vẫn liên hệ nơi lưu trữ website khi tải ứng dụng; lần đầu cài bộ AI có tải thư viện và mô hình. Các file bạn tải về nằm trong thư mục tải xuống do bạn quản lý.</p></div>`,'RIÊNG TƯ THEO THIẾT KẾ');}
function showHelp(){showModal('Bắt đầu với Kitora',`<div class="modal-copy"><p><strong>Trang chủ:</strong> thả một file bất kỳ để xem gợi ý, hoặc tìm theo tác vụ. Ngôi sao giúp lưu công cụ yêu thích. Các công cụ Excel, PDF, ảnh và video có hướng dẫn ngay trong cửa sổ xử lý.</p><h3>Với Xóa nền AI</h3><p>Chọn ảnh PNG, JPG hoặc WEBP, bấm Xóa nền rồi chỉnh bằng cọ Xóa/Khôi phục nếu cần. Chọn nền trong suốt, trắng hoặc màu và tải PNG. Lần đầu trình duyệt tải bộ AI; trạng thái lưu bộ AI hiển thị ngay trong công cụ.</p><h3>Với Scan & OCR</h3><ol><li><strong>Chọn ảnh hoặc PDF</strong>, hoặc bấm “Thử với tài liệu mẫu”. Chọn tối đa 20 trang trong một lượt.</li><li><strong>Bấm “Bắt đầu nhận dạng”.</strong> Có thể xoay file trước khi đọc bằng biểu tượng xoay trong danh sách.</li><li><strong>Đối chiếu ảnh và văn bản</strong>, sửa nội dung trực tiếp. Nhấn Tab trong ô văn bản để tạo cột cho Excel.</li><li><strong>Chọn Word, Excel, TXT, CSV hoặc JSON</strong>, bấm “Tải về”. Excel giữ dữ liệu dạng chữ để bảo toàn số 0 đầu.</li></ol><p>Word xuất bản chữ có thể sửa, không giữ nguyên thiết kế trang gốc. Excel trong chế độ trình duyệt xuất theo dòng/cột Tab; bảng phức tạp cần bộ AI và kiểm tra lại.</p><p>Muốn dùng khi mất mạng, bấm <strong>Dùng offline</strong> và tải đủ bộ OCR. Trình duyệt có thể thu hồi dữ liệu cache nếu thiếu dung lượng.</p></div><div class="modal-actions"><a class="button secondary" href="./downloads/kitora-local.zip" download>Tải ứng dụng chạy trên máy</a></div>`);}
function showAbout(){showModal('Kitora',`<div class="modal-copy"><p>Bộ công cụ riêng cho những việc văn phòng hằng ngày: đọc bản scan, xử lý PDF, đổi ảnh và làm việc với văn bản tiếng Việt.</p><p><strong>Phiên bản 2.3 có ${toolsList.length} công cụ trong ${categories.length} nhóm.</strong> PDF, OCR, ảnh, Excel, video, âm thanh, QR, văn bản, tính toán và tiện ích IT dùng chung một không gian. Xóa nền AI chạy trực tiếp trong trình duyệt. Bộ OCR nâng cao PaddleOCR/Qwen được cung cấp qua bộ cài trên máy tính.</p><p>Mã nguồn nằm trong gói tải về để bạn tiếp tục chỉnh sửa, tự triển khai và phát triển.</p></div><div class="modal-actions"><a class="button primary" href="./downloads/kitora-local.zip" download>Tải mã nguồn & bộ chạy local</a><a class="button secondary" href="./THIRD_PARTY_NOTICES.md" target="_blank" rel="noopener">Thư viện & giấy phép</a></div>`);}

async function registerWorker(){if(!('serviceWorker'in navigator)||!isSecureContext)return;try{state.sw=await navigator.serviceWorker.register('./sw.js',{scope:'./'});await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Bộ lưu offline chưa sẵn sàng.")),12000))]);}catch(error){state.swError=error.message;} }
function workerMessage(message){return new Promise((resolve,reject)=>{const sw=navigator.serviceWorker.controller||state.sw?.active;if(!sw){reject(new Error('Bộ lưu offline chưa sẵn sàng. Tải lại trang rồi thử lại.'));return;}const channel=new MessageChannel();const timer=setTimeout(()=>reject(new Error('Không nhận được trạng thái lưu offline.')),60000);channel.port1.onmessage=e=>{clearTimeout(timer);e.data?.error?reject(new Error(e.data.error)):resolve(e.data);};sw.postMessage(message,[channel.port2]);});}
async function refreshOffline(){try{const result=await engine.offlineStatus();state.offline=result.ready&&!!navigator.serviceWorker?.controller;$('offlineLabel').textContent=state.offline?'Đã lưu gói cơ bản':'Dùng offline';$('offlineButton').classList.toggle('ready',state.offline);return result;}catch{return null;}}
async function showOffline(){
 showModal('Mang Kitora theo bạn',`<div class="modal-copy"><p>Lưu ứng dụng, bộ nhận dạng tiếng Việt/Anh và các bộ xử lý vào trình duyệt để tiếp tục làm việc khi mất mạng. Dung lượng chính xác được hiển thị khi kiểm tra gói tải.</p><div class="offline-asset-list"><div><span data-icon="check"></span>Giao diện và ${toolsList.filter(tool=>tool.mode!=='optional-ai').length} công cụ cơ bản</div><div><span data-icon="check"></span>OCR tiếng Việt + tiếng Anh</div><div><span data-icon="check"></span>PDF, Excel, QR, ảnh, video và âm thanh</div></div><div class="offline-progress"><div id="offlineProgressBar"></div></div><p id="offlineStatusMessage">Đang kiểm tra dữ liệu đã lưu...</p><div class="modal-notice">Bộ Xóa nền AI được tải và lưu riêng ngay trong công cụ đó. Gói cơ bản không gồm trọng số PaddleOCR-VL/Qwen. Chỉ báo “sẵn sàng” sau khi lưu đủ tài nguyên. Nếu trình duyệt xóa cache hoặc dùng chế độ riêng tư, bạn cần tải lại.</div></div><div class="modal-actions"><button class="button primary" id="downloadOffline"><span data-icon="download"></span>Tải để dùng offline</button><button class="button secondary" id="installApp" ${state.installEvent?'':'hidden'}>Cài Kitora</button><a class="button secondary" href="./downloads/kitora-local.zip" download>Tải bản chạy trên máy</a></div>`,'LÀM VIỆC KHÔNG CẦN MẠNG');
 const status=await refreshOffline();if(!$('offlineStatusMessage'))return;$('offlineStatusMessage').textContent=state.offline?'Đã lưu đủ gói cơ bản. Bộ Xóa nền AI có trạng thái lưu riêng trong công cụ.':status?`Đã lưu ${formatBytes(status.cachedBytes||0)} / ${formatBytes(status.bytes||0)}.`:'Trình duyệt cần kết nối mạng để tải lần đầu.';
 $('downloadOffline').disabled=state.preparing;$('downloadOffline').onclick=async()=>{
  if(state.preparing)return;state.preparing=true;$('downloadOffline').disabled=true;
  try{await registerWorker();await workerMessage({type:'CACHE_SHELL'});await engine.prepareOffline(event=>{if($('offlineProgressBar'))$('offlineProgressBar').style.width=Math.round(event.progress*100)+'%';if($('offlineStatusMessage'))$('offlineStatusMessage').textContent=`${event.message} · ${formatBytes(event.bytes||0)}`;});await refreshOffline();if($('offlineStatusMessage'))$('offlineStatusMessage').textContent='Đã lưu đầy đủ gói cơ bản. Bộ Xóa nền AI có trạng thái offline riêng.';toast('Đã lưu ứng dụng và các bộ xử lý để dùng offline.');}
  catch(error){if($('offlineStatusMessage'))$('offlineStatusMessage').textContent=error.message;toast(error.message,true);}finally{state.preparing=false;if($('downloadOffline'))$('downloadOffline').disabled=false;}
 };
 if($('installApp'))$('installApp').onclick=async()=>{if(state.installEvent){await state.installEvent.prompt();state.installEvent=null;$('installApp').hidden=true;}};
}

async function openTool(id,initialFiles=[]){
 const tool=catalog.getTool(id);if(!tool)return;catalog.record(id);
 if(id==='ocr'){location.hash='ocr';$('modal').close();if(initialFiles.length)await addFiles(initialFiles);return;}
 if(catalog.owners.has(id)){
  showModal(tool.title,'<div class="tool-workspace"><div class="tool-loading">Đang mở công cụ…</div></div>',catalog.categoryName(tool.category).toUpperCase()+' / TRÊN THIẾT BỊ');
  $('modal').classList.add('wide-modal');const host=$('modalBody').firstElementChild;const epoch=modalEpoch;
  try{const cleanup=await catalog.owners.get(id).mountTool(id,host,{notify:toast,download:downloadBlob,escape:escapeHtml,icon,loadScript,getPdfLib,exports:output,engine},initialFiles);if(epoch!==modalEpoch){cleanup?.();return;}activeModalCleanup=typeof cleanup==='function'?cleanup:null;hydrateIcons(host);}catch(error){if(epoch===modalEpoch){host.replaceChildren();const note=document.createElement('p');note.className='pk-error';note.textContent=error.message;host.append(note);}}
  return;
 }
 if(['merge','split'].includes(id))pdfTool(tool);
 else if(id.endsWith('-image'))imageTool(tool);
 else if(id==='password')passwordTool(tool);
 else textTool(tool);
 if(initialFiles.length){
  const picker=$('pdfFiles')||$('imageFile');
  if(picker){const transfer=new DataTransfer();for(const file of picker.multiple?initialFiles:initialFiles.slice(0,1))transfer.items.add(file);picker.files=transfer.files;picker.dispatchEvent(new Event('change'));}
  else if($('toolInput')){const field=$('toolInput'),epoch=modalEpoch;if(initialFiles[0].size>2*1024*1024){toast('Tệp văn bản vượt 2 MB. Hãy chọn phần nội dung nhỏ hơn.',true);return;}const value=await initialFiles[0].text();if(epoch===modalEpoch){field.value=value;field.dispatchEvent(new Event('input'));}}
 }
}

function textTool(tool){
 const caseOptions=tool.id==='case'?'<div><label for="caseMode">Kiểu chữ</label><select id="caseMode"><option value="upper">CHỮ HOA</option><option value="lower">chữ thường</option><option value="title">Viết Hoa Đầu Từ</option><option value="sentence">Viết hoa đầu câu</option></select></div>':'';
 const jsonOptions=tool.id==='json'?'<div><label for="jsonIndent">Định dạng</label><select id="jsonIndent"><option value="2">Căn lề 2 dấu cách</option><option value="4">Căn lề 4 dấu cách</option><option value="0">Thu gọn</option></select></div>':'';
 showModal(tool.title,`<div class="modal-form"><div><label for="toolInput">Văn bản của bạn</label><textarea id="toolInput" placeholder="Dán nội dung vào đây..." spellcheck="false"></textarea></div>${caseOptions}${jsonOptions}<div id="toolStats" class="stats-grid" ${tool.id==='count'?'':'hidden'}></div><div ${tool.id==='count'?'hidden':''}><label for="toolOutput">Kết quả</label><textarea id="toolOutput" readonly placeholder="Kết quả sẽ xuất hiện ở đây..."></textarea></div><p id="toolMessage" class="tool-message"></p><div class="modal-actions" ${tool.id==='count'?'hidden':''}><button class="button primary" id="copyTool">Sao chép kết quả</button><button class="button secondary" id="downloadTool">Tải file</button></div></div>`,'CÔNG CỤ / XỬ LÝ TRÊN THIẾT BỊ');
 const process=()=>{const input=$('toolInput').value;$('toolMessage').textContent='';try{let result=input;switch(tool.id){case'unaccent':result=textTools.removeVietnameseMarks(input);break;case'case':result=textTools.changeCase(input,$('caseMode').value);break;case'spaces':result=textTools.normalizeSpaces(input);break;case'json':result=input.trim()?textTools.formatJson(input,Number($('jsonIndent').value)):'';break;case'count':{const s=textTools.wordStats(input);$('toolStats').innerHTML=[['Từ',s.words],['Ký tự',s.characters],['Không khoảng trắng',s.charactersNoSpaces],['Dòng',s.lines],['Đoạn',s.paragraphs],['Phút đọc ước tính',s.readingMinutes]].map(([name,value])=>`<div><strong>${value}</strong>${name}</div>`).join('');$('toolMessage').textContent='Từ được đếm theo khoảng trắng; thời gian đọc là ước tính.';break;}}$('toolOutput').value=result;}catch(error){$('toolOutput').value='';$('toolMessage').textContent=error.message;$('toolMessage').classList.add('error');}};
 $('toolInput').addEventListener('input',process);if($('caseMode'))$('caseMode').onchange=process;if($('jsonIndent'))$('jsonIndent').onchange=process;$('copyTool').onclick=async()=>{try{await textTools.copyText($('toolOutput').value);toast('Đã sao chép.');}catch(e){toast(e.message,true);}};$('downloadTool').onclick=()=>downloadBlob(new Blob([$ ('toolOutput').value],{type:tool.id==='json'?'application/json;charset=utf-8':'text/plain;charset=utf-8'}),`Kitora-${tool.id}.${tool.id==='json'?'json':'txt'}`);process();
}
function passwordTool(tool){showModal(tool.title,`<div class="modal-form"><div><label for="passwordLength">Số ký tự (8–128)</label><input id="passwordLength" type="number" min="8" max="128" value="20"></div><label class="toggle-row"><span>Thêm ký tự đặc biệt</span><input id="passwordSymbols" type="checkbox" checked><span class="switch"></span></label><output id="passwordOutput" class="tool-output" style="font-family:monospace;font-size:21px;letter-spacing:1px"></output><div class="modal-actions"><button class="button primary" id="generatePassword">Tạo mật khẩu mới</button><button class="button secondary" id="copyPassword">Sao chép</button></div><p class="modal-copy">Mật khẩu tạo bằng bộ sinh số ngẫu nhiên của trình duyệt. Kitora không lưu mật khẩu này.</p></div>`,'BẢO MẬT / TRÊN THIẾT BỊ');const generate=()=>{try{$('passwordOutput').textContent=textTools.generateStrongPassword(Number($('passwordLength').value),{symbols:$('passwordSymbols').checked});}catch(e){toast(e.message,true);}};$('generatePassword').onclick=generate;$('copyPassword').onclick=async()=>{try{await textTools.copyText($('passwordOutput').textContent);toast('Đã sao chép mật khẩu.');}catch(e){toast(e.message,true);}};generate();}
function pdfTool(tool){
 const merge=tool.id==='merge';let files=[];
 showModal(tool.title,`<div class="modal-copy"><p>${merge?'Chọn nhiều PDF rồi dùng nút lên/xuống để sắp thứ tự ghép.':'Chọn PDF và nhập trang muốn lấy, ví dụ 1-3, 5.'} Tài liệu được xử lý ngay trên máy.</p></div><div class="modal-form"><input id="pdfFiles" aria-label="Chọn tệp PDF" type="file" accept="application/pdf" ${merge?'multiple':''}><div id="pdfFilesList"></div>${merge?'':'<div><label for="splitRange">Trang cần lấy</label><input id="splitRange" placeholder="Ví dụ 1-3, 5"></div>'}<div id="pdfMessage" class="tool-message"></div><button class="button primary" id="pdfRun" disabled>${merge?'Ghép và tải PDF':'Tách và tải PDF'}</button></div>`,'PDF / XỬ LÝ TRÊN THIẾT BỊ');
 const review=attachPdfInlineReview($('modalBody'),{engine,getPdfLib},merge?'merge':'split');
 activeModalCleanup=()=>review.cleanup();
 const render=()=>{$('pdfFilesList').innerHTML=files.map((f,i)=>`<div class="file-item"><span class="file-item-icon">${icon('file')}</span><div><strong>${escapeHtml(f.name)}</strong><small>${formatBytes(f.size)}</small></div>${merge?`<button class="icon-button small-action" data-pdf-up="${i}" aria-label="Chuyển ${escapeHtml(f.name)} lên" ${i===0?'disabled':''}>Lên</button><button class="icon-button small-action" data-pdf-down="${i}" aria-label="Chuyển ${escapeHtml(f.name)} xuống" ${i===files.length-1?'disabled':''}>Xuống</button>`:''}<button class="icon-button" data-pdf-remove="${i}" aria-label="Bỏ ${escapeHtml(f.name)}">${icon('close')}</button></div>`).join('');$('pdfRun').disabled=merge?files.length<2:!files.length;};
 $('pdfFiles').onchange=e=>{const incoming=[...e.target.files];if(incoming.some(f=>f.size>30*1024*1024)){toast('Mỗi PDF tối đa 30 MB.',true);return;}if(incoming.some(f=>!f.name.toLowerCase().endsWith('.pdf')&&f.type!=='application/pdf')){toast('Chỉ chọn PDF.',true);return;}files=merge?[...files,...incoming].slice(0,20):incoming.slice(0,1);render();review.refresh(files);};
 $('pdfFilesList').onclick=e=>{const up=e.target.closest('[data-pdf-up]'),down=e.target.closest('[data-pdf-down]'),remove=e.target.closest('[data-pdf-remove]');if(up){const i=Number(up.dataset.pdfUp);[files[i-1],files[i]]=[files[i],files[i-1]];}if(down){const i=Number(down.dataset.pdfDown);[files[i+1],files[i]]=[files[i],files[i+1]];}if(remove)files.splice(Number(remove.dataset.pdfRemove),1);render();review.refresh(files);};
 $('pdfRun').onclick=async()=>{const run=$('pdfRun'),message=$('pdfMessage');run.disabled=true;message.textContent='Đang xử lý PDF trên thiết bị...';try{const lib=await getPdfLib();const result=await lib.PDFDocument.create();let count=0;for(const file of files){const doc=await lib.PDFDocument.load(await file.arrayBuffer());const pages=merge?doc.getPageIndices():engine.parsePageRange($('splitRange').value,doc.getPageCount(),100).map(n=>n-1);count+=pages.length;if(count>200)throw new Error('Tối đa 200 trang cho một lần ghép. Hãy chia nhỏ tài liệu.');for(const page of await result.copyPages(doc,pages))result.addPage(page);}downloadBlob(new Blob([await result.save()],{type:'application/pdf'}),merge?'Kitora-ghep-PDF.pdf':filenameBase(files[0].name)+'-tach.pdf');message.textContent=`Đã tạo PDF gồm ${count} trang.`;toast('Đã tạo PDF để tải về.');}catch(error){message.textContent=/encrypt|password/i.test(error.message)?'PDF có mật khẩu. Hãy mở khóa bản sao bằng mật khẩu của bạn trước.':error.message;message.classList.add('error');}finally{run.disabled=false;}};
}
function imageTool(tool){
 let file=null;let image=null;let url=null;let imageSelection=0;let imageClosed=false;const resizing=tool.id==='resize-image',compression=tool.id==='compress-image';
 showModal(tool.title,`<div class="modal-copy"><p>${resizing?'Giữ tỷ lệ ảnh gốc, thay đổi chiều rộng theo nhu cầu.':compression?'Xuất JPG hoặc WEBP với mức chất lượng bạn chọn. Kết quả có thể lớn hơn ảnh gốc nếu nguồn đã được tối ưu.':'Chuyển PNG, JPG hoặc WEBP thành định dạng bạn cần.'} Ảnh trong suốt xuất JPG sẽ có nền trắng.</p></div><div class="modal-form"><input id="imageFile" type="file" accept="image/png,image/jpeg,image/webp,image/bmp" aria-label="Chọn hình ảnh"><img id="imagePreview" class="tool-image-preview" alt="Ảnh được chọn" hidden><div class="tool-options-row"><div><label for="imageFormat">Định dạng xuất</label><select id="imageFormat">${compression?'':'<option value="image/png">PNG</option>'}<option value="image/jpeg" ${compression?'selected':''}>JPG</option><option value="image/webp">WEBP</option></select></div><div ${resizing?'':'hidden'}><label for="imageWidth">Chiều rộng (px)</label><input id="imageWidth" type="number" min="16" max="8000" value="1200"></div><div><label for="imageQuality">Chất lượng JPG/WEBP (%)</label><input id="imageQuality" type="number" min="10" max="100" value="80"></div></div><div id="imageMessage" class="tool-message"></div><button class="button primary" id="imageRun" disabled>Xử lý và tải ảnh</button></div>`,'HÌNH ẢNH / XỬ LÝ TRÊN THIẾT BỊ');
 const cleanup=()=>{if(url)URL.revokeObjectURL(url);};activeModalCleanup=()=>{imageClosed=true;imageSelection++;cleanup();};
 $('imageFile').onchange=async e=>{const selected=e.target.files[0];if(!selected)return;const selectedGeneration=++imageSelection;const controls=['imageWidth','imageQuality','imageFormat'];controls.forEach(id=>$(id).disabled=true);$('imageRun').disabled=true;$('imageMessage').textContent='Đang mở ảnh...';try{if(selected.size>30*1024*1024)throw new Error('Ảnh tối đa 30 MB.');cleanup();url=URL.createObjectURL(selected);const img=new Image();img.src=url;await img.decode();if(imageClosed||selectedGeneration!==imageSelection)return;if(img.naturalWidth*img.naturalHeight>40000000)throw new Error('Ảnh vượt 40 megapixel. Hãy giảm kích thước trước.');file=selected;image=img;$('imagePreview').src=url;$('imagePreview').hidden=false;$('imageWidth').value=Math.min(img.naturalWidth,1200);$('imageMessage').textContent=`Ảnh gốc: ${img.naturalWidth} × ${img.naturalHeight} px · ${formatBytes(file.size)}`;$('imageRun').disabled=false;}catch(error){if(imageClosed||selectedGeneration!==imageSelection)return;file=null;image=null;$('imageRun').disabled=true;$('imageMessage').textContent=error.message;}finally{if(!imageClosed&&selectedGeneration===imageSelection)controls.forEach(id=>$(id).disabled=false);}};
 $('imageRun').onclick=async()=>{if(!file||!image)return;const run=$('imageRun');run.disabled=true;try{const width=resizing?Number($('imageWidth').value):image.naturalWidth;const quality=Number($('imageQuality').value);if(!Number.isInteger(width)||width<16||width>8000)throw new Error('Chiều rộng phải từ 16 đến 8000 px.');if(!Number.isFinite(quality)||quality<10||quality>100)throw new Error('Chất lượng phải từ 10% đến 100%.');const height=Math.round(width*image.naturalHeight/image.naturalWidth);if(width*height>40000000)throw new Error('Ảnh kết quả vượt 40 megapixel.');const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');const type=$('imageFormat').value;if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);}ctx.drawImage(image,0,0,width,height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,type,quality/100));canvas.width=1;canvas.height=1;if(!blob)throw new Error('Không tạo được ảnh.');if(blob.type!==type)throw new Error('Trình duyệt chưa hỗ trợ định dạng này. Chọn PNG hoặc JPG.');const ext=type.split('/')[1].replace('jpeg','jpg');downloadBlob(blob,filenameBase(file.name)+'-Kitora.'+ext);$('imageMessage').textContent=`Đã xuất ${width} × ${height} px · ${formatBytes(blob.size)} (${blob.size<=file.size?'giảm':'tăng'} ${Math.abs((1-blob.size/file.size)*100).toFixed(1)}% so với gốc).`;toast('Ảnh đã sẵn sàng trong mục tải xuống.');}catch(error){$('imageMessage').textContent=error.message;toast(error.message,true);}finally{run.disabled=false;}};
}

catalog.mount();
hydrateIcons();
$('modal').addEventListener('close',cleanModal);
window.addEventListener('hashchange',route);route();
$('menuButton').onclick=()=>{const open=$('sidebar').classList.toggle('open');$('menuButton').setAttribute('aria-expanded',String(open));};$('sidebarScrim').onclick=closeSidebar;
$('closeModal').onclick=()=>$('modal').close();$('modal').addEventListener('click',event=>{if(event.target===$('modal')){const rect=$('modal').getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)$('modal').close();}});
document.addEventListener('click',event=>{const action=event.target.closest('[data-action]');if(action){({privacy:showPrivacy,help:showHelp,about:showAbout,'local-ai':showLocalHelp}[action.dataset.action])?.();}const tool=event.target.closest('[data-tool]');if(tool)openTool(tool.dataset.tool);});
$('searchButton').onclick=()=>{location.hash='home';setTimeout(()=>$('toolSearch').focus(),0);};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!$('modal').open){e.preventDefault();$('searchButton').click();}if(e.key==='Escape')closeSidebar();});
$('chooseFilesButton').onclick=e=>{e.stopPropagation();$('fileInput').click();};$('dropZone').onclick=()=>{if(!state.busy)$('fileInput').click();};$('dropZone').onkeydown=e=>{if(e.target===$('dropZone')&&['Enter',' '].includes(e.key)){e.preventDefault();if(!state.busy)$('fileInput').click();}};$('fileInput').onchange=async e=>{await addFiles([...e.target.files]);e.target.value='';};
for(const type of ['dragenter','dragover'])$('dropZone').addEventListener(type,e=>{e.preventDefault();$('dropZone').classList.add('dragging');});for(const type of ['dragleave','drop'])$('dropZone').addEventListener(type,e=>{e.preventDefault();$('dropZone').classList.remove('dragging');});$('dropZone').addEventListener('drop',e=>addFiles([...e.dataTransfer.files]));
$('sampleButton').onclick=async()=>{try{await addFiles([await sampleFile()]);toast('Đã thêm bản scan mẫu. Bấm “Bắt đầu nhận dạng” để thử.');}catch(e){toast(e.message,true);}};
$('fileList').onclick=e=>{if(state.busy)return;const remove=e.target.closest('[data-remove-file]');if(remove){state.files=state.files.filter(f=>f.id!==Number(remove.dataset.removeFile));renderFiles();}const rotate=e.target.closest('[data-rotate-file]');if(rotate){const file=state.files.find(f=>f.id===Number(rotate.dataset.rotateFile));if(file){file.rotation=(file.rotation+90)%360;renderFiles();}}};
$('clearButton').onclick=confirmClear;document.querySelectorAll('[name=engine]').forEach(el=>el.addEventListener('change',()=>selectEngine(el.value)));$('startButton').onclick=runOCR;$('cancelButton').onclick=()=>{state.controller?.abort();engine.cancelRecognition();};$('resultsTab').onclick=()=>$('resultsSection').scrollIntoView({behavior:'smooth'});
$('prevPage').onclick=()=>showPage(Math.max(0,state.current-1));$('nextPage').onclick=()=>showPage(Math.min(state.pages.length-1,state.current+1));
$('resultText').addEventListener('input',()=>{const page=state.pages[state.current];if(!page)return;page.text=$('resultText').value;page.edited=true;page.tables=[];page.words=[];page.blocks=[];page.confidence=null;page.markdown=page.text;state.dirty=true;$('confidenceBadge').textContent='Văn bản đã chỉnh sửa';$('uncertainPanel').hidden=true;$('wordHighlights').replaceChildren();$('editStatus').textContent='Đã sửa trong phiên';updateTextStats();});
$('resultText').addEventListener('keydown',e=>{if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();const el=e.currentTarget;el.setRangeText('\t',el.selectionStart,el.selectionEnd,'end');el.dispatchEvent(new Event('input'));}});
$('rotateButton').onclick=()=>{state.viewRotation=(state.viewRotation+90)%360;$('previewImageWrap').style.transform=`rotate(${state.viewRotation}deg)`;$('wordHighlights').replaceChildren();};
$('copyButton').onclick=async()=>{try{await textTools.copyText(output.pagesText(state.pages));toast('Đã sao chép văn bản của tất cả trang.');}catch(e){toast(e.message,true);}};$('exportButton').onclick=exportResults;$('aiReviewButton').onclick=reviewWithAI;
$('offlineButton').onclick=showOffline;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();state.installEvent=e;});window.addEventListener('beforeunload',e=>{if(state.busy||state.dirty){e.preventDefault();e.returnValue='';}});window.addEventListener('pagehide',()=>engine.dispose());
registerWorker().then(refreshOffline);checkLocal();
