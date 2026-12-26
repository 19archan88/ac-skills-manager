;(function(scope){
'use strict';
const titles=Object.freeze({"meta":"10大新手必备元技能","curated":"10大新手必备精选技能","official":"10大新手必备官方技能","advanced":"10大新手必备进阶技能"});
const check=(x,m)=>{if(!x)throw Error(m);},text=(x,n=1600)=>typeof x==='string'?x.slice(0,n):'';
function normalize(input){
 check(input&&input.schema==='ac.skills.recommendations/1'&&Array.isArray(input.groups)&&Array.isArray(input.items),'RECOMMENDATIONS_SCHEMA');
 check(input.groups.length<=4&&input.items.length<=60,'RECOMMENDATIONS_LIMIT');
 const ids=new Set(),groups=input.groups.map(g=>{check(Object.hasOwn(titles,g.id)&&!ids.has(g.id),'RECOMMENDATION_GROUP');ids.add(g.id);return {id:g.id,title:(input.status==='final'?text(g.title,120):'')||titles[g.id],caption:text(g.caption,200),capacity:10};});
 const keys=new Set(),items=input.items.map(i=>{
 if(i.install_command){
  const url=new URL(i.url);
  check(url.protocol==='https:'&&!url.username&&!url.password,'RECOMMENDATION_URL');
  check(typeof i.name==='string'&&i.name.trim()&&i.name.length<=160,'RECOMMENDATION_NAME');
  check(Array.isArray(i.groups)&&i.groups.length&&i.groups.every(g=>ids.has(g)),'RECOMMENDATION_MEMBERSHIP');
  const key=i.url;check(!keys.has(key),'RECOMMENDATION_DUPLICATE');keys.add(key);
  return {key,name:i.name,install_scope:text(i.install_scope,30),label:text(i.label,100),summary:text(i.summary,160),icon:/^[a-z0-9-]+$/.test(i.icon||'')?text(i.icon,80):'compass',repository:text(i.repository,200),path:text(i.path,400),ref:text(i.ref,100),groups:[...new Set(i.groups)],publisher:text(i.publisher,100),purpose:text(i.purpose),requirements:'',reason:'',evidence:text(i.evidence),verified_at:null,url:i.url,install_command:text(i.install_command,4096)};
 }
 check(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(i.repository)&&!i.repository.split('/').some(x=>['.','..'].includes(x)),'RECOMMENDATION_REPOSITORY');check(typeof i.path==='string'&&i.path.length<400&&i.path.split('/').every(x=>/^[A-Za-z0-9_.-]+$/.test(x)&&!['.','..'].includes(x)),'RECOMMENDATION_PATH');check(/^[a-z0-9][a-z0-9-]{0,159}$/.test(i.name),'RECOMMENDATION_NAME');const key=i.repository.toLowerCase()+'/'+i.path;check(!keys.has(key),'RECOMMENDATION_DUPLICATE');keys.add(key);check(Array.isArray(i.groups)&&i.groups.length&&i.groups.every(g=>ids.has(g)),'RECOMMENDATION_MEMBERSHIP');return {key,name:i.name,label:text(i.label,100),repository:i.repository,path:i.path,ref:text(i.ref||'main',100),groups:[...new Set(i.groups)],publisher:text(i.publisher,100),purpose:text(i.purpose),summary:text(i.summary,160),keywords:text(i.keywords,40),reason:text(i.reason),requirements:text(i.requirements),icon:text(i.icon,80),verified_at:/^\d{4}-\d{2}-\d{2}$/.test(i.verified_at)?i.verified_at:null,evidence:text(i.evidence),url:'https://github.com/'+i.repository+'/tree/'+encodeURIComponent(i.ref||'main')+'/'+i.path};});
 return {schema:input.schema,status:input.status==='final'?'final':'editorial_draft',groups,items};
}
function status(item,skills){const exact=skills.filter(s=>item.repository&&item.path&&s.source_ref?.repository?.toLowerCase()===item.repository.toLowerCase()&&s.source_ref?.path===item.path);if(exact.some(s=>s.installation_state==='installed'))return {kind:'installed',label:'已安装',targets:exact.map(s=>s.id)};if(exact.length)return {kind:'source_known',label:'安装状态待核',targets:exact.map(s=>s.id)};const same=skills.filter(s=>s.name===item.name);return same.length?{kind:'same_name',label:'同名待核',targets:same.map(s=>s.id)}:{kind:'prepare',label:'待安装核对',targets:[]};}
function installRequest(item,host){if(item.install_command){
 const lists=scope.AcManagerLists||(typeof require==='function'?require('./list-model.js'):null);
 return lists.batchPrompt([item],host);
}return '请在当前'+(host?.label||'Agent')+'环境安装以下技能：\n技能原名：「'+item.name+'」。\n来源仓库：https://github.com/'+item.repository+'\n具体技能目录：'+item.path+'\n参考分支：'+item.ref+'。\n用途：'+item.purpose+'\n先读取并核对该目录的SKILL.md、完整支持文件、来源、许可、所需工具和依赖，确认适用于当前宿主。核对已安装的同名、同来源或相近技能；已有同来源版本时优先复用，不覆盖本地改动。上游版本若已变化，按当前实际内容判断，不把推荐快照当作实测。\n通过当前宿主已核实的安装入口处理这个技能；若只能整包安装、会覆盖已有内容、需要另外安装依赖或不能确认适配，先说明具体影响并让我选择，不擅自扩大安装范围。\n安装后读回实际文件与宿主可观察状态，分开报告文件就位、会话可见及是否需要重开会话；不要运行技能业务，不把安装当作测试通过。保存真实来源、版本和结果，再刷新技能小管家。';}
const api={titles,normalize,status,installRequest};if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.defineProperty(scope,'AcManagerRecommendations',{value:Object.freeze(api),configurable:true});
})(globalThis);
