;(function(scope){
'use strict';
const text=(v,max=120)=>typeof v==='string'?v.trim().slice(0,max):'';
function summary(skill){return text(skill.summary,120)||text(skill.capabilities?.[0]?.job,120)||text(skill.use,120)||'用途待补充';}
function categoryLabel(value){return ({内置:'内置技能',平台:'平台技能',官方:'官方技能',元技能:'元技能',精选:'精选技能',自建:'自建技能'})[value]||value;}
function keywords(skill){return text(skill.keywords,40)||text(skill.group,40);}
function provenance(skill){const p=skill.provenance||{};return {label:text(p.label,80)||'来源待核',note:text(p.note,120),evidence:text(p.evidence,800)};}
function sourceLine(skill){const p=provenance(skill);return [p.label,p.note].filter(Boolean).join(' · ');}
function selectedInGroup(items,selected,group){const keys=new Set(selected);return items.filter(i=>i.groups.includes(group)&&keys.has(i.key));}
function batch(items){
 if(!Array.isArray(items)||!items.length||items.length>60)throw Error('INSTALL_BATCH_REQUIRED');
 const model=scope.AcManagerRecommendations||(typeof require==='function'?require('./recommendations.js'):null);
 const normalized=model.normalize({schema:'ac.skills.recommendations/1',groups:[{id:'meta'},{id:'curated'},{id:'official'},{id:'advanced'}],items});
 return normalized.items;
}
function batchPrompt(items,host){
 const selected=batch(items),label=text(host?.label,80)||'当前 Agent';
 const entries=selected.map((item,index)=>{
  const instructions=item.install_command||'从所列地址安装该技能，并按宿主要求核对目录和依赖。';
  return (index+1)+'. '+item.name+(item.install_scope?' / '+item.install_scope:'')+'\n技能地址：'+item.url+'\n安装方式：'+instructions;
 });
 return '请在'+label+'中处理以下 '+selected.length+' 项技能的安装请求。\n\n'+entries.join('\n\n')+
  '\n\n1. 先核对环境、版本、依赖、来源、安全与权限。预检时不安装、不配置、不授权。'+
  '\n2. 对比已装技能'+(selected.length>1?'和本批目标':'')+'，检查重复、重叠、冲突、安装范围和上下文影响。'+
  '\n3. 有疑问或信息不足就暂停'+(selected.length>1?'整批':'安装')+'，说明原因和建议，等我确认。自动确认参数也不例外。'+
  (selected.some(x=>x.name.includes('待上传'))?'待上传项跳过。':'')+
  '\n4. 复用同源技能，保护本地修改，只安装已授权内容。'+
  '\n5. 验证路径、版本、依赖和会话可见性，报告结果及重启要求，刷新档案和管理页。';
}
const api={summary,keywords,categoryLabel,provenance,sourceLine,selectedInGroup,batch,batchPrompt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.defineProperty(scope,'AcManagerLists',{value:Object.freeze(api),configurable:true});
})(globalThis);
