;(function(scope){
'use strict';
const enc=s=>new TextEncoder().encode(s),allowed=['html','md','png','pdf'];
async function blobBytes(canvas,mime){const blob=await new Promise((yes,no)=>canvas.toBlob(b=>b?yes(b):no(Error('VIEW_IMAGE_ENCODING_FAILED')),mime,.94));return new Uint8Array(await blob.arrayBuffer());}
async function generate(snapshot,formats,{document=scope.document,renderer=scope.html2canvas}={}){
 const chosen=[...new Set(formats)];if(!chosen.length||chosen.some(f=>!allowed.includes(f)))throw Error('VIEW_FORMAT_REQUIRED');
 if(!snapshot||typeof snapshot.fragment!=='string'||typeof snapshot.html!=='string'||typeof snapshot.markdown!=='string'||snapshot.skill_count>300)throw Error('VIEW_SNAPSHOT_REQUIRED');
 const files=[];if(chosen.includes('html'))files.push({format:'html',bytes:enc(typeof snapshot.reading_html==='string'?snapshot.reading_html:snapshot.html),mime:'text/html;charset=utf-8',extension:'html',pages:1});if(chosen.includes('md'))files.push({format:'md',bytes:enc(snapshot.markdown),mime:'text/markdown;charset=utf-8',extension:'md',pages:1});
 if(!chosen.some(f=>['png','pdf'].includes(f)))return files;
 if(!document||typeof renderer!=='function')throw Error('VIEW_RENDERER_UNAVAILABLE');
 const holder=document.createElement('div');holder.setAttribute('aria-hidden','true');holder.style.cssText='position:absolute;left:-20000px;top:0;width:1000px;pointer-events:none';holder.innerHTML=snapshot.fragment;const node=holder.firstElementChild;if(!node)throw Error('VIEW_EMPTY');document.body.append(holder);
 const segments=[];let timeout;
 try{
  await Promise.all([...node.querySelectorAll('img')].map(img=>img.decode?img.decode().catch(()=>{}):Promise.resolve()));
  let height=Math.ceil(node.getBoundingClientRect().height),blocks=[];
  const width=1000,scale=1.5;
  // Measure in the renderer's cloned viewport, after its styles and fonts settle.
  function measure(doc,copy){
   const bounds=copy.getBoundingClientRect();
   height=Math.ceil(bounds.height);
   if(height<1||height>50000)throw Error('VIEW_SIZE_LIMIT');
   blocks=[...copy.querySelectorAll('.collection-row,.recommendation-item,.overview,.graphsection,.signoff')].map(e=>{
    const b=e.getBoundingClientRect();return {top:b.top-bounds.top,bottom:b.bottom-bounds.top};
   });
  }
  if(height<1||height>50000)throw Error('VIEW_SIZE_LIMIT');

  const bg=getComputedStyle(node).backgroundColor||'#fbfaf6';
  for(let y=0;y<height;){const left=height-y,take=left>8000&&left<12000?Math.ceil(left/4)*2:Math.min(8000,left);const canvas=await Promise.race([renderer(node,{onclone:measure,backgroundColor:bg,scale,width,height:take,x:0,y,windowWidth:1000,windowHeight:1000,scrollX:0,scrollY:0,useCORS:false,allowTaint:false,logging:false,imageTimeout:5000}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('VIEW_RENDER_TIMEOUT')),20000);})]);clearTimeout(timeout);const used=Math.min(take,height-y);if(used<=0){canvas.width=0;break;}
   let output=canvas;
   if(used<take){output=document.createElement('canvas');output.width=canvas.width;output.height=Math.ceil(used*scale);output.getContext('2d').drawImage(canvas,0,0);canvas.width=0;}
   segments.push({canvas:output,top:y,bottom:y+used});y+=used;}
  if(chosen.includes('png')){const images=[];for(let i=0;i<segments.length;i++)images.push({name:'skills-'+String(i+1).padStart(3,'0')+'.png',bytes:await blobBytes(segments[i].canvas,'image/png')});files.push(images.length===1?{format:'png',bytes:images[0].bytes,mime:'image/png',extension:'png',pages:1,width:segments[0].canvas.width,height:segments[0].canvas.height}:{format:'png',bytes:scope.AcManagerBinary.zip(images),mime:'application/zip',extension:'zip',pages:images.length});}
  if(chosen.includes('pdf')){const images=[];let start=0;while(start<height){let end=Math.min(start+1414,height);for(const b of blocks)if(b.top>start+180&&b.top<end&&b.bottom>end&&b.bottom-b.top<=1414)end=Math.min(end,Math.floor(b.top));if(end<=start)throw Error('VIEW_PAGE_BOUNDARY');const page=document.createElement('canvas');page.width=1000;page.height=1414;const ctx=page.getContext('2d');if(!ctx)throw Error('CANVAS_UNAVAILABLE');ctx.fillStyle=bg;ctx.fillRect(0,0,1000,1414);for(const seg of segments){const a=Math.max(start,seg.top),b=Math.min(end,seg.bottom);if(a<b)ctx.drawImage(seg.canvas,0,(a-seg.top)*scale,1000*scale,(b-a)*scale,0,a-start,1000,b-a);}images.push(await blobBytes(page,'image/jpeg'));page.width=0;start=end;if(images.length>100)throw Error('VIEW_PAGE_LIMIT');}files.push({format:'pdf',bytes:scope.AcManagerBinary.pdf(images,1000,1414),mime:'application/pdf',extension:'pdf',pages:images.length,text_rendering:'raster'});}
  return files;
 }finally{clearTimeout(timeout);for(const seg of segments)seg.canvas.width=0;holder.remove();}
}
function bundle(files){if(files.length===1)return files[0];return {format:'bundle',bytes:scope.AcManagerBinary.zip(files.map(f=>({name:'skills'+(f.format==='png'&&f.extension==='zip'?'-images':'')+'.'+f.extension,bytes:f.bytes}))),mime:'application/zip',extension:'zip',formats:files.map(f=>f.format)};}
const api={generate,bundle};if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.defineProperty(scope,'AcManagerPageExport',{value:Object.freeze(api),configurable:true});
})(globalThis);
