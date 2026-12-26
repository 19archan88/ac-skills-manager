import recommendationModel from '../assets/web/recommendations.js';
import settingsModel from '../assets/web/settings-model.js';
import {settingsView} from './onboarding.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readState} from './state.mjs';
import {identities} from './queries.mjs';
import {impact,report,scoped} from './management.mjs';
const requireValue=(ok,code)=>{if(!ok)throw Error(code);};
export const operations=['install','invoke','dissect','edit','uncandidate','profile','organize','classify','improve','promote','candidate','remove','package','availability','compare','workflow','workflow_run','consolidate','impact','relationship','todo','environment','export','settings','inspect'];

export function validateDraft(d){
 requireValue(d&&['ac.skills.intent/1','ac.skills.intent/2'].includes(d.schema)&&typeof d.id==='string'&&d.id.length<=180,'INTENT_SCHEMA_REQUIRED');
 requireValue(operations.includes(d.operation)&&d.authorization==='none','DRAFT_IS_NOT_AUTHORIZATION');
 requireValue(d.scope&&['owner','environment','project'].every(k=>typeof d.scope[k]==='string'&&d.scope[k]&&d.scope[k]!=='*'),'EXPLICIT_SCOPE_REQUIRED');
 requireValue(Array.isArray(d.targets)&&(d.targets.length>0||['install','todo','environment','export','settings'].includes(d.operation))&&d.targets.length<=300,'INTENT_TARGETS_REQUIRED');
 const ids=new Set();for(const t of d.targets){requireValue(['record_id','subject_id','instance_id','management_unit','source_fingerprint'].every(k=>typeof t[k]==='string'&&t[k]),'INTENT_TARGET_REQUIRED');requireValue(!ids.has(t.record_id),'DUPLICATE_INTENT_TARGET');ids.add(t.record_id);}
 requireValue(d.changes&&typeof d.changes==='object'&&!Array.isArray(d.changes),'INTENT_CHANGES_REQUIRED');
 requireValue(!Object.keys(d).some(k=>!['schema','id','operation','authorization','scope','snapshot_date','targets','changes','invocation_prefix','related_records'].includes(k)),'UNKNOWN_INTENT_FIELD');
 if(d.schema==='ac.skills.intent/2'){
  const c=d.changes,nonempty=x=>typeof x==='string'&&x.trim()&&!/〔请填写[^〕]*〕/.test(x);
  if(d.operation==='install'){requireValue(d.targets.length===0,'INSTALL_NOT_EXISTING_TARGET');requireValue(!!c.recommendation!==Array.isArray(c.recommendations),'INSTALL_SOURCE_REQUIRED');const items=c.recommendations||[c.recommendation];requireValue(items.length>0&&items.length<=60,'INSTALL_BATCH_LIMIT');recommendationModel.normalize({schema:'ac.skills.recommendations/1',groups:[{id:'meta',title:'核对安装请求'}],items:items.map(i=>({...i,groups:['meta']}))});}
  if(['compare','workflow','consolidate'].includes(d.operation))requireValue(d.targets.length>=2,'MULTI_TARGETS_REQUIRED');
  if(['invoke','workflow_run'].includes(d.operation))requireValue(nonempty(c.task),'TASK_REQUIRED');
  if(d.operation==='workflow')requireValue(nonempty(c.goal)&&['auto','serial','parallel','conditional','fallback'].includes(c.pattern),'WORKFLOW_GOAL_REQUIRED');
  if(d.operation==='relationship')requireValue(d.targets.length===2&&nonempty(c.reason)&&['review','withdraw'].includes(c.decision),'RELATION_REVIEW_REQUIRED');
  if(d.operation==='todo')requireValue(['process','deferred','rejected','reported_done'].includes(c.decision)&&nonempty(c.title),'TODO_DECISION_REQUIRED');
  if(d.operation==='environment')requireValue(['inspect','later'].includes(c.choice),'ENVIRONMENT_CHOICE_REQUIRED');
  if(['organize','classify'].includes(d.operation))requireValue(Array.isArray(c.labels)&&c.labels.every(x=>['内置','平台','官方','元技能','精选','自建'].includes(x))&&(['add','remove','replace'].includes(c.mode)||d.operation==='classify'&&c.mode==='review'),'CLASSIFICATION_REQUIRED');
  if(d.operation==='dissect')requireValue(['flying','fast','slow'].includes(c.mode)&&c.dependency==='ac-paoding-skill'&&['text','html','md','html+md'].includes(c.format),'DISSECTION_CONTEXT_REQUIRED');
  if(d.operation==='settings'){if(c.settings_version===3)settingsModel.validateChanges(c);else settingsModel.validate(c.answers,c.settings_version||1);requireValue(nonempty(c.expected_fingerprint)&&c.host&&nonempty(c.host.id)&&nonempty(c.host.surface),'SETTINGS_CONTEXT_REQUIRED');}
  if(d.operation==='export')requireValue((['html','md','png','pdf'].includes(c.format)||Array.isArray(c.formats)&&c.formats.length>0&&c.formats.every(f=>['html','md','png','pdf'].includes(f)))&&['brief','full'].includes(c.detail),'EXPORT_FORMAT_REQUIRED');
  requireValue(Array.isArray(d.related_records)&&d.related_records.length<=100&&d.related_records.every(r=>nonempty(r.record_id)&&nonempty(r.source_fingerprint)),'RELATED_RECORDS_REQUIRED');
  if(['todo','relationship','workflow_run'].includes(d.operation))requireValue(d.related_records.length>0,'RELATED_TARGET_REQUIRED');
 }
 return d;
}

// Parsing a draft never executes it. The receiving Agent checks user authority
// and uses the actual host/state tools; supplied paths/commands are not trusted.
export function reviewDraft(d,records,context){
 validateDraft(d);requireValue(['owner','environment','project'].every(k=>d.scope[k]===context[k]),'INTENT_SCOPE_MISMATCH');
 if(d.operation==='settings')requireValue(settingsView(records,context,d.changes.host).fingerprint===d.changes.expected_fingerprint,'SETTINGS_SNAPSHOT_STALE');
 const rows=identities(records,context),targets=[];
 for(const t of d.targets){const found=rows.find(r=>r.record_id===t.record_id);requireValue(found&&found.subject_id===t.subject_id&&found.instance_id===t.instance_id&&found.management_unit===t.management_unit,'INTENT_TARGET_CHANGED');requireValue(crypto.createHash('sha256').update(JSON.stringify(found.record.data)).digest('hex')===t.source_fingerprint,'INTENT_SNAPSHOT_STALE');targets.push(found);}
 const related=(d.related_records??[]).map(ref=>{const r=records.find(r=>r.id===ref.record_id&&r.status==='active'&&scoped(r,context));requireValue(r,'RELATED_RECORD_CHANGED');requireValue(crypto.createHash('sha256').update(JSON.stringify(r.data)).digest('hex')===ref.source_fingerprint,'RELATED_SNAPSHOT_STALE');if(d.operation==='todo')requireValue(r.kind==='reminder','TODO_RECORD_REQUIRED');if(d.operation==='relationship')requireValue(r.data.type==='relationship','RELATION_RECORD_REQUIRED');if(d.operation==='workflow_run')requireValue(r.data.type==='workflow','WORKFLOW_RECORD_REQUIRED');return {record_id:r.id,type:r.data.type??r.kind};});
 const extraMembers=rows.filter(r=>targets.some(t=>t.management_unit===r.management_unit)&&!targets.some(t=>t.record_id===r.record_id)).map(({record,...r})=>r);
 const g=report(records,context),jobs=[...new Set([...g.edges.map(e=>e.job),...g.workflows.map(w=>w.job)])];
 const impacts=['remove','impact'].includes(d.operation)?targets.flatMap(t=>jobs.map(job=>impact(records,context,t.subject_id,job))):[];
 return {stage:'ready_for_agent_review',operation:d.operation,authorization:'none',targets:targets.map(({record,...r})=>r),related_records:related,additional_management_members:extraMembers,impacts,changes:d.changes,next:'Verify the actual human-sent text against this draft. Clarify conflicting edits. Use only current host capabilities and the authorized scope, save actual results with state.mjs, read back, and provide the updated inline view. Preparing, copying or filling never marks a todo complete or grants execution authority.',management_actions_submitted:false};
}

async function main(){const args=process.argv.slice(2),o={};for(let i=0;i<args.length;i++){requireValue(['--input','--state-parent','--context'].includes(args[i])&&path.isAbsolute(args[i+1]??''),'ABSOLUTE_ARGUMENT_REQUIRED');o[args[i].slice(2)]=args[++i];}requireValue(o.input&&o['state-parent']&&o.context,'INTENT_ARGUMENTS_REQUIRED');const read=p=>{requireValue(fs.statSync(p).size<=1048576,'INTENT_SIZE_LIMIT');return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));};console.log(JSON.stringify(reviewDraft(read(o.input),readState(o['state-parent']).records,read(o.context)),null,2));}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=1;});
