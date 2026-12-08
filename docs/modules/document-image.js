import {createToolUI,esc,baseName,bytesLabel,numberIn,canvas,canvasBlob,decodeImage,drawContain,imageCanvas,makeZip,quantizedPalette,alphaBounds,assertSize} from './document-common.js';

const defs=[
 ['crop','Cắt ảnh','Lấy vùng ảnh theo tọa độ và kích thước bạn chọn.','resize'],
 ['rotate','Xoay ảnh','Xoay ảnh 90°, 180° hoặc 270° và tải bản mới.','rotate'],
 ['flip','Lật ảnh','Phản chiếu ảnh theo chiều ngang hoặc chiều dọc.','refresh'],
 ['grayscale','Ảnh thang xám','Chuyển ảnh màu thành thang xám, giữ chi tiết ánh sáng.','image'],
 ['color-adjust','Chỉnh màu ảnh','Điều chỉnh sáng, tương phản, bão hòa hoặc hiệu ứng màu.','image'],
 ['blur','Làm mờ ảnh','Làm mềm toàn bộ ảnh bằng bộ lọc Gaussian của trình duyệt.','image'],
 ['sharpen','Làm nét ảnh','Tăng tương phản cạnh bằng bộ lọc sharpen có thể điều chỉnh.','image'],
 ['pixelate','Pixel hóa ảnh','Tạo hiệu ứng các ô màu lớn với kích thước tùy chọn.','grid'],
 ['watermark','Thêm chữ vào ảnh','Đặt chữ tiếng Việt với màu, vị trí và độ mờ tùy chọn.','type'],
 ['border','Thêm viền ảnh','Vẽ đường viền bên trong ảnh mà không đổi kích thước.','image'],
 ['padding','Thêm khoảng lề ảnh','Mở rộng khung bằng lề nền màu quanh ảnh gốc.','resize'],
 ['collage','Ghép ảnh thành lưới','Sắp nhiều hình vào một tấm ảnh, điều chỉnh cột và khoảng cách.','grid'],
 ['contact-sheet','Tạo bảng xem nhanh ảnh','Ghép ảnh thu nhỏ kèm tên tệp để in hoặc rà soát.','files'],
 ['palette','Lấy bảng màu ảnh','Phân tích các nhóm màu nổi bật và tải mã màu dạng JSON.','image'],
 ['color-picker','Lấy màu tại điểm ảnh','Bấm vào ảnh để lấy mã HEX và RGB tại vị trí đó.','image'],
 ['info','Xem thông tin ảnh','Xem kích thước, tỷ lệ, định dạng và dung lượng thực tế.','info'],
 ['clean-metadata','Xóa metadata ảnh','Vẽ lại ảnh để loại bỏ thông tin metadata của tệp gốc.','shield'],
 ['base64','Ảnh và Base64','Mã hóa ảnh thành Data URL hoặc giải mã ảnh Base64.','code'],
 ['svg-png','SVG sang PNG','Kết xuất SVG tĩnh thành PNG; loại trừ nội dung và liên kết ngoài.','code'],
 ['ico','Tạo favicon ICO','Đóng gói biểu tượng PNG vào ICO đa kích thước 16–256 px.','image'],
 ['avatar','Cắt ảnh đại diện tròn','Lấy vùng giữa ảnh, cắt tròn và xuất PNG trong suốt.','image'],
 ['grid-split','Chia ảnh thành nhiều ô','Cắt ảnh theo lưới hàng/cột và tải các phần trong ZIP.','grid'],
 ['batch','Đổi kích thước ảnh hàng loạt','Giảm chiều rộng nhiều ảnh và đóng gói kết quả trong ZIP.','files'],
 ['trim-alpha','Cắt lề trong suốt','Bỏ các hàng và cột trong suốt quanh nội dung PNG.','resize'],
 ['threshold','Ảnh đen trắng hai màu','Chuyển ảnh thành đen/trắng theo ngưỡng sáng, hữu ích cho bản scan.','scan'],
];
export const imageDefinitions=defs.map(([op,title,description,icon])=>({id:'img-'+op,title,description,category:'image',icon,tags:['ảnh','image','offline'],accept:op==='svg-png'?['svg']:['image']}));
const N=(key,label,value,min,max)=>({key,label,type:'number',value,min,max});
const S=(key,label,value,options)=>({key,label,type:'select',value,options});
const C=(key,label,value)=>({key,label,type:'color',value});
const T=(key,label,value='',placeholder='')=>({key,label,value,placeholder});
const outputFields=()=>[S('format','Định dạng xuất','png',[['png','PNG'],['jpeg','JPG'],['webp','WEBP']]),N('quality','Chất lượng JPG/WEBP (%)',90,10,100)];
function fieldsFor(op){switch(op){
 case'crop':return[N('x','Từ cạnh trái (px)',0,0,32000),N('y','Từ cạnh trên (px)',0,0,32000),N('width','Chiều rộng vùng cắt (px)',500,1,16000),N('height','Chiều cao vùng cắt (px)',500,1,16000),...outputFields()];
 case'rotate':return[S('angle','Góc xoay','90',[['90','90° theo chiều kim đồng hồ'],['180','180°'],['270','90° ngược chiều kim đồng hồ']]),...outputFields()];
 case'flip':return[S('axis','Chiều lật','horizontal',[['horizontal','Ngang — trái/phải'],['vertical','Dọc — trên/dưới'],['both','Cả hai chiều']]),...outputFields()];
 case'color-adjust':return[N('brightness','Độ sáng (%)',100,0,200),N('contrast','Tương phản (%)',100,0,200),N('saturation','Bão hòa (%)',100,0,200),S('effect','Hiệu ứng','none',[['none','Không thêm'],['sepia','Nâu cổ điển'],['invert','Đảo màu']]),...outputFields()];
 case'blur':return[N('radius','Bán kính làm mờ (px)',5,1,50),...outputFields()];
 case'sharpen':return[N('strength','Mức tăng cạnh (%)',50,0,100),...outputFields()];
 case'pixelate':return[N('block','Kích thước ô (px)',16,2,150),...outputFields()];
 case'watermark':return[T('text','Chữ trên ảnh','Kitora'),N('fontSize','Cỡ chữ (px)',48,12,500),C('color','Màu chữ','#ffffff'),N('opacity','Độ rõ (%)',75,5,100),S('position','Vị trí','bottom-right',[['top-left','Trên trái'],['top-right','Trên phải'],['center','Giữa ảnh'],['bottom-left','Dưới trái'],['bottom-right','Dưới phải']]),...outputFields()];
 case'border':return[N('thickness','Độ dày viền (px)',12,1,1000),C('color','Màu viền','#2563eb'),...outputFields()];
 case'padding':return[N('padding','Lề mỗi cạnh (px)',40,0,2000),C('color','Màu nền','#ffffff'),...outputFields()];
 case'collage':case'contact-sheet':return[N('columns','Số cột',3,1,8),N('cell','Chiều rộng mỗi ô (px)',400,100,1600),N('gap','Khoảng cách (px)',16,0,100),C('background','Màu nền','#ffffff'),...outputFields()];
 case'palette':return[N('colors','Số nhóm màu',8,2,16)];
 case'base64':return[S('mode','Thao tác','encode',[['encode','Ảnh thành Data URL'],['decode','Base64 thành ảnh PNG']]),{key:'data',label:'Data URL hoặc Base64 ảnh (khi giải mã)',type:'textarea',placeholder:'data:image/png;base64,...',wide:true}];
 case'svg-png':return[N('width','Chiều rộng PNG (px)',1200,16,5000),{key:'svg',label:'Hoặc dán mã SVG',type:'textarea',placeholder:'<svg xmlns="http://www.w3.org/2000/svg" …>…</svg>',wide:true}];
 case'ico':return[C('background','Nền khi ảnh không vuông','#ffffff')];
 case'avatar':return[N('size','Đường kính ảnh (px)',512,64,3000)];
 case'grid-split':return[N('rows','Số hàng',3,1,10),N('columns','Số cột',3,1,10)];
 case'batch':return[N('width','Chiều rộng tối đa (px)',1600,64,8000),S('enlarge','Ảnh nhỏ hơn chiều rộng đã chọn','no',[['no','Giữ nguyên, chỉ thu nhỏ'],['yes','Cho phép phóng lớn']]),...outputFields()];
 case'threshold':return[N('threshold','Ngưỡng sáng (0–255)',160,0,255),...outputFields()];
 case'info':case'color-picker':return[];
 default:return outputFields();
}}

export function adjustPixels(data,{brightness=100,contrast=100,saturation=100,effect='none'}={}){
 const b=brightness/100,c=contrast/100,s=saturation/100;
 for(let i=0;i<data.length;i+=4){let r=data[i]*b,g=data[i+1]*b,bl=data[i+2]*b;r=(r-127.5)*c+127.5;g=(g-127.5)*c+127.5;bl=(bl-127.5)*c+127.5;const l=.2126*r+.7152*g+.0722*bl;r=l+(r-l)*s;g=l+(g-l)*s;bl=l+(bl-l)*s;if(effect==='sepia'){[r,g,bl]=[.393*r+.769*g+.189*bl,.349*r+.686*g+.168*bl,.272*r+.534*g+.131*bl];}else if(effect==='invert'){r=255-r;g=255-g;bl=255-bl;}data[i]=Math.round(Math.max(0,Math.min(255,r)));data[i+1]=Math.round(Math.max(0,Math.min(255,g)));data[i+2]=Math.round(Math.max(0,Math.min(255,bl)));}return data;
}
export function sharpenPixels(source,width,height,strength){
 const result=new Uint8ClampedArray(source),amount=strength/100;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const center=(y*width+x)*4;for(let c=0;c<3;c++){const top=(Math.max(0,y-1)*width+x)*4+c,bottom=(Math.min(height-1,y+1)*width+x)*4+c,left=(y*width+Math.max(0,x-1))*4+c,right=(y*width+Math.min(width-1,x+1))*4+c;result[center+c]=source[center+c]*(1+4*amount)-amount*(source[top]+source[bottom]+source[left]+source[right]);}}return result;
}
export function icoFromPngs(images){
 const header=new Uint8Array(6+16*images.length),v=new DataView(header.buffer);v.setUint16(2,1,true);v.setUint16(4,images.length,true);let offset=header.length;
 images.forEach(({size,bytes},i)=>{const p=6+16*i;header[p]=size===256?0:size;header[p+1]=size===256?0:size;v.setUint16(p+4,1,true);v.setUint16(p+6,32,true);v.setUint32(p+8,bytes.length,true);v.setUint32(p+12,offset,true);offset+=bytes.length;});return new Blob([header,...images.map(i=>i.bytes)],{type:'image/x-icon'});
}
export function sanitizeSvg(source){
 if(source.length>2_000_000)throw new Error('SVG tối đa 2 MB ký tự.');if(/<!DOCTYPE|<!ENTITY/i.test(source))throw new Error('SVG có khai báo thực thể không được hỗ trợ.');
 const doc=new DOMParser().parseFromString(source,'image/svg+xml');if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw new Error('Mã SVG chưa hợp lệ.');
 const allowed=new Set(['svg','g','defs','path','rect','circle','ellipse','line','polyline','polygon','text','tspan','linearGradient','radialGradient','stop','clipPath','mask','pattern','title','desc','use']);
 for(const el of [...doc.querySelectorAll('*')]){
  if(!allowed.has(el.localName))throw new Error(`SVG có thành phần chưa hỗ trợ: ${el.localName}. Dùng SVG tĩnh chỉ chứa hình/văn bản.`);
  if(el.namespaceURI&&el.namespaceURI!=='http://www.w3.org/2000/svg')throw new Error('SVG chứa namespace chưa hỗ trợ.');
  for(const attr of [...el.attributes]){const name=attr.name.toLowerCase(),value=attr.value.trim();if(name==='xmlns'||name.startsWith('xmlns:')){if(!['http://www.w3.org/2000/svg','http://www.w3.org/1999/xlink'].includes(value))throw new Error('SVG chứa namespace chưa hỗ trợ.');continue;}if(name.startsWith('on')||name==='style'||name==='src'||name.includes('href')&&!/^#[\w.:-]+$/.test(value)||/javascript:|https?:|data:|@import/i.test(value)||/url\(/i.test(value)&&!/^url\(\s*['"]?#[\w.:-]+['"]?\s*\)$/i.test(value))throw new Error('SVG có liên kết ngoài, script hoặc CSS chưa được hỗ trợ. Hãy dùng SVG tĩnh tự chứa.');}
 }
 doc.documentElement.setAttribute('xmlns','http://www.w3.org/2000/svg');return new XMLSerializer().serializeToString(doc.documentElement);
}
async function outputCanvas(c,file,op,options,note){
 const format=options.format||'png',type='image/'+format,quality=numberIn(options.quality??90,10,100,'Chất lượng')/100;
 let exportCanvas=c;
 if(format==='jpeg'){exportCanvas=canvas(c.width,c.height);const ctx=exportCanvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(c,0,0);}
 const blob=await canvasBlob(exportCanvas,type,quality);if(exportCanvas!==c){exportCanvas.width=1;exportCanvas.height=1;}
 return{blob,name:baseName(file?.name||'Kitora')+'-'+op+'.'+(format==='jpeg'?'jpg':format),canvas:c,note:note||`${c.width} × ${c.height} px · ${bytesLabel(blob.size)}. ${format==='jpeg'?'Vùng trong suốt có nền trắng.':''}`};
}
async function collage(files,options,labels,api){
 if(files.length>30)throw new Error('Tối đa 30 ảnh trong một lượt.');const columns=numberIn(options.columns,1,8,'Số cột',true),cell=numberIn(options.cell,100,1600,'Chiều rộng ô',true),gap=numberIn(options.gap,0,100,'Khoảng cách',true),labelHeight=labels?48:0,rows=Math.ceil(files.length/columns);const c=canvas(columns*cell+(columns+1)*gap,rows*(cell+labelHeight)+(rows+1)*gap),ctx=c.getContext('2d');ctx.fillStyle=options.background;ctx.fillRect(0,0,c.width,c.height);
 for(let i=0;i<files.length;i++){api.status(`Đang ghép ảnh ${i+1}/${files.length}…`);const {image}=await decodeImage(files[i]),x=gap+(i%columns)*(cell+gap),y=gap+Math.floor(i/columns)*(cell+labelHeight+gap);drawContain(ctx,image,x,y,cell,cell);if(labels){ctx.fillStyle='#28384c';ctx.font=`${Math.max(12,Math.min(20,Math.round(cell/18)))}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';let text=files[i].name;while(ctx.measureText(text).width>cell-10&&text.length>5)text=text.slice(0,-5)+'…';ctx.fillText(text,x+cell/2,y+cell+labelHeight/2,cell-10);}}
 return c;
}
async function base64Decode(value){
 const data=String(value).trim();if(data.length>16_000_000)throw new Error('Base64 tối đa 16 triệu ký tự.');const match=data.match(/^data:image\/(png|jpeg|webp);base64,([\s\S]+)$/i);const source=match?match[2]:data;if(!/^[A-Za-z0-9+/=\s]+$/.test(source))throw new Error('Base64 ảnh chưa hợp lệ.');let bytes;try{bytes=Uint8Array.from(atob(source.replace(/\s/g,'')),c=>c.charCodeAt(0));}catch{throw new Error('Không giải mã được Base64.');}const file=new File([bytes],'giai-ma.'+(match?.[1]||'png'),{type:'image/'+(match?.[1]||'png')});return decodeImage(file);
}

export async function mountImageTool(id,host,context,initialFiles=[]){
 const definition=imageDefinitions.find(x=>x.id===id);if(!definition)return null;const op=id.slice(4);let previewSource=null;
 const filesOptional=op==='base64'||op==='svg-png';let note='Tối đa 30 MB/tệp và 32 megapixel. Đầu ra JPG có nền trắng tại vùng trong suốt.';
 if(op==='color-picker')note='Chọn ảnh, bấm Tạo kết quả rồi bấm vào vị trí cần lấy màu trên ảnh xem trước.';
 if(op==='info')note='Thông tin kỹ thuật từ ảnh đã giải mã. Không đọc GPS hoặc EXIF chi tiết trong công cụ này.';
 if(op==='base64')note='Mã hóa: chọn ảnh rồi tạo kết quả. Giải mã: dán Base64 của PNG/JPG/WEBP, có thể không chọn tệp. Dữ liệu được xử lý trên thiết bị.';
 if(op==='svg-png')note='Chọn SVG hoặc dán mã SVG. Chỉ kết xuất hình/văn bản tĩnh; script, CSS style và liên kết ngoài bị từ chối.';
 if(op==='clean-metadata')note='Xuất lại pixel ảnh, bỏ metadata gốc như EXIF. Đây không phải công cụ xóa chữ, khuôn mặt hoặc thông tin hiển thị trong ảnh.';
 const api=createToolUI(host,context,{description:definition.description,accept:op==='svg-png'?'.svg,image/svg+xml':'image/png,image/jpeg,image/webp,image/bmp,.png,.jpg,.jpeg,.webp,.bmp',multiple:['collage','contact-sheet','batch'].includes(op),fields:fieldsFor(op),initialFiles:filesOptional?[]:initialFiles,note,runLabel:op==='info'?'Đọc thông tin':'Tạo kết quả',files:!filesOptional,onFiles:async(files,ui)=>{if(!files.length)return;const first=files[0];try{const info=await decodeImage(first);if(ui.closed||ui.files[0]!==first)return;previewSource=info;ui.status(`Ảnh gốc ${info.width} × ${info.height} px · ${bytesLabel(first.size)}.`);if(op==='crop'){ui.q('[data-key=width]').value=Math.min(info.width,500);ui.q('[data-key=height]').value=Math.min(info.height,500);}}catch(e){ui.status(e.message,true);}},onRun:async(files,options,ui)=>{
  if(op==='svg-png'){
   const selected=ui.q('[data-optional-file]').files[0];let source=options.svg?.trim();if(!source&&selected){assertSize(selected);source=await selected.text();}if(!source)throw new Error('Chọn SVG hoặc dán mã SVG trước.');const safe=sanitizeSvg(source),doc=new DOMParser().parseFromString(safe,'image/svg+xml'),root=doc.documentElement,viewBox=(root.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number);let aspect=1;if(viewBox.length===4&&viewBox.every(Number.isFinite)&&viewBox[2]>0&&viewBox[3]>0)aspect=viewBox[3]/viewBox[2];else{const sw=parseFloat(root.getAttribute('width')),sh=parseFloat(root.getAttribute('height'));if(sw>0&&sh>0){aspect=sh/sw;root.setAttribute('viewBox',`0 0 ${sw} ${sh}`);}else root.setAttribute('viewBox','0 0 300 300');}const width=numberIn(options.width,16,5000,'Chiều rộng',true),height=Math.round(width*aspect),c=canvas(width,height);root.setAttribute('width',String(width));root.setAttribute('height',String(height));const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)],{type:'image/svg+xml'}));try{const image=new Image();image.src=url;await image.decode();c.getContext('2d').drawImage(image,0,0,width,height);}finally{URL.revokeObjectURL(url);}return outputCanvas(c,selected,op,{format:'png'});
  }
  if(op==='base64'){
   if(options.mode==='decode'){const {image}=await base64Decode(options.data);return outputCanvas(imageCanvas(image),null,op,{format:'png'});}
   const selected=ui.q('[data-optional-file]').files[0];if(!selected)throw new Error('Chọn ảnh để mã hóa.');const {image}=await decodeImage(selected),c=imageCanvas(image),data=c.toDataURL('image/png');c.width=1;c.height=1;return{blob:new Blob([data],{type:'text/plain;charset=utf-8'}),name:baseName(selected.name)+'-base64.txt',text:data.length<60000?data:data.slice(0,2000)+'\n… (bản đầy đủ trong tệp tải về)',note:`Data URL PNG gồm ${data.length.toLocaleString('vi-VN')} ký tự. Ảnh được vẽ lại để loại bỏ metadata gốc.`};
  }
  if(op==='collage'||op==='contact-sheet'){const c=await collage(files,options,op==='contact-sheet',ui);return outputCanvas(c,files[0],op,options);}
  if(op==='batch'){
   const width=numberIn(options.width,64,8000,'Chiều rộng',true),outputs=[];for(let i=0;i<files.length;i++){ui.status(`Đang xử lý ảnh ${i+1}/${files.length}…`);const {image,width:sw,height:sh}=await decodeImage(files[i]),w=options.enlarge==='yes'?width:Math.min(width,sw),c=imageCanvas(image,w,Math.round(w*sh/sw)),result=await outputCanvas(c,files[i],op,options);outputs.push({name:String(i+1).padStart(2,'0')+'-'+result.name,data:result.blob});c.width=1;c.height=1;if(ui.closed)return;}return{blob:await makeZip(outputs),name:'Kitora-anh-hang-loat.zip',note:`Đã xử lý ${outputs.length} ảnh.`};
  }
  const file=files[0],{image,width,height}=await decodeImage(file);
  if(op==='info'){const gcd=(a,b)=>b?gcd(b,a%b):a,g=gcd(width,height),result={name:file.name,mime:file.type||'không khai báo',bytes:file.size,width,height,megapixels:+(width*height/1e6).toFixed(3),aspectRatio:`${width/g}:${height/g}`,note:'Kích thước theo pixel ảnh đã giải mã, có thể đã áp dụng hướng xoay EXIF của trình duyệt.'},text=JSON.stringify(result,null,2);return{blob:new Blob([text],{type:'application/json'}),name:baseName(file.name)+'-thong-tin.json',text};}
  if(op==='palette'){
   const scale=Math.min(1,128/Math.max(width,height)),sample=canvas(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)));sample.getContext('2d').drawImage(image,0,0,sample.width,sample.height);const colors=quantizedPalette(sample.getContext('2d').getImageData(0,0,sample.width,sample.height).data,numberIn(options.colors,2,16,'Số nhóm màu',true));if(!colors.length)throw new Error('Ảnh trong suốt hoàn toàn, không có màu để phân tích.');const element=document.createElement('div');element.className='docs-swatches';colors.forEach(color=>{const item=document.createElement('div');item.className='docs-swatch';const swatch=document.createElement('span');swatch.style.background=color.hex;const label=document.createElement('b');label.textContent=color.hex;const ratio=document.createElement('b');ratio.textContent=color.percent+'%';item.append(swatch,label,ratio);element.append(item);});return{blob:new Blob([JSON.stringify(colors,null,2)],{type:'application/json'}),name:baseName(file.name)+'-bang-mau.json',element,note:'Tỷ lệ là ước tính trên ảnh thu nhỏ, gom màu theo mức 24; không phải phân tích từng màu gốc.'};
  }
  if(op==='ico'){
   const images=[];for(const size of [16,32,48,64,128,256]){const c=canvas(size,size),ctx=c.getContext('2d');ctx.fillStyle=options.background;ctx.fillRect(0,0,size,size);drawContain(ctx,image,0,0,size,size);images.push({size,bytes:new Uint8Array(await(await canvasBlob(c)).arrayBuffer())});}return{blob:icoFromPngs(images),name:'favicon.ico',note:'ICO có 6 kích thước: 16, 32, 48, 64, 128 và 256 px; dùng payload PNG cho trình duyệt/Windows hiện đại.'};
  }
  if(op==='grid-split'){
   const rows=numberIn(options.rows,1,10,'Số hàng',true),cols=numberIn(options.columns,1,10,'Số cột',true);if(rows>height||cols>width)throw new Error('Số ô vượt số pixel ảnh.');const outputs=[];for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const x=Math.floor(col*width/cols),y=Math.floor(row*height/rows),w=Math.floor((col+1)*width/cols)-x,h=Math.floor((row+1)*height/rows)-y,c=canvas(w,h);c.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);outputs.push({name:`hang-${row+1}-cot-${col+1}.png`,data:await canvasBlob(c)});c.width=1;c.height=1;}return{blob:await makeZip(outputs),name:baseName(file.name)+'-chia-o.zip',note:`Đã chia ${rows*cols} ô, phủ đủ toàn bộ pixel ảnh.`};
  }
  let c=imageCanvas(image),ctx=c.getContext('2d',{willReadFrequently:true});
  if(op==='color-picker'){
   c.style.cursor='crosshair';const box=document.createElement('div'),readout=document.createElement('p');readout.className='docs-status';readout.textContent='Bấm vào ảnh để lấy màu.';box.append(c,readout);c.addEventListener('click',e=>{const r=c.getBoundingClientRect(),x=Math.max(0,Math.min(c.width-1,Math.floor((e.clientX-r.left)*c.width/r.width))),y=Math.max(0,Math.min(c.height-1,Math.floor((e.clientY-r.top)*c.height/r.height))),pixel=ctx.getImageData(x,y,1,1).data,hex='#'+[...pixel.slice(0,3)].map(n=>n.toString(16).padStart(2,'0')).join('');readout.textContent=`${hex.toUpperCase()} · RGB(${pixel[0]}, ${pixel[1]}, ${pixel[2]}) · Alpha ${pixel[3]}/255 · Vị trí (${x}, ${y})`;});return{element:box,note:'Nhấp vào điểm bất kỳ trên ảnh. Mã màu sẽ xuất hiện bên dưới.'};
  }
  if(op==='crop'){
   const x=numberIn(options.x,0,width-1,'Tọa độ trái',true),y=numberIn(options.y,0,height-1,'Tọa độ trên',true),w=numberIn(options.width,1,width,'Chiều rộng',true),h=numberIn(options.height,1,height,'Chiều cao',true);if(x+w>width||y+h>height)throw new Error('Vùng cắt vượt mép ảnh.');c.width=w;c.height=h;ctx.drawImage(image,x,y,w,h,0,0,w,h);
  }else if(op==='rotate'){
   const angle=Number(options.angle);if(![90,180,270].includes(angle))throw new Error('Góc xoay chưa hợp lệ.');if(angle!==180){c.width=height;c.height=width;}ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.translate(c.width/2,c.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(image,-width/2,-height/2);ctx.resetTransform();
  }else if(op==='flip'){
   ctx.clearRect(0,0,width,height);const horizontal=['horizontal','both'].includes(options.axis),vertical=['vertical','both'].includes(options.axis);ctx.translate(horizontal?width:0,vertical?height:0);ctx.scale(horizontal?-1:1,vertical?-1:1);ctx.drawImage(image,0,0);ctx.resetTransform();
  }else if(['grayscale','color-adjust','threshold','sharpen'].includes(op)){
   const pixels=ctx.getImageData(0,0,width,height);
   if(op==='grayscale')adjustPixels(pixels.data,{saturation:0});
   if(op==='color-adjust')adjustPixels(pixels.data,{brightness:numberIn(options.brightness,0,200,'Độ sáng'),contrast:numberIn(options.contrast,0,200,'Tương phản'),saturation:numberIn(options.saturation,0,200,'Bão hòa'),effect:options.effect});
   if(op==='threshold'){const limit=numberIn(options.threshold,0,255,'Ngưỡng sáng');for(let i=0;i<pixels.data.length;i+=4){const v=.299*pixels.data[i]+.587*pixels.data[i+1]+.114*pixels.data[i+2]>=limit?255:0;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;}}
   if(op==='sharpen')pixels.data.set(sharpenPixels(pixels.data,width,height,numberIn(options.strength,0,100,'Mức tăng cạnh')));
   ctx.putImageData(pixels,0,0);
  }else if(op==='blur'){
   const radius=numberIn(options.radius,1,50,'Bán kính làm mờ');if(!('filter' in ctx))throw new Error('Trình duyệt này chưa hỗ trợ bộ lọc làm mờ Canvas.');ctx.clearRect(0,0,width,height);ctx.filter=`blur(${radius}px)`;ctx.drawImage(image,0,0);ctx.filter='none';
  }else if(op==='pixelate'){
   const block=numberIn(options.block,2,150,'Kích thước ô',true),small=canvas(Math.max(1,Math.ceil(width/block)),Math.max(1,Math.ceil(height/block)));small.getContext('2d').drawImage(image,0,0,small.width,small.height);ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=false;ctx.drawImage(small,0,0,width,height);small.width=1;small.height=1;
  }else if(op==='watermark'){
   const text=String(options.text||'').trim();if(!text||text.length>200)throw new Error('Nội dung chữ cần từ 1 đến 200 ký tự.');const size=numberIn(options.fontSize,12,500,'Cỡ chữ'),opacity=numberIn(options.opacity,5,100,'Độ rõ')/100;ctx.font=`600 ${size}px Arial`;ctx.fillStyle=options.color;ctx.globalAlpha=opacity;ctx.textBaseline='middle';const pad=Math.max(16,size*.5),maxWidth=width-2*pad;if(maxWidth<=0||height<size+2*pad)throw new Error('Chữ quá lớn so với ảnh. Hãy giảm cỡ chữ.');const tw=Math.min(ctx.measureText(text).width,maxWidth);let x=pad,y=pad+size/2;if(options.position.includes('right'))x=width-pad-tw;if(options.position.includes('bottom'))y=height-pad-size/2;if(options.position==='center'){x=(width-tw)/2;y=height/2;}ctx.fillText(text,x,y,maxWidth);ctx.globalAlpha=1;
  }else if(op==='border'){
   const thickness=numberIn(options.thickness,1,Math.min(width,height)/2,'Độ dày viền',true);ctx.strokeStyle=options.color;ctx.lineWidth=thickness;ctx.strokeRect(thickness/2,thickness/2,width-thickness,height-thickness);
  }else if(op==='padding'){
   const padding=numberIn(options.padding,0,2000,'Lề',true);c=canvas(width+2*padding,height+2*padding);ctx=c.getContext('2d');ctx.fillStyle=options.color;ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,padding,padding);
  }else if(op==='avatar'){
   const size=numberIn(options.size,64,3000,'Đường kính',true);c=canvas(size,size);ctx=c.getContext('2d');ctx.beginPath();ctx.arc(size/2,size/2,size/2,0,Math.PI*2);ctx.clip();const edge=Math.min(width,height);ctx.drawImage(image,(width-edge)/2,(height-edge)/2,edge,edge,0,0,size,size);options.format='png';
  }else if(op==='trim-alpha'){
   const bounds=alphaBounds(ctx.getImageData(0,0,width,height).data,width,height);if(!bounds)throw new Error('Ảnh hoàn toàn trong suốt.');c=canvas(bounds.width,bounds.height);c.getContext('2d').drawImage(image,bounds.x,bounds.y,bounds.width,bounds.height,0,0,bounds.width,bounds.height);
  }
  return outputCanvas(c,file,op,options);
 }});
 if(filesOptional){
  const field=document.createElement('div');field.className='docs-field';const label=document.createElement('label');label.textContent=op==='svg-png'?'Chọn tệp SVG (không bắt buộc nếu dán mã)':'Chọn ảnh (dùng khi mã hóa)';const input=document.createElement('input');input.type='file';input.dataset.optionalFile='';input.accept=op==='svg-png'?'.svg,image/svg+xml':'image/png,image/jpeg,image/webp,image/bmp';label.append(input);field.append(label);host.querySelector('.docs-fields').before(field);
  input.addEventListener('change',()=>api.clearResult());
  if(initialFiles.length&&typeof DataTransfer==='function'){const dt=new DataTransfer();dt.items.add(initialFiles[0]);input.files=dt.files;}
 }
 return()=>{previewSource=null;api.cleanup();};
}
