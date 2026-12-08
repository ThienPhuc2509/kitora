import {table,splitTable,normalizeKey,parseNumeric,deduplicate,compareTables,pivotTable,statistics,transpose,markdownTable,xmlEscape} from './data-core.js';

export function selectedColumns(value,width) {
 const raw=String(value||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(!raw.length)return Array.from({length:width},(_,i)=>i);
 const list=raw.map(x=>Number(x)-1);
 if(list.some(x=>!Number.isInteger(x)||x<0||x>=width)||new Set(list).size!==list.length)throw new Error('Nhập số cột hợp lệ, không lặp, ví dụ: 1, 3, 2.');
 return list;
}
export function chartSvg(labels,values,type='bar') {
 if(!labels.length)throw new Error('Không có số hợp lệ để vẽ biểu đồ.');
 if(labels.length>50)throw new Error('Biểu đồ hỗ trợ tối đa 50 điểm. Hãy lọc hoặc tổng hợp bảng trước.');
 const width=1000,height=620,left=95,right=35,top=35,bottom=170;
 const cw=width-left-right,ch=height-top-bottom;
 let min=Math.min(0,...values),max=Math.max(0,...values);if(max===min)max=min+1;
 const y=v=>top+ch-(v-min)/(max-min)*ch,spacing=cw/labels.length,x=i=>left+spacing*(i+.5);
 const fmt=v=>new Intl.NumberFormat('vi-VN',{maximumSignificantDigits:5}).format(v);
 let body='<rect width="100%" height="100%" fill="#fff"/>';
 for(let i=0;i<=5;i++){const value=min+(max-min)*i/5,yy=y(value);body+=`<line x1="${left}" y1="${yy}" x2="${width-right}" y2="${yy}" stroke="#dce4ed"/><text x="${left-12}" y="${yy+5}" text-anchor="end" font-size="13" fill="#334155">${xmlEscape(fmt(value))}</text>`;}
 body+=`<line x1="${left}" y1="${y(0)}" x2="${width-right}" y2="${y(0)}" stroke="#64748b"/>`;
 if(type==='line'){body+=`<polyline fill="none" stroke="#2563eb" stroke-width="3" points="${values.map((v,i)=>`${x(i)},${y(v)}`).join(' ')}"/>`;values.forEach((v,i)=>{body+=`<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#2563eb"><title>${xmlEscape(labels[i])}: ${xmlEscape(v)}</title></circle>`;});}
 else values.forEach((v,i)=>{body+=`<rect x="${left+spacing*i+spacing*.15}" y="${Math.min(y(v),y(0))}" width="${spacing*.7}" height="${Math.max(1,Math.abs(y(v)-y(0)))}" rx="2" fill="#2563eb"><title>${xmlEscape(labels[i])}: ${xmlEscape(v)}</title></rect>`;});
 labels.forEach((label,i)=>{const text=String(label).length>28?String(label).slice(0,27)+'…':label;body+=`<text transform="translate(${x(i)},${top+ch+19}) rotate(-45)" text-anchor="end" font-size="12" fill="#334155">${xmlEscape(text)}</text>`;});
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Biểu đồ dữ liệu" font-family="Arial,sans-serif">${body}</svg>`;
}

export function transformTable(id,input,options={},second=[]) {
 const header=options.header!==false,{headers,data}=splitTable(input,header),width=headers.length;
 if(!width)throw new Error('Nhập hoặc tải một bảng có dữ liệu trước.');
 const col=Number(options.column??0),col2=Number(options.column2??Math.min(1,width-1));
 const columns=selectedColumns(options.columns,width);
 const style=options.style||'vi',value=String(options.value??''),mode=options.mode||'';
 const flags={header:true,ignoreCase:options.ignoreCase!==false,ignoreAccents:!!options.ignoreAccents,trim:options.trim!==false};
 let rows=[headers,...data],message='Đã xử lý dữ liệu.',extra={};
 switch(id){
  case 'data-dedupe':{const result=deduplicate(rows,columns,flags);return{sheets:[{name:'Đã loại trùng',rows:result.rows},{name:'Dòng bị trùng',rows:result.removed}],message:`Đã tách ${result.count} dòng trùng. Giữ bản xuất hiện đầu tiên.`};}
  case 'data-compare':{const result=compareTables(input,second,col,Number(options.keyB??0),{...flags,header});return{sheets:[{name:'Gốc và bổ sung',rows:result.rows},{name:'Mới bổ sung',rows:result.added},{name:'Trùng',rows:result.duplicates},{name:'Thiếu so với gốc',rows:result.missing},{name:'Khóa trống',rows:result.empty}],message:`${result.counts.added} dòng mới · ${result.counts.duplicates} dòng trùng · ${result.counts.missing} dòng gốc không có trong bảng bổ sung · ${result.counts.empty} khóa trống. Bảng gốc được giữ nguyên thứ tự.`};}
  case 'data-filter':{
   const needle=normalizeKey(value,flags),number=parseNumeric(value,style);
   if(['gt','gte','lt','lte'].includes(mode)&&number===null)throw new Error('Giá trị so sánh cần là số theo quy ước đã chọn.');
   const result=data.filter(row=>{const str=normalizeKey(row[col],flags),n=parseNumeric(row[col],style);switch(mode){case'eq':return str===needle;case'neq':return str!==needle;case'starts':return str.startsWith(needle);case'empty':return !str;case'notempty':return !!str;case'gt':return n!==null&&n>number;case'gte':return n!==null&&n>=number;case'lt':return n!==null&&n<number;case'lte':return n!==null&&n<=number;default:return str.includes(needle);}});
   rows=[headers,...result];message=`Giữ ${result.length} / ${data.length} dòng.`;break;}
  case 'data-sort':{
   const descending=options.direction==='desc',numeric=mode==='number';
   const result=data.map((row,index)=>({row,index})).sort((a,b)=>{let diff;if(numeric){const aa=parseNumeric(a.row[col],style),bb=parseNumeric(b.row[col],style);if(aa===null||bb===null)return aa===bb?a.index-b.index:aa===null?1:-1;diff=aa-bb;}else diff=a.row[col].localeCompare(b.row[col],'vi',{numeric:false,sensitivity:'base'});return(diff?(descending?-diff:diff):a.index-b.index);}).map(x=>x.row);
   rows=[headers,...result];message=numeric?'Đã sắp xếp số. Ô trống hoặc không hợp lệ được đặt cuối bảng.':'Đã sắp xếp chữ theo tiếng Việt.';break;}
  case 'data-columns':rows=[headers,...data].map(row=>columns.map(i=>row[i]));break;
  case 'data-transpose':rows=transpose(input);message='Đã đổi hàng thành cột, bao gồm hàng tiêu đề.';break;
  case 'data-split-column':{
   const delimiter=options.delimiter==='\\t'?'\t':String(options.delimiter||',');if(!delimiter)throw new Error('Nhập dấu phân cách.');
   const parts=data.map(row=>row[col].split(delimiter));const count=Math.max(1,...parts.map(x=>x.length));if(count+width-1>200)throw new Error('Kết quả vượt giới hạn 200 cột.');
   const newHeaders=Array.from({length:count},(_,i)=>`${headers[col]} ${i+1}`);
   rows=[[...headers.slice(0,col),...newHeaders,...headers.slice(col+1)],...data.map((row,i)=>[...row.slice(0,col),...Array.from({length:count},(_,j)=>parts[i][j]||''),...row.slice(col+1)])];break;}
  case 'data-join-columns':{
   const delimiter=options.delimiter==='\\t'?'\t':String(options.delimiter??' ');rows=[[...headers,options.name||'Nội dung ghép'],...data.map(row=>[...row,columns.map(i=>row[i]).join(delimiter)])];break;}
  case 'data-fill':{
   const last=new Map();rows=[headers,...data.map(row=>row.map((cell,i)=>{if(!columns.includes(i))return cell;if(cell.trim()){last.set(i,cell);return cell;}return mode==='previous'?(last.get(i)||''):value;}))];break;}
  case 'data-trim':rows=[headers,...data.map(row=>row.map((cell,i)=>columns.includes(i)?(mode==='all'?cell.trim().replace(/\s+/g,' '):cell.trim()):cell))];break;
  case 'data-replace':{
   if(!value)throw new Error('Nhập văn bản cần tìm.');const replacement=String(options.replacement??'');rows=[headers,...data.map(row=>row.map((cell,i)=>columns.includes(i)?cell.split(value).join(replacement):cell))];message='Đã thay văn bản chính xác, phân biệt chữ hoa và chữ thường.';break;}
  case 'data-statistics':{
   const result=statistics(data.map(row=>row[col]),style);const labels={count:'Số ô là số',empty:'Số ô trống',invalid:'Số ô không hợp lệ',sum:'Tổng',mean:'Trung bình',median:'Trung vị',min:'Nhỏ nhất',max:'Lớn nhất',stddev:'Độ lệch chuẩn tổng thể'};
   rows=[['Chỉ số','Giá trị'],...Object.entries(result).map(([k,v])=>[labels[k],String(v)])];message=`Thống kê cột “${headers[col]}”. Phép tính dùng số thực của trình duyệt, có thể có sai số làm tròn.`;break;}
  case 'data-frequency':{
   const map=new Map();for(const row of data)map.set(row[col],(map.get(row[col])||0)+1);
   rows=[[headers[col],'Số lần'],...[...map].sort((a,b)=>b[1]-a[1]).map(([key,count])=>[key,String(count)])];break;}
  case 'data-pivot':{
   const result=pivotTable(rows,col,col2,mode||'count',style,true);rows=result.rows;message=`Đã tổng hợp theo “${headers[col]}”.${result.skipped?' Bỏ qua '+result.skipped+' ô không phải số.':''}`;break;}
  case 'data-chart':{
   const valid=data.map(row=>({label:row[col],number:parseNumeric(row[col2],style)})).filter(x=>x.number!==null);
   extra.svg=chartSvg(valid.map(x=>x.label),valid.map(x=>x.number),mode||'bar');rows=[[headers[col],headers[col2]],...valid.map(x=>[x.label,String(x.number)])];message=`Biểu đồ ${valid.length} điểm; bỏ qua ${data.length-valid.length} ô không phải số.`;break;}
  case 'data-markdown':extra.text=markdownTable(input,header);message='Đã tạo Markdown. Nội dung được xuất dưới dạng văn bản.';break;
  case 'data-clean-empty':{
   let result=data;if(mode!=='columns')result=result.filter(row=>row.some(x=>x.trim()));
   const indices=mode==='rows'?headers.map((_,i)=>i):headers.map((_,i)=>i).filter(i=>result.some(row=>row[i]?.trim()));
   rows=[headers,...result].map(row=>indices.map(i=>row[i]));message=`Còn ${result.length} dòng và ${indices.length} cột.`;break;}
  case 'data-number':{
   const start=String(options.start||'1'),step=String(options.step||'1');if(!/^-?\d{1,16}$/.test(start)||!/^[-+]?\d{1,16}$/.test(step)||BigInt(step)===0n)throw new Error('Điểm bắt đầu và bước nhảy phải là số nguyên, bước nhảy khác 0.');
   rows=[[options.name||'STT',...headers],...data.map((row,i)=>[(BigInt(start)+BigInt(i)*BigInt(step)).toString(),...row])];break;}
  default:message=`Đã đọc ${data.length} dòng và ${headers.length} cột. Có thể tải bản chuyển đổi bên dưới.`;
 }
 return{sheets:[{name:'Kết quả',rows:table(rows)}],message,...extra};
}
