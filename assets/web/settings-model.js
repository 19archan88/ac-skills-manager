;(function(scope){
'use strict';
const keys=['scope','storage','builtin','self','candidate','environment'];
const uiKeys=['self','candidate'];
const titles={scope:'技能查找位置',storage:'设置保存位置',builtin:'内置技能确认',self:'自建技能命名规则',candidate:'候选技能命名规则',environment:'宿主能力检测'};
const fields=['name','display_name','title','folder'];
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=4000&&!/〔请填写[^〕]*〕/.test(x);
function missing(answers={},version=1){
 const m=[],a=answers;
 if(version===1&&(!text(a.scope?.summary)||a.scope.confirmed!==true))m.push('scope');
 if(!['local','session'].includes(a.storage?.mode)||a.storage.mode==='local'&&!text(a.storage.location))m.push('storage');
 if(version<3&&(!['confirmed','manual'].includes(a.builtin?.mode)||a.builtin.mode==='confirmed'&&(!Array.isArray(a.builtin.names)||!a.builtin.names.every(text))))m.push('builtin');
 for(const k of ['self','candidate'])if(!['rule','manual','none'].includes(a[k]?.mode)||a[k].mode==='rule'&&(!(fields.includes(a[k].field)||version>=3&&a[k].field==='auto')||(!text(a[k].pattern)||a[k].pattern.length>200)))m.push(k);
 if(a.candidate?.promotion!=='manual'&&!m.includes('candidate'))m.push('candidate');
 if(version===1&&(!['reviewed','restricted'].includes(a.environment?.choice)||!text(a.environment.summary)))m.push('environment');
 return m;
}
function validate(answers,version=1){const absent=missing(answers,version);if(absent.length)throw Error('SETTINGS_REQUIRED:'+absent.join(','));return answers;}
function summary(answers={},version=1){const a=answers;return (version===3?uiKeys:version===2?['builtin','self','candidate']:keys).map(k=>{const v=a[k]||{};let detail=k==='scope'?v.summary:k==='storage'?v.mode==='session'?'仅本次，不保存':v.location:k==='builtin'?v.mode==='manual'?'逐项确认':(v.names||[]).join('、')||'确认没有内置技能':['self','candidate'].includes(k)?v.mode==='none'?'没有此类规则':v.mode==='manual'?'逐项确认':({auto:'名称自动识别',name:'技能名称',display_name:'显示名称',title:'标题',folder:'目录名称'}[v.field]||v.field)+'：'+v.pattern:v.summary;return titles[k]+'：'+(detail||'待回答')+(k==='candidate'?'；转正由我明确决定':'');}).join('\n');}
function validateChanges(c){if(!Array.isArray(c.changed_keys)||c.changed_keys.some(k=>!['self','candidate'].includes(k))||new Set(c.changed_keys).size!==c.changed_keys.length||!Array.isArray(c.category_changes)||c.category_changes.length>1800)throw Error('SETTINGS_CHANGES_REQUIRED');const errors=missing({...c.answers,builtin:{mode:'manual'}},3).filter(k=>c.changed_keys.includes(k)||k==='storage');if(errors.length)throw Error('SETTINGS_REQUIRED:'+errors.join(','));if(!c.changed_keys.length&&!c.category_changes.length)throw Error('NO_SETTINGS_CHANGES');for(const x of c.category_changes)if(!text(x.record_id)||!text(x.source_fingerprint)||!['builtin','platform','official','meta','curated','self_created'].includes(x.category)||!['include','exclude','auto'].includes(x.choice))throw Error('CATEGORY_REVIEW_REQUIRED');return c;}
function localDate(stamp,zone){if(!stamp||!Number.isFinite(Date.parse(stamp)))return '未记录';try{return new Intl.DateTimeFormat('sv-SE',{timeZone:zone||Intl.DateTimeFormat().resolvedOptions().timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp));}catch{return '未记录';}}
const api={keys,uiKeys,validateChanges,titles,fields,missing,validate,summary,localDate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.defineProperty(scope,'AcManagerSettings',{value:Object.freeze(api),configurable:true});
})(globalThis);
