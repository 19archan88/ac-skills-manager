import recommendationModel from '../assets/web/recommendations.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {settingsView} from './onboarding.mjs';
import {normalizeBrand} from './brand-assets.mjs';
import {readState} from './state.mjs';
import {report,scoped} from './management.mjs';
import {identities,safeViewId,usageSummary} from './queries.mjs';

const web=fileURLToPath(new URL('../assets/web/',import.meta.url));
const iconMap=JSON.parse(fs.readFileSync(path.join(web,'icons.json'),'utf8'));
const defaultRecommendations=JSON.parse(fs.readFileSync(new URL('../assets/recommendations.json',import.meta.url),'utf8'));
const categories=['内置','平台','官方','元技能','精选','自建'];
const labels={builtin:'内置',platform:'平台',official:'官方',meta:'元技能',curated:'精选',self_created:'自建'};
const actions={retain:'保留',optimize:'优化',repair:'修复',observe:'观察',combine:'组合',consolidate:'整合',replace:'替换',disable:'停用',archive:'归档',remove:'移除'};
const relationLabels={depends_on:'依赖',optional_depends_on:'可选依赖',overlaps:'功能相似',complements:'互补',same_category:'同类',same_scenario:'同场景',hands_off_to:'交接',parallel_with:'并行候选',managed_with:'同管理单元',precedes:'先后',invokes:'按任务调用',derived_from:'衍生',alternative_to:'替代候选',supersedes:'取代'};
const requireValue=(x,m)=>{if(!x)throw Error(m);};
const text=(v,fallback='',limit=4000)=>typeof v==='string'?v.slice(0,limit):fallback;
const safeId=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,179}$/.test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(v)&&Number.isFinite(Date.parse(v))?v:null;
const chooseIcon=s=>{if(typeof s.icon==='string'&&Object.hasOwn(iconMap,s.icon))return s.icon;const name=(s.name+' '+s.use).toLowerCase();const groups=[[/pdf|文档|document|word/,'file-text'],[/sheet|表格|excel/,'table-2'],[/image|图片|图像/,'image'],[/web|site|网页/,'globe'],[/skill|技能|manager/,'waypoints'],[/news|新闻|book|阅读/,'book-open'],[/present|幻灯|slide/,'layout-template'],[/tool|plugin|工具/,'plug']];return groups.map(([re,id])=>re.test(name)&&Object.hasOwn(iconMap,id)?id:null).find(Boolean)??'compass';};
const directedRelations=new Set(['depends_on','optional_depends_on','hands_off_to','precedes','invokes','derived_from','supersedes','requires_tool','requires_service','requires_runtime','requires_capability','covers','produces','accepts','serves_job']);
const list=x=>Array.isArray(x)?x:[];

// Presentation input is data, never a source of executable markup or authorization.
export function normalizeDashboard(input){
 requireValue(input&&[1,2].includes(input.schema_version)&&Array.isArray(input.skills),'DASHBOARD_SCHEMA_REQUIRED');
 requireValue(input.skills.length<=300,'DASHBOARD_LIMIT_300');
 const ids=new Set();
 const skills=input.skills.map(s=>{requireValue(safeId(s.id)&&!ids.has(s.id),'UNIQUE_SAFE_ID_REQUIRED');ids.add(s.id);requireValue(typeof s.name==='string'&&s.name.trim()&&s.name.length<=160,'ORIGINAL_NAME_REQUIRED');
  const cats=[...new Set((s.cats??[]).filter(c=>categories.includes(c)))];
  const installed=date(s.installed_at)&&text(s.install_evidence)?s.installed_at:null;
  const usage=Number.isInteger(s.usage_count)&&s.usage_count>=0&&s.usage_complete===true&&s.usage_window_days===30&&text(s.usage_evidence)?s.usage_count:null;
  const result={install_scope:text(s.install_scope,"范围待核",30),id:s.id,name:s.name,label:text(s.label,s.name,100),group:text(s.group,'未归场景',100),cats,candidate:s.candidate===true||s.adoption==='candidate',adoption:['candidate','adopted','conflict'].includes(s.adoption)?s.adoption:'unconfirmed',visible:s.visible===true,visibility_known:typeof s.visible==='boolean',presence:text(s.presence,'unknown',80),use:text(s.use,'用途待补'),action:text(s.action,'观察',80),why:text(s.why,'证据待补，先核对主说明与实际任务。'),next:text(s.next,'在下次相关任务核对适配条件。'),source:text(s.source,'来源待核'),package:text(s.package,null,120),package_version:text(s.package_version,null,80),version:text(s.version,null,80),installed_at:installed,usage_count:usage,icon:s.icon,brand:normalizeBrand(s.brand),subject_id:text(s.subject_id,s.id,12000),instance_id:text(s.instance_id,s.id,12000),record_id:text(s.record_id,s.id,180),management_unit:text(s.management_unit,s.package??s.instance_id??s.id,12000),location:text(s.location),installation_state:text(s.installation_state,'unknown'),pending:list(s.pending),scenes:list(s.scenes),capabilities:list(s.capabilities),assessments:list(s.assessments),intents:list(s.intents),workflow_refs:list(s.workflow_refs),effect_followups:list(s.effect_followups),usage_observation:s.usage_observation??null,actual:s.actual??{},note:text(s.note),evidence_refs:list(s.evidence_refs),source_fingerprint:text(s.source_fingerprint,null,128)};
  result.summary=text(s.summary,'',120);result.keywords=text(s.keywords,'',40);result.provenance=s.provenance?{label:text(s.provenance.label,'来源待核',80),note:text(s.provenance.note,'',120),evidence:text(s.provenance.evidence,'',800)}:null;
  result.source_ref=s.source_ref?{repository:text(s.source_ref.repository),path:text(s.source_ref.path)}:null;result.automatic_cats=list(s.automatic_cats??s.cats).filter(c=>categories.includes(c));result.category_overrides=s.category_overrides??{};result.display_name=text(s.display_name);result.title=text(s.title);
  if(s.health?.label)result.health={label:text(s.health.label,'待核实',20),reason:text(s.health.reason,'',240),level:text(s.health.level,'notice',12),facts:list(s.health.facts).map(x=>text(x,'',80)),at:s.health.at||null};
  result.visibility_known=s.visibility_known===false?false:typeof s.visible==='boolean';
  result.install_evidence=installed?text(s.install_evidence):null;
  result.usage_complete=usage!==null;result.usage_window_days=usage!==null?30:null;result.usage_evidence=usage!==null?text(s.usage_evidence):null;
  result.icon=chooseIcon(result);result.icon_mark=text(s.icon_mark,crypto.createHash('sha256').update(s.id).digest('hex').slice(0,4).toUpperCase(),8);return result;
 });
 const graphNodes=list(input.graph_nodes).map(n=>{requireValue(safeId(n.id)&&!ids.has(n.id),'UNIQUE_SAFE_ID_REQUIRED');ids.add(n.id);return {id:n.id,name:text(n.name,n.id,160),label:text(n.label,n.name??n.id,100),node_type:text(n.node_type,'unknown'),group:text(n.group,'关联对象'),cats:[],use:text(n.use),why:text(n.why,'仅据已保存关系展示'),action:'核对',icon:chooseIcon(n),evidence_ref:text(n.evidence_ref),instance_ids:list(n.instance_ids)};});requireValue(graphNodes.length<=300,'GRAPH_NODE_LIMIT');
 const relations=list(input.relations).map(raw=>{const e=Array.isArray(raw)?raw:[raw.source,raw.target,raw.label??relationLabels[raw.relation]??raw.relation,raw.style,raw];requireValue(e.length>=3&&ids.has(e[0])&&ids.has(e[1]),'RELATION_ENDPOINT_REQUIRED');const m=e[4]??{};return [e[0],e[1],text(e[2],'关系待核',200),['family','flow','complement'].includes(e[3])?e[3]:'complement',{id:text(m.id),relation:text(m.relation,'legacy_unspecified'),directed:typeof m.directed==='boolean'?m.directed:directedRelations.has(m.relation),job:text(m.job,'未记录任务范围'),environment:text(m.environment,'未知'),evidence_status:text(m.evidence_status,'unknown'),evidence_ref:text(m.evidence_ref,'未记录'),source_version:text(m.source_version,'unknown'),target_version:text(m.target_version,'unknown'),version_status:text(m.version_status,'unknown'),observed_at:text(m.observed_at),record_fingerprint:text(m.record_fingerprint),conditions:list(m.conditions)}];});
 requireValue(relations.length<=2000,'RELATION_LIMIT');
 const todoIds=new Set();const todos=(input.todos??[]).map(t=>{requireValue(safeId(t.id)&&!todoIds.has(t.id),'UNIQUE_TODO_ID_REQUIRED');todoIds.add(t.id);return {id:t.id,title:text(t.title,'待办',200),note:text(t.note,'',300),next:text(t.next),evidence:text(t.evidence),record_id:text(t.record_id,t.id,180),subject_id:text(t.subject_id),subject_ids:list(t.subject_ids),action:text(t.action),priority:text(t.priority,'next'),source_fingerprint:text(t.source_fingerprint)};});
 requireValue(todos.length<=300,'TODO_LIMIT_300');
 return {schema_version:2,checkup:input.checkup??null,read_only:input.read_only===true,view_state:input.view_state??null,snapshot_date:date(input.snapshot_date),coverage:text(input.coverage,'已提供的数据'),scope:input.scope??null,counts:{skills:new Set(skills.map(s=>s.subject_id)).size,instances:skills.length,management_units:new Set(skills.map(s=>s.management_unit)).size},recommendations:recommendationModel.normalize(input.recommendations??defaultRecommendations),skills,graph_nodes:graphNodes,relations,todos,effect_followups:list(input.effect_followups),unknown_relations:list(input.unknown_relations),host:input.host??{invocation_prefix:null},environment_profile:input.environment_profile??null,environment_decision:input.environment_decision??null,settings:input.settings??null,archive:input.archive??null,management_log:list(input.management_log)};
}

// Scope and relation freshness follow the existing governance engine. Annotations
// enrich presentation only; they cannot replace identity, categories or evidence.
export function dashboardFromRecords(records,context,annotations={},options={}){
 const graph=report(records,context),active=records.filter(r=>r.status==='active'&&scoped(r,context));
 const subjects=identities(records,context),now=options.now??new Date().toISOString();
 const skills=subjects.map(({record:r,...keys})=>{const d=r.data,id=keys.subject_id,a=annotations[keys.id]??annotations[id]??{},caps=graph.capabilities.filter(c=>c.subject_id===id),cap=caps[0];
  const advice=graph.current_recommendations.find(x=>x.subject_id===id&&(!x.instance_id||x.instance_id===keys.instance_id)),inputs=cap?.inputs?.join('、'),outputs=cap?.outputs?.join('、'),usage=usageSummary(records,context,id,{now,instance_id:subjects.filter(s=>s.subject_id===id).length>1?keys.instance_id:undefined});
  const observed=(d.evidence?.files??[]).some(f=>f.path===d.location&&f.sha256);
  const meta=d.presentation??{};
  const provenance=meta.provenance??a.provenance??(d.publisher?.declared?{label:d.publisher.declared,note:'声明来源',evidence:d.publisher.verification}:null);
  const summary=meta.summary||a.summary||(inputs&&outputs?inputs+' → '+outputs:a.use||cap?.job||d.description||'用途待补');
  return {...keys,summary,keywords:meta.keywords||a.keywords||a.group||cap?.job||'场景待核',provenance,name:d.name??d.label??r.id,label:d.presentation?.label??a.label??d.title??d.name,cats:(d.classification?.labels??[]).map(c=>labels[c]).filter(Boolean),automatic_cats:(d.classification?.automatic_labels??d.classification?.labels??[]).map(c=>labels[c]).filter(Boolean),category_overrides:d.classification?.user_overrides||{},display_name:d.display_name??d.declarations?.display_name,title:d.title,candidate:d.classification?.adoption==='candidate',adoption:d.classification?.adoption,pending:d.classification?.pending,visible:d.session_visible,presence:d.presence??(observed?'observed_file':'unknown'),installation_state:d.classification?.installation_state??d.installation_state??'unknown',location:d.location,source_ref:d.source_ref,source:typeof d.management?.unit==='string'?'插件 / '+d.management.unit:d.location,package:['package','plugin_member'].includes(d.management?.kind)?d.management.unit:null,version:d.version??d.declarations?.version,package_version:d.package_version,group:meta.keywords??a.group??cap?.job??'未归场景',scenes:a.scenes??caps.map(c=>c.job),use:a.use??(inputs&&outputs?inputs+' → '+outputs:cap?.job??d.description),action:actions[advice?.action]??'观察',why:advice?.rationale??'尚无有效管理建议；按当前任务补证。',next:advice?.next_step??advice?.verification??'下次相关任务复核。',icon:a.icon,brand:d.presentation?.brand??a.brand,note:d.presentation?.note??d.note??a.note,installed_at:d.installed_at,install_evidence:d.install_evidence,usage_count:usage.usage_count,usage_complete:usage.complete,usage_window_days:30,usage_evidence:usage.coverage_evidence,usage_observation:usage,capabilities:caps,assessments:graph.assessments.filter(x=>x.subject_id===id),intents:graph.intents.filter(x=>x.subject_id===id),actual:d.actual??{},workflow_refs:graph.workflows.filter(w=>w.steps.some(s=>s.subject_id===id)).map(w=>({...w,record_fingerprint:crypto.createHash('sha256').update(JSON.stringify(records.find(r=>r.id===w.record_id).data)).digest('hex')})),effect_followups:graph.effect_followups.filter(x=>x.subject_id===id),evidence_refs:advice?.evidence_refs??[],source_fingerprint:crypto.createHash('sha256').update(JSON.stringify(d)).digest('hex')};
 });
 const endpoint=new Map(),graphNodes=[];for(const n of graph.nodes){const instances=skills.filter(s=>s.subject_id===n.id);if(instances.length===1){endpoint.set(n.id,instances[0].id);continue;}const id=safeViewId('node-'+n.id);endpoint.set(n.id,id);graphNodes.push({id,name:n.name,label:n.name,node_type:n.node_type,group:n.node_type,use:instances.length?instances.length+'处安装实例':'',instance_ids:instances.map(s=>s.id),evidence_ref:n.record_ids?.join('；')??n.record_id});}
 const relations=graph.edges.map(e=>({...e,record_fingerprint:crypto.createHash('sha256').update(JSON.stringify(records.find(r=>r.id===e.id).data)).digest('hex'),source:e.source_instance_id?skills.find(s=>s.subject_id===e.source&&s.instance_id===e.source_instance_id)?.id:endpoint.get(e.source),target:e.target_instance_id?skills.find(s=>s.subject_id===e.target&&s.instance_id===e.target_instance_id)?.id:endpoint.get(e.target),label:relationLabels[e.relation]??e.relation,directed:directedRelations.has(e.relation),style:['same_category','same_scenario','overlaps','managed_with','parallel_with'].includes(e.relation)?'family':['hands_off_to','precedes','invokes','depends_on'].includes(e.relation)?'flow':'complement'}));
 for(const w of graph.workflows)for(const step of w.steps??[])if(endpoint.has(step.subject_id))relations.push({id:w.record_id+':'+step.id,source:endpoint.get(w.subject_id),target:endpoint.get(step.subject_id),label:'工作流步骤',relation:'workflow_step',style:'flow',directed:true,job:w.job,environment:context.environment,evidence_status:w.evidence_status==='observed'?'observed':w.evidence_status==='static_supported'?'static_supported':'inferred',evidence_ref:w.evidence_ref,conditions:['步骤记录，不代表已经调用或执行']});
 for(const n of graphNodes)for(const id of n.instance_ids)relations.push({source:n.id,target:id,label:'安装实例',relation:'installation_instance',style:'family',directed:false,evidence_status:'declared',evidence_ref:n.evidence_ref});
 const todos=graph.todos.map(a=>({id:safeViewId(a.id),record_id:a.id,subject_id:a.subject_id,action:a.action,priority:a.priority,source_fingerprint:records.find(r=>r.id===a.id)?crypto.createHash('sha256').update(JSON.stringify(records.find(r=>r.id===a.id).data)).digest('hex'):null,title:a.kind==='reminder'?a.title:(skills.find(s=>s.subject_id===a.subject_id)?.label??'技能')+' · '+(actions[a.title]??a.title),note:a.priority==='now'?'现在':a.priority==='later'?'以后':'下一步',next:a.next,evidence:a.evidence}));
 return normalizeDashboard({schema_version:2,skills,graph_nodes:graphNodes,relations,todos,scope:context,settings:settingsView(records,context,options.host||{}),archive:options.archive||null,management_log:[],host:options.host??{invocation_prefix:null},environment_profile:active.filter(r=>r.data?.type==='environment_profile'&&(!options.host?.id||r.data.host.id===options.host.id)&&(!options.host?.surface||r.data.host.surface===options.host.surface)&&(!options.host?.version||r.data.host.version===options.host.version)).at(-1)?.data??null,environment_decision:active.filter(r=>r.kind==='decision'&&r.data?.category==='environment_setup'&&r.data.host_id===options.host?.id&&r.data.surface===options.host?.surface&&r.data.version===options.host?.version).at(-1)?.data??null,effect_followups:graph.effect_followups,unknown_relations:graph.unknown_relations,snapshot_date:now,coverage:'当前管理范围的有效档案，不代表实时全盘扫描'});
}

const json=v=>JSON.stringify(v).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
export function renderDashboard(input,{fragment=false}={}){
 const payload={...normalizeDashboard(input),presentation_mode:fragment?'inline':'offline'},css=(fs.readFileSync(path.join(web,'dashboard.css'),'utf8')+'\n'+fs.readFileSync(path.join(web,'list-layout.css'),'utf8')),shell=fs.readFileSync(path.join(web,'dashboard.html'),'utf8'),js=['settings-model.js','prompt-transfer.js','action-model.js','binary.js','vendor/html2canvas.min.js','page-export.js','recommendations.js','list-model.js','impact.js','graph-sphere.js','dashboard.js'].map(n=>fs.readFileSync(path.join(web,n),'utf8')).join('\n');
 const content='<div id="skill-family" aria-label="技能小管家"><style>'+css+'</style>'+shell+'<script type="application/json" id="ac-manager-data">'+json(payload)+'</script><script type="application/json" id="ac-manager-icons">'+json(iconMap)+'</script><script>'+js.replaceAll('</script','<\\/script')+'</script></div>';
 if(fragment)return content;
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; frame-src about: blob:; base-uri \'none\'; form-action \'none\'"><title>技能小管家</title><style>html{color-scheme:light dark}body{margin:0}</style></head><body>'+content+'</body></html>';
}

async function main(){
 const args=process.argv.slice(2);if(args.includes('--help')){console.log('node dashboard.mjs --input ABS_JSON --output ABS_HTML [--fragment]\nnode dashboard.mjs --state-parent ABS_DIR --context ABS_JSON --output ABS_HTML [--annotations ABS_JSON] [--roots ABS_JSON] [--fragment]');return;}
 const opts={};for(let i=0;i<args.length;i++){if(args[i]==='--fragment'){opts.fragment=true;continue;}requireValue(['--input','--output','--state-parent','--context','--annotations','--roots'].includes(args[i])&&args[i+1],'ARGUMENT_REQUIRED');opts[args[i].slice(2)]=args[++i];}
 for(const [k,v] of Object.entries(opts))if(typeof v==='string')requireValue(path.isAbsolute(v),'ABSOLUTE_PATH_REQUIRED:'+k);
 requireValue(opts.output&&!!opts.input!==!!opts['state-parent'],'INPUT_OR_STATE_REQUIRED');
 const read=p=>{requireValue(fs.statSync(p).size<=8*1024*1024,'INPUT_SIZE_LIMIT');return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));};
 const context=opts.context?read(opts.context):null;
 const input=opts.input?read(opts.input):dashboardFromRecords(readState(opts['state-parent']).records,context,opts.annotations?read(opts.annotations):{},{host:context.host});
 if(opts.roots){
  requireValue(opts['state-parent']&&!opts.input,'CHECKUP_REQUIRES_ARCHIVE');
  const {inspectSkills}=await import('./checkup.mjs');
  inspectSkills(input,read(opts.roots),readState(opts['state-parent']).records);
  input.archive={...input.archive,skill_version:'1.20.0',inventory_verified_at:input.checkup.at};
 }
 // Exclusive creation avoids silently replacing a previous report or linked target.
 const output=path.resolve(opts.output);requireValue(fs.statSync(path.dirname(output)).isDirectory(),'OUTPUT_PARENT_REQUIRED');
 fs.writeFileSync(output,renderDashboard(input,{fragment:opts.fragment===true}),{flag:'wx'});console.log(JSON.stringify({ok:true,output,skills:input.skills.length,offline:true,management_actions_submitted:false}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=1;});
