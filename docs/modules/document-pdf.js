import {createToolUI,esc,baseName,bytesLabel,numberIn,selectedPages,assertSize,canvas,canvasBlob,decodeImage,makeZip} from './document-common.js';
import {attachPdfInlineReview} from './pdf-inline-review.js';

const defs=[
 ['rotate','Xoay trang PDF','Xoay các trang được chọn theo góc 90°, 180° hoặc 270°.','rotate'],
 ['remove','Xóa trang PDF','Bỏ các trang không cần và lưu tài liệu mới.','trash'],
 ['reorder','Sắp xếp trang PDF','Nhập thứ tự trang mới; có thể giữ hoặc bỏ từng trang.','files'],
 ['reverse','Đảo thứ tự PDF','Đưa trang cuối lên đầu, giữ nguyên nội dung các trang.','refresh'],
 ['odd-even','Lấy trang lẻ hoặc chẵn','Tách nhóm trang lẻ/chẵn để in hoặc ghép bản scan.','split'],
 ['duplicate','Nhân bản trang PDF','Thêm bản sao của các trang được chọn vào tài liệu.','copy'],
 ['watermark','Đóng dấu chữ PDF','Thêm chữ tiếng Việt với màu, vị trí và độ mờ tùy chọn.','type'],
 ['page-numbers','Đánh số trang PDF','Thêm số trang ở đầu hoặc cuối trang theo số bắt đầu.','hash'],
 ['metadata','Xem thông tin PDF','Xem số trang, khổ giấy và thông tin tác giả, tiêu đề.','info'],
 ['clean-metadata','Xóa metadata PDF','Xóa thông tin mô tả tài liệu và khối XMP cấp tài liệu.','shield'],
 ['edit-metadata','Sửa thông tin PDF','Đặt tiêu đề, tác giả, chủ đề và từ khóa cho tài liệu.','edit'],
 ['resize-pages','Đổi khổ giấy PDF','Đưa nội dung về A4, A3, A5 hoặc Letter và giữ tỷ lệ.','resize'],
 ['crop','Cắt vùng hiển thị PDF','Điều chỉnh vùng hiển thị bằng lề cắt của từng cạnh.','resize'],
 ['margins','Thêm lề PDF','Mở rộng trang và đặt nội dung vào giữa khoảng lề mới.','file'],
 ['nup','Nhiều trang trên một tờ','Xếp 2, 4 hoặc 6 trang nguồn trên một tờ A4.','grid'],
 ['images-to-pdf','Ảnh thành PDF','Ghép nhiều ảnh thành PDF, mỗi ảnh trên một trang.','image'],
 ['to-images','PDF thành ảnh','Xuất trang PDF thành ảnh PNG/JPG trong một gói ZIP.','image'],
 ['compress','Nén PDF bằng ảnh','Tạo lại PDF ở độ phân giải và chất lượng ảnh tùy chọn.','compress'],
 ['signature','Thêm chữ ký viết tay','Vẽ chữ ký rồi đặt lên trang PDF bạn chọn.','edit'],
 ['flatten','Làm phẳng biểu mẫu PDF','Cố định nội dung các trường biểu mẫu đã điền.','lock'],
 ['text','Lấy văn bản từ PDF','Trích lớp chữ có sẵn thành TXT; bản scan cần OCR.','text'],
 ['word','PDF có chữ sang Word','Đưa lớp chữ của PDF vào tài liệu Word có thể sửa.','file'],
 ['interleave','Xen kẽ hai PDF','Ghép lần lượt trang của hai tài liệu, hữu ích cho scan hai mặt.','merge'],
 ['insert-blank','Chèn trang trắng PDF','Thêm trang trắng trước vị trí được chọn trong PDF.','file'],
 ['booklet','Dàn trang in sách nhỏ','Sắp trang theo cặp để gấp giữa và đóng thành tập.','files'],
 ['split-files','Tách PDF thành từng tệp','Xuất mỗi trang được chọn thành một PDF trong ZIP.','split'],
];
export const pdfDefinitions=defs.map(([op,title,description,icon])=>({id:'doc-'+op,title,description,category:'pdf',icon,tags:['pdf','tài liệu','offline'],accept:op==='images-to-pdf'?['image']:['pdf']}));
const N=(key,label,value,min,max)=>({key,label,type:'number',value,min,max});
const S=(key,label,value,options)=>({key,label,type:'select',value,options});
const T=(key,label,value='',placeholder='')=>({key,label,value,placeholder});
const range=()=>T('pages','Trang áp dụng (để trống = tất cả)','','Ví dụ: 1-3, 5');
const MM=72/25.4;
export const PAPER_SIZES={A4:[595.28,841.89],A3:[841.89,1190.55],A5:[419.53,595.28],Letter:[612,792]};
export function bookletOrder(count){const total=Math.ceil(count/4)*4,out=[];let left=0,right=total-1;while(left<right){out.push([right<count?right:null,left<count?left:null]);left++;right--;out.push([left<count?left:null,right<count?right:null]);left++;right--;}return out;}
function fieldsFor(op){switch(op){
 case'rotate':return[range(),S('angle','Góc xoay','90',[['90','90° theo chiều kim đồng hồ'],['180','180°'],['270','90° ngược chiều kim đồng hồ']])];
 case'remove':return[T('pages','Trang muốn xóa','','Ví dụ: 2, 4-6')];
 case'reorder':return[T('pages','Thứ tự mới (bỏ trống = giữ nguyên)','','Ví dụ: 3, 1, 2, 5-7')];
 case'odd-even':return[S('parity','Nhóm trang','odd',[['odd','Trang lẻ: 1, 3, 5…'],['even','Trang chẵn: 2, 4, 6…']])];
 case'duplicate':return[range(),N('copies','Số bản sao thêm cho mỗi trang',1,1,10)];
 case'watermark':return[range(),T('text','Nội dung dấu','BẢN SAO'),N('fontSize','Cỡ chữ (pt)',32,8,100),N('opacity','Độ rõ (%)',25,5,100),{key:'color',label:'Màu chữ',type:'color',value:'#3765b0'},S('position','Vị trí','center',[['center','Giữa trang'],['top','Đầu trang'],['bottom','Cuối trang']])];
 case'page-numbers':return[range(),N('start','Số bắt đầu',1,1,100000),S('position','Vị trí','bottom',[['bottom','Cuối trang'],['top','Đầu trang']]),N('fontSize','Cỡ chữ (pt)',11,8,30)];
 case'edit-metadata':return[T('title','Tiêu đề'),T('author','Tác giả'),T('subject','Chủ đề'),T('keywords','Từ khóa, cách nhau bằng dấu phẩy')];
 case'resize-pages':return[S('paper','Khổ giấy','A4',Object.keys(PAPER_SIZES)),S('orientation','Hướng giấy','portrait',[['portrait','Dọc'],['landscape','Ngang']]),N('margin','Lề an toàn (mm)',10,0,40)];
 case'crop':return[range(),N('left','Cắt cạnh trái (mm)',5,0,200),N('right','Cắt cạnh phải (mm)',5,0,200),N('top','Cắt cạnh trên (mm)',5,0,200),N('bottom','Cắt cạnh dưới (mm)',5,0,200)];
 case'margins':return[N('margin','Lề thêm mỗi cạnh (mm)',10,0,100)];
 case'nup':return[S('count','Trang nguồn mỗi tờ','4',[['2','2 trang'],['4','4 trang'],['6','6 trang']]),S('orientation','Hướng giấy','landscape',[['landscape','Ngang'],['portrait','Dọc']])];
 case'images-to-pdf':return[S('paper','Khổ giấy','A4',[['A4','A4'],['A3','A3'],['Letter','Letter'],['image','Theo tỷ lệ ảnh']]),S('orientation','Hướng giấy','portrait',[['portrait','Dọc'],['landscape','Ngang']]),N('margin','Lề (mm)',10,0,40)];
 case'to-images':return[range(),S('format','Định dạng ảnh','png',[['png','PNG — rõ chữ'],['jpeg','JPG — nhẹ hơn']]),N('edge','Cạnh dài tối đa (px)',2000,600,3000)];
 case'compress':return[N('edge','Cạnh dài tối đa (px)',1600,600,3000),N('quality','Chất lượng JPG (%)',65,30,95)];
 case'signature':return[N('page','Trang cần ký',1,1,200),N('width','Chiều rộng chữ ký (mm)',50,10,150),N('x','Cách cạnh trái (%)',60,0,95),N('y','Cách cạnh dưới (%)',12,0,95)];
 case'text':case'word':case'split-files':return[range()];
 case'interleave':return[S('secondOrder','Thứ tự tài liệu thứ hai','normal',[['normal','Giữ nguyên'],['reverse','Đảo ngược (scan mặt sau)']])];
 case'insert-blank':return[N('before','Chèn trước trang (N+1 = cuối)',1,1,201),N('count','Số trang trắng',1,1,20)];
 default:return[];
}}
async function load(file,lib){assertSize(file);try{const doc=await lib.PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false});if(doc.getPageCount()>200)throw new Error('Tài liệu vượt 200 trang. Hãy tách nhỏ trước.');return doc;}catch(e){if(/encrypt|password/i.test(e.message))throw new Error('PDF có mật khẩu. Mở khóa bản sao bằng mật khẩu của bạn trước.');throw e;}}
async function pdfResult(doc,file,op,note){return{blob:new Blob([await doc.save()],{type:'application/pdf'}),name:baseName(file?.name||'Kitora')+'-'+op+'.pdf',note:note||`Đã tạo PDF gồm ${doc.getPageCount()} trang.`};}
function uprightSize(page){const s=page.getCropBox();const a=((page.getRotation().angle%360)+360)%360;return a===90||a===270?[s.height,s.width]:[s.width,s.height];}
async function embedVisiblePages(doc,pages){for(const p of pages)if(!p.node.Contents())p.drawRectangle({x:0,y:0,width:1,height:1,opacity:0});return doc.embedPages(pages,pages.map(p=>{const b=p.getCropBox();return{left:b.x,bottom:b.y,right:b.x+b.width,top:b.y+b.height};}));}
export function drawUprightImage(page,image,{left,bottom,width,height,opacity=1},lib){const b=page.getCropBox(),angle=((page.getRotation().angle%360)+360)%360;let x=b.x+left,y=b.y+bottom;if(angle===90){x=b.x+b.width-bottom;y=b.y+left;}else if(angle===180){x=b.x+b.width-left;y=b.y+b.height-bottom;}else if(angle===270){x=b.x+bottom;y=b.y+b.height-left;}page.drawImage(image,{x,y,width,height,opacity,rotate:lib.degrees(angle)});}
export function drawEmbeddedUpright(target,embedded,source,box,lib){
  const rotation=((source.getRotation().angle%360)+360)%360;const [w,h]=uprightSize(source);const scale=Math.min(box.width/w,box.height/h);const x=box.x+(box.width-w*scale)/2,y=box.y+(box.height-h*scale)/2;let dx=x,dy=y,angle=0;
  if(rotation===90){dx=x;dy=y+embedded.width*scale;angle=-90;}else if(rotation===180){dx=x+embedded.width*scale;dy=y+embedded.height*scale;angle=180;}else if(rotation===270){dx=x+embedded.height*scale;dy=y;angle=90;}
  target.drawPage(embedded,{x:dx,y:dy,width:embedded.width*scale,height:embedded.height*scale,rotate:lib.degrees(angle)});
}
export async function applyPdfOperation(op,src,options,lib){
 let doc=src;const pages=doc.getPages(),count=pages.length;
 if(['rotate','remove','reorder','duplicate','crop'].includes(op)){
  const chosen=selectedPages(options.pages,count,{ordered:op==='reorder',duplicates:op==='reorder'});
  if(op==='rotate'){const angle=numberIn(options.angle,90,270,'Góc xoay',true);for(const i of chosen)pages[i].setRotation(lib.degrees((pages[i].getRotation().angle+angle)%360));}
  if(op==='remove'){if(!String(options.pages||'').trim())throw new Error('Nhập các trang muốn xóa.');if(chosen.length===count)throw new Error('Phải giữ ít nhất một trang.');for(const i of [...chosen].reverse())doc.removePage(i);}
  if(op==='reorder'){doc=await lib.PDFDocument.create();for(const page of await doc.copyPages(src,chosen))doc.addPage(page);}
  if(op==='duplicate'){const copies=numberIn(options.copies,1,10,'Số bản sao',true);if(count+chosen.length*copies>200)throw new Error('Kết quả vượt 200 trang.');for(const i of [...chosen].reverse()){for(let j=0;j<copies;j++){const [copy]=await doc.copyPages(src,[i]);doc.insertPage(i+1,copy);}}}
  if(op==='crop'){const left=numberIn(options.left,0,200)*MM,right=numberIn(options.right,0,200)*MM,top=numberIn(options.top,0,200)*MM,bottom=numberIn(options.bottom,0,200)*MM;for(const i of chosen){const box=pages[i].getCropBox();if(box.width-left-right<20||box.height-top-bottom<20)throw new Error('Lề cắt vượt kích thước trang.');pages[i].setCropBox(box.x+left,box.y+bottom,box.width-left-right,box.height-top-bottom);}}
 }else if(op==='reverse'||op==='odd-even'){
  let indices=src.getPageIndices();if(op==='reverse')indices.reverse();else indices=indices.filter(i=>options.parity==='even'?i%2===1:i%2===0);if(!indices.length)throw new Error('Tài liệu không có trang thuộc nhóm đã chọn.');doc=await lib.PDFDocument.create();for(const page of await doc.copyPages(src,indices))doc.addPage(page);
 }else if(op==='clean-metadata'){
  doc.context.trailerInfo.Info=undefined;doc.catalog.delete(lib.PDFName.of('Metadata'));
 }else if(op==='edit-metadata'){
  doc.setTitle(String(options.title||'').slice(0,1000));doc.setAuthor(String(options.author||'').slice(0,1000));doc.setSubject(String(options.subject||'').slice(0,1000));doc.setKeywords(String(options.keywords||'').split(',').map(s=>s.trim()).filter(Boolean).slice(0,100));
 }else if(op==='flatten'){
  const form=doc.getForm();if(!form.getFields().length)throw new Error('PDF này không có trường biểu mẫu để làm phẳng.');form.flatten({updateFieldAppearances:false});for(const page of pages){const annotations=page.node.Annots();if(!annotations)continue;for(let i=annotations.size()-1;i>=0;i--){const annotation=doc.context.lookup(annotations.get(i));if(!annotation||annotation instanceof lib.PDFDict&&annotation.get(lib.PDFName.of('Subtype'))===lib.PDFName.of('Widget'))annotations.remove(i);}if(!annotations.size())page.node.delete(lib.PDFName.of('Annots'));}
 }else if(op==='insert-blank'){
  const at=numberIn(options.before,1,count+1,'Vị trí chèn',true)-1,n=numberIn(options.count,1,20,'Số trang trắng',true);if(count+n>200)throw new Error('Kết quả vượt 200 trang.');const paper=pages[Math.min(at,count-1)].getSize();for(let j=0;j<n;j++)doc.insertPage(at+j,[paper.width,paper.height]);
 }else if(op==='resize-pages'||op==='margins'){
  doc=await lib.PDFDocument.create();const embedded=await embedVisiblePages(doc,pages);
  const margin=numberIn(options.margin,0,op==='margins'?100:40,'Lề')*MM;
  for(let i=0;i<count;i++) {const [sw,sh]=uprightSize(pages[i]);let [w,h]=op==='margins'?[sw+2*margin,sh+2*margin]:PAPER_SIZES[options.paper]||PAPER_SIZES.A4;if(op==='resize-pages'&&options.orientation==='landscape')[w,h]=[h,w];const target=doc.addPage([w,h]);drawEmbeddedUpright(target,embedded[i],pages[i],{x:margin,y:margin,width:w-2*margin,height:h-2*margin},lib);}
 }else if(op==='nup'||op==='booklet'){
  doc=await lib.PDFDocument.create();const embedded=await embedVisiblePages(doc,pages);let n=op==='booklet'?2:Number(options.count);if(![2,4,6].includes(n))throw new Error('Số trang mỗi tờ không hợp lệ.');let [w,h]=PAPER_SIZES.A4;if(op==='booklet'||options.orientation==='landscape')[w,h]=[h,w];const cols=n===2?2:n===4?2:3,rows=n/cols,gap=12,margin=18;const cw=(w-margin*2-gap*(cols-1))/cols,ch=(h-margin*2-gap*(rows-1))/rows;const groups=op==='booklet'?bookletOrder(count):Array.from({length:Math.ceil(count/n)},(_,g)=>Array.from({length:n},(_,j)=>g*n+j<count?g*n+j:null));
  for(const group of groups){const target=doc.addPage([w,h]);for(let j=0;j<group.length;j++){const i=group[j];if(i===null)continue;const col=j%cols,row=Math.floor(j/cols);drawEmbeddedUpright(target,embedded[i],pages[i],{x:margin+col*(cw+gap),y:h-margin-(row+1)*ch-row*gap,width:cw,height:ch},lib);}}
 }
 return doc;
}
function textStamp(text,size,color){const c=canvas(10,10),ctx=c.getContext('2d');ctx.font=`600 ${size*3}px Arial`;const width=Math.min(4800,Math.ceil(ctx.measureText(text).width)+30);c.width=width;c.height=Math.ceil(size*4.2);ctx.font=`600 ${size*3}px Arial`;ctx.fillStyle=color;ctx.textBaseline='middle';ctx.fillText(text,12,c.height/2,width-24);return c;}
function signatureArea(api){const c=api.q('[data-signature]'),ctx=c.getContext('2d');let drawing=false,drawn=false;ctx.strokeStyle='#204c94';ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';const point=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];};c.addEventListener('pointerdown',e=>{drawing=true;drawn=true;c.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo(...point(e));e.preventDefault();});c.addEventListener('pointermove',e=>{if(!drawing)return;ctx.lineTo(...point(e));ctx.stroke();});c.addEventListener('pointerup',()=>drawing=false);c.addEventListener('pointercancel',()=>drawing=false);api.q('[data-clear-sign]').onclick=()=>{ctx.clearRect(0,0,c.width,c.height);drawn=false;};return()=>{if(!drawn)throw new Error('Hãy vẽ chữ ký vào khung trước.');return c;};}
async function renderPdfImage(file,page,edge,engine){const preview=await engine.renderPreview(file,{page,maxEdge:edge});const image=new Image();image.src=preview.imageDataUrl;await image.decode();const c=canvas(image.naturalWidth,image.naturalHeight);c.getContext('2d').drawImage(image,0,0);return c;}

export async function mountPdfTool(id,host,context,initialFiles=[]){
 const definition=pdfDefinitions.find(x=>x.id===id);if(!definition)return null;const op=id.slice(4);let getSignature;
 let note='Tối đa 30 MB/tệp và 200 trang. Tệp gốc không bị thay đổi.';
 if(op==='crop')note='Cạnh cắt tính trên trang trước khi xoay. Cắt vùng hiển thị, không xóa nội dung nằm ngoài vùng cắt; không dùng để che thông tin cần xóa vĩnh viễn.';
 if(op==='clean-metadata')note='Xóa trường mô tả và XMP cấp tài liệu; không xóa chữ trong trang hoặc metadata của ảnh nhúng.';
 if(op==='compress')note='Tối đa 20 trang. Tạo lại PDF thành ảnh: mất lớp chữ, liên kết, biểu mẫu và độ sắc nét khi phóng lớn. Dung lượng có thể tăng nếu nguồn đã nén tốt.';
 if(op==='to-images')note='Tối đa 20 trang/lượt. Bản PNG được xuất từ ảnh xem trước raster; không giữ dữ liệu vector.';
 if(op==='signature')note='Chữ ký là hình ảnh viết tay đặt lên PDF, không phải chữ ký số có chứng thư. Vị trí tính từ trái và dưới vùng trang đang hiển thị.';
 if(['resize-pages','margins','nup'].includes(op))note='Dàn lại nội dung trang theo khổ mới. Liên kết, trường biểu mẫu và chú thích tương tác không được giữ; hãy làm phẳng biểu mẫu trước nếu cần.';
 if(op==='word'||op==='text')note='Trích lớp chữ có sẵn, tối đa 100 trang. PDF scan cần dùng Scan & OCR. Word xuất bản chữ, không giữ nguyên thiết kế trang.';
 if(op==='booklet')note='Dàn theo thứ tự tờ trước/sau để gấp giữa. Có thêm ô trắng nếu số trang không chia hết cho 4; thử in vài trang trước khi in cả tập.';
 let review=null;
 const api=createToolUI(host,context,{description:definition.description,accept:op==='images-to-pdf'?'image/png,image/jpeg,image/webp,image/bmp,.png,.jpg,.jpeg,.webp,.bmp':'application/pdf,.pdf',multiple:op==='images-to-pdf'||op==='interleave',fields:fieldsFor(op),initialFiles,onFiles:async(files)=>{if(review)await review.refresh(files);},note,runLabel:['metadata','text'].includes(op)?'Đọc tài liệu':'Tạo kết quả',extra:op==='signature'?'<div style="margin-top:18px"><label class="pk-field">Vẽ chữ ký của bạn</label><canvas class="docs-signature" data-signature width="900" height="260" aria-label="Khung vẽ chữ ký"></canvas><button type="button" class="button secondary" data-clear-sign style="margin-top:8px">Xóa nét ký</button></div>':'',onRun:async(files,options,ui)=>{
   const lib=await context.getPdfLib();
   if(op==='images-to-pdf'){
    const doc=await lib.PDFDocument.create(),margin=numberIn(options.margin,0,40,'Lề')*MM;
    for(let i=0;i<files.length;i++){ui.status(`Đang đưa ảnh ${i+1}/${files.length} vào PDF…`);const {image,width,height}=await decodeImage(files[i]);const c=canvas(width,height);c.getContext('2d').fillStyle='#fff';c.getContext('2d').fillRect(0,0,width,height);c.getContext('2d').drawImage(image,0,0);const png=await doc.embedJpg(await(await canvasBlob(c,'image/jpeg',.92)).arrayBuffer());let [w,h]=options.paper==='image'?[width*.48+margin*2,height*.48+margin*2]:PAPER_SIZES[options.paper]||PAPER_SIZES.A4;if(options.paper!=='image'&&options.orientation==='landscape')[w,h]=[h,w];const scale=Math.min((w-2*margin)/width,(h-2*margin)/height);const page=doc.addPage([w,h]);page.drawImage(png,{x:(w-width*scale)/2,y:(h-height*scale)/2,width:width*scale,height:height*scale});c.width=1;c.height=1;}
    return pdfResult(doc,files[0],op);
   }
   const src=await load(files[0],lib),count=src.getPageCount();
   if(op==='metadata'){
    const data={filename:files[0].name,bytes:files[0].size,pages:count,title:src.getTitle()||'',author:src.getAuthor()||'',subject:src.getSubject()||'',keywords:src.getKeywords()||'',creator:src.getCreator()||'',producer:src.getProducer()||'',created:src.getCreationDate()?.toISOString()||null,modified:src.getModificationDate()?.toISOString()||null,pageSizes:src.getPages().map((p,i)=>({page:i+1,widthMm:+(p.getWidth()/MM).toFixed(2),heightMm:+(p.getHeight()/MM).toFixed(2),rotation:p.getRotation().angle}))};
    const text=JSON.stringify(data,null,2);return{text,blob:new Blob([text],{type:'application/json'}),name:baseName(files[0].name)+'-thong-tin.json',note:`${count} trang · ${bytesLabel(files[0].size)}.`};
   }
   if(op==='interleave'){
    if(files.length!==2)throw new Error('Chọn đúng hai PDF, theo thứ tự mặt trước rồi mặt sau.');const second=await load(files[1],lib);if(count+second.getPageCount()>200)throw new Error('Tổng số trang vượt 200.');const doc=await lib.PDFDocument.create(),a=await doc.copyPages(src,src.getPageIndices()),b=await doc.copyPages(second,second.getPageIndices());if(options.secondOrder==='reverse')b.reverse();for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])doc.addPage(a[i]);if(b[i])doc.addPage(b[i]);}return pdfResult(doc,files[0],op);
   }
   if(op==='text'||op==='word'){
    const pages=await context.engine.extractPdfText(files[0],{pageRange:options.pages,maxPages:100});if(!pages.some(p=>p.text.trim()))throw new Error('Không tìm thấy lớp chữ. Hãy mở Scan & OCR để nhận dạng bản scan.');const text=pages.map(p=>p.text).join('\n\n');if(op==='word')return{blob:context.exports.buildDocxBlob(pages),name:baseName(files[0].name)+'.docx',text,note:`Đã trích lớp chữ của ${pages.length} trang.`};return{blob:new Blob([text],{type:'text/plain;charset=utf-8'}),name:baseName(files[0].name)+'.txt',text,note:`Đã trích lớp chữ của ${pages.length} trang.`};
   }
   if(op==='split-files'){
    const selected=selectedPages(options.pages,count,{limit:100}),outputs=[];for(const i of selected){const doc=await lib.PDFDocument.create();const [page]=await doc.copyPages(src,[i]);doc.addPage(page);outputs.push({name:`trang-${String(i+1).padStart(3,'0')}.pdf`,data:await doc.save()});}return{blob:await makeZip(outputs),name:baseName(files[0].name)+'-tung-trang.zip',note:`Đã đóng gói ${outputs.length} tệp PDF.`};
   }
   if(op==='to-images'||op==='compress'){
    const selected=selectedPages(op==='to-images'?options.pages:'',count,{limit:20}),edge=numberIn(options.edge,600,3000,'Cạnh dài',true),doc=op==='compress'?await lib.PDFDocument.create():null,outputs=[];
    for(let j=0;j<selected.length;j++){const i=selected[j];ui.status(`Đang kết xuất trang ${j+1}/${selected.length}…`);const c=await renderPdfImage(files[0],i+1,edge,context.engine),type=op==='compress'?'image/jpeg':'image/'+options.format;const blob=await canvasBlob(c,type,op==='compress'?numberIn(options.quality,30,95,'Chất lượng')/100:.94);if(doc){const image=await doc.embedJpg(await blob.arrayBuffer()),[w,h]=uprightSize(src.getPage(i));doc.addPage([w,h]).drawImage(image,{x:0,y:0,width:w,height:h});}else outputs.push({name:`trang-${String(i+1).padStart(3,'0')}.${options.format==='jpeg'?'jpg':'png'}`,data:blob});c.width=1;c.height=1;if(ui.closed)return;}
    if(doc){const result=await pdfResult(doc,files[0],op);result.note=`Kết quả ${bytesLabel(result.blob.size)}; ${result.blob.size<=files[0].size?'giảm':'tăng'} ${Math.abs(100-result.blob.size/files[0].size*100).toFixed(1)}% so với gốc. Bản mới gồm ảnh raster.`;return result;}
    return{blob:await makeZip(outputs),name:baseName(files[0].name)+'-anh.zip',note:`Đã xuất ${outputs.length} ảnh trong ZIP.`};
   }
   if(op==='watermark'||op==='page-numbers'){
    const selected=selectedPages(options.pages,count),size=numberIn(options.fontSize,8,op==='watermark'?100:30,'Cỡ chữ');const opacity=op==='watermark'?numberIn(options.opacity,5,100,'Độ rõ')/100:1;const start=op==='page-numbers'?numberIn(options.start,1,100000,'Số bắt đầu',true):0;const label=String(options.text||'').trim();if(op==='watermark'&&(!label||label.length>100))throw new Error('Nội dung dấu cần từ 1 đến 100 ký tự.');
    for(let j=0;j<selected.length;j++){const p=src.getPage(selected[j]),[pw,ph]=uprightSize(p),text=op==='watermark'?label:String(start+j),c=textStamp(text,size,options.color||'#44546a'),img=await src.embedPng(await(await canvasBlob(c)).arrayBuffer());let width=img.width/3,height=img.height/3;const scale=Math.min(1,Math.max(1,pw-30)/width);width*=scale;height*=scale;const bottom=options.position==='top'?Math.max(0,ph-height-20):options.position==='bottom'?Math.min(18,Math.max(0,ph-height)):(ph-height)/2;drawUprightImage(p,img,{left:(pw-width)/2,bottom,width,height,opacity},lib);c.width=1;c.height=1;}
    return pdfResult(src,files[0],op);
   }
   if(op==='signature'){
    const page=src.getPage(numberIn(options.page,1,count,'Trang cần ký',true)-1),[pw,ph]=uprightSize(page),c=getSignature(),img=await src.embedPng(await(await canvasBlob(c)).arrayBuffer());const width=numberIn(options.width,10,150,'Chiều rộng chữ ký')*MM,height=width*c.height/c.width,left=pw*numberIn(options.x,0,95,'Vị trí ngang')/100,bottom=ph*numberIn(options.y,0,95,'Vị trí dọc')/100;if(left+width>pw||bottom+height>ph)throw new Error('Chữ ký vượt mép trang. Giảm kích thước hoặc điều chỉnh vị trí.');drawUprightImage(page,img,{left,bottom,width,height},lib);return pdfResult(src,files[0],op);
   }
   const doc=await applyPdfOperation(op,src,options,lib);return pdfResult(doc,files[0],op);
 }});
 review=op==='images-to-pdf'?null:attachPdfInlineReview(host,context,op);
 if(review&&api.files.length)review.refresh(api.files);
 if(op==='signature')getSignature=signatureArea(api);
 return ()=>{review?.cleanup();api.cleanup();};
}
