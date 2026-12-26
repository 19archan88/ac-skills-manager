;(function(scope){
'use strict';
const definitions={
 inspect:{label:'核对使用入口',icon:'compass',required:[]},
 settings:{label:'自定义设置',icon:'settings-2',required:[]},
 about:{label:'关于技能',icon:'book-open',required:[]},
 copy_name:{label:'复制原名',icon:'copy',required:[]},
 invoke:{label:'使用技能',icon:'play',primary:true,required:['task']},
 edit:{label:'编辑技能',icon:'pencil',required:[]},
 dissect:{label:'拆解技能',icon:'scan-line',required:[]},
 uncandidate:{label:'取消候选',icon:'badge-check',required:[]},
 organize:{label:'整理资料',icon:'pencil',required:[]},
 improve:{label:'改进技能',icon:'wand-sparkles',required:[]},
 candidate:{label:'标记候选',icon:'badge-check',required:[]},
 promote:{label:'候选转正',icon:'badge-check',required:[]},
 availability:{label:'更新与停用',icon:'settings-2',required:[]},
 package:{label:'管理所属插件',icon:'package',required:[]},
 remove:{label:'评估移除',icon:'trash-2',required:[]},
 classify:{label:'批量归类',icon:'layers',required:[]},
 compare:{label:'对比选用',icon:'panels-top-left',min:2,required:[]},
 workflow:{label:'组合工作流',icon:'waypoints',min:2,required:['goal']},
 consolidate:{label:'精简评估',icon:'layers',min:2,required:[]},
 impact:{label:'检查变更影响',icon:'waypoints',required:[]},
 relationship:{label:'核对与纠正关系',icon:'waypoints',required:['reason']},
 workflow_run:{label:'运行已存工作流',icon:'play',required:['task']},
 todo:{label:'处理待办',icon:'badge-check',required:[]},
 environment:{label:'核对环境',icon:'settings-2',required:[]},
 export:{label:'交给Agent导出',icon:'download',required:[]}
};
const def=id=>({id,...definitions[id]});
function singleActions(s){const a=['invoke','dissect','edit','improve'];if(!s.visible)a.push('inspect');if(s.candidate)a.push('promote','uncandidate');a.push(s.package?'package':'availability','impact','remove','about','copy_name');return a.map(def);}
function multiActions(picked,relations=[]){
 const ids=new Set(picked.map(s=>s.id));const linked=relations.some(e=>ids.has(e[0])&&ids.has(e[1])&&['hands_off_to','precedes','produces','accepts'].includes(e[4]?.relation));
 const order=linked?['workflow','compare','consolidate','impact','classify','dissect','edit']:['compare','workflow','consolidate','impact','classify'];
 if(picked.some(s=>s.candidate))order.push('promote');
 return order.map(def).map(a=>({...a,disabled:!!a.min&&picked.length<a.min}));
}
const requiredFields=(id,changes)=>{const d=definitions[id];if(!d)throw Error('UNKNOWN_ACTION');return (d.required||[]).filter(k=>typeof changes[k]!=='string'||!changes[k].trim()||/〔请填写[^〕]*〕/.test(changes[k]));};
const api={definitions,singleActions,multiActions,requiredFields};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.defineProperty(scope,'AcManagerActions',{value:Object.freeze(api),configurable:true});
})(globalThis);
