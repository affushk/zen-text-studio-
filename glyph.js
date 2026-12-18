"use strict";
const glyphTemplates=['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'];
const autoBlessing = (() => {
 const templates=glyphTemplates.map(s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
 const key=s=>String(s).replace(/\s+/gu," ").trim();
 function hit(c,line){
  const b=line.bbox;if(!b)return null;
  const x=Math.max(0,b.x0|0),y=Math.max(0,(b.y0-2)|0),w=Math.min(c.width-x,Math.ceil(b.x1)-x),h=Math.min(c.height-y,Math.ceil(b.y1+2)-y);
  if(w<30||h<18||h>270||w*h>300000)return null;
  const ctx=c.getContext("2d"),a=ctx.getImageData(x,y,w,h).data,mask=new Uint8Array(w*h),counts=new Uint16Array(w);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i,p=k*4,R=a[p],G=a[p+1],B=a[p+2];if(R>142&&G>133&&R-B>55){mask[k]=255;counts[i]++}}
  const canvas=document.createElement("canvas");canvas.width=canvas.height=40;const sm=canvas.getContext("2d",{willReadFrequently:true});
  const raw=document.createElement("canvas"),rx=raw.getContext("2d");
  let best=null;
  for(let l=0;l<w;){
   if(!counts[l]){l++;continue}
   let r=l+1;while(r<w&&counts[r])r++;
   let t=h,d=-1;for(let j=0;j<h;j++)for(let i=l;i<r;i++)if(mask[j*w+i]){t=Math.min(t,j);d=Math.max(d,j)}
   const cw=r-l,ch=d-t+1;
   if(cw>=16&&ch>=17&&ch>=.58*h&&cw/ch>=.75&&cw/ch<=1.52){
    raw.width=cw;raw.height=ch;const pixels=rx.createImageData(cw,ch);
    for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){const p=(j*cw+i)*4;pixels.data[p]=mask[(t+j)*w+l+i];pixels.data[p+3]=255}
    rx.putImageData(pixels,0,0);sm.imageSmoothingQuality="high";sm.drawImage(raw,0,0,40,40);const out=sm.getImageData(0,0,40,40).data;
    const sc=Math.max(...templates.map(T=>{let lo=0,hi=0;for(let i=0;i<T.length;i++){const v=out[i*4];lo+=Math.min(v,T[i]);hi+=Math.max(v,T[i])}return lo/hi}));
    if(sc>=.57&&(!best||sc>best.score))best={l:x+l,r:x+r,score:sc};
   }
   l=r+1;
  }
  return best;
 }
 function apply(c,text,lines,lang){
  if(lang!=="eng"||text.includes("ﷺ"))return {text,count:0};
  let result=text,count=0;
  for(const line of lines){
   const original=String(line.text??"").trim(), words=(line.words??[]).filter(w=>w.bbox);
   if(!/[a-z]{2}/i.test(original)||words.length<2)continue;
   const marked=hit(c,line);if(!marked)continue;
   const next=words.findIndex(w=>w.bbox.x0>=marked.r-2&&/^[A-Za-z]/.test(w.text));
   if(next<1)continue;
   const prior=words[next-1], following=String(words[next].text);
   const pieces=String(prior.text).match(/^([A-Za-z][A-Za-z'-]*)([^\p{L}\p{N}]*)$/u);
   if(!pieces||prior.bbox.x0>=marked.l)continue;
   const priorChars=(prior.symbols??[]).filter(s=>s.bbox&&String(s.text??"").trim());
   let base=pieces[1];
   if(priorChars.length&&priorChars.map(t=>t.text).join("")===prior.text&&prior.bbox.x1>marked.l){
    const kept=priorChars.filter(s=>s.bbox.x0<marked.l-4).map(s=>s.text).join("");
    if(/^[A-Za-z][A-Za-z'-]*$/.test(kept)&&kept.length>=3&&base.startsWith(kept))base=kept;
   }
   if(prior.bbox.x1<marked.l-1&&pieces[2])base+=pieces[2];
   const candidates=result.split("\n").map((row,i)=>({row,i})).filter(p=>key(p.row)===key(original));
   if(candidates.length!==1)continue;
   const needle=String(prior.text)+" "+following, row=candidates[0].row;
   if(row.indexOf(needle)<0||row.indexOf(needle)!==row.lastIndexOf(needle))continue;
   const rows=result.split("\n");rows[candidates[0].i]=row.replace(needle,base+" ﷺ "+following);result=rows.join("\n");count++;
  }
  return {text:result,count};
 }
 return {apply};
})();
