import crypto from 'node:crypto';

export const scoped=(r,c)=>['owner','environment','project'].every(k=>r.scope?.[k]===c[k]||r.scope?.[k]==='*');
export const isIdentity=r=>r.data?.type==='identity'||(r.kind==='skill'&&!r.data?.type&&typeof r.data?.location==='string');
export const isEvent=r=>['usage','feedback','action','monitor_receipt'].includes(r.data?.type);
export const safeViewId=id=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,179}$/.test(id)?id:'view-'+crypto.createHash('sha256').update(String(id)).digest('hex');
export const versionOf=r=>r.data.version??r.data.declarations?.version??r.data.evidence?.files?.find(x=>x.path===r.data.location)?.sha256??'unknown';
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
export function semanticRecord(r){const {updated_at,...rest}=r;const basis={...rest.basis};delete basis.at;if(rest.data?.presentation){rest.data={...rest.data};const {label,summary,keywords,...meaningful}=rest.data.presentation;
 if(meaningful.provenance){const {note,...source}=meaningful.provenance;
 if(Object.keys(source).length)meaningful.provenance=source;else delete meaningful.provenance;}
 if(Object.keys(meaningful).length)rest.data.presentation=meaningful;else delete rest.data.presentation;}if(isEvent(r)){rest.subject_refs=[...new Set([...(rest.subject_refs??[]),...rest.links])].sort();rest.links=[];}return JSON.stringify(stable({...rest,basis}));}

export function identities(records,context){
 const rows=records.filter(r=>r.status==='active'&&scoped(r,context)&&isIdentity(r));
 const counts=new Map();for(const r of rows){const id=r.data.subject_id??r.id;counts.set(id,(counts.get(id)??0)+1);}
 return rows.map(r=>{const d=r.data,subject_id=d.subject_id??r.id,instance_id=d.instance_id??r.id;return {record:r,record_id:r.id,subject_id,instance_id,id:safeViewId(counts.get(subject_id)>1?'instance-'+r.id:subject_id),management_unit:d.management?.unit??instance_id};});
}

export function adviceQuery(records,context,{now=new Date().toISOString()}={}){
 const rows=records.filter(r=>r.status==='active'&&scoped(r,context));
 const rank={now:0,next:1,later:2};const byPriority=(a,b)=>(rank[a.priority]??1)-(rank[b.priority]??1)||String(a.record_id).localeCompare(String(b.record_id));
 const advice=rows.filter(r=>['recommendation','proposal'].includes(r.data?.type)).map(r=>({record_id:r.id,...r.data}));
 // Decided items are never reopened by a query. New evidence requires a recorded transition.
 const open=advice.filter(d=>['proposed','accepted'].includes(d.stage)).sort(byPriority);
 const unique=list=>{const seen=new Set();return list.filter(d=>{const key=JSON.stringify([d.type,d.subject_id,d.instance_id??null,d.job,d.dedup_key]);if(seen.has(key))return false;seen.add(key);return true;});};
 const current=unique(open.filter(d=>d.type==='recommendation'));
 const followups=unique(records.filter(r=>scoped(r,context)&&['active','pending'].includes(r.status)&&['recommendation','proposal'].includes(r.data?.type)&&['implemented','executed'].includes(r.data.stage)).map(r=>({record_id:r.id,record_status:r.status,...r.data}))).sort(byPriority);
 const todos=unique(open.filter(d=>d.type==='proposal'||['optimize','repair','combine','consolidate','replace','disable','archive','remove'].includes(d.action))).map(d=>({id:d.record_id,subject_id:d.subject_id,kind:d.type,action:d.action,title:d.title??d.action??'改进',next:d.next_step??d.verification,evidence:d.evidence_refs?.join('；'),priority:d.priority??'next'}));
 for(const r of rows.filter(r=>r.kind==='reminder'&&!r.data?.type)){
  const d=r.data;
  if(d.completed===true||d.status==='non_blocking'||['deferred','rejected','completed','resolved','withdrawn'].includes(d.stage)||d.deferred===true)continue;
  if(d.not_before&&(!Number.isFinite(Date.parse(d.not_before))||Date.parse(d.not_before)>Date.parse(now)))continue;
  if(d.notify_when&&d.trigger_satisfied!==true)continue;
  const next=d.next_step??d.next??(d.trigger_satisfied===true?d.revisit:null);
  if(!next)continue;
  todos.push({id:r.id,subject_id:d.subject_id,kind:'reminder',title:d.title??d.topic??d.reason??d.summary??'待核对',next,evidence:d.evidence_ref??r.basis?.statement,priority:d.priority??'next'});
 }
 return {current,open:unique(open),followups,todos:todos.sort(byPriority)};
}

export function usageSummary(records,context,subject,{now=new Date().toISOString(),windowDays=30,instance_id}={}){
 const end=Date.parse(now),start=end-windowDays*86400000,events=[],seen=new Set();
 for(const r of records){const d=r.data;if(!scoped(r,context)||r.status!=='active'||d?.type!=='usage'||d.subject_id!==subject||d.retracted===true)continue;
  if(instance_id&&d.instance_id!==instance_id)continue;
  if(d.participation!=='observed')continue;
  // A save time cannot stand in for an occurrence time.
  const t=Date.parse(d.occurred_at);if(!Number.isFinite(t)||t<start||t>end)continue;
  const key=JSON.stringify([d.subject_id,d.instance_id??null,d.run_id,d.job]);if(seen.has(key))continue;seen.add(key);events.push({id:r.id,...d});
 }
 const coverage=records.find(r=>r.status==='active'&&scoped(r,context)&&r.data?.type==='usage_coverage'&&r.data.subject_id===subject&&r.data.complete===true&&r.data.evidence_ref&&Date.parse(r.data.from)<=start&&Date.parse(r.data.to)>=end&&r.data.instance_id===instance_id);
 return {observed_count:events.length,complete:!!coverage,usage_count:coverage?events.length:null,window_days:windowDays,from:new Date(start).toISOString(),to:new Date(end).toISOString(),evidence_refs:events.map(e=>e.evidence_ref),coverage_evidence:coverage?.data.evidence_ref??null,untimed_events:records.filter(r=>r.status==='active'&&scoped(r,context)&&r.data?.type==='usage'&&r.data.subject_id===subject&&!Number.isFinite(Date.parse(r.data.occurred_at))).length};
}

export function portfolioQuery(records,context,job){
 const active=records.filter(r=>r.status==='active'&&scoped(r,context));
 const capabilities=active.filter(r=>r.data?.type==='capability'&&(!job||r.data.job===job)).map(r=>({record_id:r.id,...r.data}));
 const workflows=active.filter(r=>r.data?.type==='workflow'&&(!job||r.data.job===job)).map(r=>({record_id:r.id,...r.data}));
 const assessments=active.filter(r=>r.data?.type==='assessment'&&(!job||r.data.job===job)).map(r=>({record_id:r.id,...r.data}));
 const intents=active.filter(r=>r.data?.type==='intent').map(r=>({record_id:r.id,...r.data}));
 return {job:job??null,capabilities,workflows,assessments,intents,coverage:'saved_records_only',ordinary_assistant_and_tools:'Compare these alternatives for the actual job; absence from this map is not proof of a capability gap.'};
}
