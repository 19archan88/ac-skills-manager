import settingsModel from '../assets/web/settings-model.js';
// Optional v1 domain contracts. Old uncontracted records remain readable.
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const requireValue=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code});};
const fields=(d,names)=>names.every(k=>nonempty(d[k]));
const strings=(a,min=0)=>Array.isArray(a)&&a.length>=min&&a.every(nonempty);
export const relationTypes=['depends_on','optional_depends_on','overlaps','complements','potential_conflict','derived_from','precedes','invokes','alternative_to','supersedes','requires_tool','requires_service','requires_runtime','requires_capability','same_category','same_scenario','covers','produces','accepts','serves_job','hands_off_to','parallel_with','managed_with'];
export const evidenceStatuses=['declared','static_supported','observed','inferred','reported','unknown','stale','withdrawn'];
export function checkWorkflow(d){
 requireValue(Array.isArray(d.steps)&&d.steps.length>0&&d.steps.length<=100,'WORKFLOW_STEPS_REQUIRED');
 const map=new Map();for(const s of d.steps){requireValue(fields(s,['id','subject_id','input_contract','output_contract'])&&strings(s.depends_on)&&strings(s.writes),'WORKFLOW_STEP_REQUIRED');requireValue(!map.has(s.id),'WORKFLOW_DUPLICATE_STEP');map.set(s.id,s);}
 const visiting=new Set(),done=new Set();
 function walk(id){requireValue(map.has(id),'WORKFLOW_MISSING_STEP');requireValue(!visiting.has(id),'WORKFLOW_CYCLE');if(done.has(id))return;visiting.add(id);for(const dep of map.get(id).depends_on)walk(dep);visiting.delete(id);done.add(id);}
 for(const id of map.keys())walk(id);
 function before(a,b,seen=new Set()){if(seen.has(b))return false;seen.add(b);return map.get(b).depends_on.some(x=>x===a||before(a,x,seen));}
 const warnings=[];const steps=[...map.values()];for(let i=0;i<steps.length;i++)for(let j=i+1;j<steps.length;j++){const a=steps[i],b=steps[j];if(!before(a.id,b.id)&&!before(b.id,a.id)){const shared=a.writes.filter(x=>b.writes.includes(x));if(shared.length)warnings.push({code:'PARALLEL_WRITE_CONFLICT',steps:[a.id,b.id],resources:shared});}}
 return {structure_valid:true,parallel_write_warnings:warnings,business_verified:false};
}
export function validateDomain(record){
 const d=record.data;if(d.contract===undefined)return;
 requireValue(d.contract===1&&nonempty(d.type),'INVALID_DOMAIN_CONTRACT');
 const types={onboarding_settings:'decision',environment_profile:'environment',identity:'skill',capability:'skill',relationship:'skill',assessment:'skill',intent:'decision',action:'operation',graph_node:'skill',workflow:'skill',usage:'skill',usage_coverage:'environment',recommendation:'reminder',feedback:'reminder',proposal:'reminder'};
 requireValue(types[d.type]===record.kind,'DOMAIN_KIND_MISMATCH');
 requireValue(fields(d,['subject_id']),'DOMAIN_SUBJECT_REQUIRED');
 if(d.type==='onboarding_settings'){requireValue(record.basis.type==='user'&&fields(d,['host_key'])&&[1,2,3].includes(d.settings_version),'SETTINGS_USER_REQUIRED');if(d.settings_version===3)settingsModel.validateChanges(d);else settingsModel.validate(d.answers,d.settings_version);}
 if(d.type==='environment_profile')requireValue(object(d.host)&&fields(d.host,['id','surface','version'])&&Array.isArray(d.observations)&&d.observations.every(o=>fields(o,['capability','evidence'])&&['supported','limited','unsupported','unknown'].includes(o.status)),'ENVIRONMENT_PROFILE_REQUIRED');
 if(d.type==='identity')requireValue(fields(d,['instance_id','location'])&&Array.isArray(d.previous_locations),'IDENTITY_FIELDS_REQUIRED');
 if(d.type==='capability')requireValue(fields(d,['job','evidence_ref'])&&Array.isArray(d.inputs)&&Array.isArray(d.outputs)&&Array.isArray(d.boundaries)&&Array.isArray(d.conditions),'CAPABILITY_FIELDS_REQUIRED');
 if(d.type==='relationship'){
  requireValue(fields(d,['target_id','relation','job','environment','source_version','target_version','evidence_ref','evidence_status']),'RELATION_FIELDS_REQUIRED');
  requireValue(relationTypes.includes(d.relation),'UNKNOWN_RELATION');
  requireValue(evidenceStatuses.includes(d.evidence_status),'UNKNOWN_EVIDENCE_STATUS');
 }
 if(d.type==='graph_node')requireValue(['job','capability','artifact','tool','service','runtime','environment'].includes(d.node_type)&&fields(d,['label','evidence_ref']),'GRAPH_NODE_FIELDS_REQUIRED');
 if(d.type==='usage_coverage')requireValue(fields(d,['from','to','evidence_ref'])&&Number.isFinite(Date.parse(d.from))&&Number.isFinite(Date.parse(d.to))&&Date.parse(d.to)>=Date.parse(d.from)&&typeof d.complete==='boolean','USAGE_COVERAGE_REQUIRED');
 if(d.type==='workflow'){
  requireValue(fields(d,['job','verification','fallback','evidence_ref'])&&strings(d.inputs)&&strings(d.outputs)&&['proposed','static_supported','observed'].includes(d.evidence_status),'WORKFLOW_FIELDS_REQUIRED');checkWorkflow(d);
 }
 if(d.type==='usage'){requireValue(fields(d,['run_id','job','skill_version','evidence_ref'])&&['declared','observed','reported'].includes(d.participation)&&['unknown','succeeded','failed','corrected'].includes(d.outcome),'USAGE_FIELDS_REQUIRED');if(d.occurred_at!==undefined)requireValue(Number.isFinite(Date.parse(d.occurred_at)),'USAGE_OCCURRENCE_REQUIRED');}
 if(d.type==='feedback')requireValue(fields(d,['run_id','summary','evidence_ref'])&&['corrective','positive','failure'].includes(d.signal)&&object(d.attribution)&&['skill_rule','execution','input','tool','handoff','one_off','success','unknown'].includes(d.attribution.cause)&&['hypothesis','supported','unknown'].includes(d.attribution.status)&&[true,false,'unknown'].includes(d.reusable),'FEEDBACK_FIELDS_REQUIRED');
 if(['recommendation','proposal'].includes(d.type)){
  requireValue(fields(d,['job','rationale','benefit','verification','revisit','dedup_key'])&&strings(d.evidence_refs,1),'ADVICE_FIELDS_REQUIRED');
  const stages=d.type==='proposal'?['proposed','accepted','deferred','rejected','implemented','verified','withdrawn','stale']:['proposed','accepted','deferred','rejected','executed','verified','withdrawn','stale'];
  requireValue(stages.includes(d.stage),'INVALID_ADVICE_STAGE');
  if(['accepted','deferred','rejected','withdrawn'].includes(d.stage))requireValue(record.basis.type==='user','ADVICE_USER_BASIS_REQUIRED');
  if(d.type==='proposal'){
   requireValue(fields(d,['target_type','change','applicability'])&&['preference','project','instruction','template','script','workflow','verification','host_config'].includes(d.target_type)&&['none','explicit_request','standing_delegation'].includes(d.authorization),'PROPOSAL_FIELDS_REQUIRED');
   if(['implemented','verified'].includes(d.stage))requireValue(d.authorization!=='none'&&fields(d,['authorization_basis','authorization_scope','implementation_ref','applied_location']),'PROPOSAL_IMPLEMENTATION_REQUIRED');
  }else requireValue(['retain','optimize','repair','observe','combine','consolidate','replace','disable','archive','remove'].includes(d.action)&&['now','next','later'].includes(d.priority)&&strings(d.costs)&&strings(d.unknowns),'RECOMMENDATION_FIELDS_REQUIRED');
  if(d.stage==='verified')requireValue(d.result==='passed'&&fields(d,['verification_ref']),'ADVICE_VERIFICATION_REQUIRED');
 }
 if(d.type==='assessment'){
  requireValue(fields(d,['job','version_ref','evidence_ref','verified_at'])&&object(d.axes),'ASSESSMENT_FIELDS_REQUIRED');
  requireValue(Number.isFinite(Date.parse(d.verified_at)),'INVALID_ASSESSMENT_TIME');
  for(const axis of ['trust','risk','health','quality','fit'])requireValue(object(d.axes[axis])&&['unknown','supported','attention','failed','stale'].includes(d.axes[axis].status)&&nonempty(d.axes[axis].summary),'ASSESSMENT_AXIS_REQUIRED');
 }
 if(d.type==='intent'){
  requireValue(object(d.desired)&&Object.keys(d.desired).length>0&&['none','explicit_request','standing_delegation'].includes(d.authorization),'INTENT_FIELDS_REQUIRED');
  if(d.authorization!=='none')requireValue(fields(d,['authorization_basis','authorization_scope']),'AUTHORIZATION_SCOPE_REQUIRED');
 }
 if(d.type==='action'){
  requireValue(fields(d,['instance_id','management_unit','action','stage'])&&object(d.before)&&object(d.results),'ACTION_FIELDS_REQUIRED');
  requireValue(['prepared','submitted','files_changed','host_confirmed','verified','unknown','failed'].includes(d.stage),'INVALID_ACTION_STAGE');
  requireValue(['files','host','business'].every(k=>['unverified','passed','failed','unknown','not_applicable'].includes(d.results[k])),'ACTION_RESULT_REQUIRED');
  requireValue(typeof d.destructive==='boolean','ACTION_IMPACT_REQUIRED');
  if(d.destructive)requireValue(object(d.recovery)&&d.recovery.checked===true&&nonempty(d.recovery.location)&&nonempty(d.recovery.scope),'VERIFIED_RECOVERY_REQUIRED');
  if(d.stage==='verified')requireValue(Array.isArray(d.verification_required)&&d.verification_required.length>0&&d.verification_required.every(k=>['files','host','business'].includes(k)&&d.results[k]==='passed'),'VERIFIED_RESULT_REQUIRED');
 }
}
