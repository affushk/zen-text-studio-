"use strict";
const $=id=>document.getElementById(id), nodes=(s)=>[...document.querySelectorAll(s)];
const logo=(path)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const icons={upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',crop:'<path d="M6 3v15h15M3 6h15v15"/>',rotate:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6"/>',scan:'<path d="M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4m4-4h8"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',download:'<path d="M12 4v12m-5-5 5 5 5-5M4 17v3h16v-3"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',moon:'<path d="M20 15A8.5 8.5 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>'};
function decorate(id,k){const e=$(id);e.insertAdjacentHTML("afterbegin",logo(icons[k]))}
Object.entries({choose:"upload",uploadIcon:"upload",copy:"copy",download:"download",lockIcon:"lock"}).forEach(([a,b])=>decorate(a,b));
let theme="light";try{theme=localStorage.getItem("zen-ocr-theme")||"light"}catch{}
function renderTheme(){document.documentElement.dataset.theme=theme;$("theme").innerHTML=logo(icons[theme==="dark"?"sun":"moon"]);$("theme").setAttribute("aria-label",theme==="dark"?"Switch to light mode":"Switch to dark mode")}
renderTheme();$("theme").onclick=()=>{theme=theme==="dark"?"light":"dark";try{localStorage.setItem("zen-ocr-theme",theme)}catch{}renderTheme()};
let image=null,angle=0,region=null,draft=null,origin=null,active=null,request=0,lib=null,previousJoin=null;
const minmax=(v,l,h)=>Math.min(Math.max(v,l),h);
const status=(message,err=false)=>{$("status").textContent=message;$("status").classList.toggle("error",err)};
function resetResult(){forgetReview();for(const id of ["editorPanel","copydock"])$(id).hidden=true;document.body.classList.remove("has-result");$("output").value="";updateKept();previousJoin=null;$("undo").hidden=true}
function reflow(){const c=$("preview"),stage=$("stage");if(!c.width||!c.height)return;
 const v=window.innerHeight||800, maxH=Math.max(240,Math.min(v*.53,530));stage.style.maxWidth=(maxH*c.width/c.height)+"px";
}
window.addEventListener("resize",()=>{if(image)reflow()});
function paint(){
 if(!image)return;
 const c=$("preview"), canvas=$("viewport"), sideways=angle%180!==0, iw=image.naturalWidth,ih=image.naturalHeight,s=Math.min(1,2048/Math.max(iw,ih));
 c.width=Math.max(1,Math.round((sideways?ih:iw)*s));c.height=Math.max(1,Math.round((sideways?iw:ih)*s));
 const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.translate(c.width/2,c.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(image,-iw*s/2,-ih*s/2,iw*s,ih*s);reflow();canvas.scrollTop=0;canvas.scrollLeft=0;drawSelection();
}
function outputCanvas(){const iw=image.naturalWidth,ih=image.naturalHeight,side=angle%180!==0, w=side?ih:iw,h=side?iw:ih;
 const {x,y,w:rw,h:rh}=region??{x:0,y:0,w:1,h:1};const s=Math.min(2,Math.max(1,880/(w*rw)),2500/Math.max(w*rw,h*rh));
 const c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*rw*s));c.height=Math.max(1,Math.round(h*rh*s));const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.scale(s,s);ctx.translate(w*(.5-x),h*(.5-y));ctx.rotate(angle*Math.PI/180);ctx.drawImage(image,-iw/2,-ih/2);return c;
}
function directLineText(data,rows,height){
 if(rows.length<2)return {text:data.text,rows};
 const ranked=rows.map(l=>{
  const y=l.bbox?(l.bbox.y0+l.bbox.y1)/2/height:0,letters=(String(l.text??"").match(/[\p{L}\p{N}]/gu)||[]).length;
  return {l,letters,d:Math.abs(y-.56)};
 }).filter(e=>e.letters);
 if(!ranked.length)return {text:data.text,rows};
 ranked.sort((a,b)=>(a.d-Math.min(.22,a.letters*.014))-(b.d-Math.min(.22,b.letters*.014)));
 const best=ranked[0].l;return {text:best.text,rows:[best]};
}
function resultView(which){$("textView").hidden=which==="image";$("imageView").hidden=which!=="image";for(const [id,on] of [["textTab",which==="text"],["imageTab",which==="image"]]){$(id).classList.toggle("is-active",on);$(id).setAttribute("aria-pressed",on)}}
$("textTab").onclick=()=>resultView("text");$("imageTab").onclick=()=>resultView("image");
const updateProgress=(n)=>{const p=$("progress"),v=Math.max(Number(p.value)||0,n);p.value=v;$("percent").textContent=Math.round(v*100)+"%"};
function controls(){const busy=active!==null;
 for(const id of ["replace","language","newImage","whole","clearSelection"])$(id).disabled=busy;
 $("working").hidden=!busy;$("source").dataset.run=busy?"busy":"idle";
 $("workspace").classList.toggle("selection-busy",busy);
}
async function loadImage(file){
 if(!file||active)return;
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>20*1024*1024){status("PNG, JPG ya WebP image select kijiye (20 MB tak).",true);return}
 const id=++request,url=URL.createObjectURL(file);
 try{const next=new Image();next.src=url;await next.decode();if(id!==request)return;
 if(next.naturalWidth*next.naturalHeight>48000000)throw Error("Image too large — crop or resize before opening.");
 image=next;angle=0;region=null;draft=null;motion=null;kept=[];updateKept();resetPhotoZoom();$("clearSelection").hidden=true;$("retry").hidden=true;$("result").hidden=false;$("workspace").classList.add("has-image");$("stage").classList.add("cropping");$("drop").hidden=true;$("picture").hidden=false;$("replace").hidden=false;$("filename").textContent=file.name;resetResult();paint();status("");$("guideText").textContent="Line par seedha drag kijiye, ya text ke around box banaiye.";$("language").onchange();controls();
 }catch(e){if(id===request)status(e.message.includes("large")?e.message:"Image open nahi hui. Doosri file try kijiye.",true)}finally{URL.revokeObjectURL(url)}
}
$("file").onchange=e=>{loadImage(e.target.files[0]);e.target.value=""};
for(const id of ["choose","replace","newImage"])$(id).onclick=()=>$("file").click();
const drop=$("drop");drop.ondragover=e=>{e.preventDefault();drop.classList.add("drag")};drop.ondragleave=()=>drop.classList.remove("drag");drop.ondrop=e=>{e.preventDefault();drop.classList.remove("drag");loadImage(e.dataTransfer.files[0])};
$("sample").onclick=()=>{const c=document.createElement("canvas");c.width=840;c.height=490;const p=c.getContext("2d");p.fillStyle="#f7f1da";p.fillRect(0,0,840,490);p.strokeStyle="#527a66";p.lineWidth=5;p.strokeRect(30,30,780,430);p.fillStyle="#244237";p.textAlign="center";p.font="700 24px sans-serif";p.fillText("ALTAF TEXTILE DESIGNER   •   SAMPLE",420,100);p.font="700 54px Georgia";p.fillText("Make room",420,225);p.fillText("for good ideas.",420,300);p.fillRect(369,352,102,3);p.font="24px sans-serif";p.fillText("Save what inspires you.",420,408);c.toBlob(b=>loadImage(new File([b],"Altaf sample.png",{type:"image/png"})))};
function drawSelection(){const d=draft??region,e=$("selection");e.hidden=!d;if(!d)return;for(const [key,v] of Object.entries({left:d.x,top:d.y,width:d.w,height:d.h}))e.style[key]=(100*v)+"%";e.style.boxShadow=draft?"":"none"}
function applyAndRead(next){region=next;draft=next?{...next}:null;drawSelection();$("clearSelection").hidden=!next;
 $("guideText").textContent=next?"Box pakadkar move karein ya naya area draw karein.":"Reading the whole image.";
 resetResult();$("retry").hidden=true;status(next?"✓ Area selected":"✓ Image selected");startReading();}
$("clearSelection").onclick=()=>{draft=null;region=null;drawSelection();$("clearSelection").hidden=true;resetResult();$("retry").hidden=true;status("");$("guideText").textContent="Line par seedha drag kijiye, ya text ke around box banaiye."};
$("whole").onclick=()=>{if(image&&!active)applyAndRead(null)};
$("retry").onclick=()=>{if(image&&!active){$("retry").hidden=true;startReading()}};
const stage=$("stage");let motion=null,frame=0,photoZoom=1,panX=0,panY=0,pinch=null,ignoreTouch=false;const fingers=new Map();
function resetPhotoZoom(){photoZoom=1;panX=0;panY=0;pinch=null;fingers.clear();ignoreTouch=false;drawZoom()}
function drawZoom(){
 const view=$("viewport"),x=Math.max(0,(stage.offsetWidth*photoZoom-view.clientWidth)/2),y=Math.max(0,(stage.offsetHeight*photoZoom-view.clientHeight)/2);
 panX=minmax(panX,-x,x);panY=minmax(panY,-y,y);stage.style.setProperty("--invzoom",String(1/photoZoom));stage.style.transform="translate("+panX+"px,"+panY+"px) scale("+photoZoom+")";
 $("resetZoom").hidden=photoZoom<1.01;
}
$("resetZoom").onclick=resetPhotoZoom;
function fingerPair(){const [a,b]=[...fingers.values()];return a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:null}
function pinchStart(){
 const p=fingerPair();if(!p||p.d<5)return;
 const r=stage.getBoundingClientRect();pinch={...p,scale:photoZoom,tx:panX,ty:panY,cx:r.left+r.width/2-panX,cy:r.top+r.height/2-panY};ignoreTouch=true;motion=null;draft=region?{...region}:null;drawSelection();
}
function pinchMove(){const p=fingerPair(),a=pinch;if(!p||!a)return;photoZoom=minmax(a.scale*p.d/a.d,1,3.5);const k=photoZoom/a.scale;
 panX=p.x-a.cx-(a.x-a.cx-a.tx)*k;panY=p.y-a.cy-(a.y-a.cy-a.ty)*k;drawZoom();
}

function point(e){const s=motion?.bounds??stage.getBoundingClientRect();return {x:minmax((e.clientX-s.left)/s.width,0,1),y:minmax((e.clientY-s.top)/s.height,0,1)}}
function fromMotion(e){
 if(!motion||motion.id!==e.pointerId)return;
 const p=point(e),m=motion,b=m.initial,dx=p.x-m.point.x,dy=p.y-m.point.y;
 if(Math.abs(dx)<.006&&Math.abs(dy)<.006&&!m.changed)return;
 if(m.type==="move")draft={...b,x:minmax(b.x+dx,0,1-b.w),y:minmax(b.y+dy,0,1-b.h)};
 else if(m.type==="draw"){
  const w=Math.abs(dx),h=Math.abs(dy),screenX=w*m.bounds.width,screenY=h*m.bounds.height;
  if(screenX<9)return;
  if(screenY<=Math.max(8,screenX*.14)){
   const left=Math.max(0,Math.min(p.x,m.point.x)-5/m.bounds.width),right=Math.min(1,Math.max(p.x,m.point.x)+5/m.bounds.width);
   const y=(p.y+m.point.y)/2,band=Math.min(.38,60/m.bounds.height),top=minmax(y-band*.56,0,1-band);
   draft={x:left,y:top,w:right-left,h:band,singleLine:true};
  }else if(screenY>=8){draft={x:Math.min(p.x,m.point.x),y:Math.min(p.y,m.point.y),w,h}}
  else return;
  m.changed=true;
 }else{
  const east=m.type.includes("e"),south=m.type.includes("s"),left=east?b.x:minmax(b.x+dx,0,b.x+b.w-.035),top=south?b.y:minmax(b.y+dy,0,b.y+b.h-.035);
  const right=east?minmax(b.x+b.w+dx,b.x+.035,1):b.x+b.w,bottom=south?minmax(b.y+b.h+dy,b.y+.035,1):b.y+b.h;
  draft={x:left,y:top,w:right-left,h:bottom-top};
 }
 m.changed=true;if(!frame)frame=requestAnimationFrame(()=>{frame=0;drawSelection()});
}
stage.onpointerdown=e=>{
 if(!image||active||e.button!==0)return;
 if(e.pointerType==="touch"){
  if(e.isPrimary&&!fingers.size){pinch=null;ignoreTouch=false;}
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});stage.setPointerCapture(e.pointerId);
  if(fingers.size>=2){if(!pinch)pinchStart();return}
  if(ignoreTouch)return;
 }
 if(!e.isPrimary)return;
 const p=point(e),b=draft,corner=e.target.dataset.corner,inside=b&&p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h;
 motion={id:e.pointerId,bounds:stage.getBoundingClientRect(),point:p,initial:{...b},type:corner||(inside?"move":"draw")};stage.setPointerCapture(e.pointerId);
};
stage.onpointermove=e=>{
 if(fingers.has(e.pointerId)){fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(ignoreTouch){pinchMove();return}}
 fromMotion(e);
};
stage.onpointerup=e=>{
 fingers.delete(e.pointerId);
 if(ignoreTouch){if(!fingers.size){pinch=null;ignoreTouch=false}return}
 fromMotion(e);const finished=motion;motion=null;if(finished?.changed&&draft)applyAndRead({...draft});
};
stage.onpointercancel=stage.onlostpointercapture=e=>{
 if(!fingers.has(e.pointerId)&&motion?.id!==e.pointerId)return;
 fingers.delete(e.pointerId);if(!fingers.size){pinch=null;ignoreTouch=false}
 if(motion?.id===e.pointerId){motion=null;draft=region?{...region}:null;drawSelection()}
};

const engineUrl="https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";
function engine(){if(window.Tesseract)return Promise.resolve(window.Tesseract);if(!lib)lib=new Promise((ok,bad)=>{const s=document.createElement("script");s.src=engineUrl;s.integrity="sha384-r1ru3tcf6FhnCFR4B7pIFG+BhFF9LlFtz/P1y4pblWn3AGs9y3lBx5SKLNf4+rED";s.crossOrigin="anonymous";s.onload=()=>window.Tesseract?ok(window.Tesseract):bad(Error("OCR script unavailable"));s.onerror=()=>{s.remove();bad(Error("OCR script unavailable"))};document.head.append(s)}).catch(e=>{lib=null;throw e});return lib}
function count(){const s=$("output").value.trim();$("count").textContent=(s?s.split(/\s+/u).length:0)+" words";for(const id of ["copy","download","join"])$(id).disabled=!s;updateKept()}
let reviewLines=[],reviewSource=null,reviewActive=null,verified=new Set();
const lineKey=s=>s.replace(/\s+/gu," ").trim();
function forgetReview(){reviewLines=[];reviewSource=null;verified=new Set();reviewActive=null;$("amountReview").hidden=true;$("amountEdit").hidden=true}
function refreshReview(){
 const field=$("output"),buttonBox=$("amountButtons"),entries=reviewTools.amounts(field.value).map(m=>({index:m.index,value:m[0],amount:true}));
 for(const row of reviewLines){
  const line=String(row.text??"").trim(), rowStart=field.value.indexOf(line);
  if(!line||rowStart<0||rowStart!==field.value.lastIndexOf(line))continue;
  let offset=0;
  for(const w of row.words??[]){
   const word=String(w.text??"").trim(),pos=word?line.indexOf(word,offset):-1;
   if(pos<0)continue;offset=pos+word.length;
   if(!Number.isFinite(w.confidence)||w.confidence>=76||!/[\p{L}]{2}/u.test(word))continue;
   const index=rowStart+pos;
   if(!entries.some(m=>m.index<index+word.length&&index<m.index+m.value.length))entries.push({index,value:word,amount:false,row});
  }
 }
 entries.sort((a,b)=>a.index-b.index);buttonBox.replaceChildren();$("amountEdit").hidden=true;reviewActive=null;
 $("amountReview").hidden=!entries.length||!reviewSource;if($("amountReview").hidden)return;
 for(const m of entries.slice(0,16)){
  const {index,value,amount}=m,start=field.value.lastIndexOf("\n",Math.max(0,index-1))+1,end=field.value.indexOf("\n",index);
  const ln=field.value.slice(start,end<0?undefined:end),key=String(index)+":"+value;
  const button=document.createElement("button");button.type="button";button.className="check-chip";button.textContent=(verified.has(key)?"✓ ":"Check ")+value;button.setAttribute("aria-pressed","false");
  button.onclick=()=>{
   for(const b of buttonBox.children)b.setAttribute("aria-pressed","false");button.setAttribute("aria-pressed","true");
   reviewActive={index,value,amount};const exact=reviewLines.filter(line=>lineKey(line.text??"")===lineKey(ln));
   const partial=reviewLines.filter(line=>lineKey(line.text??"").includes(lineKey(value)));
   const row=m.row??(exact.length===1?exact[0]:partial.length===1?partial[0]:null),bounds=row?.bbox;
   const raw=reviewSource,c=$("amountZoom"),pad=bounds?Math.max(8,Math.round((bounds.y1-bounds.y0)*.55)):0;
   const x=bounds?Math.max(0,bounds.x0-pad):0,y=bounds?Math.max(0,bounds.y0-pad):0;
   const w=bounds?Math.min(raw.width-x,bounds.x1+pad-x):raw.width,h=bounds?Math.min(raw.height-y,bounds.y1+pad-y):raw.height;
   c.width=Math.max(1,w);c.height=Math.max(1,h);c.getContext("2d").drawImage(raw,x,y,w,h,0,0,w,h);
   $("amountValue").value=value;$("amountEdit").hidden=false;
  };
  buttonBox.append(button);
 }
}
$("cancelAmount").onclick=refreshReview;
$("applyAmount").onclick=()=>{
 const a=reviewActive, field=$("output"), value=$("amountValue").value.trim();
 if(!a||!value||field.value.slice(a.index,a.index+a.value.length)!==a.value){refreshReview();return}
 if(a.amount&&(!/^[\p{N}\p{Sc}A-Za-z\s.,/-]+$/u.test(value)||!/\p{N}/u.test(value))){status("Amount check: number likhiye.",true);return}
 if(a.value!==value){field.setRangeText(value,a.index,a.index+a.value.length,"preserve");verified.clear()}
 verified.add(String(a.index)+":"+value);count();refreshReview();status(a.value===value?"Confirmed.":"Updated as you entered it.");
};
$("output").addEventListener("input",()=>{verified.clear();count();refreshReview()});
$("insertBlessing").onpointerdown=e=>{if(document.activeElement===$("output"))e.preventDefault()};
$("insertBlessing").onclick=()=>{
 const e=$("output"),i=e.selectionStart,j=e.selectionEnd,left=e.value.slice(0,i),right=e.value.slice(j);
 const before=left&&!/\s$/u.test(left)?" ":"",after=right&&!/^[\s.,!?:;)]/u.test(right)?" ":"";
 e.setRangeText(before+"ﷺ"+after,i,j,"end");e.dispatchEvent(new Event("input",{bubbles:true}));e.focus({preventScroll:true});
 status("ﷺ added at the cursor.");
};
function autoWriting(text){
 const definitions=[
  [/\p{Script=Latin}/gu,"eng","English / Roman"],
  [/\p{Script=Devanagari}/gu,"hin+mar+eng","Hindi / Marathi + English"],
  [/\p{Script=Gujarati}/gu,"guj+eng","Gujarati + English"],
  [/\p{Script=Arabic}/gu,/[پچژگٹڈڑںےھہ]/u.test(text)?"urd+ara+eng":"ara+urd+eng","Arabic / Urdu + English"],
  [/\p{Script=Bengali}/gu,"ben+eng","Bengali + English"],
  [/\p{Script=Gurmukhi}/gu,"pan+eng","Punjabi + English"]
 ];
 const ranks=definitions.map(([rx,code,label])=>({n:(text.match(rx)||[]).length,code,label})).sort((a,b)=>b.n-a.n);
 const best=ranks[0], second=ranks[1];
 if(best.code==="eng"&&second.n>=5&&second.n>=best.n*.39)return {...second,uncertain:true};
 if(best.n<4)return {code:"eng",label:"English fallback",uncertain:true};
 return {...best,uncertain:best.n<8||(second.n>best.n*.72&&second.code!=="eng")};
}
$("language").onchange=()=>{$("languageHint").textContent=$("language").value==="auto"?"Auto Detect checks the writing in each new image.":"Manual language selected."};
function timed(p,t){return new Promise((ok,bad)=>{const i=setTimeout(()=>bad(Error("timeout")),t);Promise.resolve(p).then(x=>{clearTimeout(i);ok(x)},e=>{clearTimeout(i);bad(e)})})}
async function startReading(){
 if(!image||active)return;
 const job={worker:null};active=job;const chosen=$("language").value, forcedLine=Boolean(region), mode=forcedLine?"6":"3", auto=chosen==="auto";
 let lang=chosen,phase=1;$("languageHint").textContent=auto?"Auto Detect: checking the writing in this image…":"Manual language selected.";
 controls();$("progress").value=0;$("percent").textContent="0%";status("Preparing text reader…");
 try{
 const ocr=await timed(engine(),25000);if(active!==job)return;
 const make=ocr.createWorker(auto?["eng","hin","guj","ara","ben","pan","urd","mar"]:lang.split("+"),1,{workerPath:"https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js",corePath:"https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0",logger:m=>{if(active!==job)return;if(m.status==="recognizing text"){updateProgress(auto?(phase===1?(m.progress||0)*.43:.45+(m.progress||0)*.52):(m.progress||0)*.97);status(phase===1&&auto?"Detecting language…":"Reading selected text…")}else if(m.status==="loading language traineddata")status("Language files load ho rahi hain…")},errorHandler:()=>{}});
 let abandon=false;make.then(w=>{if(abandon||active!==job)w.terminate()},()=>{});
 try{job.worker=await timed(make,auto?115000:85000)}catch(e){abandon=true;throw e}
 if(active!==job){job.worker.terminate();return}
 await job.worker.setParameters({tessedit_pageseg_mode:mode,preserve_interword_spaces:"0"});
 const c=outputCanvas();
 let {data}=await timed(job.worker.recognize(c,{}, {blocks:true,text:true}),90000);if(active!==job)return;
 if(auto){
   const choice=autoWriting(data.text);
   lang=choice.code;phase=2;updateProgress(.45);let refined=false;status("Auto Detect: "+choice.label+" se text saaf kar rahe hain…");
   try{
    await timed(job.worker.reinitialize(lang.split("+"),1),30000);
    if(active!==job)return;await job.worker.setParameters({tessedit_pageseg_mode:mode,preserve_interword_spaces:"0"});
    const clean=(await timed(job.worker.recognize(c,{}, {blocks:true,text:true}),65000)).data;
    if(clean.text.trim()){data=clean;refined=true;}
   }catch(e){if(active===job)console.warn("Second OCR pass unavailable:",e.message)}
   if(active!==job)return;
   $("languageHint").textContent=refined?("Auto: "+choice.label+(choice.uncertain?" · unsure, manual language try kar sakte hain.":" · for mixed scripts, check that all lines are present.")):"Auto: first pass only · manual language try kar sakte hain.";
 }
 updateProgress(1);$("guideText").textContent=region?"Box ko move karein ya naya area draw karein.":"Sirf ek hissa chahiye? Photo par drag kijiye.";const output=$("output"),allRows=reviewTools.lines(data.blocks),chosenLine=region?.singleLine?directLineText(data,allRows,c.height):{text:data.text,rows:allRows},rows=chosenLine.rows,attempt=autoBlessing.apply(c,chosenLine.text.replace(/\f/g,"").trim(),rows,lang),money=currencyRead.apply(c,attempt.text,rows),emojis=autoEmoji.apply(c,money.text,rows),value=emojis.text;output.value=value;output.dir=["urd","ara"].includes(lang)?"rtl":"auto";previousJoin=null;$("undo").hidden=true;
 const compare=$("comparison");compare.width=c.width;compare.height=c.height;compare.getContext("2d").drawImage(c,0,0);$("editorPanel").hidden=false;$("copydock").hidden=!value;document.body.classList.toggle("has-result",Boolean(value));resultView("text");count();reviewSource=c;reviewLines=rows;verified.clear();refreshReview();
 status(money.count?"₹ detected from image. Please verify digits before copying.":emojis.count?"Emoji detected in image. Small or unclear emoji may be missed.":attempt.count?"ﷺ detected in the image. Please compare before sharing.":value?(data.confidence>=75?"Text ready. Copy se pehle spelling aur numbers check kar lijiye.":"Text ready, lekin image se kuch words galat aaye ho sakte hain. Compare kijiye."):"Text nahi mila. Crop ya language badal ke try kijiye.",!value);
 if(value&&matchMedia("(max-width: 690px)").matches)$("result").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});if(!value)$("retry").hidden=false;
 }catch(e){if(active===job){console.warn("OCR failed:",e.message);status("Text nahi nikla. Internet check kijiye, ya chhota area select kijiye.",true);$("retry").hidden=false}}
 finally{if(job.worker)await job.worker.terminate().catch(()=>{});if(active===job){active=null;controls()}}
}
$("cancel").onclick=()=>{const j=active;if(!j)return;active=null;if(j.worker)j.worker.terminate().catch(()=>{});controls();status("Stopped. Area dobara select kijiye ya Try again dabaiye.");$("retry").hidden=false};
$("join").onclick=()=>{const e=$("output"),s=e.value.replace(/\s*\n\s*/gu," ");if(s===e.value)return;previousJoin=e.value;e.value=s;$("undo").hidden=false;verified.clear();count();refreshReview()};
$("undo").onclick=()=>{if(previousJoin!==null)$("output").value=previousJoin;previousJoin=null;$("undo").hidden=true;verified.clear();count();refreshReview()};
let clipboardTimer,kept=[];
function updateKept(){
 const out=$("output").value.trim(), n=kept.length;$("collect").hidden=!out&&!n;
 $("keepText").disabled=!out||kept.includes(out);$("keepText").textContent=out&&kept.includes(out)?"Text kept":"Keep this text";
 $("keptCount").textContent=n?(n+" kept for this image"):"";$("copyAll").hidden=!n;$("clearKept").hidden=!n;
}
$("keepText").onclick=()=>{
 const v=$("output").value.trim();if(!v||kept.includes(v))return;
 if(kept.length>=12){status("12 parts already kept. Copy all or clear kept text first.");return}
 kept.push(v);draft=null;region=null;drawSelection();$("clearSelection").hidden=true;$("retry").hidden=true;updateKept();$("guideText").textContent="Text kept. Draw around the next part.";status("Text kept. Select another area, or Copy all.");
};
$("clearKept").onclick=()=>{kept=[];updateKept();status("Kept text cleared. Current text unchanged.")};
async function copyText(value,buttonId,label){
 if(!value.trim())return;
 try{await navigator.clipboard.writeText(value)}catch{
  const t=document.createElement("textarea");t.value=value;t.setAttribute("readonly","");t.style.cssText="position:fixed;left:-9999px;top:0";document.body.append(t);t.select();t.setSelectionRange(0,t.value.length);
  let ok=false;try{ok=document.execCommand("copy")}catch{}finally{t.remove()}if(!ok){status("Copy nahi hua. Browser clipboard permission check kijiye.",true);return}
 }
 for(const [id,name] of [["copy","Copy text"],["copyAll","Copy all"]]){const b=$(id);if(b.textContent==="Copied ✓"){b.textContent=name;if(id==="copy")decorate(id,"copy")}}
 const b=$(buttonId);b.textContent="Copied ✓";clearTimeout(clipboardTimer);clipboardTimer=setTimeout(()=>{b.textContent=label;if(buttonId==="copy")decorate("copy","copy")},1700);
}
$("copy").onclick=()=>copyText($("output").value,"copy","Copy text");
$("copyAll").onclick=()=>{const v=$("output").value.trim(),parts=[...kept];if(v&&!parts.includes(v))parts.push(v);copyText(parts.join("\n\n"),"copyAll","Copy all")};
$("download").onclick=()=>{const value=$("output").value;if(!value.trim())return;const url=URL.createObjectURL(new Blob([value],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="altaf-image-to-text.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
controls();
