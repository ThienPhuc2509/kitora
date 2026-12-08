import * as C from './dev-core.js';
import {removeVietnameseMarks,copyText} from '../utilities.js';
import {CHARSETS} from '../extra-vendor/text/vietnamese.js';
import {marked} from '../extra-vendor/text/marked.js';
import DOMPurify from '../extra-vendor/text/purify.js';
import * as YAML from '../extra-vendor/text/yaml.js';

// Verified against UniKey's character-code table (data.cpp, UnicodeTable /
// DoubleByteTables). Four VNI values in upstream 2.0.0 are incorrect.
// TCVN3 is a single-byte font encoding; accented uppercase tone letters share
// code points with lowercase and require the original uppercase font context.
export const FONTSETS=Object.fromEntries(Object.entries(CHARSETS).map(([key,value])=>[key,[...value]]));
for(const [unicode,vni] of Object.entries({'Ỷ':'YÛ','Ỹ':'YÕ','ỷ':'yû','ỹ':'yõ'}))FONTSETS.VNI[FONTSETS.UNICODE.indexOf(unicode)]=vni;
FONTSETS.TCVN3=FONTSETS.TCVN3.map((value,index)=>value.length>1?FONTSETS.TCVN3[FONTSETS.UNICODE.indexOf(FONTSETS.UNICODE[index].toLowerCase())]:value);

const T=(key,label,value='',more={})=>({key,label,type:'textarea',value,...more});
const I=(key,label,value='',more={})=>({key,label,type:'text',value,...more});
const N=(key,label,value,more={})=>({key,label,type:'number',value,...more});
const S=(key,label,options,value)=>({key,label,type:'select',options:options.map(o=>Array.isArray(o)?o:[o,o]),value:value??(Array.isArray(options[0])?options[0][0]:options[0])});
const B=(key,label,value=false)=>({key,label,type:'checkbox',value});
const D=(key,label,value)=>({key,label,type:'date',value});
const F=(key,label,accept='')=>({key,label,type:'file',accept});
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'});
const textInput=()=>T('text','Nội dung','');
const listSample='Nguyễn An\nTrần Bình\nLê Chi\nNguyễn An';
const jsonSample='{\n  "name": "Kitora",\n  "items": [1, 2, 3],\n  "active": true\n}';
const tools=[];
function add(id,title,description,category,fields,run,note='',extra={}){
  tools.push({id,title,description,category,icon:({text:'text',dev:'code',security:'lock',math:'calculator',time:'clock',network:'globe'})[category],tags:[category,...(extra.tags||[])],accept:fields.some(f=>f.type==='textarea')?['text']:[],fields,run,note,...extra});
}
function literalReplace(text,search,replacement,ignoreCase=false){
  if(!search)C.fail('Nội dung cần tìm không được để trống.');
  if(!ignoreCase)return text.split(search).join(replacement);
  return text.replace(new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'giu'),()=>replacement);
}
export function convertVietnamese(text,from,to,uppercaseTCVN3=false){
  const a=FONTSETS[from.toUpperCase()],b=FONTSETS[to.toUpperCase()];if(!a||!b)C.fail('Bảng mã chưa được hỗ trợ.');
  if(from===to)return text;
  if(from==='tcvn3'&&uppercaseTCVN3){const unicode=convertVietnamese(text,'tcvn3','unicode',false).toLocaleUpperCase('vi');return to==='unicode'?unicode:convertVietnamese(unicode,'unicode',to);}
  const mapping=new Map(a.map((char,i)=>[char,b[i]]));
  const pattern=[...mapping.keys()].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
  return (from==='unicode'?text.normalize('NFC'):text).replace(new RegExp(pattern,'g'),match=>mapping.get(match));
}
function parseXML(input){
  if(/<!DOCTYPE|<!ENTITY/i.test(input))C.fail('Không hỗ trợ DOCTYPE hoặc ENTITY.');
  const doc=new DOMParser().parseFromString(input,'application/xml');
  if(doc.querySelector('parsererror'))C.fail('XML không hợp lệ: '+doc.querySelector('parsererror').textContent.slice(0,250));
  return doc;
}
function prettyXML(input){
  const document=parseXML(input),serializer=new XMLSerializer();
  function format(node,depth=0){
    if(depth>80)C.fail('XML quá sâu.');
    if(node.nodeType!==1)return serializer.serializeToString(node);
    const children=[...node.childNodes],elements=children.filter(n=>n.nodeType===1);
    if(!elements.length||children.some(n=>n.nodeType===3&&n.textContent.trim()))return serializer.serializeToString(node);
    const clone=node.cloneNode(false),shell=serializer.serializeToString(clone),opening=shell.replace(/\s*\/>(\s*)$/,'>');
    return opening+'\n'+children.filter(n=>n.nodeType!==3||n.textContent.trim()).map(n=>'  '.repeat(depth+1)+format(n,depth+1)).join('\n')+'\n'+'  '.repeat(depth)+`</${node.tagName}>`;
  }
  return [...document.childNodes].map(n=>format(n)).join('\n');
}
function xmlTree(input){
  function walk(node,depth=0){
    if(depth>80)C.fail('XML quá sâu.');
    if(node.nodeType===1)return {type:'element',name:node.tagName,attributes:Object.fromEntries([...node.attributes].map(a=>[a.name,a.value])),children:[...node.childNodes].map(n=>walk(n,depth+1)).filter(Boolean)};
    if(node.nodeType===3)return {type:'text',value:node.nodeValue};
    if(node.nodeType===4)return {type:'cdata',value:node.nodeValue};
    if(node.nodeType===8)return {type:'comment',value:node.nodeValue};
    if(node.nodeType===7)return {type:'processing',name:node.target,value:node.data};
    return null;
  }
  return walk(parseXML(input).documentElement);
}
const xmlEscape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function treeXML(tree){
  let count=0;
  const name=value=>{if(typeof value!=='string'||!/^[_\p{L}][\p{L}\p{N}_.:\-]*$/u.test(value))C.fail('Tên phần tử hoặc thuộc tính XML không hợp lệ.');return value;};
  function walk(node,depth=0){
    if(++count>20000||depth>80)C.fail('Cây XML quá lớn hoặc quá sâu.');
    if(!node||typeof node!=='object')C.fail('Mỗi nút cần là một đối tượng có type.');
    if(node.type==='text')return xmlEscape(node.value??'');
    if(node.type==='cdata'){if(String(node.value).includes(']]>'))C.fail('CDATA không được chứa ]]>.');return '<![CDATA['+(node.value??'')+']]>';}
    if(node.type==='comment'){if(/--|-$/.test(String(node.value)))C.fail('Nội dung comment XML không hợp lệ.');return '<!--'+(node.value??'')+'-->';}
    if(node.type==='processing'){if(String(node.value).includes('?>'))C.fail('Processing instruction không hợp lệ.');return '<?'+name(node.name)+' '+(node.value??'')+'?>';}
    if(node.type!=='element')C.fail('type chỉ nhận element, text, cdata, comment hoặc processing.');
    const tag=name(node.name),attributes=Object.entries(node.attributes||{}).map(([k,v])=>' '+name(k)+'="'+xmlEscape(v)+'"').join('');
    if(!Array.isArray(node.children??[]))C.fail('children cần là mảng.');
    return '<'+tag+attributes+'>'+(node.children||[]).map(n=>walk(n,depth+1)).join('')+'</'+tag+'>';
  }
  const result=walk(tree);parseXML(result);return result;
}
function safeYamlObject(value){
  let count=0;const active=new WeakSet();
  function walk(v,depth=0){
    if(++count>20000||depth>50)C.fail('YAML quá lớn, quá sâu hoặc có quá nhiều alias.');
    if(typeof v==='number'&&(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v))))C.fail('Số YAML vượt độ chính xác; đặt số trong dấu ngoặc kép.');
    if(v&&typeof v==='object'){
      if(active.has(v))C.fail('Không hỗ trợ YAML có tham chiếu vòng.');active.add(v);
      const result=Array.isArray(v)?v.map(x=>walk(x,depth+1)):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,walk(x,depth+1)]));active.delete(v);return result;
    }
    if(v===null||['string','number','boolean'].includes(typeof v))return v;
    C.fail('YAML chứa kiểu dữ liệu ngoài JSON.');
  }
  return walk(value);
}
async function regexTest(v){
  if(v.text.length>100000||v.pattern.length>1000)C.fail('Regex tối đa 1.000 ký tự; văn bản tối đa 100.000 ký tự.');
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./dev-regex-worker.js',import.meta.url),{type:'module'});
    const timer=setTimeout(()=>{worker.terminate();reject(new Error('Regex chạy quá 1,5 giây và đã được dừng để bảo vệ trình duyệt.'));},1500);
    worker.onmessage=event=>{clearTimeout(timer);worker.terminate();event.data.error?reject(new Error(event.data.error)):resolve(C.jpretty(event.data));};
    worker.onerror=()=>{clearTimeout(timer);worker.terminate();reject(new Error('Không chạy được worker Regex.'));};
    worker.postMessage({text:v.text,pattern:v.pattern,flags:v.flags});
  });
}

// Văn bản — mỗi thao tác có mục đích và đầu ra riêng.
add('txt-font','Đổi mã font tiếng Việt','Chuyển Unicode, VNI, TCVN3 và VIQR.','text',[textInput(),S('from','Bảng mã nguồn',['vni','tcvn3','viqr','unicode']),S('to','Bảng mã đích',['unicode','vni','tcvn3','viqr']),B('tcvnUpper','Nguồn TCVN3 dùng font chữ hoa .VnTimeH / .VnArialH')],v=>convertVietnamese(v.text,v.from,v.to,v.tcvnUpper),'Chọn đúng bảng mã. TCVN3 không lưu riêng hoa/thường cho nhiều chữ có dấu: chọn font chữ hoa nếu cần; đoạn trộn nhiều font phải chuyển riêng từng phần. Xuất TCVN3 có thể mất thông tin hoa/thường. Không khôi phục được ký tự đã thành dấu ? hoặc bị mất.');
add('txt-slug','Tạo đường dẫn slug','Tạo slug có dấu nối từ tiêu đề tiếng Việt.','text',[textInput(),I('separator','Ký tự nối','-')],v=>{if(!/^[-_]$/.test(v.separator))C.fail('Ký tự nối là - hoặc _.');return removeVietnameseMarks(v.text).toLowerCase().replace(/[^a-z0-9]+/g,v.separator).replace(/^[-_]+|[-_]+$/g,'');});
add('txt-dedupe','Lọc dòng trùng','Giữ lần xuất hiện đầu tiên của mỗi dòng.','text',[T('text','Danh sách',listSample),B('trim','Bỏ khoảng trắng đầu cuối',true),B('ignore','Không phân biệt hoa thường')],v=>{const seen=new Set();return C.lines(v.text).filter(line=>{const key=(v.trim?line.trim():line);const k=v.ignore?key.toLocaleLowerCase('vi'):key;if(seen.has(k))return false;seen.add(k);return true;}).join('\n');});
add('txt-sort','Sắp xếp dòng','Sắp xếp theo tiếng Việt, số hoặc độ dài.','text',[T('text','Danh sách',listSample),S('mode','Thứ tự',[['alpha','Chữ cái tiếng Việt'],['number','Giá trị số'],['length','Độ dài']]),B('desc','Giảm dần')],v=>{let a=C.lines(v.text);const collator=new Intl.Collator('vi',{numeric:true});if(v.mode==='number')a.forEach(x=>C.num(x));return a.sort((a,b)=>(v.desc?-1:1)*(v.mode==='alpha'?collator.compare(a,b):v.mode==='number'?Number(a)-Number(b):[...a].length-[...b].length)).join('\n');});
add('txt-shuffle','Trộn thứ tự dòng','Xáo trộn ngẫu nhiên danh sách bằng Web Crypto.','text',[T('text','Mỗi mục một dòng',listSample)],v=>C.shuffle(C.lines(v.text)).join('\n'));
add('txt-number','Đánh số dòng','Thêm số thứ tự với số bắt đầu và bước tăng.','text',[textInput(),N('start','Bắt đầu từ',1),N('step','Bước tăng',1),I('separator','Dấu ngăn cách','. ')],v=>{const start=C.integer(v.start),step=C.integer(v.step);const a=C.lines(v.text);if(!Number.isSafeInteger(start+(a.length-1)*step))C.fail('Số thứ tự quá lớn.');return a.map((s,i)=>`${start+i*step}${v.separator}${s}`).join('\n');});
add('txt-affix','Thêm đầu và cuối dòng','Thêm tiền tố, hậu tố cho từng dòng trong danh sách.','text',[textInput(),I('prefix','Tiền tố','• '),I('suffix','Hậu tố',''),B('skip','Bỏ qua dòng trống',true)],v=>C.lines(v.text).map(s=>v.skip&&!s.trim()?s:v.prefix+s+v.suffix).join('\n'));
add('txt-replace','Tìm và thay thế','Thay chuỗi ký tự theo nghĩa đen, có tùy chọn hoa thường.','text',[textInput(),I('find','Tìm nội dung',''),I('replacement','Thay bằng',''),B('ignore','Không phân biệt hoa thường')],v=>literalReplace(v.text,v.find,v.replacement,v.ignore));
add('txt-diff','So sánh hai văn bản','Đối chiếu từng dòng và đánh dấu thêm, xóa.','text',[T('text','Bản gốc','Dòng một\nDòng hai'),T('other','Bản mới','Dòng một\nDòng mới')],v=>C.diffLines(v.text,v.other),'Dấu − là dòng ở bản gốc bị xóa; dấu + là dòng ở bản mới được thêm. Các dòng không đổi có hai khoảng trắng ở đầu.');
add('txt-extract','Trích email và liên kết','Lọc email hoặc URL có trong đoạn văn bản.','text',[textInput(),S('kind','Loại dữ liệu',[['email','Email'],['url','URL HTTP/HTTPS']]),B('unique','Loại bỏ kết quả trùng',true)],v=>{const regex=v.kind==='email'?/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+/gi:/https?:\/\/[^\s<>"']+/gi;let a=v.text.match(regex)||[];if(v.kind==='url')a=a.map(s=>s.replace(/[.,;!?]+$/,''));if(v.unique)a=[...new Set(a)];return a.length?a.join('\n'):'Không tìm thấy kết quả.';},'Trích mẫu chuỗi; không xác minh hộp thư hay truy cập liên kết.');
add('txt-frequency','Tần suất từ','Đếm và xếp hạng các từ xuất hiện trong văn bản.','text',[textInput(),B('ignore','Gộp hoa thường',true),N('limit','Số từ hiển thị',100,{min:1,max:10000})],v=>{const text=(v.ignore?v.text.toLocaleLowerCase('vi'):v.text).normalize('NFC'),map=new Map();for(const word of text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)||[])map.set(word,(map.get(word)||0)+1);return 'Từ\tSố lần\n'+[...map].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'vi')).slice(0,C.integer(v.limit,'Giới hạn',1,10000)).map(([word,count])=>`${word}\t${count}`).join('\n');},'Từ được tách theo khoảng trắng và dấu câu; không phải bộ phân tích từ ghép tiếng Việt.');
add('txt-wrap','Ngắt dòng theo độ rộng','Xuống dòng theo số ký tự mà không cắt giữa từ.','text',[textInput(),N('width','Độ rộng dòng',80,{min:10,max:500})],v=>{const width=C.integer(v.width,'Độ rộng',10,500);return C.lines(v.text).map(line=>{let current='',out=[];for(const word of line.trim().split(/\s+/)){if(current&&[...current+' '+word].length>width){out.push(current);current=word;}else current+=(current?' ':'')+word;}out.push(current);return out.join('\n');}).join('\n');},'Từ dài hơn độ rộng được giữ nguyên. Khoảng trắng giữa từ được gom thành một dấu cách.');
add('txt-splitjoin','Tách và nối danh sách','Đổi giữa mỗi mục một dòng và chuỗi có dấu phân cách.','text',[textInput(),S('mode','Thao tác',[['split','Tách thành dòng'],['join','Nối các dòng']]),I('delimiter','Dấu phân cách',', '),B('trim','Bỏ khoảng trắng quanh mục',true)],v=>{if(!v.delimiter)C.fail('Dấu phân cách không được trống.');const a=v.mode==='split'?v.text.split(v.delimiter):C.lines(v.text);return (v.trim?a.map(s=>s.trim()):a).join(v.mode==='split'?'\n':v.delimiter);},'Dấu phân cách được hiểu theo nghĩa đen; đây không phải bộ đọc CSV có dấu ngoặc kép.');
add('txt-reverse','Đảo thứ tự văn bản','Đảo dòng, từ hoặc cụm ký tự Unicode.','text',[textInput(),S('mode','Đảo theo',[['lines','Dòng'],['words','Từ'],['characters','Ký tự hiển thị']])],v=>v.mode==='lines'?C.lines(v.text).reverse().join('\n'):v.mode==='words'?v.text.split(/\s+/).reverse().join(' '):[...new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(v.text)].map(x=>x.segment).reverse().join(''));
add('txt-normalize','Chuẩn hóa Unicode','Chuyển dạng tổ hợp NFC, NFD, NFKC hoặc NFKD.','text',[textInput(),S('form','Dạng Unicode',['NFC','NFD','NFKC','NFKD'])],v=>v.text.normalize(v.form),'NFKC/NFKD có thể thay đổi ký tự tương thích như số khoanh tròn hoặc chữ toàn chiều rộng.');
add('txt-invisible','Kiểm tra ký tự ẩn','Liệt kê và loại bỏ ký tự điều khiển hoặc zero-width.','text',[textInput(),S('mode','Thao tác',[['inspect','Liệt kê vị trí'],['remove','Loại bỏ']])],v=>{const re=/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu;if(v.mode==='remove')return v.text.replace(re,'');return [...v.text.matchAll(re)].map(m=>`Vị trí UTF-16 ${m.index}: U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4,'0')}`).join('\n')||'Không tìm thấy ký tự ẩn trong nhóm kiểm tra.';},'Không xóa dấu cách, tab hoặc xuống dòng. Xóa zero-width joiner có thể thay đổi emoji và cách hiển thị một số ngôn ngữ.');
add('txt-markdown','Markdown sang HTML','Xem trước Markdown được làm sạch và xuất HTML.','text',[T('text','Markdown','# Kitora\n\n**Nội dung của bạn**, xử lý ngay trên máy.\n\n- Mục một\n- Mục hai')],v=>{const html=DOMPurify.sanitize(marked.parse(v.text,{async:false}),{FORBID_TAGS:['img','iframe','style','script','form','input','button','video','audio','object','embed'],FORBID_ATTR:['style','src','srcset']});return {text:html,html,filename:'phuckit-markdown.html',mime:'text/html'};},'Nội dung chủ động và ảnh từ Internet bị loại khỏi bản xem trước. Liên kết không được mở trong vùng xem trước.');
add('txt-htmltext','HTML sang văn bản','Trích nội dung đọc được từ mã HTML.','text',[T('text','HTML','<h1>Xin chào</h1><p>Nội dung <strong>tiếng Việt</strong>.</p>')],v=>{const safe=DOMPurify.sanitize(v.text,{FORBID_TAGS:['script','style','iframe','object','embed','svg','math'],FORBID_ATTR:['src','srcset','style']});const doc=new DOMParser().parseFromString(safe,'text/html');doc.querySelectorAll('br').forEach(n=>n.replaceWith('\n'));doc.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li,tr,section,article').forEach(n=>n.append('\n'));return doc.body.textContent.replace(/\n[ \t]+/g,'\n').replace(/\n{3,}/g,'\n\n').trim();});
add('txt-template','Điền mẫu văn bản','Thay các ô {{tên}} bằng dữ liệu JSON.','text',[T('text','Mẫu','Chào {{ten}},\nMã đơn của bạn là {{ma_don}}.'),T('data','Dữ liệu JSON','{"ten":"An","ma_don":"PK-001"}')],v=>{const data=C.parseJson(v.data);if(!data||typeof data!=='object'||Array.isArray(data))C.fail('Dữ liệu cần là đối tượng JSON.');return v.text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g,(whole,key)=>Object.hasOwn(data,key)?(typeof data[key]==='object'?JSON.stringify(data[key]):String(data[key])):whole);},'Chỉ thay tên khóa trực tiếp; không chạy biểu thức hoặc mã lệnh. Ô thiếu dữ liệu được giữ nguyên.');
add('txt-setops','Đối chiếu hai danh sách','Lấy phần chung, hợp hoặc phần khác giữa hai danh sách.','text',[T('text','Danh sách A','An\nBình\nChi'),T('other','Danh sách B','Bình\nDũng'),S('mode','Phép tập hợp',[['intersection','Có trong cả A và B'],['union','Hợp A và B'],['difference','Có trong A, thiếu trong B'],['symmetric','Chỉ thuộc một danh sách']])],v=>{const a=new Set(C.lines(v.text).map(s=>s.trim()).filter(Boolean)),b=new Set(C.lines(v.other).map(s=>s.trim()).filter(Boolean));return (v.mode==='union'?[...new Set([...a,...b])]:v.mode==='intersection'?[...a].filter(x=>b.has(x)):v.mode==='difference'?[...a].filter(x=>!b.has(x)):[...[...a].filter(x=>!b.has(x)),...[...b].filter(x=>!a.has(x))]).join('\n');});

// Developer formats and inspection.
add('dev-json-flatten','Làm phẳng JSON','Ánh xạ cấu trúc JSON thành khóa JSON Pointer và khôi phục đối tượng.','dev',[T('text','JSON',jsonSample),S('mode','Thao tác',[['flatten','Làm phẳng'],['unflatten','Tạo đối tượng từ các đường dẫn']])],v=>C.jpretty(v.mode==='flatten'?C.flattenJson(C.parseJson(v.text)):C.unflattenJson(C.parseJson(v.text))),'Khôi phục tạo đối tượng; khóa số được giữ là khóa, không tự đoán thành mảng. Dùng ~1 cho dấu / trong tên khóa.',{accept:['json','text']});
add('dev-json-pointer','Trích trường JSON','Đọc một giá trị bằng đường dẫn JSON Pointer.','dev',[T('text','JSON',jsonSample),I('path','JSON Pointer','/items/0')],v=>C.jpretty(C.jsonPointer(C.parseJson(v.text),v.path)),'Đường dẫn rỗng lấy toàn bộ tài liệu. ~1 biểu diễn /, ~0 biểu diễn ~.',{accept:['json','text']});
add('dev-json-diff','So sánh JSON','Liệt kê trường được thêm, xóa hoặc thay đổi.','dev',[T('text','JSON gốc','{"name":"An","age":20}'),T('other','JSON mới','{"name":"An","age":21,"active":true}')],v=>C.jpretty(C.diffJson(C.parseJson(v.text),C.parseJson(v.other))), 'So sánh mảng theo vị trí phần tử. Thứ tự khóa của đối tượng không làm phát sinh khác biệt.',{accept:['json','text']});
add('dev-json-merge','Gộp hai đối tượng JSON','Gộp đệ quy và ưu tiên giá trị từ JSON thứ hai.','dev',[T('text','JSON A','{"profile":{"name":"An","city":"Huế"}}'),T('other','JSON B','{"profile":{"city":"Đà Nẵng"},"active":true}')],v=>C.jpretty(C.mergeJson(C.parseJson(v.text),C.parseJson(v.other))),'Đối tượng gộp theo khóa. Mảng và giá trị vô hướng của B thay thế toàn bộ giá trị tương ứng của A.',{accept:['json','text']});
add('dev-json-schema','Suy ra JSON Schema','Tạo schema nháp từ một mẫu JSON.','dev',[T('text','JSON mẫu',jsonSample)],v=>C.jpretty({$schema:'https://json-schema.org/draft/2020-12/schema',...C.inferSchema(C.parseJson(v.text))}),'Schema chỉ phản ánh mẫu hiện có: các khóa mẫu là bắt buộc và không cho thêm khóa. Với mảng, xét tối đa 1.000 phần tử đầu. Hãy rà soát trước khi dùng để kiểm tra dữ liệu.',{accept:['json','text']});
add('dev-ndjson','JSON và NDJSON','Chuyển mảng JSON thành JSON từng dòng hoặc ngược lại.','dev',[T('text','Dữ liệu','[{"name":"An"},{"name":"Bình"}]'),S('mode','Chiều chuyển',[['to','JSON → NDJSON'],['from','NDJSON → JSON']])],v=>{if(v.mode==='to'){const a=C.parseJson(v.text);if(!Array.isArray(a))C.fail('Cần một mảng JSON.');return a.map(x=>JSON.stringify(x)).join('\n');}return C.jpretty(C.lines(v.text).filter(s=>s.trim()).map((s,i)=>{try{return C.parseJson(s);}catch(e){C.fail(`Dòng ${i+1}: ${e.message}`);}}));},'',{accept:['json','text']});
add('dev-yaml','JSON và YAML','Chuyển dữ liệu giữa JSON và YAML cục bộ.','dev',[T('text','Dữ liệu',jsonSample),S('mode','Chiều chuyển',[['yaml','JSON → YAML'],['json','YAML → JSON']])],v=>v.mode==='yaml'?YAML.dump(C.parseJson(v.text),{noRefs:true,lineWidth:100}):C.jpretty(safeYamlObject(YAML.load(v.text,{schema:YAML.JSON_SCHEMA}))),'Chỉ hỗ trợ kiểu dữ liệu tương thích JSON. Số nguyên quá lớn cần được đặt trong dấu ngoặc kép.',{accept:['json','text']});
add('dev-xml-format','Định dạng XML','Kiểm tra XML và thụt lề các phần tử.','dev',[T('text','XML','<catalog><item id="1"><name>Kitora</name></item></catalog>')],v=>prettyXML(v.text),'Giữ nguyên nội dung hỗn hợp gồm chữ và thẻ. Không hỗ trợ DTD hoặc external entities.');
add('dev-xml-json','XML và cây JSON','Chuyển XML thành cây JSON giữ thuộc tính và thứ tự nút.','dev',[T('text','XML hoặc cây JSON','<note id="1"><to>An</to><body>Xin chào</body></note>'),S('mode','Chiều chuyển',[['json','XML → cây JSON'],['xml','Cây JSON → XML']])],v=>v.mode==='json'?C.jpretty(xmlTree(v.text)):treeXML(C.parseJson(v.text)),'Cây JSON dùng type, name, attributes, children và value. Chỉ phần tử gốc cùng nội dung bên trong được chuyển; khai báo XML và comment bên ngoài phần tử gốc không được giữ.');
add('dev-json-string','Escape chuỗi JSON','Đóng gói văn bản thành chuỗi JSON hoặc giải escape.','dev',[textInput(),S('mode','Thao tác',[['encode','Văn bản → chuỗi JSON'],['decode','Chuỗi JSON → văn bản']])],v=>{if(v.mode==='encode')return JSON.stringify(v.text);const data=C.parseJson(v.text);if(typeof data!=='string')C.fail('Đầu vào phải là một chuỗi JSON có dấu ngoặc kép.');return data;});
add('dev-base64','Mã hóa Base64 UTF-8','Chuyển văn bản Unicode sang Base64 và Base64url.','dev',[textInput(),S('mode','Thao tác',[['encode','Mã hóa'],['decode','Giải mã']]),B('url','Dùng Base64url')],v=>v.mode==='encode'?C.toBase64(C.enc.encode(v.text),v.url):C.dec.decode(C.fromBase64(v.text,v.url)),'Base64 là cách biểu diễn dữ liệu, không phải mã hóa bảo mật.');
add('dev-url-encode','Encode và decode URL','Mã hóa ký tự trong thành phần URL theo UTF-8.','dev',[textInput(),S('mode','Thao tác',[['encode','Encode thành phần'],['decode','Decode thành phần']]),B('plus','Khi decode, hiểu + là dấu cách')],v=>v.mode==='encode'?encodeURIComponent(v.text):decodeURIComponent(v.plus?v.text.replace(/\+/g,' '):v.text),'Dùng cho giá trị tham số hoặc từng thành phần URL; encode toàn bộ một URL sẽ mã hóa cả dấu : và /.');
add('dev-html-entities','HTML entities','Escape ký tự HTML hoặc đọc entity thành văn bản.','dev',[textInput(),S('mode','Thao tác',[['encode','Văn bản → entity'],['decode','Entity → văn bản']])],v=>{if(v.mode==='encode')return xmlEscape(v.text);const area=document.createElement('textarea');area.innerHTML=v.text.replace(/</g,'&lt;').replace(/>/g,'&gt;');return area.value;});
add('dev-unicode-escape','Unicode escape','Chuyển ký tự sang \\uXXXX hoặc giải mã escape Unicode.','dev',[textInput(),S('mode','Thao tác',[['encode','Tạo Unicode escape'],['decode','Giải Unicode escape']])],v=>{if(v.mode==='encode')return v.text.split('').map(c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join('');if(/\\u(?![\da-f]{4})/i.test(v.text))C.fail('Escape Unicode cần đúng bốn ký tự HEX sau \\u.');return v.text.replace(/\\u([\da-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));},'Dùng đơn vị UTF-16; emoji có thể gồm hai escape surrogate. Chỉ giải escape \\uXXXX.');
add('dev-hex','Văn bản và HEX','Đổi văn bản UTF-8 thành byte HEX hoặc ngược lại.','dev',[textInput(),S('mode','Thao tác',[['encode','Văn bản → HEX'],['decode','HEX → văn bản']])],v=>v.mode==='encode'?C.hex(C.enc.encode(v.text)):C.dec.decode(C.fromHex(v.text)));
add('dev-jwt','Đọc JWT','Xem header và payload của JSON Web Token.','dev',[T('text','JWT','')],v=>{const a=v.text.trim().split('.');if(a.length!==3)C.fail('JWT dạng JWS cần ba phần ngăn bởi dấu chấm.');return C.jpretty({header:C.parseJson(C.dec.decode(C.fromBase64(a[0],true))),payload:C.parseJson(C.dec.decode(C.fromBase64(a[1],true))),signatureVerified:false});},'Chỉ giải mã dữ liệu. Không xác minh chữ ký, thời hạn hoặc quyền truy cập; payload có thể do bất kỳ ai tạo.');
add('dev-regex','Thử biểu thức Regex','Tìm các kết quả khớp Regex trong worker có giới hạn thời gian.','dev',[T('text','Văn bản','Email: an@example.com và binh@example.org'),I('pattern','Biểu thức','[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}'),I('flags','Flags','gi')],regexTest,'Tối đa 1.000 kết quả. Regex bị dừng sau 1,5 giây; không chạy trên luồng giao diện.');
add('dev-uuid','Tạo UUID v4','Sinh định danh ngẫu nhiên bằng Web Crypto.','dev',[N('count','Số lượng',10,{min:1,max:1000})],v=>Array.from({length:C.integer(v.count,'Số lượng',1,1000)},()=>crypto.randomUUID()).join('\n'));
add('dev-identifier','Đổi kiểu tên biến','Tạo camelCase, PascalCase, snake_case hoặc kebab-case.','dev',[textInput(),S('mode','Kiểu tên',[['camel','camelCase'],['pascal','PascalCase'],['snake','snake_case'],['kebab','kebab-case'],['constant','CONSTANT_CASE']])],v=>C.lines(v.text).map(s=>{const words=removeVietnameseMarks(s).replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/([A-Z])([A-Z][a-z])/g,'$1 $2').split(/[^a-zA-Z0-9]+/).filter(Boolean).map(x=>x.toLowerCase());if(v.mode==='snake')return words.join('_');if(v.mode==='kebab')return words.join('-');if(v.mode==='constant')return words.join('_').toUpperCase();return words.map((s,i)=>i===0&&v.mode==='camel'?s:s[0].toUpperCase()+s.slice(1)).join('');}).join('\n'),'Mỗi dòng xử lý riêng. Bỏ dấu tiếng Việt; không kiểm tra từ khóa dành riêng của từng ngôn ngữ lập trình.');
add('dev-color','Đổi định dạng màu','Chuyển HEX, RGB và HSL giữa các dạng màu.','dev',[I('color','Màu','#20b2aa')],v=>{const c=C.color(v.color);return {text:C.jpretty(c),swatches:[c.hex]};});
add('dev-contrast','Tính tương phản màu','Tính tỷ lệ tương phản chữ và nền theo WCAG 2.','dev',[I('foreground','Màu chữ','#172554'),I('background','Màu nền','#ffffff')],v=>({text:C.jpretty(C.contrast(v.foreground,v.background)),swatches:[C.color(v.foreground).hex,C.color(v.background).hex]}),'Chữ lớn theo WCAG: từ 18 pt, hoặc từ 14 pt in đậm. Kết quả là kiểm tra riêng cặp màu.');
add('dev-gradient','Tạo CSS gradient','Phối hai màu và tạo mã linear-gradient.','dev',[I('first','Màu đầu','#3b82f6'),I('last','Màu cuối','#14b8a6'),N('angle','Góc (độ)',135,{min:-3600,max:3600})],v=>{const a=C.color(v.first).hex,b=C.color(v.last).hex,angle=C.num(v.angle);if(Math.abs(angle)>3600)C.fail('Góc từ -3600 đến 3600.');const css=`linear-gradient(${angle}deg, ${a} 0%, ${b} 100%)`;return {text:`background: ${css};`,gradient:css};});

// Security — all operations use the browser's Web Crypto implementation.
add('sec-hash','Tạo hash văn bản','Tính SHA-256, SHA-384 hoặc SHA-512 cho văn bản UTF-8.','security',[textInput(),S('algorithm','Thuật toán',['SHA-256','SHA-384','SHA-512'])],v=>C.digest(v.text,v.algorithm),'Hash không thể giải ngược và không phải cách lưu mật khẩu an toàn nếu dùng riêng lẻ. Ký tự xuống dòng và khoảng trắng ảnh hưởng kết quả.');
add('sec-filehash','Kiểm tra hash tệp','Tính dấu vân tay SHA của tệp để đối chiếu.','security',[F('file','Chọn tệp'),S('algorithm','Thuật toán',['SHA-256','SHA-384','SHA-512'])],async v=>{const file=v.file?.[0];if(!file)C.fail('Chọn một tệp để tính hash.');if(file.size>128*1024*1024)C.fail('Tệp tối đa 128 MB cho hash trong bộ nhớ.');return `Tệp: ${file.name}\nKích thước: ${file.size} byte\n${v.algorithm}: ${await C.digest(await file.arrayBuffer(),v.algorithm)}`;},'Đọc toàn bộ tệp trong bộ nhớ; giới hạn 128 MB. Hash không kết luận tệp an toàn hay có virus.',{accept:['pdf','image','text','json','csv','audio','video','file']});
add('sec-hmac','Tạo HMAC','Tính mã xác thực thông điệp với khóa bí mật.','security',[textInput(),I('secret','Khóa bí mật','',{type:'password'}),S('algorithm','Thuật toán',['SHA-256','SHA-512'])],v=>C.hmac(v.text,v.secret,v.algorithm),'Khóa và nội dung chỉ tồn tại trong biểu mẫu hiện tại; không gửi tới máy chủ.');
add('sec-encrypt','Mã hóa văn bản AES','Mã hóa và giải mã bằng AES-256-GCM với mật khẩu.','security',[textInput(),I('password','Mật khẩu','',{type:'password'}),S('mode','Thao tác',[['encrypt','Mã hóa'],['decrypt','Giải mã']])],async v=>v.mode==='encrypt'?C.jpretty(await C.encryptText(v.text,v.password)):C.decryptText(v.text,v.password),'PBKDF2-SHA-256, 310.000 vòng; salt 16 byte và IV 12 byte ngẫu nhiên cho mỗi lần mã hóa. Giữ lại toàn bộ JSON và mật khẩu; không có chức năng khôi phục. Mã hóa cục bộ không bảo vệ khỏi máy đang bị xâm nhập.');
add('sec-token','Tạo token ngẫu nhiên','Sinh token HEX hoặc Base64url từ byte ngẫu nhiên.','security',[N('bytes','Số byte ngẫu nhiên',32,{min:8,max:256}),N('count','Số token',5,{min:1,max:100}),S('format','Định dạng',[['base64url','Base64url'],['hex','HEX']])],v=>{const size=C.integer(v.bytes,'Số byte',8,256),count=C.integer(v.count,'Số token',1,100);return Array.from({length:count},()=>{const bytes=crypto.getRandomValues(new Uint8Array(size));return v.format==='hex'?C.hex(bytes):C.toBase64(bytes,true);}).join('\n');});

// Calculation — exact integer arithmetic where it matters, no evaluated user code.
add('calc-percent','Tính phần trăm','Tính tỷ lệ phần trăm, phần của một số hoặc mức thay đổi.','math',[N('a','Giá trị A',20),N('b','Giá trị B',150),S('mode','Phép tính',[['of','A% của B'],['share','A bằng bao nhiêu % của B'],['change','Thay đổi từ A sang B']])],v=>{const a=C.num(v.a),b=C.num(v.b);if(v.mode==='of')return `${a}% × ${b} = ${a*b/100}`;if(v.mode==='share'){if(b===0)C.fail('B không được bằng 0.');return `${a} / ${b} × 100 = ${a/b*100}%`;}if(a===0)C.fail('Không tính được tỷ lệ thay đổi với giá trị ban đầu 0.');return `Thay đổi tuyệt đối: ${b-a}\nThay đổi so với A: ${(b-a)/a*100}%`;});
add('calc-ratio','Rút gọn tỷ lệ','Rút gọn tỷ lệ hai số nguyên và tìm số tương ứng.','math',[I('a','A','1920'),I('b','B','1080'),I('target','Giá trị mới của A (tùy chọn)','')],v=>{const a=C.parseBigInt(v.a),b=C.parseBigInt(v.b);if(a===0n&&b===0n)C.fail('Tỷ lệ 0:0 không xác định.');const g=C.gcd(a,b);let out=`Tỷ lệ rút gọn: ${a/g} : ${b/g}`;if(v.target.trim()){if(a===0n)C.fail('A phải khác 0 để tìm giá trị B tương ứng.');const n=C.parseBigInt(v.target);let numerator=n*b,denominator=a;if(denominator<0n){numerator=-numerator;denominator=-denominator;}const div=C.gcd(numerator,denominator);out+=`\nB tương ứng: ${numerator/div} / ${denominator/div}`;}return out;});
add('calc-base','Đổi hệ cơ số','Chuyển số nguyên rất lớn giữa cơ số 2 đến 36.','math',[I('value','Số nguyên','ff'),N('from','Cơ số nguồn',16,{min:2,max:36}),N('to','Cơ số đích',10,{min:2,max:36})],v=>C.convertBase(v.value,v.from,v.to),'Xử lý bằng BigInt, không làm tròn số nguyên lớn. Nhập trực tiếp chữ số, không kèm tiền tố 0x hoặc 0b.');
add('calc-units','Đổi đơn vị','Quy đổi chiều dài, diện tích, khối lượng, nhiệt độ và dung lượng.','math',[N('value','Giá trị',1),S('group','Nhóm đơn vị',Object.entries(C.unitGroups).map(([k,v])=>[k,v.label]),'length'),S('from','Từ',Object.keys(C.unitGroups.length.units),'m'),S('to','Sang',Object.keys(C.unitGroups.length.units),'cm')],v=>`${v.value} ${v.from} = ${C.convertUnit(v.value,v.group,v.from,v.to)} ${v.to}`,'kB/MB dùng hệ thập phân; KiB/MiB dùng hệ nhị phân. Gallon và fluid ounce trong công cụ là đơn vị Mỹ.');
add('calc-statistics','Thống kê dãy số','Tính trung bình, trung vị, tứ phân vị và độ lệch chuẩn.','math',[T('text','Dãy số','10, 12, 12, 15, 18, 20')],v=>C.jpretty(C.statistics(v.text)),'Dấu chấm là dấu thập phân. Tứ phân vị nội suy tuyến tính theo vị trí (n−1)×p. Phương sai mẫu chia cho n−1; mẫu một giá trị trả null.');
add('calc-round','Làm tròn dãy số','Làm tròn, lấy sàn hoặc lấy trần tới số chữ số thập phân.','math',[T('text','Dãy số','3.14159265\n2.71828182\n-1.23456'),N('places','Chữ số thập phân',2,{min:-12,max:12}),S('mode','Quy tắc',[['round','Gần nhất, nửa lên +∞'],['floor','Làm tròn xuống'],['ceil','Làm tròn lên'],['trunc','Cắt bỏ phần dư']])],v=>{const p=C.integer(v.places,'Số chữ số',-12,12),factor=10**p;return C.numericList(v.text).map(n=>{const result=Math[v.mode](n*factor)/factor;if(!Number.isFinite(result))C.fail('Số quá lớn để làm tròn.');return String(Object.is(result,-0)?0:result);}).join('\n');},'Dùng số dấu phẩy động IEEE 754 của trình duyệt; một số số thập phân có sai số biểu diễn.');
add('calc-random','Bốc số ngẫu nhiên','Sinh số nguyên trong khoảng, có tùy chọn không lặp.','math',[N('min','Từ',1),N('max','Đến',100),N('count','Số lượng',10,{min:1,max:1000}),B('unique','Không lặp',true)],v=>{const min=C.integer(v.min),max=C.integer(v.max),count=C.integer(v.count,'Số lượng',1,1000);if(max<min)C.fail('Cận trên phải từ cận dưới trở lên.');if(v.unique&&BigInt(max)-BigInt(min)+1n<BigInt(count))C.fail('Khoảng không đủ số khác nhau.');const a=[],seen=new Set();while(a.length<count){const n=C.randomInt(min,max);if(!v.unique||!seen.has(n)){seen.add(n);a.push(n);}}return a.join('\n');},'Nguồn ngẫu nhiên Web Crypto, lấy mẫu không thiên lệch theo phép chia dư.');
add('calc-groups','Chia nhóm ngẫu nhiên','Phân bổ danh sách thành các nhóm cân bằng số lượng.','math',[T('text','Danh sách, mỗi người một dòng','An\nBình\nChi\nDũng\nHà\nLinh'),N('groups','Số nhóm',2,{min:1,max:100})],v=>{const a=C.shuffle(C.lines(v.text).map(s=>s.trim()).filter(Boolean));if(a.length>10000)C.fail('Tối đa 10.000 mục.');const n=C.integer(v.groups,'Số nhóm',1,100);if(n>a.length)C.fail('Số nhóm không được lớn hơn số mục.');const groups=Array.from({length:n},()=>[]);a.forEach((s,i)=>groups[i%n].push(s));return groups.map((g,i)=>`NHÓM ${i+1} (${g.length})\n${g.join('\n')}`).join('\n\n');},'Các dòng trùng được xem là các mục riêng biệt.');
add('calc-numberwords','Đọc số thành chữ','Viết số nguyên bằng chữ tiếng Việt.','math',[I('value','Số nguyên','123456789'),B('currency','Thêm “đồng”')],v=>C.vietnameseNumber(v.value)+(v.currency?' đồng':''),'Hỗ trợ số nguyên có trị tuyệt đối nhỏ hơn 10²¹. Dùng “lẻ” cho hàng chục trống. Không quy đổi phần thập phân thành tiền lẻ.');
add('calc-fractions','Tính phân số','Cộng, trừ, nhân, chia và rút gọn bằng số nguyên chính xác.','math',[I('a','Tử số A','1'),I('b','Mẫu số A','3'),S('op','Phép tính',['+','-','*','/']),I('c','Tử số B','1'),I('d','Mẫu số B','6')],v=>C.fractions(v.a,v.b,v.c,v.d,v.op));
add('calc-equation','Giải phương trình','Tìm nghiệm ax² + bx + c = 0, kể cả nghiệm phức.','math',[N('a','Hệ số a',1),N('b','Hệ số b',-3),N('c','Hệ số c',2)],v=>C.solveEquation(v.a,v.b,v.c),'Khi a = 0, tự chuyển sang phương trình bậc nhất. Kết quả dùng số dấu phẩy động.');
add('calc-geometry','Diện tích và thể tích','Tính các đại lượng của hình tròn, chữ nhật, tam giác và khối hộp.','math',[S('shape','Hình',[['circle','Hình tròn: a = bán kính'],['rectangle','Chữ nhật: a, b = cạnh'],['triangle','Tam giác: a, b, c = ba cạnh'],['box','Khối hộp: a, b, c = ba cạnh'],['sphere','Hình cầu: a = bán kính']]),N('a','a',3),N('b','b',4),N('c','c',5)],v=>{const a=C.num(v.a),b=C.num(v.b),c=C.num(v.c);if(a<=0||(['rectangle','triangle','box'].includes(v.shape)&&b<=0)||(['triangle','box'].includes(v.shape)&&c<=0))C.fail('Các kích thước sử dụng phải lớn hơn 0.');if(v.shape==='circle')return C.jpretty({radius:a,diameter:2*a,circumference:2*Math.PI*a,area:Math.PI*a*a});if(v.shape==='rectangle')return C.jpretty({perimeter:2*(a+b),area:a*b,diagonal:Math.hypot(a,b)});if(v.shape==='sphere')return C.jpretty({surfaceArea:4*Math.PI*a*a,volume:4/3*Math.PI*a**3});if(v.shape==='box')return C.jpretty({surfaceArea:2*(a*b+b*c+c*a),volume:a*b*c,diagonal:Math.hypot(a,b,c)});if(a+b<=c||a+c<=b||b+c<=a)C.fail('Ba cạnh không tạo thành tam giác.');const p=(a+b+c)/2;return C.jpretty({perimeter:2*p,area:Math.sqrt(p*(p-a)*(p-b)*(p-c))});},'Dùng cùng một đơn vị cho tất cả kích thước. Diện tích có đơn vị bình phương; thể tích có đơn vị lập phương.');
add('calc-integer','Phân tích số nguyên','Kiểm tra nguyên tố, phân tích thừa số và tính ƯCLN, BCNN.','math',[I('value','Số nguyên','360'),I('other','Số thứ hai để tính ƯCLN/BCNN (tùy chọn)','48')],v=>{const result=C.integerInfo(v.value);if(v.other.trim()){const a=C.parseBigInt(v.value),b=C.parseBigInt(v.other),g=C.gcd(a,b);result.gcd=g.toString();result.lcm=(g===0n?0n:(a*b/g<0n?-a*b/g:a*b/g)).toString();}return C.jpretty(result);},'Phân tích thừa số giới hạn |n| ≤ 10¹². ƯCLN/BCNN dùng BigInt chính xác.');
add('calc-expression','Tính biểu thức','Tính biểu thức số với ngoặc, lũy thừa và các phép cơ bản.','math',[I('text','Biểu thức','(120 + 80) * 1.08 - 25')],v=>String(C.expression(v.text)),'Hỗ trợ + − * / % ^ và ngoặc. ^ là lũy thừa, % là phần dư. Không chạy JavaScript và không hỗ trợ hàm hoặc biến.');

// Dates and local timers.
add('time-diff','Khoảng cách hai ngày','Tính số ngày và số tuần giữa hai ngày lịch.','time',[D('start','Ngày đầu',today()),D('end','Ngày cuối',today()),B('inclusive','Tính cả hai ngày đầu cuối')],v=>{let days=(C.civilDate(v.end)-C.civilDate(v.start))/86400000;if(v.inclusive)days+=days<0?-1:1;return C.jpretty({days,weeks:days/7,wholeWeeks:Math.trunc(days/7),remainingDays:days%7});},'Tính ngày lịch, độc lập giờ mùa hè. Chọn ngày cuối sớm hơn sẽ cho kết quả âm.');
add('time-add','Cộng trừ ngày tháng','Dịch ngày theo số tháng và số ngày.','time',[D('start','Ngày gốc',today()),N('months','Số tháng, âm để trừ',1),N('days','Số ngày, âm để trừ',0)],v=>C.addDate(v.start,v.days,v.months),'Cộng tháng trước rồi cộng ngày. Nếu tháng đích không có ngày tương ứng, dùng ngày cuối tháng.');
add('time-age','Tính tuổi theo ngày','Tính tuổi theo năm, tháng, ngày tại ngày tự chọn.','time',[D('birth','Ngày sinh','2000-01-01'),D('asof','Tính đến ngày',today())],v=>C.jpretty(C.dateAge(v.birth,v.asof)),'Với ngày 29/2, mốc năm không nhuận được kẹp về 28/2. Đây là cách tính thời gian trong công cụ, không xác định tuổi theo quy định pháp lý.');
add('time-timezone','Đổi múi giờ','Chuyển một thời điểm ISO có offset sang múi giờ IANA.','time',[I('instant','Thời điểm ISO có múi giờ','2026-12-07T09:00:00+07:00'),I('zone','Múi giờ đích','America/New_York')],v=>{const d=C.parseInstant(v.instant);try{return C.jpretty({utc:d.toISOString(),timeZone:v.zone,local:new Intl.DateTimeFormat('vi-VN',{timeZone:v.zone,dateStyle:'full',timeStyle:'long'}).format(d),unixSeconds:d.getTime()/1000});}catch{C.fail('Tên múi giờ IANA không hợp lệ, ví dụ Asia/Ho_Chi_Minh hoặc Europe/London.');}},'Đầu vào phải có Z hoặc offset ±HH:MM để tránh giờ địa phương bị trùng hoặc không tồn tại khi đổi giờ mùa hè.');
add('time-unix','Unix timestamp','Chuyển timestamp giây/mili giây và thời điểm ISO.','time',[I('value','Timestamp hoặc ISO','2026-12-07T09:00:00+07:00'),S('mode','Đầu vào',[['iso','ISO có múi giờ'],['seconds','Unix giây'],['milliseconds','Unix mili giây']])],v=>{const d=v.mode==='iso'?C.parseInstant(v.value):new Date(C.num(v.value)*(v.mode==='seconds'?1000:1));if(!Number.isFinite(d.getTime()))C.fail('Timestamp ngoài phạm vi Date.');return C.jpretty({isoUTC:d.toISOString(),unixSeconds:d.getTime()/1000,unixMilliseconds:d.getTime(),vietnam:new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'full',timeStyle:'long'}).format(d)});});
add('time-stopwatch','Đồng hồ bấm giờ','Bấm giờ, tạm dừng và ghi các vòng.','time',[],null,'Đồng hồ hoạt động trong tab này; đóng hoặc tải lại trang sẽ xóa phiên.',{timer:'stopwatch'});
add('time-countdown','Đếm ngược','Đếm ngược theo số phút và giây, có tạm dừng.','time',[N('minutes','Phút',5,{min:0,max:1440}),N('seconds','Giây',0,{min:0,max:59})],null,'Dựa trên thời gian thực tế để bù lúc tab bị giảm tần suất. Không có thông báo sau khi tab hoặc ứng dụng bị đóng.',{timer:'countdown'});
add('time-pomodoro','Phiên tập trung Pomodoro','Chạy các phiên tập trung và nghỉ ngắn liên tiếp.','time',[N('work','Phút tập trung',25,{min:1,max:180}),N('rest','Phút nghỉ',5,{min:1,max:60}),N('cycles','Số phiên',4,{min:1,max:20})],null,'Hoạt động trong tab hiện tại; không tạo lịch nhắc hoặc thông báo bên ngoài trình duyệt.',{timer:'pomodoro'});
function icsEscape(value){return value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');}
function foldICS(line){const out=[];let current='',length=0;for(const char of line){const size=C.enc.encode(char).length;if(length+size>75){out.push(current);current=' ';length=1;}current+=char;length+=size;}out.push(current);return out.join('\r\n');}
add('time-ics','Tạo sự kiện lịch ICS','Tạo tệp lịch cho một sự kiện với giờ và địa điểm tự chọn.','time',[I('title','Tên sự kiện','Cuộc hẹn'),I('start','Bắt đầu, ISO kèm múi giờ','2026-12-07T09:00:00+07:00'),I('end','Kết thúc, ISO kèm múi giờ','2026-12-07T10:00:00+07:00'),I('location','Địa điểm',''),T('description','Ghi chú','')],v=>{if(!v.title.trim())C.fail('Nhập tên sự kiện.');const start=C.parseInstant(v.start),end=C.parseInstant(v.end);if(end<=start)C.fail('Giờ kết thúc phải sau giờ bắt đầu.');const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kitora//Local Calendar//VI','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@phuckit.local','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),'DTEND:'+stamp(end),'SUMMARY:'+icsEscape(v.title),'LOCATION:'+icsEscape(v.location),'DESCRIPTION:'+icsEscape(v.description),'END:VEVENT','END:VCALENDAR'].map(foldICS).join('\r\n')+'\r\n';return {text,filename:'phuckit-event.ics',mime:'text/calendar;charset=utf-8'};},'Tạo tệp .ics để bạn tự nhập vào ứng dụng lịch; không gửi lời mời hoặc thêm sự kiện vào tài khoản.');
add('time-workdays','Đếm ngày làm việc','Loại thứ Bảy, Chủ nhật và các ngày nghỉ bạn nhập.','time',[D('start','Từ ngày',today()),D('end','Đến ngày',today()),T('holidays','Ngày nghỉ thêm, mỗi dòng YYYY-MM-DD','')],v=>C.jpretty(C.businessDays(v.start,v.end,v.holidays)),'Tính cả ngày đầu và cuối. Không tự thêm ngày lễ hoặc áp dụng lịch lao động quốc gia.');

// Network tools operate on strings only; they do not probe remote hosts.
add('net-ipv4','Tính subnet IPv4','Tính network, mask và dải địa chỉ từ IP/CIDR.','network',[I('ip','Địa chỉ IPv4','192.168.1.10'),N('prefix','CIDR prefix',24,{min:0,max:32})],v=>C.jpretty(C.subnet(v.ip,v.prefix)),'/31 theo liên kết điểm-điểm; /32 là một địa chỉ. Công cụ tính dải địa chỉ, không kiểm tra mạng thực tế.');
add('net-ipv6','Chuẩn hóa IPv6','Mở rộng hoặc rút gọn địa chỉ IPv6.','network',[I('ip','Địa chỉ IPv6','2001:0db8:0000:0000:0000:ff00:0042:8329')],v=>C.jpretty(C.ipv6(v.ip)),'Hỗ trợ IPv4 ở phần cuối IPv6. Không nhập CIDR hoặc zone ID.');
add('net-mac','Kiểm tra địa chỉ MAC','Chuẩn hóa MAC và tạo MAC local unicast ngẫu nhiên.','network',[I('value','Địa chỉ MAC','02:1A:2B:3C:4D:5E'),S('mode','Thao tác',[['inspect','Kiểm tra và chuẩn hóa'],['generate','Tạo MAC ngẫu nhiên']])],v=>{let value=v.value;if(v.mode==='generate'){const bytes=crypto.getRandomValues(new Uint8Array(6));bytes[0]=(bytes[0]|2)&254;value=C.hex(bytes);}return C.jpretty(C.mac(value));},'Không tra cứu hãng sản xuất. Địa chỉ ngẫu nhiên đặt bit local và unicast; vẫn cần tránh trùng trong mạng thực tế.');
add('net-url','Phân tích URL','Xem giao thức, host, đường dẫn và các tham số truy vấn.','network',[I('url','URL đầy đủ','https://example.com/path?name=An&tag=a&tag=b#section')],v=>{const url=new URL(v.url);return C.jpretty({href:url.href,protocol:url.protocol,username:url.username,password:url.password?'[có mật khẩu]':'',hostname:url.hostname,port:url.port,pathname:url.pathname,query:[...url.searchParams].map(([name,value])=>({name,value})),hash:url.hash});},'Chỉ phân tích chuỗi trên máy, không truy cập URL.');
add('net-clean-url','Làm sạch URL chia sẻ','Bỏ các tham số theo dõi phổ biến khỏi liên kết.','network',[I('url','URL','https://example.com/article?utm_source=facebook&fbclid=abc&id=123'),B('fragment','Bỏ cả phần #fragment')],v=>{const url=new URL(v.url);if(!['http:','https:'].includes(url.protocol))C.fail('Chỉ hỗ trợ liên kết HTTP/HTTPS.');for(const key of [...url.searchParams.keys()])if(/^utm_/i.test(key)||['fbclid','gclid','dclid','msclkid','mc_cid','mc_eid','igshid','_ga','_gl','yclid'].includes(key.toLowerCase()))url.searchParams.delete(key);if(v.fragment)url.hash='';return url.href;},'Giữ các tham số ngoài danh sách theo dõi. Kiểm tra lại liên kết có chữ ký vì việc thay đổi query có thể khiến chữ ký hết hiệu lực.');

export const toolDefinitions=tools.map(({fields,run,note,timer,...definition})=>definition);
export const utilityProcessors=Object.fromEntries(tools.filter(t=>t.run).map(t=>[t.id,t.run]));

function element(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;}
function createField(field,prefix){
  const wrapper=element('div','pk-field'),label=element('label','',field.label);label.htmlFor=prefix+field.key;
  let input;
  if(field.type==='textarea'){input=element('textarea');input.rows=8;input.spellcheck=false;}
  else if(field.type==='select'){input=element('select');for(const [value,label] of field.options){const option=element('option','',label);option.value=value;input.append(option);}}
  else {input=element('input');input.type=field.type;}
  input.id=prefix+field.key;input.name=field.key;
  if(field.type==='checkbox')input.checked=Boolean(field.value);else if(field.type!=='file')input.value=field.value??'';
  if(field.type==='number')input.step='any';
  if(field.min!==undefined)input.min=String(field.min);if(field.max!==undefined)input.max=String(field.max);
  if(field.accept)input.accept=field.accept;
  if(field.type==='password'){input.autocomplete='off';input.spellcheck=false;}
  if(['text','textarea','password'].includes(field.type))input.maxLength=2_000_000;
  if(field.type==='checkbox'){const row=element('div','pk-row');row.append(input,label);wrapper.append(row);}else wrapper.append(label,input);
  return {wrapper,input};
}
function mountTimer(tool,host,context){
  const form=element('div','pk-form'),fields={};const prefix=tool.id+'-'+crypto.randomUUID().slice(0,8)+'-';
  for(const field of tool.fields){const item=createField(field,prefix);fields[field.key]=item.input;form.append(item.wrapper);}
  const note=element('p','pk-note',tool.note),status=element('p','pk-note','Sẵn sàng'),display=element('div','pk-result','00:00.0');display.style.fontSize='clamp(2rem,8vw,4rem)';display.style.fontVariantNumeric='tabular-nums';display.setAttribute('role','timer');display.setAttribute('aria-label',tool.title);
  const actions=element('div','pk-actions'),start=element('button','button primary','Bắt đầu'),reset=element('button','button secondary','Đặt lại'),lap=element('button','button secondary','Ghi vòng');for(const b of [start,reset,lap])b.type='button';actions.append(start,reset);if(tool.timer==='stopwatch')actions.append(lap);
  const results=element('pre','pk-result');results.hidden=true;form.append(note,status,display,actions,results);host.replaceChildren(form);
  let running=false,elapsed=0,anchor=0,phases=[],total=0,initialized=false,lapNumber=0,disposed=false,finished=false;
  const duration=()=>elapsed+(running?Date.now()-anchor:0);
  const format=ms=>{const seconds=Math.max(0,ms)/1000,h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=Math.floor(seconds%60),t=Math.floor(seconds*10%10);return (h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+t;};
  const lock=()=>Object.values(fields).forEach(field=>field.disabled=initialized);
  function prepare(){
    if(tool.timer==='countdown'){total=(C.integer(fields.minutes.value,'Phút',0,1440)*60+C.integer(fields.seconds.value,'Giây',0,59))*1000;if(!total)C.fail('Thời lượng cần lớn hơn 0.');phases=[{label:'Đếm ngược',ms:total}];}
    if(tool.timer==='pomodoro'){const work=C.integer(fields.work.value,'Phút tập trung',1,180)*60000,rest=C.integer(fields.rest.value,'Phút nghỉ',1,60)*60000,count=C.integer(fields.cycles.value,'Số phiên',1,20);phases=[];for(let i=0;i<count;i++){phases.push({label:`Tập trung · phiên ${i+1}/${count}`,ms:work});if(i<count-1)phases.push({label:`Nghỉ · sau phiên ${i+1}`,ms:rest});}total=phases.reduce((n,p)=>n+p.ms,0);}
    initialized=true;finished=false;lock();
  }
  function render(){
    if(disposed)return;const value=duration();
    if(tool.timer==='stopwatch'){display.textContent=format(value);status.textContent=running?'Đang bấm giờ':elapsed?'Đã tạm dừng':'Sẵn sàng';}
    else if(initialized){let current=value,phase=phases[phases.length-1];for(const p of phases){phase=p;if(current<p.ms)break;current-=p.ms;}
      if(value>=total){elapsed=total;running=false;display.textContent='00:00.0';status.textContent='Đã hoàn thành';start.textContent='Bắt đầu lại';if(!finished){finished=true;context.notify('Đã hết thời gian.');}}
      else {display.textContent=format(phase.ms-current);status.textContent=phase.label+(running?'':' · tạm dừng');}
    }else{display.textContent='00:00.0';status.textContent='Sẵn sàng';}
  }
  start.onclick=()=>{try{if(running){elapsed=duration();running=false;start.textContent='Tiếp tục';}else{if(finished){elapsed=0;initialized=false;}if(!initialized)prepare();running=true;anchor=Date.now();start.textContent='Tạm dừng';}render();}catch(error){context.notify(error.message,true);}};
  reset.onclick=()=>{running=false;elapsed=0;initialized=false;finished=false;phases=[];total=0;lapNumber=0;results.textContent='';results.hidden=true;start.textContent='Bắt đầu';lock();render();};
  lap.onclick=()=>{if(!initialized)return;results.hidden=false;results.textContent+=`Vòng ${++lapNumber}: ${format(duration())}\n`;};
  const timer=setInterval(render,100);return ()=>{disposed=true;clearInterval(timer);};
}

export async function mountTool(id,host,context,initialFiles=[]){
  const tool=tools.find(t=>t.id===id);if(!tool)C.fail('Không tìm thấy công cụ.');
  if(tool.timer)return mountTimer(tool,host,context);
  let disposed=false,busy=false,lastResult=null;const fields={},selectedFiles={};const prefix=id+'-'+crypto.randomUUID().slice(0,8)+'-';
  const form=element('form','pk-form');
  for(const field of tool.fields){const item=createField(field,prefix);fields[field.key]=item.input;form.append(item.wrapper);if(field.type==='file'){selectedFiles[field.key]=initialFiles;const selected=element('p','pk-note',initialFiles.length?initialFiles.map(f=>f.name).join(', '):'Chưa chọn tệp.');item.wrapper.append(selected);item.input.onchange=()=>{selectedFiles[field.key]=[...item.input.files];selected.textContent=selectedFiles[field.key].map(f=>f.name).join(', ')||'Chưa chọn tệp.';};}}
  if(tool.note)form.append(element('p','pk-note',tool.note));
  if(id==='calc-units'){
    fields.group.onchange=()=>{const keys=Object.keys(C.unitGroups[fields.group.value].units);for(const name of ['from','to']){fields[name].replaceChildren(...keys.map(k=>{const option=element('option','',k);option.value=k;return option;}));}fields.to.selectedIndex=Math.min(1,keys.length-1);};
  }
  const actions=element('div','pk-actions'),run=element('button','button primary','Thực hiện'),clear=element('button','button secondary','Xóa nội dung');run.type='submit';clear.type='button';actions.append(run,clear);form.append(actions);
  const error=element('p','pk-error');error.setAttribute('role','alert');error.hidden=true;form.append(error);
  const resultSection=element('section','pk-result');resultSection.hidden=true;const resultLabel=element('label','','Kết quả');const output=element('textarea');output.id=prefix+'output';resultLabel.htmlFor=output.id;output.readOnly=true;output.rows=12;output.spellcheck=false;const preview=element('div','pk-preview');preview.hidden=true;
  const resultActions=element('div','pk-actions'),copy=element('button','button secondary','Sao chép kết quả'),download=element('button','button secondary','Tải kết quả');copy.type=download.type='button';resultActions.append(copy,download);resultSection.append(resultLabel,output,preview,resultActions);form.append(resultSection);host.replaceChildren(form);
  copy.onclick=async()=>{try{await copyText(output.value);context.notify('Đã sao chép kết quả.');}catch(e){context.notify('Không sao chép được; hãy chọn và chép nội dung trong ô kết quả.',true);}};
  download.onclick=()=>{if(lastResult)context.download(new Blob([lastResult.text],{type:lastResult.mime||'text/plain;charset=utf-8'}),lastResult.filename||`${id}.txt`);};
  clear.onclick=()=>{for(const field of tool.fields)if(['textarea','text','password'].includes(field.type))fields[field.key].value='';resultSection.hidden=true;error.hidden=true;lastResult=null;preview.replaceChildren();};
  form.onsubmit=async event=>{
    event.preventDefault();if(busy)return;error.hidden=true;busy=true;run.disabled=true;run.textContent='Đang xử lý…';
    try{
      const values={};for(const field of tool.fields){const input=fields[field.key];values[field.key]=field.type==='checkbox'?input.checked:field.type==='file'?selectedFiles[field.key]:input.value;if(typeof values[field.key]==='string'&&values[field.key].length>2_000_000)C.fail('Mỗi trường văn bản tối đa 2 MB.');}
      const response=await tool.run(values,context);if(disposed)return;const result=typeof response==='object'&&response!==null&&Object.hasOwn(response,'text')?response:{text:String(response)};
      if(result.text.length>10_000_000)C.fail('Kết quả vượt giới hạn 10 MB.');lastResult=result;output.value=result.text;resultSection.hidden=false;preview.replaceChildren();preview.hidden=true;
      if(result.html!==undefined){const frame=element('iframe');frame.title='Xem trước Markdown';frame.setAttribute('sandbox','');frame.style.width='100%';frame.style.minHeight='300px';frame.style.border='0';frame.srcdoc='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src \'none\'; navigate-to \'none\'"><style>body{font:16px/1.6 system-ui;padding:20px;color:#172554;background:white;overflow-wrap:anywhere}pre{white-space:pre-wrap;background:#f1f5f9;padding:12px}table{border-collapse:collapse}td,th{border:1px solid #cbd5e1;padding:8px}a{pointer-events:none;color:#2563eb}</style></head><body>'+result.html+'</body></html>';preview.append(frame);preview.hidden=false;}
      if(result.swatches){const row=element('div','pk-row');for(const color of result.swatches){const swatch=element('div','',color);swatch.style.cssText='width:120px;height:100px;display:flex;align-items:end;padding:8px;border:1px solid #94a3b8;border-radius:12px;color:#111;text-shadow:0 0 3px white,0 0 3px white';swatch.style.background=color;row.append(swatch);}preview.append(row);preview.hidden=false;}
      if(result.gradient){const swatch=element('div');swatch.style.height='160px';swatch.style.borderRadius='12px';swatch.style.background=result.gradient;preview.append(swatch);preview.hidden=false;}
      context.notify('Đã xử lý xong.');
    }catch(problem){if(!disposed){error.textContent=problem.message||'Không xử lý được dữ liệu này.';error.hidden=false;resultSection.hidden=true;context.notify(error.textContent,true);}}
    finally{busy=false;if(!disposed){run.disabled=false;run.textContent='Thực hiện';}}
  };
  const firstText=tool.fields.find(field=>field.type==='textarea');
  if(initialFiles.length&&firstText&&!tool.fields.some(field=>field.type==='file')){
    const file=initialFiles[0];if(file.size<=2_000_000){try{const text=await file.text();if(!disposed)fields[firstText.key].value=text;}catch{context.notify('Không đọc được tệp văn bản.',true);}}else context.notify('Tệp văn bản tối đa 2 MB.',true);
  }
  return ()=>{disposed=true;};
}
