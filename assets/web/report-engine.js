;(function(scope){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=v=>typeof v==='string'?v:typeof v==='number'?String(v):'';
const arr=v=>Array.isArray(v)?v:[];
const join=v=>arr(v).map(text).filter(Boolean).join('、');
const cats=['内置','平台','官方','元技能','精选','自建'];
const status=v=>({unknown:'未知',supported:'有依据支持',attention:'需留意',failed:'未通过',stale:'待复核',proposed:'方案',static_supported:'静态支持',observed:'实际观察',declared:'已声明',inferred:'推测',reported:'用户报告',withdrawn:'已撤回'})[v]||v;
function buildReport(data,{ids=null,detail='brief',rangeLabel='全部技能'}={}){
 if(!data||!Array.isArray(data.skills))throw Error('REPORT_DATA_REQUIRED');
 if(ids!==null&&(!Array.isArray(ids)||ids.some(id=>!data.skills.some(s=>s.id===id))))throw Error('REPORT_SELECTION_CHANGED');
 const selected=ids===null?data.skills:data.skills.filter(s=>ids.includes(s.id)),keys=new Set(selected.map(s=>s.id)),subjects=new Set(selected.map(s=>s.subject_id||s.id));
 const nodes=[...data.skills,...arr(data.graph_nodes)],byId=new Map(nodes.map(n=>[n.id,n]));
 const relations=arr(data.relations).filter(e=>keys.has(e[0])||keys.has(e[1]));
 const todos=arr(data.todos).filter(t=>ids===null||subjects.has(t.subject_id)||arr(t.subject_ids).some(id=>subjects.has(id)));
 const b=[];const add=(kind,value)=>{if(value)b.push({kind,text:String(value)});};
 let stamp=data.snapshot_date||'未记录';if(data.snapshot_date&&Number.isFinite(Date.parse(data.snapshot_date))){const zone=data.host?.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone;stamp=new Intl.DateTimeFormat('zh-CN',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(new Date(data.snapshot_date))+'（'+zone+'）';}
 add('title','技能小管家 · 管理报告');add('meta','数据快照：'+stamp+'　范围：'+rangeLabel+'　深度：'+(detail==='full'?'完整分析':'精要分析'));
 add('meta',data.coverage||'依据已提供的技能档案；不代表实时扫描或完整使用记录。');
 add('heading','概况与待办');add('body',subjects.size+'项技能，'+selected.length+'处安装记录，'+new Set(selected.map(s=>s.management_unit||s.id)).size+'个管理对象。');
 add('body',cats.map(c=>c+'：'+selected.filter(s=>arr(s.cats).includes(c)).length).join('；')+'；候选：'+selected.filter(s=>s.candidate).length+'。分类可能重叠，总数按身份去重。');
 if(!todos.length)add('body','本范围暂无已记录待办。');
 for(const t of todos){add('subheading',t.title);add('body','下一步：'+(t.next||'先核对具体事项')+'。');if(t.evidence)add('body','依据：'+t.evidence);}
 add('heading','逐项分析');if(!selected.length)add('body','本范围暂无技能。');
 selected.forEach((s,i)=>{
  add('subheading',(i+1)+'．'+s.name+(s.label&&s.label!==s.name?'　'+s.label:''));
  add('body','类型：'+(join(s.cats)||'待确认')+(s.candidate?'；候选':'')+'。用途：'+(s.use||'待补充'));
  add('body','主建议：'+(s.action||'观察')+'。'+(s.why||'依据不足，先核对实际需求。'));add('body','下一步：'+(s.next||'结合实际任务核对适配条件。'));
  if(detail!=='full')return;
  add('body','技能版本：'+(s.version||'未知')+'；安装时间：'+(s.installed_at||'未知')+'；使用频率：'+(s.usage_count===null||s.usage_count===undefined?'未知':'近30天 '+s.usage_count+' 次')+'。');
  if(s.instance_id||s.management_unit)add('body','安装实例：'+(s.instance_id||'未记录')+'；管理单元：'+(s.management_unit||'未记录')+'。');
  for(const [k,v] of [[s.location===s.source?'来源与维护位置':'来源',s.source],['维护位置',s.location===s.source?'':s.location],['个人备注',s.note],['依据',join(s.evidence_refs)]])if(v)add('body',k+'：'+v);
  for(const c of arr(s.capabilities)){add('body','能力场景：'+c.job+'；输入：'+(join(c.inputs)||'未记录')+'；产物：'+(join(c.outputs)||'未记录')+'。');if(arr(c.conditions).length)add('body','条件：'+join(c.conditions));if(arr(c.boundaries).length)add('body','边界：'+join(c.boundaries));if(c.evidence_ref)add('body','能力依据：'+c.evidence_ref);}
  for(const a of arr(s.assessments)){add('body','五轴判断：'+a.job+'；版本：'+a.version_ref);for(const [k,v] of Object.entries(a.axes||{}))add('body',({trust:'来路',risk:'影响',health:'健康',quality:'效果',fit:'适配'})[k]+'：'+v.summary+'（'+status(v.status)+'）');if(a.evidence_ref)add('body','评估依据：'+a.evidence_ref);}
  for(const intent of arr(s.intents))add('body','已记录期望：'+JSON.stringify(intent.desired)+'；依据：'+(intent.authorization_basis||'不包含操作授权'));
  for(const f of arr(s.effect_followups))add('body','实施后观察：'+(f.change||f.rationale||'')+'；核对方式：'+(f.verification||'待补充'));
 });
 add('heading','关系与工作流');if(!relations.length)add('body','本范围暂无已记录连线；不代表没有依赖。');
 for(const e of relations){const m=e[4]||{},external=!keys.has(e[0])||!keys.has(e[1]);add('body',(byId.get(e[0])?.name||e[0])+(m.directed?' → ':' ↔ ')+(byId.get(e[1])?.name||e[1])+'：'+e[2]+(external?'（含范围外关联对象）':''));if(detail==='full')add('body','任务：'+(m.job||'未记录')+'；证据：'+status(m.evidence_status||'unknown')+'；出处：'+(m.evidence_ref||'未记录')+'；条件：'+(join(m.conditions)||'未单独记录')+'；版本：'+status(m.source_version||'unknown')+' → '+status(m.target_version||'unknown'));}
 const workflows=new Map();for(const s of selected)for(const w of arr(s.workflow_refs))workflows.set(w.record_id||w.subject_id,w);
 const subjectName=id=>data.skills.find(s=>(s.subject_id||s.id)===id)?.name||byId.get(id)?.name||id;
 for(const w of workflows.values()){add('subheading',w.job);for(const step of arr(w.steps))add('body',step.id+'．'+subjectName(step.subject_id)+'：'+step.input_contract+' → '+step.output_contract+'；前置：'+(join(step.depends_on)||'无已记录前置'));add('body','核验：'+w.verification+'；替代：'+w.fallback+'；证据：'+status(w.evidence_status)+'。');}
 if(arr(data.unknown_relations).length)add('body','另有'+data.unknown_relations.length+'条关系待核对，未据此认定当前依赖或工作流可运行。');
 add('closing','每一个技能，都是点燃创造的星星之火。');add('meta','作者：阿昌 丨 公众号：阿昌正传');
 if(b.reduce((n,x)=>n+x.text.length,0)>2000000)throw Error('REPORT_TOO_LARGE_SELECT_SMALLER_RANGE');
 return {schema:'ac.skills.report/1',snapshot_date:data.snapshot_date,range:rangeLabel,detail,skill_count:subjects.size,instance_count:selected.length,blocks:b};
}
function markdown(report){return report.blocks.map(b=>({title:'# ',heading:'## ',subheading:'### ',meta:'',body:'',closing:'> '}[b.kind]||'')+b.text.replaceAll('\r','').replaceAll('\u0000','')).join('\n\n')+'\n';}
function html(report){const tag={title:'h1',heading:'h2',subheading:'h3',meta:'small',body:'p',closing:'blockquote'};return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>技能管理报告</title><style>body{margin:0;background:#ebe7df;color:#293f3b;font:16px/1.85 "Microsoft YaHei",sans-serif}main{max-width:920px;margin:auto;background:#fbfaf6;padding:48px}h1,h2,h3,blockquote{font-family:"SimSun",serif}h1{font-size:32px}h2{margin-top:36px;padding-top:24px;border-top:1px solid #d7d7ca}h3{margin-top:28px}p,small{overflow-wrap:anywhere;white-space:pre-wrap}small{display:block;color:#626d66;font-size:13px;margin:10px 0}blockquote{margin:36px 0 12px;font-size:20px}@media(max-width:600px){main{padding:24px}}@media print{body{background:white}main{padding:0}h2,h3{break-after:avoid}p{orphans:3;widows:3}}</style></head><body><main>'+report.blocks.map(b=>'<'+tag[b.kind]+'>'+esc(b.text)+'</'+tag[b.kind]+'>').join('')+'</main></body></html>';}
function layout(report,document){
 const c=document.createElement('canvas'),ctx=c.getContext('2d');if(!ctx)throw Error('CANVAS_UNAVAILABLE');
 const W=1000,H=1414,left=70,width=860,bottom=1310,pages=[[]];let y=120;
 for(const block of report.blocks){const size={title:38,heading:29,subheading:23,meta:17,body:20,closing:25}[block.kind],line=size*1.65,gap=['heading','subheading'].includes(block.kind)?24:12,font=(['title','heading','subheading'].includes(block.kind)?'600 ':'400 ')+size+'px '+(['title','heading','closing'].includes(block.kind)?'"SimSun",serif':'"Microsoft YaHei",sans-serif');ctx.font=font;
  const lines=[];for(const para of block.text.split('\n')){let current='';for(const char of Array.from(para)){if(current&&ctx.measureText(current+char).width>width){lines.push(current);current='';}current+=char;}lines.push(current);}
  if(['heading','subheading'].includes(block.kind)&&y+gap+line*2.5>bottom){pages.push([]);y=120;}y+=gap;
  if(lines.length>1&&y+line*2>bottom){pages.push([]);y=120;}
  for(let i=0;i<lines.length;i++){if(y+line>bottom||(lines.length-i===2&&y+line*2>bottom)){pages.push([]);y=120;}if(pages.length>100)throw Error('REPORT_PAGE_LIMIT_USE_HTML_OR_SMALLER_RANGE');pages.at(-1).push({text:lines[i],x:left,y:y+size,font,color:block.kind==='meta'?'#626d66':'#293f3b'});y+=line;}
 }
 c.width=0;return {width:W,height:H,pages};
}
async function raster(plan,index,document,mime){const c=document.createElement('canvas');c.width=plan.width;c.height=plan.height;const ctx=c.getContext('2d');ctx.fillStyle='#fbfaf6';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#626d66';ctx.font='16px "Microsoft YaHei",sans-serif';ctx.fillText('技能小管家 · 管理报告',70,65);for(const cmd of plan.pages[index]){ctx.font=cmd.font;ctx.fillStyle=cmd.color;ctx.fillText(cmd.text,cmd.x,cmd.y);}ctx.fillStyle='#626d66';ctx.font='16px sans-serif';ctx.fillText((index+1)+' / '+plan.pages.length,860,1360);const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('RASTER_EXPORT_FAILED')),mime,.92));const data=new Uint8Array(await blob.arrayBuffer());c.width=0;return data;}
const {enc,pdf,zip}=typeof module!=='undefined'&&module.exports?require('./binary.js'):scope.AcManagerBinary;
async function generate(report,format,{document=scope.document,onProgress=()=>{}}={}){
 if(format==='md')return {bytes:enc(markdown(report)),mime:'text/markdown;charset=utf-8',extension:'md',pages:0};
 if(format==='html')return {bytes:enc(html(report)),mime:'text/html;charset=utf-8',extension:'html',pages:0};
 if(!['png','pdf'].includes(format))throw Error('UNSUPPORTED_REPORT_FORMAT');
 const plan=layout(report,document),images=[];for(let i=0;i<plan.pages.length;i++){images.push(await raster(plan,i,document,format==='pdf'?'image/jpeg':'image/png'));onProgress(i+1,plan.pages.length);}
 if(format==='pdf')return {bytes:pdf(images,plan.width,plan.height),mime:'application/pdf',extension:'pdf',pages:images.length,text_rendering:'raster'};
 return images.length===1?{bytes:images[0],mime:'image/png',extension:'png',pages:1,text_rendering:'raster'}:{bytes:zip(images.map((bytes,i)=>({name:'report-'+String(i+1).padStart(3,'0')+'.png',bytes}))),mime:'application/zip',extension:'zip',pages:images.length,text_rendering:'raster'};
}
const api={buildReport,markdown,html,layout,generate,pdf,zip};if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.defineProperty(scope,'AcManagerReport',{value:Object.freeze(api),configurable:true});
})(globalThis);
