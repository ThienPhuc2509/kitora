/* Kitora media workbench. All decoding/transcoding happens in a local WASM worker. */
const definitions = [
 ['video-trim','Cắt video','Lấy đoạn video theo thời điểm bắt đầu và kết thúc.','video'],
 ['video-convert','Chuyển định dạng video','Xuất MP4 hoặc WebM từ video có sẵn trên máy.','video'],
 ['video-compress','Nén video','Điều chỉnh chất lượng và độ phân giải để giảm dung lượng.','video'],
 ['video-resize','Đổi độ phân giải video','Đổi chiều cao video, tự giữ đúng tỷ lệ khung hình.','video'],
 ['video-mute','Tắt tiếng video','Tạo bản video không có âm thanh, giữ nguyên hình ảnh.','video'],
 ['video-audio','Tách âm thanh khỏi video','Lấy tiếng từ video thành MP3, WAV hoặc FLAC.','video'],
 ['video-gif','Video thành GIF','Biến một đoạn video ngắn thành ảnh động GIF.','video'],
 ['video-frames','Lấy ảnh từ video','Chụp một khung hình hoặc trích một loạt ảnh vào ZIP.','video'],
 ['video-rotate','Xoay và lật video','Sửa hướng video 90°, 180° hoặc lật ngang, dọc.','video'],
 ['video-speed','Đổi tốc độ video','Tăng hoặc giảm tốc độ hình và tiếng từ 0,5 đến 2 lần.','video'],
 ['video-reverse','Đảo ngược video','Phát ngược hình và tiếng của một đoạn video ngắn.','video'],
 ['video-crop','Cắt khung hình video','Lấy vùng hình ảnh theo tọa độ và kích thước.','video'],
 ['video-watermark','Gắn logo lên video','Chèn ảnh PNG hoặc JPG ở góc khung hình.','video'],
 ['video-join','Ghép các đoạn video','Nối video cùng kích thước, codec và tốc độ khung hình.','video'],
 ['audio-convert','Chuyển định dạng âm thanh','Xuất MP3, WAV, FLAC hoặc M4A ngay trên thiết bị.','audio'],
 ['audio-trim','Cắt âm thanh','Lấy đoạn nhạc hoặc lời nói theo khoảng thời gian.','audio'],
 ['audio-join','Ghép âm thanh','Nối nhiều đoạn tiếng theo thứ tự bạn chọn.','audio'],
 ['audio-volume','Điều chỉnh âm lượng','Tăng hoặc giảm độ lớn âm thanh bằng hệ số.','audio'],
 ['audio-normalize','Cân bằng độ lớn âm thanh','Chuẩn hóa độ lớn theo mức LUFS bạn chọn.','audio'],
 ['audio-fade','Âm thanh vào và ra nhẹ','Tạo hiệu ứng tăng dần đầu đoạn, giảm dần cuối đoạn.','audio'],
 ['audio-speed','Đổi tốc độ âm thanh','Tăng hoặc giảm tốc độ nghe, giữ cao độ tương đối.','audio'],
 ['audio-channels','Chuyển mono / stereo','Đổi giữa một và hai kênh âm thanh.','audio'],
 ['audio-reverse','Đảo ngược âm thanh','Tạo hiệu ứng phát ngược một đoạn âm thanh.','audio'],
 ['audio-denoise','Giảm nhiễu âm thanh','Giảm tiếng nhiễu nền đều bằng bộ lọc phổ âm.','audio'],
 ['audio-silence','Bỏ khoảng lặng','Loại các đoạn im lặng dựa trên ngưỡng âm lượng.','audio'],
 ['media-info','Xem thông tin video / audio','Xem thời lượng, codec, độ phân giải và thông số luồng.','audio'],
];
export const toolDefinitions = definitions.map(([id,title,description,category])=>({id:'media-'+id,title,description,category,icon:category==='video'?'film':'music',accept:id==='media-info'?['audio','video']:[category],tags:['ffmpeg','mp4','mp3',category==='video'?'phim':'nhạc']}));
const ROOT=new URL('../extra-vendor/media/',import.meta.url);
const ms=(s)=>Math.round(s*1000);
const humanSize=b=>b<1048576?(b/1024).toFixed(0)+' KB':(b/1048576).toFixed(1)+' MB';
const mimeFor=ext=>({mp4:'video/mp4',mov:'video/quicktime',mkv:'video/x-matroska',webm:'video/webm',gif:'image/gif',mp3:'audio/mpeg',wav:'audio/wav',flac:'audio/flac',m4a:'audio/mp4',png:'image/png',zip:'application/zip',json:'application/json'}[ext]||'application/octet-stream');
function finite(value,min,max,name){const n=Number(value);if(!Number.isFinite(n)||n<min||n>max)throw new Error(`${name} phải từ ${min} đến ${max}.`);return n;}
function int(value,min,max,name){const n=finite(value,min,max,name);if(!Number.isInteger(n))throw new Error(`${name} phải là số nguyên.`);return n;}
function even(value,min,max,name){const n=int(value,min,max,name);if(n%2)throw new Error(`${name} phải là số chẵn để xuất H.264.`);return n;}
const videoCodec=['-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-threads','1'];
function audioCodec(ext){return ext==='mp3'?['-c:a','libmp3lame','-b:a','192k']:ext==='m4a'?['-c:a','aac','-b:a','192k']:ext==='flac'?['-c:a','flac']:['-c:a','pcm_s16le'];}
function ranges(c,meta,maxDuration=Infinity){const start=finite(c.start??0,0,86400,'Bắt đầu');const end=finite(c.end||meta.duration,0.01,86400,'Kết thúc');if(end<=start)throw new Error('Thời điểm kết thúc phải sau bắt đầu.');if(meta.duration&&end>meta.duration+.1)throw new Error('Khoảng thời gian vượt thời lượng nguồn.');if(end-start>maxDuration)throw new Error(`Công cụ này nhận đoạn tối đa ${maxDuration} giây.`);return{start,duration:end-start};}
export function assertVideoJoinCompatible(first,next){const a=first.streams.find(s=>s.codec_type==='video'),b=next.streams.find(s=>s.codec_type==='video');if(!a||!b||['codec_name','width','height','avg_frame_rate','pix_fmt','time_base'].some(k=>String(a[k]??'')!==String(b[k]??'')))throw new Error('Các video cần cùng codec, kích thước, tốc độ khung hình và time base. Dùng Chuyển định dạng/Đổi độ phân giải trước.');const x=first.streams.find(s=>s.codec_type==='audio'),y=next.streams.find(s=>s.codec_type==='audio');if(!!x!==!!y)throw new Error('Các đoạn cần cùng có tiếng hoặc cùng không có tiếng.');if(x&&['codec_name','sample_rate','channels','channel_layout','time_base'].some(k=>String(x[k]??'')!==String(y[k]??'')))throw new Error('Âm thanh các video cần cùng codec, tần số lấy mẫu và số kênh. Chuyển các đoạn về cùng định dạng trước.');if(first.streams.map(s=>s.codec_type).join(',')!==next.streams.map(s=>s.codec_type).join(','))throw new Error('Các video cần cùng thứ tự và số lượng luồng hình/tiếng. Chuyển về cùng định dạng trước.');}

/** The arguments are passed directly to WASM FFmpeg, never to a shell. */
export function makeMediaPlan(id,c,meta,inputNames){
 const operation=id.replace(/^media-/,'');const first=inputNames[0];if(!first||!definitions.some(d=>d[0]===operation))throw new Error('Tệp hoặc tác vụ media không hợp lệ.');let ext='mp4',args=['-i',first];
 const hasAudio=meta.streams.some(s=>s.codec_type==='audio');
 if(operation.startsWith('audio-')||operation==='video-audio'){
  if(!hasAudio)throw new Error('Tệp này không có luồng âm thanh.');
  ext=['mp3','wav','flac','m4a'].includes(c.format)?c.format:'mp3';
  let filter='';
  switch(operation){
   case'audio-trim':{const r=ranges(c,meta);args=['-ss',String(r.start),'-i',first,'-t',String(r.duration)];break;}
   case'audio-join':{if(inputNames.length<2)throw new Error('Chọn ít nhất hai đoạn âm thanh.');args=inputNames.flatMap(n=>['-i',n]);const prepare=inputNames.map((_,i)=>`[${i}:a:0]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[a${i}]`).join(';');const concat=inputNames.map((_,i)=>`[a${i}]`).join('')+`concat=n=${inputNames.length}:v=0:a=1[out]`;args.push('-filter_complex',prepare+';'+concat,'-map','[out]');break;}
   case'audio-volume':filter=`volume=${finite(c.volume,.1,5,'Hệ số âm lượng')}`;break;
   case'audio-normalize':filter=`loudnorm=I=${finite(c.lufs,-30,-9,'LUFS')}:TP=-1.5:LRA=11`;break;
   case'audio-fade':{const seconds=finite(c.fade,.1,Math.max(.1,meta.duration/2),'Số giây hiệu ứng');filter=`afade=t=in:st=0:d=${seconds},afade=t=out:st=${Math.max(0,meta.duration-seconds)}:d=${seconds}`;break;}
   case'audio-speed':filter=`atempo=${finite(c.speed,.5,2,'Tốc độ')}`;break;
   case'audio-channels':args.push('-ac',String(int(c.channels,1,2,'Số kênh')));break;
   case'audio-reverse':if(meta.duration>120)throw new Error('Đảo ngược âm thanh tối đa 120 giây mỗi lượt.');filter='areverse';break;
   case'audio-denoise':filter=`afftdn=nf=${finite(c.noise,-80,-20,'Ngưỡng nhiễu')}`;break;
   case'audio-silence':filter=`silenceremove=start_periods=1:start_duration=0.1:start_threshold=${finite(c.threshold,-70,-15,'Ngưỡng im lặng')}dB:stop_periods=-1:stop_duration=0.3:stop_threshold=${c.threshold}dB`;break;
  }
  if(filter)args.push('-af',filter);
  args.push('-vn',...audioCodec(ext));
 }else{
  if(!meta.streams.some(s=>s.codec_type==='video'))throw new Error('Tệp này không có luồng video.');
  switch(operation){
   case'video-trim':{const r=ranges(c,meta);args=['-ss',String(r.start),'-i',first,'-t',String(r.duration),...videoCodec,'-c:a','aac'];break;}
   case'video-convert':ext=c.format==='webm'?'webm':'mp4';args.push(...(ext==='webm'?['-c:v','libvpx-vp9','-b:v','0','-crf','34','-cpu-used','5','-row-mt','0','-threads','1','-c:a','libopus']:[...videoCodec,'-c:a','aac']));break;
   case'video-compress':args.push('-vf',`scale=-2:'2*floor(min(${even(c.height,144,2160,'Chiều cao')},ih)/2)'`,...videoCodec,'-crf',String(int(c.crf,18,40,'Chỉ số nén')),'-c:a','aac','-b:a','96k');break;
   case'video-resize':args.push('-vf',`scale=-2:${even(c.height,144,2160,'Chiều cao')}`,...videoCodec,'-c:a','aac');break;
   case'video-mute':{const sourceExt=String(c.originalExt||'').toLowerCase(),codec=meta.streams.find(s=>s.codec_type==='video').codec_name;args.push('-map','0:v:0','-c:v','copy','-an');ext=['vp8','vp9'].includes(codec)?'webm':sourceExt==='mov'||codec==='prores'?'mov':['h264','hevc','av1','mpeg4','mpeg2video'].includes(codec)?'mp4':'mkv';break;}
   case'video-gif':{const r=ranges(c,meta,30);const width=int(c.width,100,960,'Chiều rộng'),fps=int(c.fps,2,20,'Số khung/giây');args=['-ss',String(r.start),'-i',first,'-t',String(r.duration),'-vf',`fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,'-an','-loop','0'];ext='gif';break;}
   case'video-frames':{const start=finite(c.start,0,Math.max(0,meta.duration-.01),'Thời điểm');const count=int(c.count,1,30,'Số ảnh');const interval=finite(c.interval,.1,60,'Khoảng cách');if(start+(count-1)*interval>=meta.duration)throw new Error('Loạt ảnh vượt thời lượng video.');const selection=count>1?`select='isnan(prev_selected_t)+gte(t-prev_selected_t,${interval})',`:'';args=['-ss',String(start),'-i',first,'-vf',selection+`scale='min(1600,iw)':-2`,'-vsync','vfr','-frames:v',String(count)];return{args,output:'frame-%03d.png',ext:count>1?'zip':'png',frames:true,count};}
   case'video-rotate':{const filters={right:'transpose=1',left:'transpose=2',half:'hflip,vflip',horizontal:'hflip',vertical:'vflip'};if(!filters[c.rotation])throw new Error('Chọn hướng xoay.');args.push('-vf',filters[c.rotation],...videoCodec,'-c:a','aac');break;}
   case'video-speed':{const factor=finite(c.speed,.5,2,'Tốc độ');args.push('-vf',`setpts=PTS/${factor}`);if(hasAudio)args.push('-af',`atempo=${factor}`);args.push(...videoCodec,'-c:a','aac');break;}
   case'video-reverse':if(meta.duration>30)throw new Error('Đảo ngược video tối đa 30 giây. Cắt đoạn ngắn trước.');args.push('-vf','reverse');if(hasAudio)args.push('-af','areverse');args.push(...videoCodec,'-c:a','aac');break;
   case'video-crop':{const video=meta.streams.find(s=>s.codec_type==='video');const x=int(c.x,0,video.width-2,'Tọa độ X'),y=int(c.y,0,video.height-2,'Tọa độ Y'),w=int(c.width,2,video.width-x,'Chiều rộng'),h=int(c.height,2,video.height-y,'Chiều cao');if(w%2||h%2)throw new Error('Chiều rộng và cao cần là số chẵn để xuất MP4.');args.push('-vf',`crop=${w}:${h}:${x}:${y}`,...videoCodec,'-c:a','aac');break;}
   case'video-watermark':{if(inputNames.length!==2)throw new Error('Chọn video và thêm ảnh logo.');const positions={tl:'20:20',tr:'W-w-20:20',bl:'20:H-h-20',br:'W-w-20:H-h-20'};args=['-i',first,'-i',inputNames[1],'-filter_complex',`[1:v]scale=${int(c.logoWidth,24,600,'Chiều rộng logo')}:-1[logo];[0:v][logo]overlay=${positions[c.position]||positions.br}:format=auto`,...videoCodec,'-c:a','aac'];break;}
   case'video-join':if(inputNames.length<2)throw new Error('Chọn ít nhất hai video.');args=['-f','concat','-safe','1','-i','concat.txt',...videoCodec,'-c:a','aac'];break;
   default:throw new Error('Tác vụ media không hợp lệ.');
  }
 }
 if(ext==='mp4'&&args.includes('libx264')){const padding='pad=ceil(iw/2)*2:ceil(ih/2)*2',vf=args.indexOf('-vf'),complex=args.indexOf('-filter_complex');if(vf>=0)args[vf+1]+=','+padding;else if(complex>=0)args[complex+1]+=','+padding;else args.push('-vf',padding);}
 if(ext==='mp4'||ext==='m4a'||ext==='mov')args.push('-movflags','+faststart');
 return{args,ext,output:'result.'+ext};
}


/** Core 0.12.10 leaves ffprobe's exit status at -1 on normal completion.
 * A fresh, valid JSON result with media streams is therefore the success gate. */
export async function probeMediaFile(ff,name,index=0){
 const path='probe-'+index+'.json';let code,json,parseError='';
 try{await ff.deleteFile(path);}catch{}
 try{code=await ff.ffprobe(['-v','error','-show_format','-show_streams','-of','json','-o',path,name],20000);try{json=JSON.parse(await ff.readFile(path,'utf8'));}catch(error){parseError=error.message||'Không có kết quả JSON.';}}
 finally{try{await ff.deleteFile(path);}catch{}}
 const valid=json&&!json.error&&Array.isArray(json.streams)&&json.streams.some(s=>s.codec_type==='audio'||s.codec_type==='video');
 if(![0,-1].includes(code)||!valid){const error=new Error('Không đọc được thông số media. Tệp có thể bị hỏng hoặc codec chưa được hỗ trợ.');error.diagnostics=`ffprobe exit: ${code}. ${parseError||(!valid?'Không có luồng hình/tiếng hợp lệ.':'')}`;throw error;}
 const durations=[json.format?.duration,...json.streams.map(s=>s.duration)].map(Number).filter(n=>Number.isFinite(n)&&n>=0);return{...json,streams:json.streams,duration:durations.length?Math.max(...durations):0};
}

function fieldsFor(op){
 const field=(id,label,value,min,max,step='1')=>`<label class="pk-field"><span>${label}</span><input name="${id}" type="number" value="${value}" min="${min}" max="${max}" step="${step}"></label>`;
 const select=(id,label,values)=>`<label class="pk-field"><span>${label}</span><select name="${id}">${values.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>`;
 let html='';
 if(['video-trim','audio-trim','video-gif'].includes(op))html+=field('start','Bắt đầu (giây)',0,0,86400,'.1')+field('end','Kết thúc (giây)',op==='video-gif'?5:10,.1,86400,'.1');
 if(op==='video-convert')html+=select('format','Định dạng xuất',[['mp4','MP4 · H.264'],['webm','WebM · VP9']]);
 if(op.startsWith('audio-')||op==='video-audio')html+=select('format','Định dạng xuất',[['mp3','MP3'],['wav','WAV'],['flac','FLAC'],['m4a','M4A · AAC']]);
 if(['video-resize','video-compress'].includes(op))html+=field('height','Chiều cao (px)',720,144,2160,2);
 if(op==='video-compress')html+=field('crf','Mức nén (cao hơn = nhẹ hơn)',28,18,40);
 if(op==='video-gif')html+=field('width','Chiều rộng GIF (px)',480,100,960)+field('fps','Khung hình / giây',10,2,20);
 if(op==='video-frames')html+=field('start','Bắt đầu (giây)',0,0,86400,'.1')+field('count','Số ảnh',1,1,30)+field('interval','Mỗi ảnh cách nhau (giây)',1,.1,60,'.1');
 if(op==='video-rotate')html+=select('rotation','Hướng xoay / lật',[['right','Xoay phải 90°'],['left','Xoay trái 90°'],['half','Xoay 180°'],['horizontal','Lật ngang'],['vertical','Lật dọc']]);
 if(['video-speed','audio-speed'].includes(op))html+=field('speed','Hệ số tốc độ',1.5,.5,2,'.1');
 if(op==='video-crop')html+=field('x','Tọa độ X',0,0,8000)+field('y','Tọa độ Y',0,0,8000)+field('width','Chiều rộng (px chẵn)',320,2,8000,2)+field('height','Chiều cao (px chẵn)',240,2,8000,2);
 if(op==='video-watermark')html+=field('logoWidth','Chiều rộng logo (px)',120,24,600)+select('position','Vị trí',[['br','Dưới bên phải'],['bl','Dưới bên trái'],['tr','Trên bên phải'],['tl','Trên bên trái']]);
 if(op==='audio-volume')html+=field('volume','Hệ số âm lượng',1.5,.1,5,'.1');
 if(op==='audio-normalize')html+=field('lufs','Độ lớn đích (LUFS)',-16,-30,-9);
 if(op==='audio-fade')html+=field('fade','Số giây vào / ra',1,.1,60,'.1');
 if(op==='audio-channels')html+=select('channels','Số kênh',[['1','Mono (1 kênh)'],['2','Stereo (2 kênh)']]);
 if(op==='audio-denoise')html+=field('noise','Ngưỡng nhiễu (dB)',-30,-80,-20);
 if(op==='audio-silence')html+=field('threshold','Ngưỡng im lặng (dB)',-45,-70,-15);
 return html;
}

export async function mountTool(id,host,context,initialFiles=[]){
 const def=toolDefinitions.find(t=>t.id===id);if(!def)throw new Error('Không tìm thấy công cụ media.');const op=id.replace(/^media-/,'');const joining=op.endsWith('-join');
 let files=initialFiles.filter(f=>!/^image\//.test(f.type));let logo=null,ff=null,wasmURL=null,closed=false,busy=false,aborted=false,previewURL=null,resultURL=null,requestController=null;let lastLog=[];
 host.innerHTML=`<div class="pk-form media-form"><p class="pk-note">${context.escape(def.description)} Chạy trên thiết bị bằng FFmpeg. Tối đa 80 MB/tệp, tổng 140 MB; nên dùng đoạn ngắn trên điện thoại.</p><label class="pk-field"><span>${joining?'Chọn các tệp theo thứ tự cần ghép':'Chọn video hoặc âm thanh'}</span><input class="media-files" type="file" accept="${def.category==='video'?'video/*':'audio/*,video/*'}" ${joining?'multiple':''}></label><div class="media-list"></div>${op==='video-watermark'?'<label class="pk-field"><span>Ảnh logo PNG / JPG</span><input class="media-logo" type="file" accept="image/png,image/jpeg"></label>':''}<div class="pk-row media-options">${fieldsFor(op)}</div><div class="pk-actions"><button class="button primary media-run">${op==='media-info'?'Đọc thông tin':'Xử lý tệp'}</button><button class="button secondary media-cancel" hidden>Dừng xử lý</button></div><div class="media-progress" hidden><div class="progress-track"><div></div></div><p class="pk-note media-status" role="status"></p></div><pre class="pk-result media-details" hidden></pre><div class="pk-preview media-preview" hidden></div><div class="pk-actions media-result" hidden><button class="button primary media-save">Tải kết quả</button><span class="pk-note media-size"></span></div><p class="pk-note">Bộ media nén khoảng 10 MB, tải một lần khi dùng. Xử lý video có thể chậm hơn thời lượng phát. Nén không đảm bảo luôn nhỏ hơn nguồn; kiểm tra kích thước kết quả trước khi dùng.</p></div>`;
 const q=s=>host.querySelector(s);const run=q('.media-run'),cancel=q('.media-cancel'),status=q('.media-status');let resultBlob,resultName;
 function renderFiles(){q('.media-list').innerHTML=files.map((f,i)=>`<div class="pk-file-row"><span><strong>${context.escape(f.name)}</strong><small>${humanSize(f.size)}</small></span>${joining?`<button class="button secondary" data-up="${i}" ${i===0||busy?'disabled':''}>Lên</button>`:''}<button class="button secondary" data-remove="${i}" ${busy?'disabled':''}>Bỏ</button></div>`).join('');run.disabled=!files.length||busy;}
 function setStatus(message,fraction=null){if(closed)return;q('.media-progress').hidden=false;status.textContent=message;if(fraction!==null)q('.progress-track>div').style.width=Math.min(100,Math.max(0,fraction*100))+'%';}
 function validateFiles(candidate){if(!candidate.length)throw new Error('Chọn tệp trước.');if(candidate.length>8)throw new Error('Mỗi lượt tối đa 8 tệp.');if(candidate.some(f=>!f.size||f.size>80*1048576))throw new Error('Mỗi tệp cần có nội dung và tối đa 80 MB.');if(candidate.reduce((n,f)=>n+f.size,0)>140*1048576)throw new Error('Tổng dung lượng tối đa 140 MB.');}
 function clearResult(){q('.media-preview').querySelectorAll('video,audio').forEach(e=>e.pause());q('.media-preview').replaceChildren();q('.media-preview').hidden=true;q('.media-result').hidden=true;q('.media-details').hidden=true;resultBlob=null;if(resultURL){URL.revokeObjectURL(resultURL);resultURL=null;}}
 q('.media-files').onchange=e=>{try{const next=[...e.target.files];validateFiles(next);files=joining?next:next.slice(0,1);clearResult();renderFiles();}catch(e){context.notify(e.message,true);}};
 q('.media-list').onclick=e=>{const up=e.target.closest('[data-up]'),remove=e.target.closest('[data-remove]');if(busy)return;if(up){const i=Number(up.dataset.up);[files[i-1],files[i]]=[files[i],files[i-1]];}if(remove)files.splice(Number(remove.dataset.remove),1);clearResult();renderFiles();};
 if(q('.media-logo'))q('.media-logo').onchange=e=>{logo=e.target.files[0]||null;clearResult();};
 host.querySelectorAll('[name]').forEach(e=>e.addEventListener('input',()=>{e.dataset.edited='true';if(!busy)clearResult();}));
 function stop(){aborted=true;requestController?.abort();ff?.terminate();ff=null;setStatus('Đã dừng. Tệp gốc không thay đổi.');cancel.hidden=true;renderFiles();}
 cancel.onclick=stop;
 async function loadEngine(){
  if(ff?.loaded)return;setStatus('Đang tải bộ xử lý media...',.02);requestController=new AbortController();
  await context.loadScript(new URL('ffmpeg.js',ROOT).href,'FFmpegWASM');if(closed||aborted)throw new Error('Đã dừng.');
  const response=await fetch(new URL('ffmpeg-core.wasm.gz',ROOT),{signal:requestController.signal});if(!response.ok)throw new Error('Chưa tải được bộ media. Kết nối mạng hoặc tải đầy đủ gói offline.');
  const compressed=new Uint8Array(await response.arrayBuffer());let data;
  if(compressed[0]===0x1f&&compressed[1]===0x8b){if(typeof DecompressionStream==='undefined')throw new Error('Trình duyệt cần hỗ trợ giải nén gzip. Hãy cập nhật Chrome, Edge, Firefox hoặc Safari.');data=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}else data=compressed.buffer;
  if(closed||aborted)throw new Error('Đã dừng.');wasmURL=URL.createObjectURL(new Blob([data],{type:'application/wasm'}));
  ff=new globalThis.FFmpegWASM.FFmpeg();ff.on('log',({message})=>{lastLog.push(message);if(lastLog.length>25)lastLog.shift();});ff.on('progress',({progress})=>setStatus('Đang xử lý trên thiết bị... '+Math.round(Math.min(1,Math.max(0,progress))*100)+'%',.1+.85*Math.min(1,Math.max(0,progress))));
  const loading=ff.load({coreURL:new URL('ffmpeg-core.js',ROOT).href,wasmURL});let timer;try{await Promise.race([loading,new Promise((_,reject)=>{timer=setTimeout(()=>{ff?.terminate();reject(new Error('Khởi động media quá lâu. Thử tải lại hoặc dùng máy tính.'));},45000);})]);}finally{clearTimeout(timer);if(wasmURL){URL.revokeObjectURL(wasmURL);wasmURL=null;}}
 }
 async function probe(name,index){lastLog=[];try{return await probeMediaFile(ff,name,index);}catch(error){error.diagnostics=[error.diagnostics,...lastLog].filter(Boolean).join('\n');throw error;}}
 run.onclick=async()=>{
  if(busy)return;let written=[];try{
   validateFiles(files);if(!joining&&files.length>1)files=files.slice(0,1);if(op==='video-watermark'&&(!logo||logo.size>10*1048576))throw new Error('Chọn ảnh logo PNG/JPG tối đa 10 MB.');
   busy=true;aborted=false;run.disabled=true;cancel.hidden=false;host.querySelectorAll('input,select').forEach(e=>e.disabled=true);clearResult();lastLog=[];renderFiles();await loadEngine();if(closed||aborted)return;
   const names=[];const selected=op==='video-watermark'?[...files,logo]:files;
   for(let i=0;i<selected.length;i++){const file=selected[i];const ext=(file.name.split('.').pop()||'bin').replace(/[^a-z0-9]/gi,'').slice(0,8)||'bin';const name='input'+i+'.'+ext;await ff.writeFile(name,new Uint8Array(await file.arrayBuffer()));written.push(name);names.push(name);}
   setStatus('Đang đọc thông tin tệp...',.08);const meta=await probe(names[0],0);const endField=q('[name=end]');if(endField&&!endField.dataset.edited&&meta.duration>0)endField.value=String(Math.min(Number(endField.value),meta.duration));const fadeField=q('[name=fade]');if(fadeField&&!fadeField.dataset.edited&&meta.duration>=.2)fadeField.value=String(Math.min(Number(fadeField.value),meta.duration/2));if(op==='video-crop'){const video=meta.streams.find(s=>s.codec_type==='video');for(const axis of ['width','height']){const field=q(`[name=${axis}]`);if(video&&field&&!field.dataset.edited)field.value=String(2*Math.floor(Math.min(Number(field.value),video[axis])/2));}}const config=Object.fromEntries([...host.querySelectorAll('[name]')].map(e=>[e.name,e.value]));config.originalExt=names[0].split('.').pop();
   if(op==='media-info'){
    const view={file:files[0].name,size:files[0].size,durationSeconds:meta.duration,format:meta.format?.format_name,streams:meta.streams.map(s=>({type:s.codec_type,codec:s.codec_name,width:s.width,height:s.height,frameRate:s.avg_frame_rate,sampleRate:s.sample_rate,channels:s.channels,bitRate:s.bit_rate,tags:s.tags}))};
    q('.media-details').textContent=JSON.stringify(view,null,2);q('.media-details').hidden=false;resultBlob=new Blob([JSON.stringify(view,null,2)],{type:'application/json'});resultName='Kitora-thong-tin-media.json';
   }else{
    if(meta.duration>900)throw new Error('Bản trình duyệt giới hạn media 15 phút/lượt. Hãy chia đoạn trước.');
    if(joining){let duration=meta.duration;for(let i=1;i<names.length;i++){const check=await probe(names[i],i);duration+=check.duration;if(duration>900)throw new Error('Tổng thời lượng ghép tối đa 15 phút mỗi lượt.');if(op==='video-join')assertVideoJoinCompatible(meta,check);else if(!check.streams.some(s=>s.codec_type==='audio'))throw new Error(`Tệp thứ ${i+1} không có luồng âm thanh.`);}}
    if(op==='video-join'){
     await ff.writeFile('concat.txt',new TextEncoder().encode(names.map(n=>`file '${n}'`).join('\n')));written.push('concat.txt');
    }
    const plan=makeMediaPlan(id,config,meta,names);if(!plan.frames)written.push(plan.output);setStatus('Đang xử lý trên thiết bị...',.1);const code=await ff.exec(['-hide_banner','-y',...plan.args,plan.output],180000);
    if(code!==0){const error=new Error(code===1?'Không xử lý được tệp hoặc tác vụ quá 3 phút. Thử đoạn ngắn hơn và kiểm tra thông số.':'Bộ media chưa xuất được kết quả. Hãy kiểm tra tệp và thông số.');error.diagnostics=['ffmpeg exit: '+code,...lastLog].join('\n');throw error;}
    if(plan.frames){
     const outputs=(await ff.listDir('/')).filter(f=>/^frame-\d+\.png$/.test(f.name)).sort((a,b)=>a.name.localeCompare(b.name));if(!outputs.length)throw new Error('Không lấy được khung hình tại thời điểm đã chọn.');
     if(outputs.length===1)resultBlob=new Blob([await ff.readFile(outputs[0].name)],{type:'image/png'});else{await context.loadScript(new URL('jszip.min.js',ROOT).href,'JSZip');const zip=new globalThis.JSZip();for(const entry of outputs)zip.file(entry.name,await ff.readFile(entry.name));resultBlob=await zip.generateAsync({type:'blob'});}for(const entry of outputs)written.push(entry.name);resultName='Kitora-khung-hinh.'+(outputs.length===1?'png':'zip');
    }else{const data=await ff.readFile(plan.output);written.push(plan.output);resultBlob=new Blob([data],{type:mimeFor(plan.ext)});resultName=files[0].name.replace(/\.[^.]+$/,'')+'-Kitora.'+plan.ext;}
   }
   if(closed||aborted)return;q('.media-result').hidden=false;q('.media-size').textContent=humanSize(resultBlob.size);q('.media-save').onclick=()=>context.download(resultBlob,resultName);setStatus('Hoàn tất. Kiểm tra kết quả rồi tải về.',1);
   if(resultURL)URL.revokeObjectURL(resultURL);resultURL=URL.createObjectURL(resultBlob);const preview=q('.media-preview');preview.replaceChildren();
   if(/^(video|audio|image)\//.test(resultBlob.type)){const element=document.createElement(resultBlob.type.startsWith('video')?'video':resultBlob.type.startsWith('audio')?'audio':'img');element.src=resultURL;if(element instanceof HTMLMediaElement)element.controls=true;else element.alt='Kết quả xử lý media';preview.append(element);preview.hidden=false;}
   context.notify('Đã xử lý xong trên thiết bị.');
  }catch(error){if(!closed&&!aborted){setStatus(error.message||String(error));if(error.diagnostics){q('.media-details').textContent='Thông tin kiểm tra bộ xử lý:\n'+error.diagnostics;q('.media-details').hidden=false;}context.notify(error.message||String(error),true);}}
  finally{if(ff?.loaded){if(op==='video-frames')try{for(const item of await ff.listDir('/'))if(/^frame-\d+\.png$/.test(item.name))written.push(item.name);}catch{}for(const name of new Set(written)){try{await ff.deleteFile(name);}catch{}}}if(!closed){busy=false;cancel.hidden=true;host.querySelectorAll('input,select').forEach(e=>e.disabled=false);renderFiles();}}
 };
 renderFiles();return()=>{closed=true;aborted=true;requestController?.abort();ff?.terminate();if(wasmURL)URL.revokeObjectURL(wasmURL);if(previewURL)URL.revokeObjectURL(previewURL);if(resultURL)URL.revokeObjectURL(resultURL);};
}
