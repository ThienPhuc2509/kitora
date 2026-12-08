
const STYLE='[data-pdf-preview]{border:1px solid #dce4f0;border-radius:12px;background:#f7faff;padding:13px;margin:16px 0;color:#263b54}[data-pdf-preview] .pv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(106px,1fr));gap:8px;max-height:350px;overflow:auto;margin:12px 0}[data-pdf-preview] .pv-card{background:white;border:2px solid #d9e4f0;border-radius:9px;padding:6px;text-align:center;color:#30445e;cursor:pointer}[data-pdf-preview] .pv-card.selected{border-color:#3177c5;background:#e5f2ff}[data-pdf-preview] .pv-card.deleted{border-color:#db5959;background:#fff0f0}[data-pdf-preview] .pv-card img{width:100%;height:112px;object-fit:contain;display:block}[data-pdf-preview] .pv-card small{display:block;font-size:11px;overflow-wrap:anywhere}[data-pdf-preview] .pv-card strong{font-size:12px}[data-pdf-preview] .pv-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}[data-pdf-preview] .pv-bar button,[data-pdf-preview] .pv-arrows button{background:white;border:1px solid #bed1e7;border-radius:7px;padding:7px 10px;color:#245583;cursor:pointer}[data-pdf-preview] .pv-arrows{display:flex;justify-content:center;gap:5px;margin-top:4px}[data-pdf-preview] .pv-large{display:flex;align-items:center;justify-content:center;min-height:200px;max-height:400px;background:#eff3f9;border:1px solid #dbe5ef;border-radius:8px;overflow:auto}[data-pdf-preview] .pv-large img{max-width:100%;max-height:380px;object-fit:contain;box-shadow:0 3px 13px #0002}[data-pdf-preview] .pv-hint{font-size:12px;color:#657994;line-height:1.6;margin:8px 0}@media(max-width:550px){[data-pdf-preview] .pv-grid{grid-template-columns:repeat(3,minmax(0,1fr))}[data-pdf-preview] .pv-card img{height:82px}}';
const rangeModes=new Set(['split','remove','rotate','reorder','crop','duplicate','watermark','page-numbers','to-images','split-files','text','word','signature']);
const allModes=new Set(['split','rotate','reorder','crop','duplicate','watermark','page-numbers','to-images','split-files','text','word']);
export function attachPdfInlineReview(host,context,op){
 const anchor=host.querySelector('[data-list]')||host.querySelector('#pdfFilesList');if(!anchor)return {refresh:async()=>{},cleanup:()=>{}};
 const root=document.createElement('section');root.dataset.pdfPreview='';root.hidden=true;
 root.innerHTML='<style>'+STYLE+'</style><div class="pv-bar"><strong>👁 Xem trước trang PDF</strong><span data-count class="pv-hint"></span><button data-all type="button">Chọn tất cả</button><button data-none type="button">Bỏ chọn</button></div><p class="pv-hint" data-hint></p><div class="pv-grid" data-grid></div><div class="pv-large" data-large>Chọn trang để xem chi tiết</div><p class="pv-hint" data-message></p>';
 anchor.after(root);
 const q=s=>root.querySelector(s);
 let files=[],pages=[],selected=new Set(),focus=0,seq=0,closed=false,observer=null;
 const caches=new WeakMap();
 function msg(s){q('[data-message]').textContent=s;}
 async function image(page,edge){
   let cache=caches.get(page.file);if(!cache){cache=new Map();caches.set(page.file,cache);}
   const key=page.index+':'+edge;if(cache.has(key))return cache.get(key);
   const data=(await context.engine.renderPreview(page.file,{page:page.index,maxEdge:edge})).imageDataUrl;
   if(!closed)cache.set(key,data);return data;
 }
 function sync(){
   const input=host.querySelector(op==='signature'?'[data-key=page]':op==='split'?'#splitRange':'[data-key=pages]');
   if(!input)return;
   if(op==='reorder')input.value=pages.map(p=>p.index).join(', ');
   else if(op==='signature')input.value=String(pages[focus]?.index||1);
   else input.value=selected.size?[...selected].sort((a,b)=>a-b).map(i=>i+1).join(', '):(op==='remove'?'':'0');
   input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 async function large(token){
   const page=pages[focus];if(!page){q('[data-large]').textContent='Chưa chọn trang.';return;}
   q('[data-large]').textContent='Đang tải ảnh trang…';
   try{
     const url=await image(page,1100);if(closed||token!==seq)return;
     const img=document.createElement('img');img.src=url;img.alt='Trang '+page.index;
     if(op==='rotate'&&selected.has(focus))img.style.transform='rotate('+Number(host.querySelector('[data-key=angle]')?.value||0)+'deg)';
     q('[data-large]').replaceChildren(img);
   }catch(e){if(!closed&&token===seq)q('[data-large]').textContent='Không xem được ảnh trang: '+e.message;}
 }
 async function thumbnail(node,page,token){
   try{const url=await image(page,280);if(closed||token!==seq||!node.isConnected)return;const img=document.createElement('img');img.src=url;img.alt='Trang '+page.index;node.querySelector('[data-img]').replaceChildren(img);}
   catch(e){if(!closed&&token===seq&&node.isConnected)node.querySelector('[data-img]').textContent='Không xem được';}
 }
 function draw(){
   if(closed)return;const token=++seq;observer?.disconnect();
   q('[data-grid]').replaceChildren();const frag=document.createDocumentFragment();
   pages.forEach((page,i)=>{
     const box=document.createElement('div');box.className='pv-card';box.dataset.idx=i;
     if(selected.has(i))box.classList.add(op==='remove'?'deleted':'selected');
     const btn=document.createElement('button');btn.type='button';btn.dataset.select=i;btn.style.cssText='all:unset;display:block;width:100%;cursor:pointer';
     const picture=document.createElement('div');picture.dataset.img='';picture.textContent='Đang tải…';
     const title=document.createElement('strong');title.textContent='Trang '+page.index;
     const info=document.createElement('small');info.textContent=op==='remove'?(selected.has(i)?'SẼ XÓA':'Giữ lại'):rangeModes.has(op)?(selected.has(i)?'Được chọn':'Chưa chọn'):page.file.name;
     btn.append(picture,title,info);box.append(btn);
     if(op==='reorder'){
       const buttons=document.createElement('div');buttons.className='pv-arrows';
       for(const [label,d] of [['↑',-1],['↓',1]]){const b=document.createElement('button');b.textContent=label;b.type='button';b.dataset.move=i;b.dataset.step=d;b.disabled=i+d<0||i+d>=pages.length;buttons.append(b);}box.append(buttons);
     }
     frag.append(box);
   });
   q('[data-grid]').append(frag);
   q('[data-count]').textContent=pages.length+' trang'+(rangeModes.has(op)?' · '+selected.size+' đã chọn':'');
   q('[data-all]').hidden=!rangeModes.has(op)||op==='reorder'||op==='signature';
   q('[data-none]').hidden=!rangeModes.has(op)||op==='reorder'||op==='signature';
   q('[data-hint]').textContent=op==='remove'?'Bấm vào trang để đánh dấu XÓA (viền đỏ).':op==='reorder'?'Bấm ↑ ↓ ở từng trang để đổi thứ tự.':rangeModes.has(op)?'Bấm trang để chọn, rồi xem ảnh lớn trước khi xử lý.':'Xem từng trang tài liệu trước khi thực hiện thao tác.';
   if('IntersectionObserver' in window){
     observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);const i=Number(e.target.dataset.idx);thumbnail(e.target,pages[i],token);}}, {root:q('[data-grid]'),rootMargin:'120px'});
     q('[data-grid]').querySelectorAll('.pv-card').forEach(node=>observer.observe(node));
   }else q('[data-grid]').querySelectorAll('.pv-card').forEach((node,i)=>{if(i<30)thumbnail(node,pages[i],token);});
   large(token);
 }
 async function refresh(incoming){
   const ticket=++seq;observer?.disconnect();files=[...incoming];pages=[];selected.clear();focus=0;
   if(!files.length){root.hidden=true;return;}
   root.hidden=false;q('[data-grid]').textContent='Đang đọc các trang PDF…';
   try{
     const lib=await context.getPdfLib();
     for(const file of files){
       if(!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf')continue;
       const pdf=await lib.PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false});
       if(pdf.getPageCount()>200)throw new Error(file.name+': PDF vượt 200 trang.');
       for(let i=1;i<=pdf.getPageCount();i++)pages.push({file,index:i});
       if(pages.length>200)throw new Error('Tối đa 200 trang mỗi lượt.');
     }
     if(closed||ticket!==seq)return;
     if(allModes.has(op))selected=new Set(pages.map((_,i)=>i));
     if(op==='signature'&&pages.length)selected.add(0);
     draw();msg('PDF gốc không thay đổi. Kiểm tra ảnh trước khi xuất kết quả.');
   }catch(e){if(!closed&&ticket===seq){q('[data-grid]').textContent='Không tạo được ảnh xem trước.';msg(e.message);}}
 }
 root.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-all')){selected=new Set(pages.map((_,i)=>i));sync();draw();return;}
   if(b.hasAttribute('data-none')){selected.clear();sync();draw();return;}
   if(b.hasAttribute('data-move')){
     const i=Number(b.dataset.move),j=i+Number(b.dataset.step);
     if(j<0||j>=pages.length)return;[pages[i],pages[j]]=[pages[j],pages[i]];focus=j;sync();draw();return;
   }
   if(b.hasAttribute('data-select')){
     focus=Number(b.dataset.select);
     if(op==='signature'){selected=new Set([focus]);sync();}
     else if(rangeModes.has(op)&&op!=='reorder'){if(selected.has(focus))selected.delete(focus);else selected.add(focus);sync();}
     draw();
   }
 });
 const onChange=e=>{if(e.target.matches('[data-key=angle]')&&op==='rotate')large(++seq);};
 host.addEventListener('change',onChange);
 return {refresh,cleanup:()=>{closed=true;seq++;observer?.disconnect();host.removeEventListener('change',onChange);root.remove();}};
}
