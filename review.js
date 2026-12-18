"use strict";
const reviewTools = (() => {
 function suggestion(preview){
  const c=document.createElement("canvas"), size=Math.min(1,850/Math.max(preview.width,preview.height));
  c.width=Math.max(1,Math.round(preview.width*size));c.height=Math.max(1,Math.round(preview.height*size));
  const w=c.width,h=c.height,n=w*h;if(w<30||h<30)return null;
  const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(preview,0,0,w,h);const data=ctx.getImageData(0,0,w,h).data;
  const mask=new Uint8Array(n),queue=new Int32Array(n);
  for(let i=0,j=0;i<n;i++,j+=4){let r=data[j],g=data[j+1],b=data[j+2];if(Math.min(r,g,b)>=221&&Math.max(r,g,b)-Math.min(r,g,b)<=29)mask[i]=1;}
  const picks=[];
  for(let i=0;i<n;i++){
   if(!mask[i])continue;
   let begin=0,end=1,minX=w,minY=h,maxX=0,maxY=0;queue[0]=i;mask[i]=0;
   while(begin<end){
    const p=queue[begin++],x=p%w,y=(p/w)|0;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    if(x&&mask[p-1]){mask[p-1]=0;queue[end++]=p-1} if(x+1<w&&mask[p+1]){mask[p+1]=0;queue[end++]=p+1}
    if(y&&mask[p-w]){mask[p-w]=0;queue[end++]=p-w} if(y+1<h&&mask[p+w]){mask[p+w]=0;queue[end++]=p+w}
   }
   const bw=maxX-minX+1,bh=maxY-minY+1,area=bw*bh,fill=end/area;
   if(bw<Math.max(28,w*.09)||bh<10||bw/bh<1.45||bw/bh>15||area>n*.2||fill<.60)continue;
   let dark=0;for(let y=minY+1;y<maxY;y++)for(let x=minX+2;x<maxX-1;x++){const j=(y*w+x)*4;if(data[j]+data[j+1]+data[j+2]<459)dark++}
   const ink=dark/area;
   if(ink<.026||ink>.49)continue;
   const score=fill*Math.min(.19,ink)*Math.sqrt(area)*(minX>1&&maxX<w-2?1:.56);
   picks.push({x:minX,y:minY,r:maxX+1,b:maxY+1,score});
  }
  picks.sort((a,b)=>b.score-a.score);const a=picks[0];if(!a)return null;
  let g={...a};
  for(const p of picks.slice(1,15)){
   if(p.score<a.score*.30)continue;
   const gap=Math.max(p.y-g.b,g.y-p.b),overlap=Math.min(p.r,g.r)-Math.max(p.x,g.x),near=Math.max(a.b-a.y,p.b-p.y);
   if(overlap>.62*Math.min(p.r-p.x,g.r-g.x)&&gap<near*.61&&gap>=-3){g={x:Math.min(g.x,p.x),y:Math.min(g.y,p.y),r:Math.max(g.r,p.r),b:Math.max(g.b,p.b)}}
  }
  const margin=Math.max(3,Math.round(w*.006));
  let l=Math.max(0,g.x-margin),t=Math.max(0,g.y-margin),r=Math.min(w,g.r+margin),b=Math.min(h,g.b+margin);
  return {x:l/w,y:t/h,w:(r-l)/w,h:(b-t)/h};
 }
 function lines(blocks){return (Array.isArray(blocks)?blocks:[]).flatMap(b=>(b.paragraphs??[]).flatMap(p=>p.lines??[]))}
 function amounts(text){return [...text.matchAll(/(?:[₹$€£¥₨]\s*|\b(?:INR|Rs\.?)\s*)[\p{N}][\p{N},.]*(?:\s*\/-)?|(?<![\p{L}\p{N}])[\p{L}]?[\p{N}][\p{N},.]*\s*\/-|(?<![\p{L}\p{N}])(?:[\p{N}]{1,3}(?:,[\p{N}]{2,3})+|[\p{N}]{3,})(?:\.[\p{N}]{1,2})?(?![\p{L}\p{N}])/giu)].slice(0,24)}
 return {suggestion,lines,amounts};
})();
