import fs from 'node:fs';import path from 'node:path';
export function safeImage(url){
 if(typeof url!=='string'||url.length>360000)return null;const m=url.match(/^data:image\/(png|jpeg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/);if(!m)return null;
 const bytes=Buffer.from(m[2],'base64');if(bytes.length>256000)return null;
 if(m[1]==='svg+xml'){const svg=bytes.toString('utf8');if(!/^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(svg)||/<(?:script|style|foreignObject|iframe|image|use|animate|set)\b|\bon\w+\s*=|\b(?:href|src)\s*=|url\s*\(|<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|@import/i.test(svg))return null;}
 else if(m[1]==='png'&&!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||m[1]==='jpeg'&&!(bytes[0]===255&&bytes[1]===216)||m[1]==='webp'&&!(bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP'))return null;
 return url;
}
export function normalizeBrand(b){if(!b||typeof b!=='object')return null;if(b.kind==='glyph'&&typeof b.value==='string'&&Array.from(b.value).length<=2&&b.value.trim())return {kind:'glyph',value:b.value,evidence_ref:String(b.evidence_ref||'用户指定'),source:String(b.source||'user')};if(b.kind==='image'){const data_url=safeImage(b.data_url);return data_url?{kind:'image',data_url,evidence_ref:String(b.evidence_ref||''),source:String(b.source||'declared')}:null;}return null;}
export function collectBrand({root,override}){
 const explicit=normalizeBrand(override);if(explicit)return explicit;if(!path.isAbsolute(root))throw Error('ABSOLUTE_BRAND_ROOT_REQUIRED');
 const yaml=path.join(root,'agents/openai.yaml');if(!fs.existsSync(yaml)||fs.statSync(yaml).size>65536)return null;
 const text=fs.readFileSync(yaml,'utf8');for(const key of ['icon_small','icon_large']){const m=text.match(new RegExp('^\\s{2}'+key+':\\s*["\x27]?([^"\x27\\r\\n]+)["\x27]?\\s*$','m'));if(!m)continue;const rel=m[1].trim();if(path.isAbsolute(rel))continue;const file=path.resolve(root,rel),inside=path.relative(root,file);if(inside.startsWith('..')||path.isAbsolute(inside)||!fs.existsSync(file))continue;const resolved=path.relative(fs.realpathSync(root),fs.realpathSync(file));if(resolved.startsWith('..')||path.isAbsolute(resolved))continue;const st=fs.lstatSync(file);if(st.isSymbolicLink()||!st.isFile()||st.size>256000)continue;const mime={'.png':'png','.jpg':'jpeg','.jpeg':'jpeg','.webp':'webp','.svg':'svg+xml'}[path.extname(file).toLowerCase()];if(!mime)continue;const data_url=safeImage('data:image/'+mime+';base64,'+fs.readFileSync(file).toString('base64'));if(data_url)return {kind:'image',data_url,evidence_ref:file,source:'declared'};}return null;
}
