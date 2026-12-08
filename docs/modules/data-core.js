/* Kitora table and document primitives. Values remain strings; no formulas execute. */
export const MAX_ROWS = 20000;
export const MAX_COLUMNS = 200;
export const MAX_CELLS = 400000;
const s = value => value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
export const xmlEscape = value => s(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function table(rows) {
  if (!Array.isArray(rows)) throw new Error('Dữ liệu phải là một bảng.');
  if (rows.length > MAX_ROWS + 1) throw new Error(`Tối đa ${MAX_ROWS.toLocaleString('vi')} dòng dữ liệu mỗi bảng.`);
  const width = Math.max(0, ...rows.map(row => Array.isArray(row) ? row.length : 1));
  if (width > MAX_COLUMNS || width * rows.length > MAX_CELLS) throw new Error(`Bảng quá lớn. Tối đa ${MAX_COLUMNS} cột và ${MAX_CELLS.toLocaleString('vi')} ô.`);
  return rows.map(row => Array.from({length:width}, (_, c) => s(Array.isArray(row) ? row[c] : c ? '' : row)));
}
export function detectDelimiter(text) {
  const candidates = [',', ';', '\t', '|'];
  const count = new Map(candidates.map(c => [c, 0])); let quote = false, lines = 0;
  for (let i=0;i<text.length && lines<8;i++) {
    const ch=text[i];if(ch==='"'){if(quote&&text[i+1]==='"'){i++;continue;}quote=!quote;}
    else if(!quote){if(count.has(ch))count.set(ch,count.get(ch)+1);if(ch==='\n')lines++;}
  }
  return [...count].sort((a,b)=>b[1]-a[1])[0][0];
}
export function parseDelimited(input, delimiter='auto') {
  const text=s(input).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  if(!text.trim())return [];
  const sep=delimiter==='auto'?detectDelimiter(text):delimiter==='tab'?'\t':delimiter;
  if(![',',';','\t','|'].includes(sep))throw new Error('Dấu phân cách chưa hợp lệ.');
  const rows=[];let row=[],cell='',quoted=false,closed=false;
  const pushCell=()=>{row.push(cell);cell='';closed=false;if(row.length>MAX_COLUMNS)throw new Error(`Tối đa ${MAX_COLUMNS} cột.`);};
  const pushRow=()=>{pushCell();rows.push(row);row=[];if(rows.length>MAX_ROWS+1)throw new Error(`Tối đa ${MAX_ROWS} dòng dữ liệu.`);};
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=ch;}
    else if(ch===sep)pushCell();
    else if(ch==='\n')pushRow();
    else if(ch==='"'&&!cell&&!closed)quoted=true;
    else if(closed){if(ch!==' '&&ch!=='\t')throw new Error('CSV có ký tự sau dấu nháy đóng. Kiểm tra dấu phân cách.');}
    else cell+=ch;
  }
  if(quoted)throw new Error('CSV còn dấu nháy chưa đóng.');
  if(cell||row.length||text.at(-1)!=='\n')pushRow();
  return table(rows);
}
export function uniqueHeaders(row) {
  const used=new Set();return row.map((value,i)=>{const base=s(value).trim()||`Cột ${i+1}`;let name=base,n=2;while(used.has(name))name=`${base} (${n++})`;used.add(name);return name;});
}
export function splitTable(rows,header=true){const normalized=table(rows);if(!header&&normalized.length>MAX_ROWS)throw new Error(`Bảng không có tiêu đề chỉ được tối đa ${MAX_ROWS} dòng.`);const width=normalized[0]?.length||0;return{headers:header?uniqueHeaders(normalized[0]||[]):Array.from({length:width},(_,i)=>`Cột ${i+1}`),data:header?normalized.slice(1):normalized};}
export function rowsToObjects(rows,header=true){const{headers,data}=splitTable(rows,header);return data.map(row=>Object.fromEntries(headers.map((key,i)=>[key,row[i]??''])));}
export function jsonToRows(input){
 if(typeof input==='string')input=input.replace(/^\uFEFF/,'');
 if(typeof input==='string'){
  const tokens=input.match(/"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)||[];
  for(const token of tokens)if(token[0]!=='"'){const numeric=Number(token);if(!Number.isFinite(numeric)||(Number.isInteger(numeric)&&!Number.isSafeInteger(numeric)))throw new Error('JSON có số vượt độ chính xác an toàn. Hãy đặt mã dài trong dấu nháy kép để bảo toàn đầy đủ chữ số.');}
 }
 const value=typeof input==='string'?JSON.parse(input):input;
 if(!Array.isArray(value))throw new Error('JSON cần là mảng đối tượng hoặc mảng các hàng.');
 if(!value.length)return [];
 if(value.every(Array.isArray))return table(value);
 if(!value.every(x=>x!==null&&typeof x==='object'&&!Array.isArray(x)))throw new Error('Mọi phần tử JSON phải cùng dạng đối tượng hoặc cùng dạng mảng.');
 const headers=[...new Set(value.flatMap(Object.keys))];return table([headers,...value.map(row=>headers.map(key=>s(row[key])))]);
}
export function csvText(rows,delimiter=',',bom=true){
 const quote=value=>{let text=s(value);if(/^[\s\uFEFF]*[=+\-@]/u.test(text)||/^[\t\r\n]/u.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
 return(bom?'\uFEFF':'')+table(rows).map(row=>row.map(quote).join(delimiter)).join('\r\n');
}
export function normalizeKey(value,{ignoreCase=true,trim=true,ignoreAccents=false}={}){let valueString=s(value).normalize('NFC');if(trim)valueString=valueString.trim().replace(/\s+/g,' ');if(ignoreCase)valueString=valueString.toLocaleLowerCase('vi');if(ignoreAccents)valueString=valueString.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D');return valueString;}
export function parseNumeric(value,style='vi'){
 const input=s(value).trim().replace(/[\s\u00a0]/g,'');if(!input)return null;
 let result;
 if(style==='vi'){
  if(!/^[+-]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(input))return null;
  result=Number(input.replace(/\./g,'').replace(',','.'));
 }else{
  if(!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(input))return null;
  result=Number(input.replace(/,/g,''));
 }
 return Number.isFinite(result)?result:null;
}
export function alignTables(tables,header=true,source=false){
 const parts=tables.map((item,i)=>({name:item.name||`Bảng ${i+1}`,...splitTable(item.rows||item,header)}));
 const headers=[...new Set(parts.flatMap(t=>t.headers))];
 const rows=parts.flatMap(part=>part.data.map(row=>[...(source?[part.name]:[]),...headers.map(name=>{const i=part.headers.indexOf(name);return i<0?'':row[i];})]));
 return table([[...(source?['Nguồn']:[]),...headers],...rows]);
}
export function deduplicate(rows,keys=[],options={}){
 const {headers,data}=splitTable(rows,options.header!==false);const columns=keys.length?keys:headers.map((_,i)=>i);const seen=new Set();const kept=[],removed=[];
 for(const row of data){const key=JSON.stringify(columns.map(i=>normalizeKey(row[i],options)));if(seen.has(key))removed.push(row);else{seen.add(key);kept.push(row);}}
 return{rows:[headers,...kept],removed:[headers,...removed],count:removed.length};
}
export function compareTables(baseRows,newRows,keyA,keyB,options={}){
 const base=splitTable(baseRows,options.header!==false),added=splitTable(newRows,options.header!==false);
 if(!base.headers.length||!added.headers.length)throw new Error('Cần hai bảng có dữ liệu.');
 if(keyA<0||keyA>=base.headers.length||keyB<0||keyB>=added.headers.length)throw new Error('Cột đối chiếu không hợp lệ.');
 const baseKeys=new Set(base.data.map(row=>normalizeKey(row[keyA],options)).filter(Boolean));
 const newKeys=new Set();const extra=[],duplicates=[],empty=[];
 for(const row of added.data){const key=normalizeKey(row[keyB],options);if(!key){empty.push(row);continue;}if(baseKeys.has(key)){duplicates.push(['Trùng khóa trong bảng gốc',...row]);}else if(newKeys.has(key)){duplicates.push(['Lặp khóa trong bảng bổ sung',...row]);}else extra.push(row);newKeys.add(key);}
 const absent=base.data.filter(row=>{const key=normalizeKey(row[keyA],options);return key&&!newKeys.has(key);});
 const merged=alignTables([{name:'Gốc',rows:[base.headers,...base.data]},{name:'Bổ sung',rows:[added.headers,...extra]}],true,false);
 return{rows:merged,added:[added.headers,...extra],duplicates:[['Trạng thái',...added.headers],...duplicates],missing:[base.headers,...absent],empty:[added.headers,...empty],counts:{added:extra.length,duplicates:duplicates.length,missing:absent.length,empty:empty.length}};
}
export function statistics(values,style='vi'){
 const parsed=values.map(x=>parseNumeric(x,style));const numbers=parsed.filter(x=>x!==null).sort((a,b)=>a-b);const empty=values.filter(x=>!s(x).trim()).length;
 if(!numbers.length)throw new Error('Cột không có số hợp lệ với quy ước thập phân đã chọn.');
 const sum=numbers.reduce((a,b)=>a+b,0),mean=sum/numbers.length;
 return{count:numbers.length,empty,invalid:values.length-numbers.length-empty,sum,mean,median:numbers.length%2?numbers[(numbers.length-1)/2]:(numbers[numbers.length/2-1]+numbers[numbers.length/2])/2,min:numbers[0],max:numbers.at(-1),stddev:Math.sqrt(numbers.reduce((total,n)=>total+(n-mean)**2,0)/numbers.length)};
}
export function pivotTable(rows,groupColumn,valueColumn,aggregation='count',style='vi',header=true){
 const{headers,data}=splitTable(rows,header);const groups=new Map();let skipped=0;
 for(const row of data){const label=row[groupColumn]||'(trống)';if(!groups.has(label))groups.set(label,{count:0,sum:0});const group=groups.get(label);if(aggregation==='count')group.count++;else{const n=parseNumeric(row[valueColumn],style);if(n===null){skipped++;continue;}group.count++;group.sum+=n;}}
 return{rows:[[headers[groupColumn]||'Nhóm',aggregation==='count'?'Số dòng':aggregation==='avg'?'Trung bình':'Tổng'],...[...groups].map(([key,value])=>[key,s(aggregation==='count'?value.count:aggregation==='avg'?(value.count?value.sum/value.count:''):value.sum)])],skipped};
}
export function transpose(rows){const data=table(rows);return table(Array.from({length:data[0]?.length||0},(_,i)=>data.map(row=>row[i])));}
export function markdownTable(rows,header=true){const{headers,data}=splitTable(rows,header);const cell=x=>s(x).replace(/\|/g,'\\|').replace(/\r?\n/g,'<br>');return[headers.map(cell),headers.map(()=> '---'),...data.map(row=>row.map(cell))].map(row=>'| '+row.join(' | ')+' |').join('\n');}

// XLSX reading uses zipped OOXML only. Macros, external links and formulas are never executed.
function xmlDocument(text){if(/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error('Tệp XML có khai báo không được hỗ trợ.');const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw new Error('XML trong Excel bị lỗi.');return doc;}
const descendants=(root,localName)=>Array.from(root.getElementsByTagNameNS('*',localName));
const excelText=value=>String(value??'').replace(/_x([0-9a-f]{4})_/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)));
function excelColumn(address){const match=String(address||'').match(/^[A-Z]+/i);if(!match)return null;let result=0;for(const ch of match[0].toUpperCase())result=result*26+ch.charCodeAt(0)-64;return result-1;}
export function columnName(index){let name='',i=index+1;while(i){const r=(i-1)%26;name=String.fromCharCode(65+r)+name;i=Math.floor((i-1)/26);}return name;}
function resolvePart(base,target){if(!target||/^[a-z]+:/i.test(target)||target.startsWith('//'))throw new Error('Đường dẫn thành phần Excel không hợp lệ.');const parts=(target.startsWith('/')?target.slice(1):base+'/'+target).split('/');const normalized=[];for(const p of parts){if(!p||p==='.')continue;if(p==='..'){if(!normalized.length)throw new Error('Đường dẫn Excel vượt thư mục.');normalized.pop();}else normalized.push(p);}return normalized.join('/');}
function formattedNumber(value,format,date1904){
 if(!value)return '';const number=Number(value);if(!Number.isFinite(number))return value;
 const code=(format||'').split(';')[0];
 if(/^0{2,}$/.test(code)&&/^-?\d+$/.test(value))return(number<0?'-':'')+value.replace('-','').padStart(code.length,'0');
 const clean=code.replace(/"[^"]*"|\\.|\[[^\]]*\]/g,'');
 if(/[yd]/i.test(clean)&&!/\[h\]/i.test(code)){
  if(number<0||number>2958465)return value;
  const days=Math.floor(number),fraction=number-days;
  if(!date1904&&days===60)return'1900-02-29';
  const origin=Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:31);
  const date=new Date(origin+(days-(!date1904&&days>60?1:0))*86400000+Math.round(fraction*86400)*1000);
  const iso=date.toISOString();return iso.slice(0,10)+(/[hs]/i.test(clean)?' '+iso.slice(11,19):'');
 }
 return value;
}
export async function readXlsx(buffer,JSZip){
 const zip=await JSZip.loadAsync(buffer,{checkCRC32:false,createFolders:false});let total=0;
 for(const entry of Object.values(zip.files)){if(entry.dir)continue;total+=entry._data?.uncompressedSize||0;if(total>70*1024*1024)throw new Error('Excel sau giải nén vượt 70 MB. Hãy chia nhỏ tệp.');}
 const read=async path=>{const entry=zip.file(path);if(!entry)return null;const result=await entry.async('string');if(result.length>25*1024*1024)throw new Error('Thành phần Excel quá lớn để đọc.');return xmlDocument(result);};
 const wb=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels');if(!wb||!rels)throw new Error('Đây không phải tệp XLSX hợp lệ.');
 const paths=new Map(descendants(rels,'Relationship').filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),resolvePart('xl',r.getAttribute('Target'))]));
 const ss=await read('xl/sharedStrings.xml');const shared=ss?descendants(ss,'si').map(el=>excelText(descendants(el,'t').map(t=>t.textContent||'').join(''))):[];
 const styles=await read('xl/styles.xml');const formats=new Map([[14,'mm-dd-yy'],[15,'d-mmm-yy'],[16,'d-mmm'],[17,'mmm-yy'],[18,'h:mm AM/PM'],[19,'h:mm:ss AM/PM'],[20,'h:mm'],[21,'h:mm:ss'],[22,'m/d/yy h:mm']]);
 if(styles)descendants(styles,'numFmt').forEach(el=>formats.set(Number(el.getAttribute('numFmtId')),el.getAttribute('formatCode')));
 const xfs=styles?descendants(styles,'cellXfs')[0]:null;const cellFormats=xfs?descendants(xfs,'xf').map(el=>formats.get(Number(el.getAttribute('numFmtId')))||''):[];
 const properties=descendants(wb,'workbookPr')[0];const date1904=['1','true'].includes(properties?.getAttribute('date1904'));
 const sheets=[];let totalCells=0;
 for(const sheet of descendants(wb,'sheet')){
  if(sheets.length>=30)throw new Error('Tối đa 30 sheet mỗi file.');
  const id=sheet.getAttribute('r:id')||sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');const path=paths.get(id);if(!path)continue;
  const document=await read(path);if(!document)continue;
  const rows=[];let rowIndex=0;
  for(const row of descendants(document,'row')){
   const specified=Number(row.getAttribute('r'));const ri=specified>0?specified-1:rowIndex;rowIndex=ri+1;
   if(ri>MAX_ROWS)throw new Error(`Sheet “${sheet.getAttribute('name')}” vượt ${MAX_ROWS} dòng.`);
   if(!rows[ri])rows[ri]=[];let ci=0;
   for(const cell of descendants(row,'c')){
    const col=excelColumn(cell.getAttribute('r'))??ci;ci=col+1;if(col>=MAX_COLUMNS)throw new Error(`Sheet vượt ${MAX_COLUMNS} cột.`);if(++totalCells>MAX_CELLS)throw new Error('Tổng số ô trong file Excel vượt giới hạn.');
    const type=cell.getAttribute('t'),v=descendants(cell,'v')[0]?.textContent??'';let value='';
    if(type==='s')value=shared[Number(v)]??'';else if(type==='inlineStr')value=excelText(descendants(cell,'t').map(el=>el.textContent||'').join(''));else if(type==='b')value=v==='1'?'TRUE':'FALSE';else if(type==='e')value=v;else if(type==='str')value=excelText(v);else value=formattedNumber(v,cellFormats[Number(cell.getAttribute('s'))]||'',date1904);
    rows[ri][col]=value;
   }
  }
  const dense=Array.from({length:rows.length},(_,i)=>rows[i]||[]);while(dense.length&&dense.at(-1).every(v=>!s(v)))dense.pop();sheets.push({name:sheet.getAttribute('name')||`Sheet ${sheets.length+1}`,rows:table(dense)});
 }
 if(!sheets.length)throw new Error('Không đọc được sheet dữ liệu trong XLSX.');return sheets;
}
function xlsxCell(value){return xmlEscape(s(value).replace(/_x[0-9a-f]{4}_/gi,m=>'_x005F_'+m.slice(1)));}
export async function buildTableXlsx(sheets,JSZip){
 if(!Array.isArray(sheets)||!sheets.length)throw new Error('Chưa có bảng để xuất.');const zip=new JSZip();const used=new Set();
 const normalized=sheets.map((sheet,i)=>{let base=s(sheet.name||`Sheet ${i+1}`).replace(/[\\/?*\[\]:]/g,' ').slice(0,31).replace(/^'+|'+$/g,'')||`Sheet ${i+1}`;let name=base,n=2;while(used.has(name.toLowerCase())){const suffix=` (${n++})`;name=base.slice(0,31-suffix.length)+suffix;}used.add(name.toLowerCase());return{name,rows:table(sheet.rows)};});
 const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 zip.file('[Content_Types].xml',XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+normalized.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>');
 zip.file('_rels/.rels',XML+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 zip.file('xl/workbook.xml',XML+`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>`+normalized.map((sheet,i)=>`<sheet name="${xmlEscape(sheet.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>');
 zip.file('xl/_rels/workbook.xml.rels',XML+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+normalized.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+`<Relationship Id="rId${normalized.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
 zip.file('xl/styles.xml',XML+`<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/><color rgb="FFFFFFFF"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
 normalized.forEach((sheet,i)=>{const rows=sheet.rows;const width=rows[0]?.length||1;const body=rows.map((row,r)=>`<row r="${r+1}">`+row.map((value,c)=>{if(value.length>32767)throw new Error(`Ô ${columnName(c)}${r+1} vượt 32.767 ký tự của Excel.`);return`<c r="${columnName(c)}${r+1}" t="inlineStr" s="${r===0?'1':'0'}"><is><t xml:space="preserve">${xlsxCell(value)}</t></is></c>`;}).join('')+'</row>').join('');zip.file(`xl/worksheets/sheet${i+1}.xml`,XML+`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="${width}" width="24" customWidth="1"/></cols><sheetData>${body}</sheetData></worksheet>`);});
 return new Blob([await zip.generateAsync({type:'uint8array',compression:'DEFLATE'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

export function crc16ccitt(text){let crc=0xffff;for(const byte of new TextEncoder().encode(text)){crc^=byte<<8;for(let i=0;i<8;i++)crc=crc&0x8000?(crc<<1)^0x1021:crc<<1;crc&=0xffff;}return crc.toString(16).toUpperCase().padStart(4,'0');}
function tlv(tag,value){const str=s(value),length=new TextEncoder().encode(str).length;if(length>99)throw new Error('Một trường VietQR vượt 99 byte.');return tag+String(length).padStart(2,'0')+str;}
export function vietQrPayload({bin,account,amount='',description=''}){
 bin=s(bin).trim();account=s(account).trim();amount=s(amount).trim();description=s(description).trim();
 if(!/^\d{6}$/.test(bin))throw new Error('Mã BIN ngân hàng phải gồm 6 chữ số.');if(!/^\d{6,19}$/.test(account))throw new Error('Số tài khoản cần 6–19 chữ số.');if(amount&&(!/^\d{1,13}$/.test(amount)||BigInt(amount)<=0n))throw new Error('Số tiền VND phải là số nguyên dương, tối đa 13 chữ số; để trống nếu không cố định.');
 if(description&&!/^[A-Za-z0-9 ]{1,25}$/.test(description))throw new Error('Nội dung chuyển khoản: tối đa 25 ký tự, chữ không dấu, số và khoảng trắng.');
 const accountInfo=tlv('00',bin)+tlv('01',account);const merchant=tlv('00','A000000727')+tlv('01',accountInfo)+tlv('02','QRIBFTTA');
 let payload=tlv('00','01')+tlv('01',amount?'12':'11')+tlv('38',merchant)+tlv('53','704');if(amount)payload+=tlv('54',String(BigInt(amount)));payload+=tlv('58','VN');if(description)payload+=tlv('62',tlv('08',description));payload+='6304';return payload+crc16ccitt(payload);
}
export function wifiPayload(ssid,password='',security='WPA',hidden=false){const esc=value=>s(value).replace(/[\\;,:\"]/g,'\\$&');if(!s(ssid))throw new Error('Nhập tên mạng Wi-Fi.');return`WIFI:T:${security};S:${esc(ssid)};P:${security==='nopass'?'':esc(password)};H:${hidden?'true':'false'};;`;}
export function vcardPayload({name,phone,email,organization,address,url}){if(!s(name).trim())throw new Error('Nhập họ tên để tạo danh thiếp.');const esc=value=>s(value).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');return['BEGIN:VCARD','VERSION:3.0',`FN:${esc(name)}`,...(phone?[`TEL:${esc(phone)}`]:[]),...(email?[`EMAIL:${esc(email)}`]:[]),...(organization?[`ORG:${esc(organization)}`]:[]),...(address?[`ADR:;;${esc(address)};;;;`]:[]),...(url?[`URL:${esc(url)}`]:[]),'END:VCARD'].join('\r\n');}
export function calculateDocument(items,discount='0',tax='0'){
 const rate=value=>{const str=s(value).replace(',','.');if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(str)||Number(str)>100)throw new Error('Tỷ lệ phần trăm phải từ 0 đến 100, tối đa 2 số lẻ.');return BigInt(Math.round(Number(str)*100));};
 const lines=items.map(item=>{const quantity=s(item.quantity).replace(',','.');if(!/^\d{1,7}(?:\.\d{1,3})?$/.test(quantity)||Number(quantity)<=0)throw new Error('Số lượng phải lớn hơn 0, tối đa 3 số lẻ.');const price=s(item.price).replace(/\s/g,'');if(!/^\d{1,15}$/.test(price))throw new Error('Đơn giá VND phải là số nguyên không âm, không nhập dấu ngăn cách.');const q=BigInt(Math.round(Number(quantity)*1000));const amount=(q*BigInt(price)+500n)/1000n;return{...item,quantity,price,amount:amount.toString()};});
 const subtotal=lines.reduce((sum,line)=>sum+BigInt(line.amount),0n);const discountValue=(subtotal*rate(discount)+5000n)/10000n;const taxable=subtotal-discountValue;const taxValue=(taxable*rate(tax)+5000n)/10000n;return{lines,subtotal:subtotal.toString(),discount:discountValue.toString(),tax:taxValue.toString(),total:(taxable+taxValue).toString()};
}
