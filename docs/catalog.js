import * as documents from './modules/documents.js';
import * as data from './modules/data-business.js';
import * as text from './modules/text-dev-calc.js';
import * as media from './modules/media.js';
import * as background from './modules/background.js';

export const categories = [
 ['pdf','PDF & OCR','file'],['image','Hình ảnh','image'],['data','Excel & dữ liệu','table'],
 ['text','Văn bản tiếng Việt','type'],['video','Video','film'],['audio','Âm thanh','music'],
 ['qr','Mã QR','qr'],['business','Kinh doanh','briefcase'],['dev','Lập trình','code'],
 ['security','Bảo mật','shield'],['math','Tính toán','calculator'],['time','Ngày & giờ','clock'],['network','Mạng & IP','network']
].map(([id,title,icon])=>({id,title,icon}));

export function fileKinds(file) {
 const extension=file.name.split('.').pop().toLowerCase(),mime=file.type||'';
 if(extension==='pdf'||mime==='application/pdf')return ['pdf'];
 if(extension==='svg')return ['svg'];
 if(/^(png|jpe?g|webp|gif|bmp|ico|avif|tiff?)$/.test(extension)||mime.startsWith('image/'))return ['image'];
 if(/^(xlsx|xlsm|xls|ods)$/.test(extension))return ['spreadsheet'];
 if(/^(csv|tsv)$/.test(extension))return ['csv','text'];
 if(/^(json|jsonl|ndjson)$/.test(extension))return ['json','text'];
 if(/^(mp4|webm|mov|mkv|avi|m4v|mpeg|mpg)$/.test(extension)||mime.startsWith('video/'))return ['video'];
 if(/^(mp3|wav|m4a|aac|ogg|flac|opus|aiff)$/.test(extension)||mime.startsWith('audio/'))return ['audio'];
 if(/^(txt|md|xml|yaml|yml|html|css|js|ts|log|srt)$/.test(extension)||mime.startsWith('text/'))return ['text'];
 return ['file'];
}
const kindLabels={pdf:'PDF',image:'Hình ảnh',svg:'Ảnh SVG',spreadsheet:'Bảng tính',csv:'Bảng CSV / TSV',json:'Dữ liệu JSON',video:'Video',audio:'Âm thanh',text:'Văn bản',file:'Tệp'};
const clean=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
const bytes=n=>n<1048576?`${Math.round(n/1024)} KB`:`${(n/1048576).toFixed(1)} MB`;

export function createCatalog(baseTools,context) {
 const {$=id=>document.getElementById(id),icon,escape:esc,notify,onOpen}=context;
 const owners=new Map(),seen=new Set();
 const modules=[documents,data,text,media,background];
 const tools=[...baseTools,...modules.flatMap(module=>module.toolDefinitions.map(tool=>{owners.set(tool.id,module);return tool;}))];
 for(const tool of tools){if(seen.has(tool.id))throw new Error(`Mã công cụ bị trùng: ${tool.id}`);seen.add(tool.id);}
 const load=(key)=>{try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value.filter(id=>seen.has(id)):[];}catch{return [];}};
 let favorites=new Set(load('phuckit-favorites-v2')),recent=load('phuckit-recent-v2');
 let filter='all',limit=36,staged=[],query='';
 const persist=()=>{try{localStorage.setItem('phuckit-favorites-v2',JSON.stringify([...favorites]));localStorage.setItem('phuckit-recent-v2',JSON.stringify(recent));}catch{}};
 const counts=Object.fromEntries(categories.map(category=>[category.id,tools.filter(tool=>tool.category===category.id).length]));
 const categoryName=id=>categories.find(c=>c.id===id)?.title||'Công cụ';
 const getTool=id=>tools.find(t=>t.id===id);
 const accepts=(tool,file)=>{const allowed=tool.accept||[];return allowed.includes('file')||allowed.includes('any')||fileKinds(file).some(k=>allowed.includes(k));};
 function card(tool){return `<article class="tool-card" data-cat="${tool.category}"><button class="tool-card-open" data-tool="${tool.id}"><span class="tool-card-icon">${icon(tool.icon)}</span><span class="tool-card-category">${esc(categoryName(tool.category))}</span><strong>${esc(tool.title)}</strong><p>${esc(tool.description)}</p><span class="tool-card-link">Mở công cụ ${icon('arrow-right')}</span></button><button class="favorite-button ${favorites.has(tool.id)?'is-favorite':''}" data-favorite="${tool.id}" aria-label="${favorites.has(tool.id)?'Bỏ yêu thích':'Yêu thích'}: ${esc(tool.title)}" aria-pressed="${favorites.has(tool.id)}">${icon('star')}</button></article>`;}
 function render(){
  query=clean($('toolSearch').value).trim();const terms=query.split(/\s+/).filter(Boolean);
  let list=tools.filter(tool=>(filter==='all'||tool.category===filter||(filter==='favorites'&&favorites.has(tool.id))||(filter==='recent'&&recent.includes(tool.id)))&&terms.every(term=>clean([tool.title,tool.description,...(tool.tags||[])].join(' ')).includes(term)));
  if(filter==='recent')list.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id));
  $('toolGrid').innerHTML=list.slice(0,limit).map(card).join('');
  $('emptySearch').hidden=!!list.length;
  $('emptySearch').textContent=filter==='favorites'?'Bấm ngôi sao trên công cụ để thêm vào mục yêu thích.':filter==='recent'?'Công cụ bạn mở sẽ xuất hiện tại đây.':'Chưa thấy công cụ phù hợp. Thử tên file hoặc tác vụ: ghép PDF, Excel, VietQR, cắt video…';
  $('catalogHeading').textContent=filter==='favorites'?'Công cụ yêu thích':filter==='recent'?'Bạn vừa sử dụng':filter==='all'?'Tất cả công cụ':categoryName(filter);
  $('searchResults').textContent=`${list.length} công cụ${query?' phù hợp':''}`;
  $('showMoreTools').hidden=list.length<=limit;$('showMoreTools').textContent=`Xem thêm ${Math.min(36,list.length-limit)} công cụ`;
  document.querySelectorAll('[data-filter]').forEach(el=>{el.classList.toggle('active',el.dataset.filter===filter);el.setAttribute('aria-pressed',String(el.dataset.filter===filter));});
  $('favoritesCount').textContent=favorites.size;
 }
 function setFilter(value){filter=['all','favorites','recent',...categories.map(c=>c.id)].includes(value)?value:'all';limit=36;render();}
 function stageFiles(files){
  staged=[...files].filter(f=>f.size).slice(0,20);
  if(files.length>20)notify('Đã chọn 20 file đầu tiên. Mỗi công cụ sẽ kiểm tra giới hạn riêng.');
  $('smartResult').hidden=!staged.length;if(!staged.length)return;
  $('smartFiles').innerHTML=staged.map(file=>`<div class="smart-file">${icon(fileKinds(file)[0]==='image'?'image':fileKinds(file)[0]==='video'?'film':fileKinds(file)[0]==='audio'?'music':'file')}<span><strong>${esc(file.name)}</strong><small>${kindLabels[fileKinds(file)[0]]} · ${bytes(file.size)}</small></span></div>`).join('');
  const allMatches=tools.filter(tool=>staged.some(file=>accepts(tool,file)));
  const priority=['ocr','doc-review','merge','data-view','data-compare','img-remove-background','compress-image','media-video-trim','media-video-audio','media-audio-trim','qr-read','img-svg-png','doc-text','json'];
  allMatches.sort((a,b)=>(priority.includes(a.id)?priority.indexOf(a.id):999)-(priority.includes(b.id)?priority.indexOf(b.id):999));
  $('smartSuggestions').innerHTML=allMatches.slice(0,10).map(tool=>`<button class="suggestion-button" data-staged-tool="${tool.id}">${icon(tool.icon)}${esc(tool.title)}${icon('arrow-right')}</button>`).join('');
  $('smartSummary').textContent=allMatches.length?`Bạn muốn làm gì với ${staged.length===1?'file này':staged.length+' file này'}?`:'Chưa có công cụ đọc trực tiếp định dạng này. Bạn vẫn có thể tìm công cụ theo tác vụ ở dưới.';
  $('smartHint').textContent=staged.some(f=>/\.xls$/i.test(f.name))?'File Excel .xls cũ cần lưu thành .xlsx trước khi mở.':staged.some(f=>/\.(heic|heif)$/i.test(f.name))?'Đổi ảnh HEIC thành JPG trên thiết bị trước khi xử lý.':'File đang ở trong bộ nhớ phiên này. Chọn công cụ để đưa các file phù hợp vào xử lý.';
 }
 function mount(){
  document.querySelectorAll('[data-tool-count]').forEach(el=>el.textContent=tools.length);
  document.querySelectorAll('[data-category-count]').forEach(el=>el.textContent=categories.filter(c=>counts[c.id]).length);
  $('categoryNav').innerHTML=categories.filter(c=>counts[c.id]).map(c=>`<a href="#home/${c.id}" data-category="${c.id}"><span>${icon(c.icon)}</span>${esc(c.title)}<span class="nav-count">${counts[c.id]}</span></a>`).join('');
  $('filterChips').innerHTML=[{id:'all',title:'Tất cả',icon:'grid'},...categories.filter(c=>counts[c.id])].map(c=>`<button data-filter="${c.id}" aria-pressed="false">${icon(c.icon)}${esc(c.title)}<span>${c.id==='all'?tools.length:counts[c.id]}</span></button>`).join('');
  $('popularTools').innerHTML=['ocr','merge','data-compare','img-remove-background','qr-vietqr','media-video-trim'].map(id=>getTool(id)).filter(Boolean).map(tool=>`<button data-tool="${tool.id}"><span class="popular-icon">${icon(tool.icon)}</span><span>${esc(tool.title)}</span>${icon('arrow-right')}</button>`).join('');
  $('toolSearch').addEventListener('input',()=>{limit=36;render();});
  $('showMoreTools').onclick=()=>{limit+=36;render();};
  $('catalogReset').onclick=()=>{$('toolSearch').value='';location.hash='home';setFilter('all');};
  document.addEventListener('click',event=>{
   const favorite=event.target.closest('[data-favorite]');if(favorite){const id=favorite.dataset.favorite;favorites.has(id)?favorites.delete(id):favorites.add(id);persist();render();}
   const choice=event.target.closest('[data-filter]');if(choice){const target=choice.dataset.filter;location.hash=target==='all'?'home':'home/'+target;setFilter(target);}
   const suggestion=event.target.closest('[data-staged-tool]');if(suggestion)onOpen(suggestion.dataset.stagedTool,staged.filter(file=>accepts(getTool(suggestion.dataset.stagedTool),file)));
  });
  $('smartChoose').onclick=()=>$('smartFileInput').click();$('smartFileInput').onchange=e=>{stageFiles(e.target.files);e.target.value='';};
  $('clearSmartFiles').onclick=()=>{staged=[];$('smartResult').hidden=true;$('smartFiles').replaceChildren();$('smartSuggestions').replaceChildren();};
  const drop=$('smartDrop');for(const type of ['dragenter','dragover'])drop.addEventListener(type,e=>{e.preventDefault();drop.classList.add('dragging');});
  for(const type of ['dragleave','drop'])drop.addEventListener(type,e=>{e.preventDefault();drop.classList.remove('dragging');});drop.addEventListener('drop',e=>stageFiles(e.dataTransfer.files));
  render();
 }
 function record(id){recent=[id,...recent.filter(item=>item!==id)].slice(0,20);persist();if(filter==='recent')render();}
 return {tools,owners,mount,render,setFilter,record,categoryName,getTool,counts};
}
