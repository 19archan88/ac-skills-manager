import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// A bounded lexical subset, not a Markdown parser or a dependency graph.
// Only explicitly written paths under these two documentation directories qualify.
const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
export function referenceBaseline(mainPath,body,io=fs,budget={remaining:1048576},extended=false){
  const root=path.dirname(mainPath),files=[],seen=new Set();
  const candidates=[];
  for(const m of body.matchAll(/(?:^|[\s`("'[])((?:\.\/)?(?:references|templates)\/[^\s`"'()<>\]]+\.(?:md|txt))(?=$|[\s`"')\]#.,;:，。；])/gm)){
    const raw=m[1].replace(/^\.\//,'');
    if(seen.has(raw.toLowerCase()))continue;seen.add(raw.toLowerCase());candidates.push(raw);
  }
  const maxFiles=extended?32:8;
  for(const relative of candidates.slice(0,maxFiles)){
    const row={relative_path:relative,state:'unread'};files.push(row);
    // Reject encoding rather than decoding paths that could introduce separators.
    if(relative.length>1024||relative.includes('%')||relative.includes('\\')||relative.includes(':')||relative.split('/').some(s=>!s||s==='.'||s==='..'||s.startsWith('.')||/[. ]$/.test(s)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))){
      row.state='unknown';row.error='REFERENCE_PATH_UNSUPPORTED';continue;
    }
    const target=path.resolve(root,relative),rel=path.relative(key(root),key(target));
    if(path.isAbsolute(rel)||rel==='..'||rel.startsWith('..'+path.sep)){row.state='unknown';row.error='REFERENCE_OUTSIDE_SKILL';continue;}
    row.path=target;
    let fd;
    try{
      const st=io.lstatSync(target);
      if(st.isSymbolicLink()||key(io.realpathSync(target))!==key(target)||!st.isFile()||st.nlink!==1)throw Object.assign(Error(),{code:'REFERENCE_NOT_REGULAR_LOCAL_FILE'});
      if(st.size>65536)throw Object.assign(Error(),{code:'REFERENCE_FILE_LIMIT'});
      if(budget.remaining<st.size+1)throw Object.assign(Error(),{code:'REFERENCE_TOTAL_LIMIT'});
      const capacity=Math.min(65537,budget.remaining),bytes=Buffer.alloc(capacity);
      fd=io.openSync(target,'r');let total=0,n;
      while(total<capacity&&(n=io.readSync(fd,bytes,total,capacity-total,null))>0)total+=n;
      budget.remaining-=total;
      if(total===capacity)throw Object.assign(Error(),{code:capacity===65537?'REFERENCE_FILE_LIMIT':'REFERENCE_TOTAL_LIMIT'});
      const content=bytes.subarray(0,total);
      // Hash bytes, never return or interpret the document body, and never follow its links.
      row.sha256=crypto.createHash('sha256').update(content).digest('hex');
      row.byte_length=total;row.state='hashed';
    }catch(e){row.state='unknown';row.error=e.code??'REFERENCE_READ_ERROR';}
    finally{if(fd!==undefined)io.closeSync(fd);}
  }
  return {scope:'direct_literal_references_or_templates_md_txt',recursive:false,persistent:false,files,candidate_limit_reached:candidates.length>maxFiles,coverage:'selected_references_only',max_files:maxFiles,max_file_bytes:65536};
}
