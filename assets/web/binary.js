;(function(scope){
'use strict';
const enc=s=>new TextEncoder().encode(s);
function concat(parts){const out=new Uint8Array(parts.reduce((n,b)=>n+b.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;}
function pdf(images,width,height){
 const chunks=[enc('%PDF-1.4\n%AC\n')],offsets=[0];let length=chunks[0].length;
 const add=b=>{chunks.push(b);length+=b.length;},obj=(id,parts)=>{offsets[id]=length;add(enc(id+' 0 obj\n'));for(const p of parts)add(typeof p==='string'?enc(p):p);add(enc('\nendobj\n'));};
 obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);obj(2,['<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>']);
 images.forEach((bytes,i)=>{const id=3+i*3,content='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';obj(id,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>']);obj(id+1,['<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n',bytes,'\nendstream']);obj(id+2,['<< /Length '+enc(content).length+' >>\nstream\n'+content+'endstream']);});
 const xref=length;add(enc('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n'));return concat(chunks);
}
function zip(files){
 const table=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;}),locals=[],central=[];let offset=0;
 const header=(size,values)=>{const b=new Uint8Array(size),v=new DataView(b.buffer);for(const [at,value,bytes] of values)bytes===4?v.setUint32(at,value,true):v.setUint16(at,value,true);return b;};
 for(const f of files){const name=enc(f.name),data=f.bytes;let crc=0xffffffff;for(const byte of data)crc=table[(crc^byte)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;
  const local=header(30,[[0,0x04034b50,4],[4,20,2],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,name.length,2]]);locals.push(local,name,data);
  central.push(header(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,name.length,2],[42,offset,4]]),name);offset+=local.length+name.length+data.length;
 }
 const dir=concat(central);return concat([...locals,dir,header(22,[[0,0x06054b50,4],[8,files.length,2],[10,files.length,2],[12,dir.length,4],[16,offset,4]])]);
}
if(typeof module!=='undefined'&&module.exports)module.exports={enc,pdf,zip};
else scope.AcManagerBinary={enc,pdf,zip};
})(globalThis);
