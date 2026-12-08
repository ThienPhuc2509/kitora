import {table,parseDelimited,jsonToRows,readXlsx,buildTableXlsx,splitTable,rowsToObjects,csvText,alignTables,MAX_ROWS,MAX_CELLS} from './data-core.js';
import {transformTable} from './data-transform.js';

const sample=[['Mã sản phẩm','Tên sản phẩm','Nhóm hàng','Giá'],['SP001','Bút bi','Văn phòng phẩm','5.000'],['SP002','Sổ tay','Văn phòng phẩm','20.000'],['SP003','USB','Thiết bị','150.000'],['SP002','Sổ tay','Văn phòng phẩm','20.000']];
const sampleNew=[sample[0],sample[2],['SP004','Bìa hồ sơ','Văn phòng phẩm','12.000'],['SP004','Bìa hồ sơ','Văn phòng phẩm','12.000'],['','Sản phẩm chưa có mã','Thiết bị','70.000']];
const safeName=value=>String(value||'bang-du-lieu').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/\.[^.]+$/,'').slice(0,90)||'bang-du-lieu';
const styles=`<style>.pk-data .pk-dedupe-columns{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;padding:12px;border:1px solid #dce5f2;border-radius:10px;max-height:290px;overflow:auto}.pk-data .pk-dedupe-columns .pk-check{display:flex;align-items:center;flex-direction:row;gap:9px;font-weight:500}.pk-data{display:grid;gap:18px}.pk-data label{font-size:14px;font-weight:600;display:grid;gap:7px}.pk-data input:not([type=checkbox]),.pk-data select,.pk-data textarea{font:inherit;font-size:16px;min-height:44px;padding:10px 12px;border:1px solid #d9e2ec;border-radius:9px;background:var(--surface,#fff);color:inherit;width:100%;box-sizing:border-box}.pk-data textarea{min-height:132px;resize:vertical}.pk-data .pk-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}.pk-data .pk-actions{display:flex;flex-wrap:wrap;gap:9px;align-items:center}.pk-data .pk-check{display:flex;align-items:center;gap:8px;font-weight:400}.pk-data .pk-check input{width:17px;height:17px}.pk-data .pk-note{font-size:13px;line-height:1.55;color:#64748b}.pk-data .pk-error{color:#b91c1c;white-space:pre-wrap}.pk-table-wrap{max-height:420px;overflow:auto;border:1px solid #e2e8f0;border-radius:10px}.pk-data table{border-collapse:collapse;font-size:13px;min-width:100%;background:var(--surface,#fff)}.pk-data th,.pk-data td{border:1px solid #e2e8f0;padding:9px 11px;min-width:100px;max-width:420px;white-space:pre-wrap;word-break:break-word;text-align:left}.pk-data th{position:sticky;top:0;background:#eff6ff;color:#1e3a5f;font-weight:600;z-index:1}.pk-data td[contenteditable]{outline-offset:-2px}.pk-data td[contenteditable]:focus{outline:2px solid #2563eb;background:#f8fbff}.pk-data .pk-table-index{min-width:42px;width:42px;color:#64748b;background:#f8fafc}.pk-data .pk-result{display:grid;gap:12px;padding:16px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0}.pk-data .pk-chart svg{width:100%;height:auto}.pk-data pre{white-space:pre-wrap;max-height:340px;overflow:auto;font-size:13px}.pk-data [hidden]{display:none!important}</style>`;

export async function mountDataTool(id,host,context,initialFiles=[]) {
 const e=context.escape;let closed=false,busy=false,generation=0,books=[],source=0,comparison=1,sourcePage=0,result=null,resultIndex=0;
 const getZip=()=>context.loadScript(new URL('../extra-vendor/data/jszip.min.js',import.meta.url).href,'JSZip');
 host.innerHTML=styles+`<div class="pk-data pk-form"><div class="pk-note">File được đọc trên thiết bị. Hỗ trợ XLSX, CSV, TSV, JSON · tối đa 20.000 dòng, 200 cột và 400.000 ô mỗi bảng. XLSX xuất dữ liệu thuần dưới dạng văn bản để giữ mã số, không giữ công thức hay định dạng gốc.</div><label class="pk-field" for="${id}-files">Chọn file dữ liệu <input id="${id}-files" aria-label="Chọn file dữ liệu" data-input="files" type="file" multiple accept=".xlsx,.csv,.tsv,.json,.txt"></label><details><summary>Hoặc dán bảng CSV / TSV / JSON</summary><label class="pk-field" for="${id}-paste">Dữ liệu <textarea id="${id}-paste" aria-label="Dữ liệu" data-input="paste" placeholder="Mã,Tên mặt hàng,Nhóm&#10;SP001,Bút bi,Văn phòng phẩm" spellcheck="false"></textarea></label><div class="pk-actions"><button type="button" class="button secondary" data-action="paste">Đọc nội dung đã dán</button></div></details><div class="pk-row"><label for="${id}-delimiter">Dấu phân cách CSV <select id="${id}-delimiter" aria-label="Dấu phân cách CSV" data-input="delimiter"><option value="auto">Tự nhận diện</option><option value=",">Dấu phẩy (,)</option><option value=";">Dấu chấm phẩy (;)</option><option value="tab">Tab (TSV)</option><option value="|">Dấu gạch đứng (|)</option></select></label><label class="pk-check" for="${id}-header"><input id="${id}-header" aria-label="Dòng đầu là tiêu đề" type="checkbox" data-input="header" checked> Dòng đầu là tiêu đề</label></div><div class="pk-actions"><button type="button" class="button secondary" data-action="sample">Dùng bảng mẫu</button><button type="button" class="button secondary" data-action="clear">Xóa dữ liệu</button></div><div data-zone="sources" hidden></div><div data-zone="controls" hidden></div><div class="pk-actions"><button type="button" class="button primary" data-action="run">${id==='data-view'?'Tạo bản đã sửa':'Thực hiện'}</button></div><div class="pk-note" role="status" aria-live="polite" data-zone="status"></div><div data-zone="result"></div></div>`;
 const $=selector=>host.querySelector(selector),get=name=>$(`[data-input="${name}"]`),zone=name=>$(`[data-zone="${name}"]`);
 const flat=()=>books.flatMap((book,bi)=>book.sheets.map((sheet,si)=>({name:`${book.name} / ${sheet.name}`,book,bi,si,rows:sheet.rows})));
 const chosen=()=>flat()[source];
 const setStatus=(message,error=false)=>{if(closed)return;zone('status').textContent=message;zone('status').className=error?'pk-error':'pk-note';};
 const setBusy=value=>{busy=value;host.querySelectorAll('button').forEach(button=>{if(value){if(!button.disabled)button.dataset.busyDisabled='1';button.disabled=true;}else if(button.dataset.busyDisabled){button.disabled=false;delete button.dataset.busyDisabled;}});};
 const select=(name,label,options,value='')=>`<label for="${id}-option-${name}">${e(label)}<select id="${id}-option-${name}" aria-label="${e(label)}" data-option="${name}">${options.map(([v,l])=>`<option value="${e(v)}" ${String(v)===String(value)?'selected':''}>${e(l)}</option>`).join('')}</select></label>`;
 const field=(name,label,value='',placeholder='')=>`<label for="${id}-option-${name}">${e(label)}<input id="${id}-option-${name}" aria-label="${e(label)}" data-option="${name}" value="${e(value)}" placeholder="${e(placeholder)}"></label>`;
 const checkbox=(name,label,checked=false)=>`<label class="pk-check" for="${id}-option-${name}"><input id="${id}-option-${name}" aria-label="${e(label)}" type="checkbox" data-option="${name}" ${checked?'checked':''}>${e(label)}</label>`;
 const headerEnabled=()=>get('header').checked;
 function preview(rows,editable=false,page=0){
  if(!rows.length)return'<p class="pk-note">Bảng chưa có hàng.</p>';
  const start=page*100,end=Math.min(rows.length,start+100),width=rows[0]?.length||0;
  return`<div class="pk-note">${rows.length.toLocaleString('vi-VN')} hàng gồm tiêu đề nếu có · ${width} cột · đang xem hàng ${start+1}–${end}</div><div class="pk-table-wrap"><table><thead><tr><th class="pk-table-index">Hàng</th>${Array.from({length:width},(_,i)=>`<th>${i+1}</th>`).join('')}</tr></thead><tbody>${rows.slice(start,end).map((row,r)=>`<tr><td class="pk-table-index">${start+r+1}</td>${row.map((cell,c)=>`<td ${editable?`contenteditable="true" role="textbox" aria-label="Hàng ${start+r+1}, cột ${c+1}" data-row="${start+r}" data-col="${c}"`:''}>${e(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 }
 function renderControls(){
  const current=chosen();if(!current){zone('controls').hidden=true;return;}
  const {headers}=splitTable(current.rows,headerEnabled());const cols=headers.map((h,i)=>[i,`${i+1}. ${h}`]);
  const column=label=>select('column',label||'Cột',cols),column2=label=>select('column2',label||'Cột giá trị',cols,Math.min(1,cols.length-1));
  const columns=()=>field('columns','Các cột theo thứ tự (để trống = tất cả)','','Ví dụ: 1, 3, 2');
  const numberStyle=()=>select('style','Quy ước số',[['vi','Việt Nam: 1.234,56'],['en','Dấu chấm: 1,234.56']],current.book.numberStyle||'vi');
  const keyFlags=()=>checkbox('ignoreCase','Không phân biệt hoa thường',true)+checkbox('trim','Bỏ khoảng trắng thừa khi so khóa',true)+checkbox('ignoreAccents','Bỏ dấu khi so khóa (có thể gộp tên khác nhau)',false);
  let markup='';
  switch(id){
   case 'data-view':markup='<p class="pk-note">Bấm vào một ô để sửa. Chuyển trang để xem phần còn lại. Thay đổi chỉ có trong phiên hiện tại cho đến khi bạn tải file.</p><button type="button" class="button secondary" data-action="add-row">Thêm dòng trống</button>';break;
   case 'data-merge':markup=checkbox('addSource','Thêm cột tên file và sheet',true)+'<p class="pk-note">Gộp tất cả file và sheet đã mở, khớp cột theo tên tiêu đề chính xác. Tiêu đề trùng trong một bảng được đánh số riêng.</p>';break;
   case 'data-dedupe':{
    markup='<div style="grid-column:1/-1"><strong>Chọn cột dùng để xác định trùng</strong><p class="pk-note">Tên cột lấy trực tiếp từ bảng đang mở. Chọn một hoặc nhiều cột; hệ thống chỉ coi là trùng khi tất cả giá trị ở các cột được chọn khớp nhau.</p><div class="pk-dedupe-columns" role="group" aria-label="Các cột dùng để so trùng">'+headers.map((h,i)=>'<label class="pk-check"><input type="checkbox" data-dedupe-column="'+i+'" value="'+i+'"> '+e(String(i+1)+'. '+h)+'</label>').join('')+'</div><p class="pk-note">Không chọn mặc định bất kỳ cột nào. Khi bấm Thực hiện, kiểm tra sheet "Đã loại trùng" và "Dòng bị trùng" trước khi tải.</p></div>'+keyFlags();
    break;
   }
   case 'data-compare':{
    const tables=flat();const second=tables[comparison];const colsB=splitTable(second?.rows||[],headerEnabled()).headers.map((h,i)=>[i,`${i+1}. ${h}`]);
    markup=column('Khóa của bảng gốc')+select('keyB','Khóa của bảng bổ sung',colsB)+keyFlags()+'<p class="pk-note">Đối chiếu theo khóa bạn chọn (ví dụ mã sản phẩm hoặc mã hồ sơ), không tự suy đoán danh tính từ họ tên. Giữ nguyên toàn bộ dòng gốc; chỉ thêm khóa mới. Khóa trống được tách riêng để kiểm tra.</p>';break;}
   case 'data-filter':markup=column()+select('mode','Điều kiện',[['contains','Chứa'],['eq','Bằng'],['neq','Khác'],['starts','Bắt đầu bằng'],['empty','Trống'],['notempty','Không trống'],['gt','Số lớn hơn'],['gte','Số lớn hơn hoặc bằng'],['lt','Số nhỏ hơn'],['lte','Số nhỏ hơn hoặc bằng']])+field('value','Giá trị so sánh')+numberStyle();break;
   case 'data-sort':markup=column()+select('mode','Cách so sánh',[['text','Chữ tiếng Việt'],['number','Số']])+select('direction','Thứ tự',[['asc','Tăng dần'],['desc','Giảm dần']])+numberStyle();break;
   case 'data-columns':markup=columns();break;
   case 'data-split-column':markup=column()+field('delimiter','Dấu phân cách',',','Ví dụ: , hoặc ; hoặc \\t');break;
   case 'data-join-columns':markup=columns()+field('delimiter','Ký tự nối',' ')+field('name','Tên cột mới','Nội dung ghép');break;
   case 'data-fill':markup=columns()+select('mode','Cách điền',[['value','Điền giá trị cố định'],['previous','Lấy ô có dữ liệu phía trên']])+field('value','Giá trị điền (chế độ cố định)');break;
   case 'data-trim':markup=columns()+select('mode','Phạm vi khoảng trắng',[['edges','Chỉ đầu và cuối'],['all','Gộp cả khoảng trắng bên trong']]);break;
   case 'data-replace':markup=columns()+field('value','Văn bản cần tìm')+field('replacement','Thay bằng');break;
   case 'data-statistics':markup=column()+numberStyle();break;
   case 'data-frequency':markup=column();break;
   case 'data-pivot':markup=column('Cột nhóm')+column2()+select('mode','Phép tổng hợp',[['count','Đếm dòng'],['sum','Tính tổng'],['avg','Trung bình']])+numberStyle();break;
   case 'data-chart':markup=column('Cột nhãn')+column2()+select('mode','Loại biểu đồ',[['bar','Biểu đồ cột'],['line','Biểu đồ đường']])+numberStyle()+'<p class="pk-note">Tối đa 50 điểm. Chọn bảng tổng hợp trước nếu có nhiều dữ liệu.</p>';break;
   case 'data-clean-empty':markup=select('mode','Loại bỏ',[['both','Cả hàng và cột trống'],['rows','Chỉ hàng trống'],['columns','Chỉ cột trống']]);break;
   case 'data-number':markup=field('name','Tên cột','STT')+field('start','Bắt đầu từ','1')+field('step','Bước nhảy','1');break;
   case 'data-split-file':markup=field('chunk','Số dòng dữ liệu mỗi file','1000')+'<p class="pk-note">Tối đa 100 file mỗi lần. Tiêu đề được lặp lại trong từng file.</p>';break;
   case 'data-sheets-to-files':markup='<p class="pk-note">Tách tất cả sheet của file đang được chọn. Mỗi sheet thành một XLSX dữ liệu thuần.</p>';break;
   default:markup='<p class="pk-note">Kiểm tra bảng xem trước rồi bấm Thực hiện. Bản XLSX giữ các mã có số 0 đầu. JSON dùng chuỗi để tránh mất chữ số. CSV thêm dấu nháy đơn trước giá trị có thể kích hoạt công thức.</p>';
  }
  zone('controls').innerHTML=`<div class="pk-row">${markup}</div>`;zone('controls').hidden=false;
 }
 function renderSources(){
  const list=flat();source=Math.max(0,Math.min(source,list.length-1));comparison=Math.max(0,Math.min(comparison,list.length-1));
  const current=chosen();if(!current){zone('sources').hidden=true;renderControls();return;}
  const maxPage=Math.max(0,Math.ceil(current.rows.length/100)-1);sourcePage=Math.max(0,Math.min(sourcePage,maxPage));
  zone('sources').hidden=false;zone('sources').innerHTML=`<div class="pk-row"><label for="${id}-source">${id==='data-compare'?'Bảng gốc':'File / sheet'}<select id="${id}-source" aria-label="${id==='data-compare'?'Bảng gốc':'File / sheet'}" data-input="source">${list.map((t,i)=>`<option value="${i}" ${i===source?'selected':''}>${e(t.name)}</option>`).join('')}</select></label>${id==='data-compare'?`<label for="${id}-comparison">Bảng bổ sung<select id="${id}-comparison" aria-label="Bảng bổ sung" data-input="comparison">${list.map((t,i)=>`<option value="${i}" ${i===comparison?'selected':''}>${e(t.name)}</option>`).join('')}</select></label>`:''}</div><div data-zone="source-preview">${preview(current.rows,id==='data-view',sourcePage)}</div><div class="pk-actions"><button type="button" class="button secondary" data-action="previous" ${sourcePage===0?'disabled':''}>Trang trước</button><span class="pk-note">Trang ${sourcePage+1} / ${maxPage+1}</span><button type="button" class="button secondary" data-action="next" ${sourcePage>=maxPage?'disabled':''}>Trang sau</button></div>`;
  renderControls();
 }
 function renderResult(){
  if(!result){zone('result').innerHTML='';return;}
  const sheet=result.sheets[resultIndex]||result.sheets[0];
  zone('result').innerHTML=`<div class="pk-result"><strong>Kết quả</strong><div class="pk-note">${e(result.message||'')}</div>${result.sheets.length>1?`<label for="${id}-result-sheet">Bảng kết quả<select id="${id}-result-sheet" aria-label="Bảng kết quả" data-input="result-sheet">${result.sheets.map((s,i)=>`<option value="${i}" ${i===resultIndex?'selected':''}>${e(s.name)} (${Math.max(0,s.rows.length-1)} dòng)</option>`).join('')}</select></label>`:''}${result.svg?`<div class="pk-chart">${result.svg}</div>`:''}${result.text?`<pre>${e(result.text)}</pre>`:preview(sheet.rows)}<div class="pk-actions"><button type="button" class="button primary" data-action="xlsx">Tải XLSX${result.sheets.length>1?' tất cả sheet':''}</button><button type="button" class="button secondary" data-action="csv">Tải CSV bảng này</button><button type="button" class="button secondary" data-action="json">Tải JSON bảng này</button>${result.svg?'<button type="button" class="button secondary" data-action="svg">Tải biểu đồ SVG</button>':''}${result.text?'<button type="button" class="button secondary" data-action="markdown">Tải Markdown</button>':''}${result.zip?'<button type="button" class="button primary" data-action="zip">Tải ZIP các file XLSX</button>':''}</div><div class="pk-note">Xem trước tối đa 100 hàng; file tải về có đầy đủ dữ liệu. CSV bảo vệ ô bắt đầu bằng =, +, −, @ bằng dấu nháy đơn. Dùng XLSX để giữ nguyên mã và văn bản.</div></div>`;
 }
 function resetResult(){result=null;resultIndex=0;renderResult();}
 async function readFiles(files){
  const token=++generation;setBusy(true);setStatus('Đang đọc file tại máy…');
  try{
   if(files.length>12)throw new Error('Mỗi lần mở tối đa 12 file.');
   if(files.reduce((n,f)=>n+f.size,0)>50*1024*1024)throw new Error('Tổng dung lượng file tối đa 50 MB.');
   const next=[];let totalCells=0;
   for(const file of files){
    const ext=file.name.split('.').at(-1).toLowerCase();if(ext==='xls')throw new Error('File .xls đời cũ chưa được hỗ trợ. Mở bằng Excel/LibreOffice rồi lưu thành .xlsx hoặc .csv.');
    if(file.size>30*1024*1024)throw new Error(`“${file.name}” vượt 30 MB.`);
    let sheets;
    if(ext==='xlsx')sheets=await readXlsx(await file.arrayBuffer(),await getZip());
    else{
     if(!['csv','tsv','json','txt'].includes(ext))throw new Error(`Không hỗ trợ “${file.name}”. Chọn XLSX, CSV, TSV hoặc JSON.`);
     const bytes=new Uint8Array(await file.arrayBuffer());let text;
     try{text=bytes[0]===255&&bytes[1]===254?new TextDecoder('utf-16le',{fatal:true}).decode(bytes):bytes[0]===254&&bytes[1]===255?new TextDecoder('utf-16be',{fatal:true}).decode(bytes):new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new Error('File văn bản cần mã hóa UTF-8 hoặc UTF-16. Hãy lưu lại bằng CSV UTF-8.');}
     sheets=[{name:'Dữ liệu',rows:ext==='json'?jsonToRows(text):parseDelimited(text,ext==='tsv'?'tab':get('delimiter').value)}];
    }
    for(const sheet of sheets)totalCells+=sheet.rows.length*(sheet.rows[0]?.length||0);if(totalCells>MAX_CELLS)throw new Error('Tổng dữ liệu đã mở vượt 400.000 ô. Hãy mở ít file hơn.');
    next.push({name:file.name,sheets,numberStyle:['xlsx','json'].includes(ext)?'en':'vi'});
   }
   if(closed||token!==generation)return;books=next;source=0;comparison=next.flatMap(b=>b.sheets).length>1?1:0;sourcePage=0;resetResult();renderSources();setStatus(`Đã mở ${books.length} file, ${flat().length} sheet. Chưa có file nào được tải lên máy chủ.`);
  }catch(error){if(!closed&&token===generation)setStatus(error.message,true);}finally{if(!closed&&token===generation)setBusy(false);}
 }
 function options(){
  const result={header:headerEnabled()};
  zone('controls').querySelectorAll('[data-option]').forEach(node=>result[node.dataset.option]=node.type==='checkbox'?node.checked:node.value);
  if(id==='data-dedupe'){
   const chosenColumns=[...zone('controls').querySelectorAll('[data-dedupe-column]:checked')].map(node=>Number(node.value)+1);
   if(!chosenColumns.length)throw new Error('Hãy chọn ít nhất một cột để xác định dòng trùng. Kitora không tự giả định cột nào là khóa.');
   result.columns=chosenColumns.join(', ');
  }
  return result;
 }
 async function perform(){
  const current=chosen();if(!current)throw new Error('Chọn file, dán dữ liệu hoặc mở bảng mẫu trước.');
  const opt=options();
  if(id==='data-merge'){const rows=alignTables(flat(),opt.header,!!opt.addSource);result={sheets:[{name:'Đã gộp',rows}],message:`Đã gộp ${flat().length} bảng, có ${Math.max(0,rows.length-1)} dòng dữ liệu.`};}
  else if(id==='data-sheets-to-files'||id==='data-split-file'){
   let parts;
   if(id==='data-sheets-to-files')parts=current.book.sheets.map(s=>({name:s.name,rows:s.rows}));
   else{const size=Number(opt.chunk),{headers,data}=splitTable(current.rows,opt.header);if(!Number.isInteger(size)||size<1||size>MAX_ROWS)throw new Error('Số dòng mỗi file phải từ 1 đến 20.000.');if(Math.ceil(data.length/size)>100)throw new Error('Kết quả vượt 100 file. Tăng số dòng trong mỗi file.');parts=[];for(let i=0;i<data.length;i+=size)parts.push({name:`Phần ${parts.length+1}`,rows:[headers,...data.slice(i,i+size)]});if(!parts.length)throw new Error('Bảng không có dòng dữ liệu để chia.');}
   result={sheets:parts,zip:true,message:`Đã chuẩn bị ${parts.length} phần. Tải ZIP để nhận từng file XLSX, hoặc tải chung một workbook.`};
  }else{if(id==='data-compare'&&source===comparison)throw new Error('Chọn hai bảng khác nhau để đối chiếu. Có thể mở đồng thời hai file hoặc dùng hai sheet.');result=transformTable(id,current.rows,opt,flat()[comparison]?.rows||[]);}
  resultIndex=0;renderResult();setStatus('Hoàn tất. Kiểm tra kết quả và chọn định dạng tải về.');
 }
 async function save(action){
  if(!result)throw new Error('Thực hiện xử lý trước khi tải.');const current=result.sheets[resultIndex]||result.sheets[0];const name=safeName(chosen()?.book.name)+'-'+id.slice(5);
  if(action==='xlsx')context.download(await buildTableXlsx(result.sheets,await getZip()),name+'.xlsx');
  else if(action==='csv')context.download(new Blob([csvText(current.rows)],{type:'text/csv;charset=utf-8'}),name+'.csv');
  else if(action==='json')context.download(new Blob([JSON.stringify(rowsToObjects(current.rows),null,2)],{type:'application/json;charset=utf-8'}),name+'.json');
  else if(action==='svg')context.download(new Blob([result.svg],{type:'image/svg+xml'}),name+'.svg');
  else if(action==='markdown')context.download(new Blob([result.text],{type:'text/markdown;charset=utf-8'}),name+'.md');
  else if(action==='zip'){
   const JSZip=await getZip(),zip=new JSZip();for(let i=0;i<result.sheets.length;i++){const sheet=result.sheets[i],blob=await buildTableXlsx([sheet],JSZip);zip.file(`${String(i+1).padStart(3,'0')}-${safeName(sheet.name)}.xlsx`,await blob.arrayBuffer());}
   context.download(await zip.generateAsync({type:'blob',compression:'STORE'}),name+'.zip');
  }
 }
 const click=async event=>{
  const button=event.target.closest('[data-action]');if(!button||!host.contains(button)||busy)return;const action=button.dataset.action;
  try{
   if(action==='sample'){++generation;books=[{name:'Danh sách gốc mẫu',sheets:[{name:'Gốc',rows:sample.map(r=>[...r])}]},{name:'Danh sách bổ sung mẫu',sheets:[{name:'Bổ sung',rows:sampleNew.map(r=>[...r])}]}];source=0;comparison=1;sourcePage=0;resetResult();renderSources();setStatus('Dữ liệu minh họa, không phải hồ sơ thật.');}
   else if(action==='clear'){++generation;books=[];get('files').value='';get('paste').value='';resetResult();renderSources();setStatus('Đã xóa dữ liệu khỏi công cụ.');}
   else if(action==='paste'){const raw=get('paste').value;if(raw.length>10*1024*1024)throw new Error('Nội dung dán tối đa 10 MB.');if(books.length>=12)throw new Error('Mỗi phiên mở tối đa 12 bảng dán hoặc file.');const isJson=/^\s*\[/.test(raw),rows=isJson?jsonToRows(raw):parseDelimited(raw,get('delimiter').value);const cells=flat().reduce((n,s)=>n+s.rows.length*(s.rows[0]?.length||0),0)+rows.length*(rows[0]?.length||0);if(cells>MAX_CELLS)throw new Error('Tổng dữ liệu đã mở vượt 400.000 ô.');books=[...books,{name:`Nội dung dán ${books.length+1}`,sheets:[{name:'Dữ liệu',rows}],numberStyle:isJson?'en':'vi'}];source=flat().length-1;sourcePage=0;resetResult();renderSources();setStatus('Đã đọc bảng dán.');}
   else if(action==='previous'||action==='next'){sourcePage+=action==='next'?1:-1;renderSources();}
   else if(action==='add-row'){const sheet=chosen();if(!sheet)throw new Error('Mở một bảng trước.');sheet.book.sheets[sheet.si].rows=table([...sheet.rows,Array.from({length:sheet.rows[0]?.length||1},()=> '')]);sourcePage=Math.floor((sheet.rows.length)/100);resetResult();renderSources();}
   else{setBusy(true);if(action==='run')await perform();else await save(action);}
  }catch(error){setStatus(error.message,true);}finally{if(!closed)setBusy(false);}
 };
 const change=event=>{
  const input=event.target;
  if(input.dataset.input==='files')readFiles([...input.files]);
  else if(input.dataset.input==='source'){source=Number(input.value);sourcePage=0;resetResult();renderSources();}
  else if(input.dataset.input==='comparison'){comparison=Number(input.value);resetResult();renderControls();}
  else if(input.dataset.input==='header'){resetResult();renderControls();}
  else if(input.dataset.input==='result-sheet'){resultIndex=Number(input.value);renderResult();}
 };
 const edit=event=>{const cell=event.target.closest('[data-row][data-col]');if(!cell||id!=='data-view')return;const current=chosen();if(current){current.rows[Number(cell.dataset.row)][Number(cell.dataset.col)]=cell.textContent||'';resetResult();}};
 host.addEventListener('click',click);host.addEventListener('change',change);host.addEventListener('input',edit);
 if(initialFiles.length)await readFiles(initialFiles);
 return()=>{closed=true;++generation;books=[];result=null;host.removeEventListener('click',click);host.removeEventListener('change',change);host.removeEventListener('input',edit);};
}
