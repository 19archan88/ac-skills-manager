// Draft preparation only. No send, tool execution, or cross-frame DOM access.
;(function(scope){
'use strict';
function composerAvailable(){return false;}
async function appendPrompt(){return {stage:'copy_required',reason:'retired_manual_copy_only'};}
async function copyPrompt(text,field,clipboard){
 try{
  if(clipboard&&typeof clipboard.writeText==='function'){await clipboard.writeText(text);return {stage:'copied'};}
 }catch{/* A denied clipboard remains a selectable prompt, never a false success. */}
 if(field){field.focus();field.select();}
 return {stage:'manual_copy'};
}
function draftPrompt(draft,picked){
 const quoted=v=>'「'+String(v??'').replaceAll('\r','\\r').replaceAll('\n','\\n').replaceAll('\t','\\t').replaceAll('」','\\u300d')+'」';
 const names=picked.map(s=>quoted(s.name)).join('、'),c=draft.changes||{},goal=(c.goal||'').trim(),scene=goal?'在'+quoted(goal)+'这一任务中':'在未指定具体任务的通用能力层面';
 const extra=typeof c.context==='string'&&c.context.trim()?'\n补充要求：'+c.context.trim().replace(/[。；\s]+$/,'')+'。':'';
 let request;
 switch(draft.operation){
  case 'settings':if(c.settings_version===3){const labels={builtin:'内置',platform:'平台',official:'官方',meta:'元技能',curated:'精选',self_created:'自建'},lines=c.changed_keys.map(k=>(k==='self'?'自建技能命名规则':'候选技能命名规则')+'：'+(c.answers[k].mode==='rule'?c.answers[k].pattern:'逐项确认'));for(const x of c.category_changes)lines.push(quoted(x.name||x.record_id)+'的'+labels[x.category]+'归类：'+({include:'确认归入',exclude:'不归入',auto:'恢复自动判断'})[x.choice]);request='请保存以下技能管理设置：\n'+lines.map(x=>'• '+x).join('\n')+'\n只处理以上改动，保留未修改的规则、类别与来源依据。用户归类不等于官方来源已经核实；不改名、不改写技能源文件，不安装后台。';break;}request='请按以下逐项回答更新当前技能管理设置：\n'+(scope.AcManagerSettings||(typeof require==='function'?require('./settings-model.js'):null)).summary(c.answers,c.settings_version||1)+'\n保存方式：'+(c.answers.storage.mode==='session'?'仅本次，不保存':c.answers.storage.location)+'\n以上是我确认的设置。技能查找范围沿用当前宿主已核实入口；宿主能力自动检测，不授予额外权限。只保存我实际发送的选择。'+(c.answers.storage.mode==='session'?'本次不写入持久档案。':'保存后读回，按新规则仅重算受影响分类，保留其他用户决定。')+'不要安装、改名或改写其他技能，不创建后台或调度。';break;
  case 'install':if(Array.isArray(c.recommendations)){request=(scope.AcManagerLists||(typeof require==='function'?require('./list-model.js'):null)).batchPrompt(c.recommendations);break;}request=(scope.AcManagerRecommendations||(typeof require==='function'?require('./recommendations.js'):null)).installRequest(c.recommendation);break;
  case 'inspect':request='请核对'+names+'在当前宿主的真实可用入口、调用方式和需要的材料，说明怎样使用；不假称已经加载或运行，不自动安装。';break;
  case 'edit':request='请核对'+names+'的现有技能说明与个人管理资料，依据我在主对话中明确提出的要求编辑。若尚无具体修改目标，先说明可编辑部分并询问我希望修改哪里；不要擅自清空名称、备注或分类。保留未涉及的内容与来源依据，涉及源码改写时核对维护源及恢复条件。';break;
  case 'dissect':request='请调用「ac-paoding-skill」（庖丁·拆Skill），以'+({flying:'飞刀',fast:'快刀',slow:'慢刀'}[c.mode]||'飞刀')+'模式拆解'+names+'，'+(c.format==='text'?'默认在当前对话交付完整文字报告。':'按我明确指定的'+String(c.format).toUpperCase()+'格式交付。')+'先核对宿主已安装的庖丁及目标技能入口，读取目标SKILL.md和必要支持材料；按庖丁的六维与证据要求研判，不运行、改写或重新安装目标技能。材料位置：'+picked.map(s=>quoted(s.name)+'：'+quoted(s.location||'按当前管理档案核对')).join('；')+'。缺少庖丁时说明随包同级技能的安装方式，不伪装已调用，不自动覆盖已有版本。';break;
  case 'uncandidate':request='请取消'+names+'的候选标记，恢复未确认的采用状态；记录该对象对候选命名规则的明确例外，避免下次又被自动标回候选。不要将取消候选等同于转正或测试通过，不改名、不删除技能。';break;
  case 'profile':case 'organize':request='请整理'+names+'的个人管理资料：中文辅助名设为'+quoted(c.label)+'；用途备注'+(c.note?'设为'+quoted(c.note):'清空')+'。'+(c.labels?'用户分类调整为'+(c.labels.length?c.labels.join('、'):'无用户分类')+'。':'')+'保存到当前管理范围，保留技能原名称、发布来源和源码。';break;
  case 'classify':if(c.mode==='review'){request='请核对'+names+'的当前分类和依据，根据我在主对话明确提出的要求调整；没有明确调整目标时先给出逐项建议，不自动批量重标。分类可重叠，保留未修改的类别、用户例外及来源证据。';break;}request='请对'+names+({add:'增补',remove:'移除',replace:'调整为'})[c.mode]+'以下用户分类：'+(c.labels.length?c.labels.join('、'):'无用户分类')+'。逐项核对前后变化，保留其他事实和来源依据；分类判断不替代来源核实。';break;
  case 'invoke':request='请使用'+names+'完成以下任务：\n'+c.task.trim()+'\n先核对当前宿主入口与所需材料，按技能要求交付实际结果。';break;
  case 'candidate':request='请将'+names+'标记为候选，保存为待测试或待改进状态；不自动改名、改写源码或推断测试结论。';break;
  case 'promote':request='请核对'+names+'的候选转正条件；依据齐备时更新采用状态，否则说明具体缺口。不要自动改名、改写源码或更改来源分类。';break;
  case 'remove':request='请评估移除'+names+'的影响，核对安装实例、同包成员、依赖、有关工作流及恢复条件，给出保留、移除或暂缓建议。本次仅评估，不执行删除或卸载。';break;
  case 'improve':request='请为'+names+'准备改进提案。'+(c.problem?'当前问题：'+c.problem.trim().replace(/[。；\s]+$/,'')+'。':'依据当前已记录的建议与反馈确定可改进之处；没有充分依据时不要制造问题。')+'说明拟修改内容、维护源文件、适用范围及验收方式。本次先出提案，不改写技能。';break;
  case 'package':request='请核对'+names+'所属插件的管理入口、完整成员及更新、停用和移除条件；说明可能涉及的未选成员。本次先评估，不执行包级变更。';break;
  case 'availability':request='请核对'+names+'在当前宿主中的实际可用状态，以及更新和启停的真实入口；说明推荐下一步和条件。本次先评估，不执行启停或更新。';break;
  case 'compare':request='请'+scene+'比较'+names+'，分析共同能力、独有价值、输入与产物、使用条件、维护负担及已有实际效果证据。给出优先使用、主备分工、分别保留或进一步验证的建议，并说明依据与未知项。本次只比较，不修改或移除技能。';break;
  case 'workflow':request='请围绕'+quoted(goal)+'，为'+names+'制定可审阅工作流方案。组织方式：'+({auto:'按实际交接选择',serial:'串联',parallel:'并行后汇总',conditional:'条件分支',fallback:'主备替代'}[c.pattern]||'按实际交接选择')+'。列出步骤、每步输入与输出、交接格式、检查点、转换缺口、共同写入冲突及失败替代路径；分清推测、静态可行与实际运行证据。本次制定方案，不运行技能、不合并源码，也不自动新增Skill。';break;
  case 'consolidate':request='请'+scene+'评估'+names+'的精简空间，比较重叠范围、独有能力、备用理由、调用条件与维护成本。逐项给出保留、分工、共享资源、整合或移除条件，不能因同类或低频就建议删除。本次只评估，不执行合并、停用或移除。';break;
  case 'impact':request='请检查调整'+names+'可能影响哪些技能、同包成员和工作流，区分确认依赖、潜在影响及未知范围，列出处理次序、替代路径与恢复条件。本次只评估，不执行变更。';break;
  case 'relationship':request='请核对'+names+'之间的关系。我的说明：'+c.reason.trim().replace(/[。；\s]+$/,'')+'。处理意图：'+(c.decision==='withdraw'?'依据说明撤回错误关系，保留历史处理依据，不删除技能':'对照当前主说明、任务和双方版本重新判断，给出具体修正；证据不足时标待确认')+'。用户说明与实际运行证据分别记录，不因图上连线直接认定运行依赖。';break;
  case 'workflow_run':request='请先读回核对信息所指的已存工作流，完成任务：'+c.task.trim()+'。核实当前步骤、材料和授权，只执行该工作流允许的范围；检查交接条件与写入冲突后逐步处理，并报告真实结果。';break;
  case 'todo':request='请处理待办'+quoted(c.title)+'。'+({process:'按当前建议与证据准备具体处理方案；需要写入或执行的部分，以我明确提出的范围为准。',deferred:'记录为稍后处理'+(c.not_before?'，最早重看日期为'+c.not_before:'；在出现新的有意义证据或我主动恢复前不重复提醒')+'。',rejected:'记录为无需处理，不因周期检查自动重新打开；若有新的关键证据，再说明变化。',reported_done:'记录我报告已自行处理；将用户报告与宿主或业务验证分开，不伪造验证通过。'}[c.decision]||'先核对具体事项与依据。')+(c.reason?'原因：'+c.reason.trim().replace(/[。；\s]+$/,'')+'。':'');break;
  case 'environment':request='请核对当前宿主实际具备的页面展示、读取、保存和文件导出能力，只记录可观察证据；不启用回填或自动发送。';break;
  case 'export':if(c.view==='page'){request='请按当前技能管理页面的概况、全部技能列表页、当前图谱和页尾，导出'+(c.formats||[c.format]).map(f=>f.toUpperCase()).join('、')+'格式文件。包含全部技能，不只当前十项，也不受搜索、分类或勾选限制；保留当前列表排序和已展开技能资料。HTML／PNG／PDF沿用页面视觉，MD提供对应正文。交付真实文件，多格式可打包；不要改成另一份分析报告，不自动发送消息。';break;}request='请按核对信息中的'+(c.range_label||'所选范围')+'，生成'+String(c.format||'HTML').toUpperCase()+'格式的技能管理报告。内容深度：'+(c.detail==='full'?'完整分析，保留逐项能力、五轴、关系与工作流依据':'精要分析，包含事实、建议、条件及下一步')+'。报告只使用当前可读档案；说明数据时间和未知项，交付真实可下载文件。不要把当前分页误当全部，也不要用打印窗口冒充已生成PDF。';break;
  default:throw Error('UNSUPPORTED_PROMPT_OPERATION');
 }
 return request+extra+(draft.operation==='settings'&&c.answers.storage.mode==='session'?'\n\n仅在当前对话应用以上设置，并提供更新视图。':'\n\n处理后保存真实结果、读回并提供更新后的管理界面。');
}
function requestText(prompt,draft){return prompt+'\n\n对象与快照核对信息：\n'+JSON.stringify(draft);}
const api={composerAvailable,appendPrompt,copyPrompt,draftPrompt,requestText};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else Object.defineProperty(scope,'AcManagerPrompt',{value:Object.freeze(api),configurable:true});
})(globalThis);
