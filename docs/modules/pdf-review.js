import { esc, baseName, assertSize, bytesLabel } from './document-common.js';

const CSS = [
'[data-pdf-review]{color:#23354c;font-size:14px}',
'[data-pdf-review] .pr-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:15px}',
'[data-pdf-review] .pr-intro{line-height:1.65;color:#5e708a;margin:0 0 14px}',
'[data-pdf-review] .pr-top .button{min-height:40px}',
'[data-pdf-review] .pr-status{font-size:13px;color:#536c8c;line-height:1.6;margin:10px 0;min-height:20px}',
'[data-pdf-review] .pr-status.error{color:#ac3333}',
'[data-pdf-review] .pr-layout{display:grid;grid-template-columns:minmax(230px,310px) minmax(0,1fr);gap:16px;min-height:350px}',
'[data-pdf-review] .pr-sidebar{background:#f6f8fc;border:1px solid #dce4f0;border-radius:12px;padding:12px;min-width:0}',
'[data-pdf-review] .pr-preview{min-width:0;border:1px solid #dce4f0;border-radius:12px;padding:12px;background:#f9fbff}',
'[data-pdf-review] .pr-pages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;max-height:440px;overflow-y:auto;padding:4px}',
'[data-pdf-review] .pr-page{display:block;text-align:center;border:2px solid #d9e2ed;border-radius:9px;background:#fff;color:#24384e;padding:7px;cursor:pointer;min-width:0}',
'[data-pdf-review] .pr-page[aria-current=true]{border-color:#176cbd;box-shadow:0 0 0 2px #cde8ff}',
'[data-pdf-review] .pr-page img{height:112px;width:100%;object-fit:contain;display:block}',
'[data-pdf-review] .pr-page strong{font-size:12px;display:block;margin-top:5px}',
'[data-pdf-review] .pr-page small{font-size:11px;color:#687e98;display:block;overflow-wrap:anywhere}',
'[data-pdf-review] .pr-large{min-height:300px;max-height:60vh;display:flex;justify-content:center;align-items:center;overflow:auto;background:repeating-conic-gradient(#f0f3f8 0% 25%,#fff 0% 50%) 50% / 20px 20px;border-radius:8px;padding:16px}',
'[data-pdf-review] .pr-large img{max-width:100%;max-height:54vh;object-fit:contain;box-shadow:0 3px 16px #0002}',
'[data-pdf-review] .pr-large .pr-blank{width:180px;height:245px;background:#fff;border:1px solid #cbd5e1;display:flex;justify-content:center;align-items:center;color:#65788f;box-shadow:0 3px 16px #0001}',
'[data-pdf-review] .pr-toolbar{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}',
'[data-pdf-review] .pr-toolbar button{padding:8px 10px;border:1px solid #c8d7e8;border-radius:7px;background:#fff;color:#284362;font-size:13px;cursor:pointer}',
'[data-pdf-review] .pr-toolbar button:disabled{opacity:.42;cursor:default}',
'[data-pdf-review] .pr-hint{font-size:12px;line-height:1.65;color:#61738b}',
'[data-pdf-review] .pr-title{font-weight:700;margin:0 0 9px}',
'@media(max-width:740px){[data-pdf-review] .pr-layout{grid-template-columns:minmax(0,1fr)}[data-pdf-review] .pr-pages{grid-template-columns:repeat(4,minmax(0,1fr));max-height:240px}[data-pdf-review] .pr-page img{height:75px}}',
'@media(max-width:480px){[data-pdf-review] .pr-pages{grid-template-columns:repeat(3,minmax(0,1fr))}[data-pdf-review] .pr-large{min-height:220px}}'
].join('');

export async function mountPdfReview(host, context, initialFiles = []) {
  host.dataset.pdfReview = '';
  host.innerHTML = '<style>' + CSS + '</style>' +
    '<p class="pr-intro">Xem từng trang trước khi lưu. Chọn trang để xoay, xóa, nhân bản, chèn trang trắng hoặc PDF khác và điều chỉnh thứ tự. Tài liệu chỉ xử lý trên thiết bị.</p>' +
    '<div class="pr-top"><button class="button primary" type="button" data-cmd="open">Chọn PDF</button>' +
    '<button class="button secondary" type="button" data-cmd="insert">Chèn PDF khác</button>' +
    '<button class="button secondary" type="button" data-cmd="blank">Chèn trang trắng</button>' +
    '<button class="button secondary" type="button" data-cmd="undo" disabled>Hoàn tác</button>' +
    '<button class="button primary" type="button" data-cmd="save" disabled>Kiểm tra & tải PDF</button></div>' +
    '<input type="file" accept="application/pdf,.pdf" data-file-open hidden>' +
    '<input type="file" accept="application/pdf,.pdf" data-file-insert hidden>' +
    '<div class="pr-status" role="status" aria-live="polite" data-status>Chọn một PDF để bắt đầu.</div>' +
    '<div class="pr-layout">' +
      '<section class="pr-sidebar"><div class="pr-title" data-count>Danh sách trang</div>' +
      '<div class="pr-pages" data-pages></div></section>' +
      '<section class="pr-preview"><div class="pr-title" data-selected>Chưa chọn trang</div>' +
      '<div class="pr-large" data-large>Trang đang chọn sẽ hiển thị ở đây.</div>' +
      '<div class="pr-toolbar">' +
      '<button data-cmd="prev">◀ Trang trước</button><button data-cmd="next">Trang sau ▶</button>' +
      '<button data-cmd="up">↑ Đưa lên</button><button data-cmd="down">↓ Đưa xuống</button>' +
      '<button data-cmd="rotate-left">↶ Xoay trái</button><button data-cmd="rotate-right">↷ Xoay phải</button>' +
      '<button data-cmd="duplicate">Nhân bản</button><button data-cmd="delete">Xóa trang</button></div>' +
      '<p class="pr-hint">Thay đổi chưa ảnh hưởng đến PDF gốc. Có thể hoàn tác tối đa 30 thao tác. Chức năng này chỉnh trang, chưa sửa chữ nằm trong nội dung PDF. Không dùng che hình/chữ để xóa dữ liệu nhạy cảm.</p></section></div>';
  const q = selector => host.querySelector(selector);
  let pages = [], selected = -1, history = [], busy = false, closed = false, generation = 0, originalName = 'Kitora';
  const pdfCache = new WeakMap(), previewCache = new WeakMap();
  let observer = null;
  const status = (message, error = false) => { if (closed) return; q('[data-status]').textContent = message; q('[data-status]').classList.toggle('error',error); };
  const setBusy = value => { busy = value; host.querySelectorAll('[data-cmd]').forEach(el => { el.disabled = value || (el.dataset.cmd === 'save' && !pages.length) || (el.dataset.cmd === 'undo' && !history.length); }); };
  function remember() { history.push({ pages: pages.map(p => ({...p})), selected }); if (history.length > 30) history.shift(); }
  function getCache(file) { let cache=previewCache.get(file); if (!cache) {cache=new Map();previewCache.set(file,cache);}return cache; }
  async function getDocument(file) {
    if (pdfCache.has(file)) return pdfCache.get(file);
    assertSize(file);
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') throw new Error('Chỉ nhận PDF.');
    const lib = await context.getPdfLib();
    let doc;
    try {doc=await lib.PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false});}
    catch(error) {if (/password|encrypt/i.test(error.message)) throw new Error('PDF có mật khẩu. Vui lòng mở khóa bằng mật khẩu của bạn trước.');throw error;}
    if (doc.getPageCount() > 200) throw new Error('PDF vượt 200 trang. Hãy tách tài liệu trước.');
    pdfCache.set(file,doc);return doc;
  }
  async function appendPdf(file, insertAfter = -1) {
    const doc = await getDocument(file), additions = doc.getPageIndices().map(index => ({kind:'pdf',file,index,delta:0}));
    if (pages.length + additions.length > 200) throw new Error('Tổng số trang không được vượt 200.');
    if (!pages.length) {pages=additions;originalName=file.name;selected=0;}
    else {remember();pages.splice(insertAfter+1,0,...additions);selected=insertAfter+1;}
    draw(); status('Đã nạp '+additions.length+' trang từ '+file.name+'. Bạn có thể chỉnh rồi xuất PDF.');
  }
  async function previewUrl(page, edge=360) {
    if (page.kind === 'blank') return null;
    const cache=getCache(page.file), key=page.index+'-'+edge;
    if (cache.has(key)) return cache.get(key);
    const result=await context.engine.renderPreview(page.file,{page:page.index+1,maxEdge:edge});
    const url=result.imageDataUrl;
    if (!closed) cache.set(key,url);
    return url;
  }
  async function showLarge(token) {
    const page=pages[selected];
    if (!page) {q('[data-large]').textContent='Chưa có trang.';return;}
    if (page.kind==='blank'){q('[data-large]').innerHTML='<div class="pr-blank">Trang trắng</div>';return;}
    q('[data-large]').textContent='Đang xem trước trang '+(selected+1)+'…';
    try {
      const url=await previewUrl(page,1200);
      if (closed||token!==generation)return;
      const img=document.createElement('img');img.alt='Xem trước trang '+(selected+1);img.src=url;
      img.style.transform='rotate('+page.delta+'deg)';
      q('[data-large]').replaceChildren(img);
    }catch(error){if (!closed&&token===generation)q('[data-large]').textContent='Không hiển thị được trang. '+error.message;}
  }
  async function showThumb(node, entry, token) {
    const page=entry.page;
    if (!page || page.kind==='blank')return;
    try {
      const url=await previewUrl(page,360);
      if(closed||token!==generation||!node.isConnected)return;
      const img=document.createElement('img');img.src=url;img.alt='Trang '+(entry.index+1);
      img.style.transform='rotate('+page.delta+'deg)';
      node.querySelector('[data-thumb]').replaceChildren(img);
    }catch(error) {if (!closed&&token===generation&&node.isConnected)node.querySelector('[data-thumb]').textContent='Không xem được';}
  }
  function draw() {
    if (closed) return;
    const token=++generation;
    if(observer)observer.disconnect();
    q('[data-pages]').replaceChildren();
    const fragment=document.createDocumentFragment();
    pages.forEach((page,index)=>{
      const button=document.createElement('button');button.type='button';button.className='pr-page';button.dataset.select=String(index);button.setAttribute('aria-current',String(index===selected));
      const thumb=document.createElement('div');thumb.dataset.thumb='';thumb.textContent=page.kind==='blank'?'Trang trắng':'Đang tải…';
      const title=document.createElement('strong');title.textContent='Trang '+(index+1);
      const desc=document.createElement('small');desc.textContent=page.kind==='blank'?'Trang trắng':page.file.name+' • '+(page.index+1);
      button.append(thumb,title,desc);fragment.append(button);
    });
    q('[data-pages]').append(fragment);
    if ('IntersectionObserver' in window) {
      observer=new IntersectionObserver(entries=>{
        for(const item of entries)if(item.isIntersecting){observer.unobserve(item.target);const i=Number(item.target.dataset.select);showThumb(item.target,{page:pages[i],index:i},token);}
      },{root:q('[data-pages]'),rootMargin:'120px'});
      q('[data-pages]').querySelectorAll('.pr-page').forEach(node=>observer.observe(node));
    }else q('[data-pages]').querySelectorAll('.pr-page').forEach((node,i)=>{if(i<30)showThumb(node,{page:pages[i],index:i},token);});
    q('[data-count]').textContent='Danh sách trang ('+pages.length+')';
    q('[data-selected]').textContent=selected>=0?'Trang '+(selected+1)+' / '+pages.length:'Chưa chọn trang';
    q('[data-cmd=undo]').disabled=busy||!history.length;
    q('[data-cmd=save]').disabled=busy||!pages.length;
    for(const key of ['prev','up'])q('[data-cmd='+key+']').disabled=busy||selected<=0;
    for(const key of ['next','down'])q('[data-cmd='+key+']').disabled=busy||selected>=pages.length-1;
    for(const key of ['delete','duplicate','rotate-left','rotate-right','blank','insert'])q('[data-cmd='+key+']').disabled=busy||(!pages.length&&['delete','duplicate','rotate-left','rotate-right'].includes(key));
    showLarge(token);
  }
  function edit(action) {
    if(selected<0||!pages.length) return;
    if(action==='delete' && pages.length===1){status('Không thể xóa trang cuối cùng.',true);return;}
    if(action==='duplicate' && pages.length>=200){status('PDF đã đủ 200 trang.',true);return;}
    if(action==='up' && selected===0 || action==='down' && selected===pages.length-1)return;
    remember();
    if(action==='delete'){pages.splice(selected,1);selected=Math.min(selected,pages.length-1);}
    if(action==='duplicate'){pages.splice(selected+1,0,{...pages[selected]});selected++;}
    if(action==='rotate-left'||action==='rotate-right'){pages[selected].delta=(pages[selected].delta+(action==='rotate-left'?270:90))%360;}
    if(action==='up'||action==='down'){const next=selected+(action==='up'?-1:1);[pages[selected],pages[next]]=[pages[next],pages[selected]];selected=next;}
    draw();status('Đã chỉnh sửa. Kiểm tra bản xem trước rồi bấm tải PDF.');
  }
  async function save() {
    if (!pages.length)throw new Error('Chưa có trang PDF.');
    setBusy(true);status('Đang tạo bản PDF mới gồm '+pages.length+' trang…');
    try {
      const lib=await context.getPdfLib(),result=await lib.PDFDocument.create();
      for(let i=0;i<pages.length;i++){
        const item=pages[i];
        if(item.kind==='blank'){result.addPage([item.width,item.height]);continue;}
        const origin=await getDocument(item.file);
        const [copy]=await result.copyPages(origin,[item.index]);
        const angle=((copy.getRotation().angle+item.delta)%360+360)%360;
        copy.setRotation(lib.degrees(angle));result.addPage(copy);
        if(i%10===0)status('Đang xuất trang '+(i+1)+'/'+pages.length+'…');
      }
      const blob=new Blob([await result.save()],{type:'application/pdf'});
      if(!closed){context.download(blob,baseName(originalName)+'-da-chinh-sua.pdf');status('Đã tạo '+pages.length+' trang · '+bytesLabel(blob.size)+'. Bản gốc được giữ nguyên.');}
    }finally{setBusy(false);draw();}
  }
  const onClick=async event=>{
    const select=event.target.closest('[data-select]');
    if(select){selected=Number(select.dataset.select);draw();return;}
    const button=event.target.closest('[data-cmd]');if(!button||busy)return;
    const cmd=button.dataset.cmd;
    try {
      if(cmd==='open'){q('[data-file-open]').click();return;}
      if(cmd==='insert'){if(!pages.length){q('[data-file-open]').click();return;}q('[data-file-insert]').click();return;}
      if(cmd==='blank'){
        if(pages.length>=200)throw new Error('Giới hạn 200 trang.');
        remember();
        const current=pages[selected];let width=595.28,height=841.89;
        if(current?.kind==='blank'){width=current.width;height=current.height;}
        if(current?.kind==='pdf'){const doc=await getDocument(current.file),size=doc.getPage(current.index).getSize();width=size.width;height=size.height;}
        pages.splice(selected+1,0,{kind:'blank',width,height,delta:0});selected++;draw();status('Đã chèn trang trắng.');return;
      }
      if(cmd==='undo'){const previous=history.pop();if(previous){pages=previous.pages;selected=previous.selected;draw();status('Đã hoàn tác thao tác gần nhất.');}return;}
      if(cmd==='prev'||cmd==='next'){selected=Math.max(0,Math.min(pages.length-1,selected+(cmd==='prev'?-1:1)));draw();return;}
      if(cmd==='save'){await save();return;}
      edit(cmd);
    }catch(error){status(error.message||'Không thể thực hiện thao tác này.',true);setBusy(false);}
  };
  const onChange=async event=>{
    const input=event.target;if(!input.matches('[data-file-open],[data-file-insert]'))return;
    const file=input.files?.[0];input.value='';if(!file||busy)return;
    setBusy(true);status('Đang đọc '+file.name+'…');
    try {
      if(input.matches('[data-file-open]')){const doc=await getDocument(file);const additions=doc.getPageIndices().map(index=>({kind:'pdf',file,index,delta:0}));if(!additions.length)throw new Error('PDF không có trang.');pages=additions;history=[];selected=0;originalName=file.name;draw();status('Đã mở '+pages.length+' trang. Chọn trang bên trái để chỉnh sửa.');}
      else await appendPdf(file,selected);
    }catch(error){status(error.message||'Không thể đọc PDF.',true);}
    finally{setBusy(false);draw();}
  };
  host.addEventListener('click',onClick);
  host.addEventListener('change',onChange);
  draw();
  if(initialFiles.length){const first=initialFiles.find(f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf');if(first){setBusy(true);try{await appendPdf(first);}catch(error){status(error.message,true);}finally{setBusy(false);draw();}}}
  return ()=>{closed=true;generation++;observer?.disconnect();host.removeEventListener('click',onClick);host.removeEventListener('change',onChange);pages=[];history=[];};
}
