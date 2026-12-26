import {fileURLToPath} from 'node:url';
import path from 'node:path';
const fields=['name','display_name','title','folder','auto'];
function matches(value,m){if(typeof value!=='string'||typeof m.value!=='string'||m.value.length>200)return false;if(m.segment_count!==undefined&&(!Number.isInteger(m.segment_count)||value.split('-').length!==m.segment_count||value.split('-').some(s=>!s)))return false;if(m.mode==='exact')return value===m.value;if(m.mode==='suffix')return value.endsWith(m.value);if(m.mode==='glob'){const p=m.value.split('*').map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*');return new RegExp('^'+p+'$','u').test(value);}return false;}
export function classify({item,context,records=[]}){
 if(!item||!context||!context.owner||!context.environment||!context.project)throw Error('ITEM_AND_EXPLICIT_CONTEXT_REQUIRED');
 const applicable=records.filter(r=>r.kind==='rule'&&r.status==='active'&&r.basis?.type==='user'&&['owner','environment','project'].every(k=>r.scope?.[k]==='*'||r.scope?.[k]===context[k]));
 const labels=[],reasons=[],pending=[];
 const add=(category,basis)=>{if(!labels.includes(category))labels.push(category);reasons.push({category,basis});};
 const inputFacts=item.facts??[];
 if(!Array.isArray(inputFacts))throw Error('INVALID_FACTS');
 const ids=new Set();for(const f of inputFacts){if(f.id){if(ids.has(f.id))throw Error('DUPLICATE_FACT_ID');ids.add(f.id);}}
 // Supersession must be explicit. No date-order guessing and no silent cycles.
 const replacements=new Map();
 for(const f of inputFacts.filter(f=>!f.status||f.status==='active'))if(f.supersedes){
   if(!f.id||f.basis!=='user'||!Array.isArray(f.supersedes)||f.supersedes.some(id=>!ids.has(id)||id===f.id))throw Error('INVALID_FACT_SUPERSESSION');
   replacements.set(f.id,f.supersedes);
 }
 function visit(id,trail=new Set()){if(trail.has(id))throw Error('CYCLIC_FACT_SUPERSESSION');for(const next of replacements.get(id)??[])visit(next,new Set([...trail,id]));}
 for(const id of replacements.keys())visit(id);
 const replaced=new Set([...replacements.values()].flat());
 const facts=inputFacts.filter(f=>(!f.status||f.status==='active')&&!replaced.has(f.id)&&['observation','user'].includes(f.basis)&&typeof f.statement==='string'&&f.statement.trim());
 const local=type=>facts.filter(f=>f.type===type&&f.environment===context.environment);
 if(local('not_builtin').some(f=>f.basis==='user')&&local('builtin_confirmed').some(f=>f.basis==='user'))pending.push('builtin_conflict');
 else if(local('not_builtin').some(f=>f.basis==='user'))reasons.push({category:'builtin',basis:'用户未认可内置归类；环境证据单独保留'});
 else if(local('builtin_observed').length){if(local('builtin_confirmed').some(f=>f.basis==='user'))add('builtin','环境依据及用户确认');else add('builtin','环境依据，尚未人工复核');}
 else if(local('builtin_confirmed').length)pending.push('builtin_environment_evidence_missing');
 for(const type of ['platform_installed','platform_recommended'])if(local(type).length)add('platform',type);
 if(facts.some(f=>f.type==='official_publisher'&&f.basis==='observation'&&typeof f.evidence==='string'&&f.evidence.trim()))add('official','已提供官方身份依据；真实性由调用方核实');
 else if(facts.some(f=>f.type==='official_publisher'))pending.push('official_evidence_required');
 if(facts.some(f=>f.type==='external_acquisition'))add('curated','外部获取渠道，不是质量认证');
 if(facts.some(f=>f.type==='self_created'&&f.basis==='user'))add('self_created','用户明确确认');
 if(facts.some(f=>f.type==='meta_role'))add('meta','主要任务是技能创建或管理');
 let adoption='unconfirmed';
 const specificity=r=>['owner','environment','project'].filter(k=>r.scope[k]!=='*').length,priority=new Map();for(const r of applicable){const key=r.data?.category;priority.set(key,Math.max(priority.get(key)??-1,specificity(r)));}
 for(const r of applicable.filter(r=>specificity(r)===priority.get(r.data?.category))){const m=r.data?.match||(r.data?.category==='candidate'&&r.data.marker?{field:'auto',mode:'suffix',value:r.data.marker}:null);if(!m||!fields.includes(m.field)||!['self_created','candidate'].includes(r.data.category))continue;if((m.field==='auto'?[item.display_name,item.name,item.title]:[item[m.field]]).some(v=>matches(v,m))){if(r.data.category==='candidate')adoption='candidate';else add('self_created','用户规则:'+r.id);reasons.push({category:r.data.category,rule:r.id});}}
 const adopted=facts.filter(f=>['candidate','adopted'].includes(f.type)&&f.basis==='user');
 if(new Set(adopted.map(f=>f.type)).size>1){adoption='conflict';pending.push('adoption_conflict');}
 else if(adopted.length){adoption=adopted[0].type;reasons.push({category:adoption,basis:'用户针对该对象的明确状态'});}
 if(facts.some(f=>f.type==='not_candidate'&&f.basis==='user')){if(adopted.some(f=>f.type==='candidate')){adoption='conflict';pending.push('adoption_conflict');}else if(!adopted.length)adoption='unconfirmed';}
 if(facts.some(f=>f.type==='not_self_created'&&f.basis==='user')){const i=labels.indexOf('self_created');if(i>=0)labels.splice(i,1);reasons.push({category:'self_created',basis:'用户明确例外：非自建'});}
 if(facts.some(f=>f.type==='not_self_created'&&f.basis==='user')&&facts.some(f=>f.type==='self_created'&&f.basis==='user'))pending.push('authorship_conflict');
 const automatic_labels=[...labels],identity=records.find(r=>r.kind==='skill'&&r.status==='active'&&r.id===item.record_id&&['owner','environment','project'].every(k=>r.scope?.[k]==='*'||r.scope?.[k]===context[k])),overrides=identity?.data.classification?.user_overrides||{};
 for(const [category,value] of Object.entries(overrides)){if(!['builtin','platform','official','meta','curated','self_created'].includes(category)||value.basis!=='user')continue;if(value.choice==='include')add(category,'用户分类确认；原始来源依据保留');else if(value.choice==='exclude'){const i=labels.indexOf(category);if(i>=0)labels.splice(i,1);reasons.push({category,basis:'用户分类例外；原始来源依据保留'});}}
 return {labels,automatic_labels,user_overrides:overrides,adoption,pending,reasons,unclassified:labels.length===0,installation_state:item.installation_state??'unknown',quality:'not_inferred',operation_authorized:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const chunks=[];let size=0;for await(const b of process.stdin){size+=b.length;if(size>4194304)throw Error('SIZE_LIMIT');chunks.push(b);}console.log(JSON.stringify(classify(JSON.parse(Buffer.concat(chunks).toString('utf8'))),null,2));}catch(e){console.error(JSON.stringify({error:e.message}));process.exitCode=1;}}
