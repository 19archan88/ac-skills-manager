import path from 'node:path';
import {fileURLToPath} from 'node:url';
const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const valid=e=>typeof e?.path==='string'&&path.isAbsolute(e.path)&&typeof e.sha256==='string'&&/^[a-f0-9]{64}$/i.test(e.sha256);
export function collectEvidence(scan,targets){
 if(!Array.isArray(scan?.entries)||!Array.isArray(targets)||targets.some(p=>typeof p!=='string'||!path.isAbsolute(p)))throw Error('INVALID_EVIDENCE_INPUT');
 const wanted=new Set(targets.map(key)),files=new Map(),missing=[];
 for(const p of targets){const row=scan.entries.find(e=>typeof e.path==='string'&&key(e.path)===key(p));if(!row||!valid({path:p,sha256:row.main_file_sha256})){missing.push(p);continue;}}
 for(const row of scan.entries){if(typeof row.path!=='string'||!wanted.has(key(row.path)))continue;const candidates=[{path:row.path,sha256:row.main_file_sha256},...(row.reference_baseline?.files??[]).filter(e=>e.state==='hashed')];for(const e of candidates)if(valid(e))files.set(key(e.path),{path:e.path,sha256:e.sha256});}
 const all=[...files.values()];
 const references=scan.entries.filter(r=>typeof r.path==='string'&&wanted.has(key(r.path))).map(r=>({target:r.path,scope:r.reference_baseline?.scope??'unknown',gaps:(r.reference_baseline?.files??[]).filter(e=>e.state!=='hashed'),candidate_limit_reached:r.reference_baseline?.candidate_limit_reached??null,coverage:r.reference_baseline?.coverage??'unknown'}));
 const incomplete=references.some(r=>r.gaps.length||r.candidate_limit_reached!==false||r.coverage==='unknown');
 return {files:all.slice(0,40),missing,limited:all.length>40||incomplete,coverage:{main_missing:missing,reference_details:references,collector_truncated:all.length>40,reference_budget:scan.reference_budget??null,not_covered:['scripts','agents','dependencies','assets','nested_references','unlisted_files'],complete_package:false},scope:'selected_targets_main_and_direct_reference_hashes',observed_at:scan.observed_at??null};
}
export function compareEvidence(saved,current){if(!Array.isArray(saved)||!Array.isArray(current)||saved.some(e=>!valid(e))||current.some(e=>!valid(e)))throw Error('INVALID_EVIDENCE');const now=new Map(current.map(e=>[key(e.path),e.sha256.toLowerCase()]));return saved.map(e=>({path:e.path,state:!now.has(key(e.path))?'unknown':now.get(key(e.path))===e.sha256.toLowerCase()?'unchanged':'changed'}));}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{const chunks=[];let n=0;for await(const b of process.stdin){n+=b.length;if(n>4194304)throw Error('SIZE_LIMIT');chunks.push(b);}const r=JSON.parse(Buffer.concat(chunks).toString('utf8'));console.log(JSON.stringify(r.operation==='compare'?compareEvidence(r.saved,r.current):collectEvidence(r.inventory,r.targets),null,2));}catch(e){console.error(JSON.stringify({error:e.message}));process.exitCode=1;}
