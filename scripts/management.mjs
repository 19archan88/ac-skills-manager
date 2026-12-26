import impactModel from '../assets/web/impact.js';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readState} from './state.mjs';
import {validateDomain,checkWorkflow,evidenceStatuses} from './domain.mjs';
import {scoped,isIdentity,versionOf,identities,adviceQuery,portfolioQuery} from './queries.mjs';

const required=(v,msg)=>{if(!v)throw Error(msg);};
export {scoped};
const contextOK=c=>c&&['owner','environment','project'].every(k=>typeof c[k]==='string'&&c[k].length>0);

export function report(records,context){
 required(Array.isArray(records)&&contextOK(context),'CONTEXT_REQUIRED');
 const selected=records.filter(r=>scoped(r,context));
 const active=selected.filter(r=>r.status==='active');
 const grouped=new Map();for(const r of active.filter(isIdentity)){const id=r.data.subject_id??r.id;if(!grouped.has(id))grouped.set(id,[]);grouped.get(id).push(r);}
 const nodes=[...grouped].map(([id,rows])=>{const versions=[...new Set(rows.map(versionOf))];return {id,name:rows[0].data.name??rows[0].data.label??id,record_id:rows[0].id,record_ids:rows.map(r=>r.id),node_type:'skill',version:versions.length===1?versions[0]:'unknown',ambiguous_versions:versions.length>1,instances:rows.map(r=>({record_id:r.id,instance_id:r.data.instance_id??r.id,location:r.data.location,version:versionOf(r)}))};});
 nodes.push(...active.filter(r=>['graph_node','workflow'].includes(r.data?.type)).map(r=>({id:r.data.subject_id??r.id,name:r.data.label??r.data.job,record_id:r.id,node_type:r.data.node_type??'workflow',version:versionOf(r)})));
 const nodeMap=new Map(nodes.map(n=>[n.id,n]));const unknown=[],edges=[];
 for(const r of active.filter(x=>x.data?.type==='relationship')){
  const d=r.data;if(d.environment!==context.environment){unknown.push({record_id:r.id,reason:'ENVIRONMENT_MISMATCH'});continue;}if(!evidenceStatuses.includes(d.evidence_status)||['stale','withdrawn','unknown'].includes(d.evidence_status)){unknown.push({record_id:r.id,reason:'EVIDENCE_NOT_CURRENT'});continue;}
  let a=nodeMap.get(d.subject_id),b=nodeMap.get(d.target_id);
  if(!a||!b){unknown.push({record_id:r.id,reason:'MISSING_ENDPOINT'});continue;}
  let missingInstance=false;for(const [key,selector] of [['source',d.source_instance_id],['target',d.target_instance_id]])if(selector){const n=key==='source'?a:b,instance=n.instances?.find(i=>i.instance_id===selector);if(!instance){missingInstance=true;break;}const selected={...n,version:instance.version,ambiguous_versions:false};if(key==='source')a=selected;else b=selected;}
  if(missingInstance){unknown.push({record_id:r.id,reason:'MISSING_INSTANCE'});continue;}
  if(a.ambiguous_versions||b.ambiguous_versions){unknown.push({record_id:r.id,reason:'AMBIGUOUS_INSTANCE_VERSION'});continue;}
  if([[a,d.source_version],[b,d.target_version]].some(([n,v])=>n.version!=='unknown'&&v!=='unknown'&&v!==n.version)){unknown.push({record_id:r.id,reason:'VERSION_CHANGED'});continue;}
  edges.push({id:r.id,source:a.id,target:b.id,relation:d.relation,job:d.job,environment:d.environment,evidence_status:d.evidence_status,source_version:d.source_version,target_version:d.target_version,source_instance_id:d.source_instance_id,target_instance_id:d.target_instance_id,conditions:d.conditions??[],observed_at:r.basis?.at,version_status:[a.version,b.version,d.source_version,d.target_version].includes('unknown')?'unknown':'matched',evidence_ref:d.evidence_ref});
 }
 const advice=adviceQuery(records,context),catalog=portfolioQuery(records,context);
 return {scope:context,nodes,edges,unknown_relations:unknown,action_queue:advice.open,current_recommendations:advice.current,effect_followups:advice.followups,todos:advice.todos,instances:identities(records,context).map(({record,...d})=>d),...catalog,usage:active.filter(r=>r.data?.type==='usage').map(r=>({id:r.id,...r.data})),pending_records:selected.filter(r=>r.status==='pending').map(r=>r.id),coverage:'saved_records_only',runtime_graph_complete:false};
}

export function impact(records,context,target,job){
 const graph=report(records,context);required(typeof job==='string'&&job.length>0,'JOB_REQUIRED');
 const {affected,potential,potentialVisited,review}=impactModel.analyze(graph,target,job);
 const workflows=graph.workflows.filter(w=>w.job===job&&(w.steps??[]).some(s=>potentialVisited.has(s.subject_id))).map(w=>({workflow_id:w.subject_id,record_id:w.record_id,evidence_status:w.evidence_status,evidence_ref:w.evidence_ref,steps:w.steps.filter(s=>potentialVisited.has(s.subject_id)).map(s=>s.id),reason:'explicit_workflow_step_reference'}));
 return {target,job,required_dependency_impact:affected,potential_dependency_impact:potential,workflow_review:[...review,...workflows],unknown_relations:graph.unknown_relations,coverage:graph.coverage,absence_is_not_proof:true};
}

export function transition(record,to,evidence={}){
 const r=structuredClone(record),d=r.data;required(['recommendation','proposal'].includes(d?.type),'ADVICE_REQUIRED');
 const done=d.type==='proposal'?'implemented':'executed';
 const allowed={proposed:['accepted','deferred','rejected','withdrawn','stale'],accepted:[done,'withdrawn','stale'],deferred:['proposed','accepted','rejected','withdrawn'],rejected:['proposed'],implemented:['verified','stale','withdrawn'],executed:['verified','stale','withdrawn'],verified:['stale','withdrawn'],stale:['proposed','accepted','withdrawn']};
 required(allowed[d.stage]?.includes(to),'INVALID_TRANSITION');
 if(['accepted','deferred','rejected','withdrawn'].includes(to)){
  required(typeof evidence.user_basis==='string'&&evidence.user_basis.trim(),'USER_BASIS_REQUIRED');r.basis={type:'user',statement:evidence.user_basis,at:new Date().toISOString()};
 }
 if(['rejected','deferred'].includes(d.stage)&&to==='proposed')required(typeof evidence.reopen_basis==='string'&&evidence.reopen_basis.trim(),'REOPEN_BASIS_REQUIRED');
 if(to===done){required(evidence.implementation_ref&&evidence.applied_location,'IMPLEMENTATION_REQUIRED');d.implementation_ref=evidence.implementation_ref;d.applied_location=evidence.applied_location;if(d.type==='proposal'){required(d.authorization!=='none'&&d.authorization_basis&&d.authorization_scope,'AUTHORIZATION_REQUIRED');}}
 if(to==='verified'){required(evidence.result==='passed'&&evidence.verification_ref,'VERIFICATION_REQUIRED');d.result=evidence.result;d.verification_ref=evidence.verification_ref;}
 if(to==='accepted'&&d.type==='proposal'&&evidence.authorization){required(['explicit_request','standing_delegation'].includes(evidence.authorization)&&evidence.authorization_scope,'AUTHORIZATION_REQUIRED');d.authorization=evidence.authorization;d.authorization_basis=evidence.user_basis;d.authorization_scope=evidence.authorization_scope;}
 d.stage=to;r.status=to==='withdrawn'?'withdrawn':to==='stale'?'pending':['verified','rejected'].includes(to)?'resolved':'active';
 validateDomain(r);return r;
}

async function main(){const chunks=[];let bytes=0;for await(const b of process.stdin){bytes+=b.length;required(bytes<=4194304,'SIZE_LIMIT');chunks.push(b);}const q=JSON.parse(Buffer.concat(chunks).toString('utf8'));let result;
 if(q.operation==='transition')result=transition(q.record,q.to,q.evidence);
 else if(q.operation==='workflow')result=checkWorkflow(q.workflow);
 else {required(['report','impact'].includes(q.operation),'UNKNOWN_OPERATION');const records=q.records??readState(q.state_parent).records;result=q.operation==='impact'?impact(records,q.context,q.target,q.job):report(records,q.context);}
 console.log(JSON.stringify(result,null,2));}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{await main();}catch(e){console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=1;}
