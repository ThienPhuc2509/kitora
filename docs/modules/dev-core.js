// Pure, local utility functions. UI and optional parsers live in text-dev-calc.js.
export const enc = new TextEncoder();
export const dec = new TextDecoder('utf-8', {fatal:true});
export const lines = s => String(s).replace(/\r\n?/g,'\n').split('\n');
export const fail = message => { throw new Error(message); };
export const num = (value,label='Giá trị') => {
  if(String(value).trim()==='') fail(`${label} không được để trống.`);
  const n=Number(value); if(!Number.isFinite(n)) fail(`${label} phải là số hữu hạn.`); return n;
};
export const integer = (value,label='Giá trị',min=-Number.MAX_SAFE_INTEGER,max=Number.MAX_SAFE_INTEGER) => {
  const n=num(value,label); if(!Number.isSafeInteger(n)||n<min||n>max) fail(`${label} phải là số nguyên từ ${min} đến ${max}.`); return n;
};
export const jpretty = value => JSON.stringify(value,(_,v)=>{if(typeof v==='number'&&!Number.isFinite(v))fail('Kết quả vượt phạm vi số hữu hạn.');return v;},2);
export function parseJson(text){
  if(text.length>2_000_000) fail('JSON quá lớn. Giới hạn cho thao tác này là 2 MB văn bản.');
  return JSON.parse(text,(key,value)=>{
    if(typeof value==='number'&&!Number.isFinite(value))fail('JSON chứa số vượt phạm vi JavaScript. Hãy đặt số đó trong dấu ngoặc kép.');
    if(typeof value==='number'&&Number.isInteger(value)&&!Number.isSafeInteger(value)) fail('JSON chứa số nguyên vượt độ chính xác JavaScript. Hãy đặt số đó trong dấu ngoặc kép để giữ nguyên.');
    return value;
  });
}
const pointerEscape = s => String(s).replace(/~/g,'~0').replace(/\//g,'~1');
function pointerParts(path){
  if(path==='')return [];
  if(!path.startsWith('/')||/~(?![01])/u.test(path)) fail('JSON Pointer phải bắt đầu bằng /; dùng ~1 cho / và ~0 cho ~.');
  return path.slice(1).split('/').map(s=>s.replace(/~1/g,'/').replace(/~0/g,'~'));
}
export function jsonPointer(value,path){
  for(const key of pointerParts(path)){
    if(value===null||typeof value!=='object'||!Object.hasOwn(value,key))fail(`Không có khóa ${key} tại đường dẫn này.`);
    value=value[key];
  }
  return value;
}
export function flattenJson(value){
  const out=Object.create(null); let visited=0;
  function walk(v,path,depth){
    if(++visited>20000||depth>100)fail('JSON quá sâu hoặc có quá nhiều trường.');
    const keys=v!==null&&typeof v==='object'?Object.keys(v):[];
    if(!keys.length){out[path]=v;return;}
    for(const key of keys)walk(v[key],`${path}/${pointerEscape(key)}`,depth+1);
  }
  walk(value,'',0);return out;
}
export function unflattenJson(flat){
  if(flat===null||Array.isArray(flat)||typeof flat!=='object')fail('Đầu vào phải là đối tượng JSON gồm đường dẫn JSON Pointer và giá trị.');
  const entries=Object.entries(flat); if(entries.length>20000)fail('Tối đa 20.000 trường.');
  if(Object.hasOwn(flat,'')){if(entries.length!==1)fail('Đường dẫn gốc không được đi kèm đường dẫn khác.');return flat[''];}
  const root=Object.create(null),leafPaths=new Set();
  // Objects are intentionally reconstructed as objects; numeric keys are not guessed to be arrays.
  for(const [path,value] of entries){
    const keys=pointerParts(path); if(keys.length>100)fail('Đường dẫn quá sâu.'); let current=root,currentPath='';
    for(let i=0;i<keys.length;i++){
      const key=keys[i];
      currentPath+='/'+pointerEscape(key);
      if(i===keys.length-1){if(Object.hasOwn(current,key))fail('Các đường dẫn bị chồng lấn.');Object.defineProperty(current,key,{value,writable:true,enumerable:true,configurable:true});leafPaths.add(currentPath);}
      else {if(leafPaths.has(currentPath))fail('Các đường dẫn bị chồng lấn.');if(!Object.hasOwn(current,key))current[key]=Object.create(null);current=current[key];}
    }
  }
  return root;
}
export function mergeJson(a,b,depth=0){
  if(depth>100)fail('JSON quá sâu.');
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  if(!object(a)||!object(b))return b;
  const out=Object.assign(Object.create(null),a);
  for(const key of Object.keys(b))out[key]=Object.hasOwn(a,key)?mergeJson(a[key],b[key],depth+1):b[key];
  return out;
}
export function diffJson(a,b){
  const changes=[];let nodes=0;
  function walk(x,y,path,depth){
    if(++nodes>30000||depth>100)fail('JSON quá lớn hoặc quá sâu để so sánh.');
    if(Object.is(x,y))return;
    if(x!==null&&y!==null&&typeof x==='object'&&typeof y==='object'&&Array.isArray(x)===Array.isArray(y)){
      for(const k of new Set([...Object.keys(x),...Object.keys(y)])){
        const p=`${path}/${pointerEscape(k)}`;
        if(!Object.hasOwn(x,k))changes.push({path:p,change:'thêm',after:y[k]});
        else if(!Object.hasOwn(y,k))changes.push({path:p,change:'xóa',before:x[k]});
        else walk(x[k],y[k],p,depth+1);
      }
    }else changes.push({path,change:'đổi',before:x,after:y});
  }
  walk(a,b,'',0);return changes;
}
export function inferSchema(value,depth=0){
  if(depth>40)fail('Dữ liệu quá sâu để suy ra schema.');
  if(value===null)return {type:'null'};
  if(Array.isArray(value)){
    const variants=[...new Map(value.slice(0,1000).map(v=>{const s=inferSchema(v,depth+1);return [JSON.stringify(s),s];})).values()];
    return {type:'array',...(variants.length?{items:variants.length===1?variants[0]:{anyOf:variants}}:{})};
  }
  if(typeof value==='object')return {type:'object',properties:Object.fromEntries(Object.entries(value).map(([k,v])=>[k,inferSchema(v,depth+1)])),required:Object.keys(value),additionalProperties:false};
  return {type:typeof value==='number'?(Number.isInteger(value)?'integer':'number'):typeof value};
}
export function diffLines(a,b){
  const x=lines(a),y=lines(b);
  if(x.length*y.length>250000||x.length>1000||y.length>1000)fail('Tối đa 500 × 500 dòng khi so sánh, hoặc 1.000 dòng với văn bản ngắn hơn.');
  const dp=Array.from({length:x.length+1},()=>new Uint16Array(y.length+1));
  for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)dp[i][j]=x[i]===y[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const result=[];let i=0,j=0;
  while(i<x.length||j<y.length){
    if(i<x.length&&j<y.length&&x[i]===y[j]){result.push('  '+x[i++]);j++;}
    else if(i<x.length&&(j===y.length||dp[i+1][j]>=dp[i][j+1]))result.push('- '+x[i++]);
    else result.push('+ '+y[j++]);
  }return result.join('\n');
}
export function randomInt(min,max){
  integer(min,'Cận dưới');integer(max,'Cận trên');if(max<min)fail('Cận trên phải lớn hơn hoặc bằng cận dưới.');
  const width=BigInt(max)-BigInt(min)+1n, ceiling=1n<<64n, limit=ceiling-ceiling%width;
  const b=new Uint32Array(2);let v;
  do{crypto.getRandomValues(b);v=(BigInt(b[0])<<32n)|BigInt(b[1]);}while(v>=limit);
  return Number(BigInt(min)+v%width);
}
export function shuffle(input){const a=[...input];for(let i=a.length-1;i>0;i--){const j=randomInt(0,i);[a[i],a[j]]=[a[j],a[i]];}return a;}
export function toBase64(bytes,url=false){
  let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  const result=btoa(binary);return url?result.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''):result;
}
export function fromBase64(value,url=false){
  let s=value.replace(/\s/g,'');if(url)s=s.replace(/-/g,'+').replace(/_/g,'/');
  if(!/^[A-Za-z0-9+/]*={0,2}$/.test(s)||s.length%4===1)fail('Chuỗi Base64 không hợp lệ.');
  try{return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}catch{fail('Chuỗi Base64 không hợp lệ.');}
}
export const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export function fromHex(value){const s=value.replace(/\s/g,'');if(!/^(?:[\da-f]{2})*$/i.test(s))fail('HEX phải gồm các cặp 0–9, a–f.');return Uint8Array.from(s.match(/.{2}/g)||[],s=>parseInt(s,16));}
export async function digest(data,algorithm='SHA-256'){return hex(new Uint8Array(await crypto.subtle.digest(algorithm,typeof data==='string'?enc.encode(data):data)));}
export async function hmac(text,secret,algorithm='SHA-256'){
  if(!secret)fail('Khóa HMAC không được để trống.');
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:algorithm},false,['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(text))));
}
async function aesKey(password,salt,iterations){
  const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptText(text,password){
  if(password.length<8)fail('Mật khẩu cần ít nhất 8 ký tự; hãy dùng mật khẩu dài, riêng biệt.');
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=310000;
  const key=await aesKey(password,salt,iterations);
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,tagLength:128},key,enc.encode(text));
  return {version:1,cipher:'AES-256-GCM',kdf:'PBKDF2-SHA-256',iterations,salt:toBase64(salt),iv:toBase64(iv),data:toBase64(new Uint8Array(ciphertext))};
}
export async function decryptText(text,password){
  let data;try{data=JSON.parse(text);}catch{fail('Bản mã phải là JSON được tạo bởi công cụ này.');}
  if(data?.version!==1||data.cipher!=='AES-256-GCM'||data.kdf!=='PBKDF2-SHA-256')fail('Định dạng bản mã không được hỗ trợ.');
  const iterations=integer(data.iterations,'Số vòng PBKDF2',100000,1000000);
  if([data.salt,data.iv,data.data].some(v=>typeof v!=='string'))fail('Bản mã bị thiếu trường.');
  const salt=fromBase64(data.salt),iv=fromBase64(data.iv),ciphertext=fromBase64(data.data);
  if(salt.length!==16||iv.length!==12||ciphertext.length<16||ciphertext.length>2_000_000)fail('Kích thước bản mã, salt hoặc IV không hợp lệ.');
  try{
    const key=await aesKey(password,salt,iterations);
    return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,tagLength:128},key,ciphertext));
  }catch{fail('Không giải mã được: sai mật khẩu hoặc bản mã đã thay đổi.');}
}
export function gcd(a,b){a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;}
export function parseBigInt(value,label='Số nguyên'){
  const s=String(value).trim();if(!/^[+-]?\d{1,300}$/.test(s))fail(`${label} phải là số nguyên, tối đa 300 chữ số.`);return BigInt(s);
}
export function convertBase(value,from,to){
  from=integer(from,'Cơ số nguồn',2,36);to=integer(to,'Cơ số đích',2,36);
  let s=value.trim().toLowerCase(),sign=1n;if(s.startsWith('-')){sign=-1n;s=s.slice(1);}else if(s.startsWith('+'))s=s.slice(1);
  if(!s||s.length>1000)fail('Nhập từ 1 đến 1.000 chữ số, không kèm tiền tố 0x/0b.');
  let n=0n;for(const c of s){const v='0123456789abcdefghijklmnopqrstuvwxyz'.indexOf(c);if(v<0||v>=from)fail(`Ký tự ${c} không hợp lệ trong cơ số ${from}.`);n=n*BigInt(from)+BigInt(v);}
  return (n*sign).toString(to);
}
export function fractions(a,b,c,d,operation){
  a=parseBigInt(a);b=parseBigInt(b);c=parseBigInt(c);d=parseBigInt(d);
  if(b===0n||d===0n)fail('Mẫu số không thể bằng 0.');
  let n,m;
  if(operation==='+'){n=a*d+c*b;m=b*d;}else if(operation==='-'){n=a*d-c*b;m=b*d;}
  else if(operation==='*'){n=a*c;m=b*d;}else{if(c===0n)fail('Không thể chia cho phân số 0.');n=a*d;m=b*c;}
  if(m<0n){n=-n;m=-m;}const g=gcd(n,m);n/=g;m/=g;
  return `${n} / ${m}${m===1n?'\n= '+n:''}`;
}
export function numericList(value){
  const pieces=value.trim().split(/[\s,;]+/).filter(Boolean);if(!pieces.length||pieces.length>20000)fail('Nhập từ 1 đến 20.000 số, ngăn cách bằng dấu phẩy hoặc xuống dòng. Dùng dấu chấm thập phân.');
  return pieces.map(v=>num(v));
}
export function statistics(input){
  const values=numericList(input),a=[...values].sort((a,b)=>a-b),n=a.length;
  let mean=0,m2=0,sum=0;for(let i=0;i<n;i++){sum+=values[i];const delta=values[i]-mean;mean+=delta/(i+1);m2+=delta*(values[i]-mean);}
  const quantile=p=>{const index=(n-1)*p,lo=Math.floor(index),hi=Math.ceil(index);return a[lo]+(a[hi]-a[lo])*(index-lo);};
  const frequencies=new Map();for(const v of a)frequencies.set(v,(frequencies.get(v)||0)+1);
  const maxFrequency=Math.max(...frequencies.values());
  if(!Number.isFinite(sum)||!Number.isFinite(m2))fail('Dữ liệu vượt phạm vi số hữu hạn.');
  return {count:n,sum,mean,median:quantile(.5),min:a[0],max:a[n-1],range:a[n-1]-a[0],q1:quantile(.25),q3:quantile(.75),populationVariance:m2/n,populationStdDev:Math.sqrt(m2/n),sampleVariance:n>1?m2/(n-1):null,sampleStdDev:n>1?Math.sqrt(m2/(n-1)):null,mode:maxFrequency===1?[]:[...frequencies].filter(([,count])=>count===maxFrequency).map(([v])=>v)};
}
export const unitGroups={
  length:{label:'Chiều dài',units:{mm:.001,cm:.01,m:1,km:1000,in:.0254,ft:.3048,yd:.9144,mi:1609.344}},
  area:{label:'Diện tích',units:{'mm²':.000001,'cm²':.0001,'m²':1,ha:10000,'km²':1000000,'ft²':.09290304,acre:4046.8564224}},
  volume:{label:'Thể tích',units:{mL:.001,L:1,'m³':1000,'US gal':3.785411784,'US fl oz':.0295735295625}},
  mass:{label:'Khối lượng',units:{mg:.000001,g:.001,kg:1,t:1000,lb:.45359237,oz:.028349523125}},
  speed:{label:'Tốc độ',units:{'m/s':1,'km/h':1/3.6,mph:.44704,knot:.5144444444444445}},
  data:{label:'Dung lượng',units:{bit:.125,B:1,kB:1000,MB:1000000,GB:1000000000,TB:1000000000000,KiB:1024,MiB:1048576,GiB:1073741824,TiB:1099511627776}},
  time:{label:'Thời lượng',units:{ms:.001,s:1,min:60,h:3600,day:86400,week:604800}},
  temperature:{label:'Nhiệt độ',units:{'°C':1,'°F':1,K:1}}
};
export function convertUnit(value,group,from,to){
  const n=num(value);const units=unitGroups[group]?.units;if(!units||!Object.hasOwn(units,from)||!Object.hasOwn(units,to))fail('Chọn hai đơn vị trong cùng một nhóm.');
  let result;
  if(group==='temperature'){const c=from==='°C'?n:from==='°F'?(n-32)*5/9:n-273.15;result=to==='°C'?c:to==='°F'?c*9/5+32:c+273.15;}
  else result=n*(units[from]/units[to]);
  if(!Number.isFinite(result))fail('Kết quả vượt phạm vi số hữu hạn.');return result;
}
const digits=['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín'];
function readTriplet(n,full){
  const h=Math.floor(n/100),t=Math.floor(n%100/10),u=n%10;let words=[];
  if(h||full)words.push(digits[h],'trăm');
  if(t>1)words.push(digits[t],'mươi');else if(t===1)words.push('mười');else if(u&&(h||full))words.push('lẻ');
  if(u)words.push(u===1&&t>1?'mốt':u===5&&t>0?'lăm':digits[u]);
  return words.join(' ');
}
export function vietnameseNumber(value){
  let n=parseBigInt(value);if(n===0n)return 'không';const negative=n<0n;if(negative)n=-n;if(n>=10n**21n)fail('Công cụ đọc số hỗ trợ trị tuyệt đối nhỏ hơn 10²¹.');
  const groups=[];while(n){groups.push(Number(n%1000n));n/=1000n;}
  const units=['','nghìn','triệu','tỷ','nghìn tỷ','triệu tỷ','tỷ tỷ'],words=[];
  for(let i=groups.length-1;i>=0;i--)if(groups[i])words.push(readTriplet(groups[i],i<groups.length-1&&groups[i]<100),units[i]);
  return (negative?'âm ':'')+words.filter(Boolean).join(' ');
}
export function solveEquation(a,b,c){
  a=num(a);b=num(b);c=num(c);
  if(a===0)return b===0?(c===0?'Vô số nghiệm.':'Vô nghiệm.'):`Phương trình bậc nhất. x = ${-c/b}`;
  const d=b*b-4*a*c;if(!Number.isFinite(d))fail('Hệ số quá lớn.');
  if(d<0){return `Hai nghiệm phức:\nx₁ = ${-b/(2*a)} + ${Math.sqrt(-d)/Math.abs(2*a)}i\nx₂ = ${-b/(2*a)} − ${Math.sqrt(-d)/Math.abs(2*a)}i`;}if(d===0)return `Nghiệm kép x = ${-b/(2*a)}`;
  const q=-.5*(b+(b>=0?1:-1)*Math.sqrt(d)),x1=q/a,x2=c/q;
  return `Δ = ${d}\nx₁ = ${x1}\nx₂ = ${x2}`;
}
export function integerInfo(value){
  const n=integer(value,'Số nguyên',-1_000_000_000_000,1_000_000_000_000);let rest=Math.abs(n);const factors=[];
  if(rest>=2){for(let d=2;d*d<=rest;d=d===2?3:d+2){while(rest%d===0){factors.push(d);rest/=d;}}if(rest>1)factors.push(rest);}
  return {number:n,parity:n%2===0?'chẵn':'lẻ',isPrime:n>1&&factors.length===1,primeFactors:Math.abs(n)>=2?factors:[],factorization:n===0?'Không phân tích được 0 thành tích thừa số nguyên tố.':Math.abs(n)===1?String(n):[...(n<0?[-1]:[]),...factors].join(' × ')};
}
export function expression(input){
  if(input.length>3000)fail('Biểu thức tối đa 3.000 ký tự.');
  const tokens=input.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[+\-*/%^()]|\S/g)||[];let index=0,depth=0;
  const take=()=>tokens[index++],peek=()=>tokens[index];
  function primary(){if(++depth>100)fail('Biểu thức lồng quá sâu.');let x;
    if(peek()==='('){take();x=sum();if(take()!==')')fail('Thiếu dấu đóng ngoặc.');}
    else{x=Number(take());if(!Number.isFinite(x))fail('Chỉ chấp nhận số và + − * / % ^ ( ).');}
    depth--;return x;
  }
  function power(){let a=primary();if(peek()==='^'){take();a=a**unary();}return a;}
  function unary(){if(peek()==='+'){take();return unary();}if(peek()==='-'){take();return -unary();}return power();}
  function product(){let a=unary();while(['*','/','%'].includes(peek())){const op=take(),b=unary();if((op==='/'||op==='%')&&b===0)fail('Không thể chia cho 0.');a=op==='*'?a*b:op==='/'?a/b:a%b;}return a;}
  function sum(){let a=product();while(['+','-'].includes(peek())){const op=take(),b=product();a=op==='+'?a+b:a-b;}return a;}
  const result=sum();if(index!==tokens.length)fail('Biểu thức không hợp lệ hoặc thiếu toán tử.');if(!Number.isFinite(result))fail('Kết quả không phải số hữu hạn.');return result;
}
export function civilDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))fail('Ngày cần ở dạng YYYY-MM-DD.');
  const [year,month,day]=value.split('-').map(Number);const d=new Date(0);d.setUTCHours(0,0,0,0);d.setUTCFullYear(year,month-1,day);
  if(year<1||year>9999||d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)fail('Ngày không tồn tại.');return d;
}
export const isoDate = d => d.toISOString().slice(0,10);
export function addDate(value,days,months){
  const date=civilDate(value),deltaDays=integer(days,'Số ngày',-3000000,3000000),deltaMonths=integer(months,'Số tháng',-100000,100000),originalDay=date.getUTCDate();
  date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+deltaMonths);
  const last=new Date(date);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);date.setUTCDate(Math.min(originalDay,last.getUTCDate()));
  date.setUTCDate(date.getUTCDate()+deltaDays);if(date.getUTCFullYear()<1||date.getUTCFullYear()>9999)fail('Ngày kết quả nằm ngoài năm 0001–9999.');return isoDate(date);
}
export function dateAge(birth,asOf){
  const a=civilDate(birth),b=civilDate(asOf);if(b<a)fail('Ngày tính tuổi phải từ ngày sinh trở đi.');
  let years=b.getUTCFullYear()-a.getUTCFullYear();let anniversary=civilDate(addDate(birth,0,years*12));if(anniversary>b){years--;anniversary=civilDate(addDate(birth,0,years*12));}
  let months=0;for(let m=1;m<12;m++){if(civilDate(addDate(isoDate(anniversary),0,m))<=b)months=m;else break;}
  const last=civilDate(addDate(isoDate(anniversary),0,months));
  return {years,months,days:(b-last)/86400000,totalDays:(b-a)/86400000};
}
export function businessDays(start,end,holidays=''){
  const a=civilDate(start),b=civilDate(end);if(b<a)fail('Ngày kết thúc phải từ ngày bắt đầu trở đi.');if((b-a)/86400000>36600)fail('Khoảng thời gian tối đa 100 năm.');
  const excluded=new Set(lines(holidays).filter(s=>s.trim()).map(s=>isoDate(civilDate(s.trim()))));let work=0,weekend=0,holiday=0;
  for(let d=new Date(a);d<=b;d.setUTCDate(d.getUTCDate()+1)){if([0,6].includes(d.getUTCDay()))weekend++;else if(excluded.has(isoDate(d)))holiday++;else work++;}
  return {calendarDays:(b-a)/86400000+1,workdays:work,weekendDays:weekend,excludedWeekdays:holiday};
}
export function parseInstant(value){
  const s=value.trim();if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(s))fail('Nhập ISO 8601 kèm múi giờ, ví dụ 2026-12-07T09:00:00+07:00.');
  civilDate(s.slice(0,10));const d=new Date(s);if(!Number.isFinite(d.getTime()))fail('Thời điểm không hợp lệ.');return d;
}
export function ipv4Number(value){
  const s=value.trim();if(!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(s))fail('Địa chỉ IPv4 phải có 4 nhóm thập phân.');
  const a=s.split('.').map(Number);if(a.some(v=>v>255))fail('Mỗi nhóm IPv4 phải từ 0 đến 255.');return a.reduce((n,v)=>n*256+v,0);
}
export const ipv4String = n => [Math.floor(n/16777216),Math.floor(n/65536)%256,Math.floor(n/256)%256,n%256].join('.');
export function subnet(value,prefix){
  const ip=ipv4Number(value),bits=integer(prefix,'CIDR',0,32),size=2**(32-bits),network=Math.floor(ip/size)*size,broadcast=network+size-1,mask=4294967296-size;
  const hosts=bits>=31?size:size-2;
  return {address:ipv4String(ip),cidr:`${ipv4String(network)}/${bits}`,netmask:ipv4String(mask),wildcardMask:ipv4String(size-1),network:ipv4String(network),broadcast:bits>=31?'Không dùng broadcast trong /31 hoặc /32':ipv4String(broadcast),totalAddresses:size,usableHosts:hosts,firstHost:ipv4String(bits>=31?network:network+1),lastHost:ipv4String(bits>=31?broadcast:broadcast-1),binary:ip.toString(2).padStart(32,'0').match(/.{8}/g).join('.'),note:bits===31?'Hai địa chỉ cho liên kết điểm-điểm theo RFC 3021.':bits===32?'Một địa chỉ máy chủ.':'Dải máy chủ tính theo subnet IPv4 thông thường.'};
}
export function ipv6(value){
  let s=value.trim().toLowerCase();if(!s||s.includes('%')||s.includes('/'))fail('Nhập riêng địa chỉ IPv6, không kèm zone ID hoặc CIDR.');
  if(s.includes('.')){const pos=s.lastIndexOf(':');if(pos<0)fail('IPv6 không hợp lệ.');const n=ipv4Number(s.slice(pos+1));s=s.slice(0,pos+1)+Math.floor(n/65536).toString(16)+':'+(n%65536).toString(16);}
  if((s.match(/::/g)||[]).length>1)fail('IPv6 chỉ được chứa một dấu ::.');
  let groups;
  if(s.includes('::')){const [left,right]=s.split('::'),a=left?left.split(':'):[],b=right?right.split(':'):[],missing=8-a.length-b.length;if(missing<1)fail('IPv6 có quá nhiều nhóm.');groups=[...a,...Array(missing).fill('0'),...b];}
  else groups=s.split(':');
  if(groups.length!==8||groups.some(g=>!/^[0-9a-f]{1,4}$/.test(g)))fail('IPv6 không hợp lệ.');
  const normalized=groups.map(g=>parseInt(g,16).toString(16));let bestStart=-1,bestLen=1;
  for(let i=0;i<8;i++){if(normalized[i]!=='0')continue;let j=i;while(j<8&&normalized[j]==='0')j++;if(j-i>bestLen){bestStart=i;bestLen=j-i;}i=j-1;}
  const compressed=bestStart<0?normalized.join(':'):normalized.slice(0,bestStart).join(':')+'::'+normalized.slice(bestStart+bestLen).join(':');
  return {expanded:normalized.map(g=>g.padStart(4,'0')).join(':'),compressed,hex:normalized.map(g=>g.padStart(4,'0')).join(''),binary:normalized.map(g=>parseInt(g,16).toString(2).padStart(16,'0')).join(':')};
}
export function mac(value){
  const s=value.trim();if(!/^(?:[\da-f]{2}[:-]){5}[\da-f]{2}$|^(?:[\da-f]{4}\.){2}[\da-f]{4}$|^[\da-f]{12}$/i.test(s))fail('MAC cần 12 ký tự HEX, dạng AA:BB:CC:DD:EE:FF, AA-BB-CC-DD-EE-FF hoặc AABB.CCDD.EEFF.');
  const h=s.replace(/[:.-]/g,'').toUpperCase(),first=parseInt(h.slice(0,2),16);
  return {colon:h.match(/../g).join(':'),hyphen:h.match(/../g).join('-'),cisco:h.match(/.{4}/g).join('.'),isMulticast:Boolean(first&1),isLocallyAdministered:Boolean(first&2)};
}
export function color(value){
  let r,g,b,s=value.trim();let match;
  if((match=s.match(/^#?([a-f\d]{3}|[a-f\d]{6})$/i))){let h=match[1];if(h.length===3)h=[...h].map(v=>v+v).join('');r=parseInt(h.slice(0,2),16);g=parseInt(h.slice(2,4),16);b=parseInt(h.slice(4,6),16);}
  else if((match=s.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i))){[r,g,b]=match.slice(1).map(Number);if([r,g,b].some(v=>v>255))fail('RGB phải từ 0 đến 255.');}
  else if((match=s.match(/^hsl\(\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*,\s*(\d+(?:\.\d*)?)%\s*,\s*(\d+(?:\.\d*)?)%\s*\)$/i))){
    let [h,sat,l]=match.slice(1).map(Number);if(sat>100||l>100)fail('Độ bão hòa và độ sáng phải từ 0 đến 100%.');h=((h%360)+360)%360/360;sat/=100;l/=100;
    const a=sat*Math.min(l,1-l);const f=n=>{const k=(n+h*12)%12;return l-a*Math.max(-1,Math.min(k-3,9-k,1));};[r,g,b]=[f(0),f(8),f(4)].map(v=>Math.round(v*255));
  }else fail('Dùng #RRGGBB, #RGB, rgb(255, 0, 0) hoặc hsl(0, 100%, 50%).');
  const [rr,gg,bb]=[r,g,b].map(v=>v/255),max=Math.max(rr,gg,bb),min=Math.min(rr,gg,bb),d=max-min,l=(max+min)/2;
  let h=0;if(d){if(max===rr)h=((gg-bb)/d)%6;else if(max===gg)h=(bb-rr)/d+2;else h=(rr-gg)/d+4;h=((h*60)%360+360)%360;}
  const saturation=d===0?0:d/(1-Math.abs(2*l-1));
  return {hex:'#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join(''),rgb:`rgb(${r}, ${g}, ${b})`,hsl:`hsl(${+h.toFixed(2)}, ${+(saturation*100).toFixed(2)}%, ${+(l*100).toFixed(2)}%)`,channels:[r,g,b]};
}
export function contrast(foreground,background){
  const luminance=value=>{const [r,g,b]=color(value).channels.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};
  const a=luminance(foreground),b=luminance(background),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  return {ratio:+ratio.toFixed(3),AA_normal:ratio>=4.5,AA_large:ratio>=3,AAA_normal:ratio>=7,AAA_large:ratio>=4.5,note:'Ngưỡng WCAG 2: chữ thường AA 4.5:1; chữ lớn AA 3:1. Không đánh giá toàn bộ khả năng truy cập của trang.'};
}
