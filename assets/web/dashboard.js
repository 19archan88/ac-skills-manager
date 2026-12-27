(()=>{
const root=document.getElementById('skill-family'),q=s=>root.querySelector(s),qa=s=>[...root.querySelectorAll(s)];

const pristineMarkup=root.outerHTML;
const payload=JSON.parse(document.getElementById('ac-manager-data').textContent);
root.classList.toggle('reading-mode',payload.read_only===true);
const skills=payload.skills,graphSkills=[...payload.skills,...(payload.graph_nodes||[])],relations=payload.relations,todos=payload.todos;
const categories=['全部','内置','平台','官方','元技能','精选','自建','候选区'],scenes=[...new Set(skills.map(s=>s.group))];
const recordMetadata=Object.fromEntries(skills.map(s=>[s.id,{version:s.version,package_version:s.package_version}]));
q('[data-total]').textContent=payload.counts.skills;q('[data-instancecount]').textContent=payload.counts.instances;q('[data-unitcount]').textContent=payload.counts.management_units;
q('[data-visible]').textContent=skills.some(s=>s.visibility_known)?skills.filter(s=>s.visible===true).length:'—';
q('[data-pending]').textContent=skills.filter(s=>s.health?s.health.level!=='normal':s.visible!==true).length;
q('[data-self]').textContent=skills.filter(s=>s.cats.includes('自建')).length;
q('[data-todocount]').textContent=todos.length;q('.todo-head').hidden=!todos.length;
const typeTokens={'全部':'all','内置':'builtin','平台':'platform','官方':'official','元技能':'meta','精选':'curated','自建':'self','候选区':'candidate'};
const st={category:'全部',sort:'name',search:'',page:0,selected:null,expanded:null,depth:0,task:null,zoom:1,panX:0,panY:0,menu:null,action:null,checked:[],batchAction:null,onlySelected:false,graphPurpose:'important',showAll:false};
function pageSize(){return st.showAll?Math.max(1,filtered.length):PAGE_SIZE;}
let contextState=null,priorSelectionScope=null;
let requestView=null,confirmView=null,nextReturn=null,settingsReturn=null,detailReturn=null,taskReturn=null,graphReturn=null,confirmCallback=null;
const removalModes=new Set();
function captureView(element=document.activeElement){
 if(!element||!root.contains(element)||!element.getBoundingClientRect().width)element=root;
 const candidates=[element,...['[data-row]','[data-review-category]','[data-settings-panel]','.library','.graphsection','.recommendations'].map(s=>element.closest(s)).filter(Boolean)];
 const anchors=candidates.map(el=>{let selector=null;for(const key of ['data-row-action','data-skill','data-edit','data-check','data-remove-member','data-review-category','data-row','data-add-category','data-toggle-removal','data-confirm-settings','data-show-settings','data-close-settings','data-node','data-recommendation-details','data-recommendation-install'])if(el.hasAttribute(key)){const value=el.getAttribute(key),base='['+key+'="'+CSS.escape(value)+'"]';selector=el.closest('[data-row]')&&key==='data-row-action'?'[data-row="'+el.closest('[data-row]').dataset.row+'"] '+base:el.closest('[data-review-category]')&&['data-add-category','data-toggle-removal'].includes(key)?'[data-review-category="'+el.closest('[data-review-category]').dataset.reviewCategory+'"] '+base:base;break;}return {element:el,selector,top:el.getBoundingClientRect().top};});
 return {x:scrollX,y:scrollY,element,anchors};
}
function restoreView(view,focus=false){if(!view)return;const apply=()=>{const anchor=view.anchors.find(a=>(a.element.isConnected&&a.element.getBoundingClientRect().width)||a.selector&&q(a.selector)?.getBoundingClientRect().width);const el=anchor&&(anchor.element.isConnected&&anchor.element.getBoundingClientRect().width?anchor.element:q(anchor.selector));if(focus&&el?.matches('button,input,select,textarea'))el.focus({preventScroll:true});const y=el?scrollY+el.getBoundingClientRect().top-anchor.top:view.y;scrollTo({left:view.x,top:Math.max(0,y),behavior:'instant'});};apply();requestAnimationFrame(apply);}
function reveal(el){
 if(!el)return;
 el.tabIndex=-1;
 el.focus({preventScroll:true});
 el.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
}
function preserveView(fn,view=captureView()){fn();restoreView(view);}
function positionDialog(dialog,view,maxWidth=640){const r=root.getBoundingClientRect(),width=Math.max(260,Math.min(maxWidth,root.clientWidth-32));dialog.style.width=width+'px';dialog.style.left=Math.max(16,r.left+(root.clientWidth-width)/2)+'px';dialog.style.top=((view?.y??scrollY)+Math.max(16,Math.min(view?.anchors[0]?.top??32,Math.max(16,innerHeight-(dialog.offsetHeight||450)-24))))+'px';}
function askConfirm(title,body,label,callback){
 closeExport();confirmView=nextReturn||captureView();nextReturn=null;closeContext();confirmCallback=callback;const d=q('[data-confirm-dialog]');d.innerHTML='<section class="confirm-panel"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p><div class="request-toolbar"><button type="button" data-confirm-cancel autofocus>取消</button><button type="button" data-confirm-accept>'+esc(label)+'</button></div></section>';positionDialog(d,confirmView,500);d.showModal();restoreView(confirmView);positionDialog(d,confirmView,500);d.querySelector('[data-confirm-cancel]').onclick=()=>finishConfirm(false);d.querySelector('[data-confirm-accept]').onclick=()=>finishConfirm(true);
}
function finishConfirm(accepted){const d=q('[data-confirm-dialog]'),view=confirmView,callback=confirmCallback;d.close();d.replaceChildren();confirmView=null;confirmCallback=null;restoreView(view,!accepted);if(accepted){nextReturn=view;callback();nextReturn=null;}}
q('[data-confirm-dialog]').addEventListener('cancel',e=>{e.preventDefault();finishConfirm(false);});

const PAGE_SIZE=10;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconSet=JSON.parse(document.getElementById('ac-manager-icons').textContent);function icons(){qa('img.brand-image').forEach(img=>{img.onerror=()=>{const span=document.createElement('span');span.innerHTML=iconSet[img.dataset.fallback]||iconSet.compass;img.replaceWith(span);};});qa('[data-lucide]').forEach(el=>{const wrap=document.createElement('span');wrap.innerHTML=iconSet[el.dataset.lucide]||iconSet['circle-help'];const svg=wrap.firstElementChild;svg.setAttribute('aria-hidden','true');svg.setAttribute('width','16');svg.setAttribute('height','16');el.replaceWith(svg);});}
function mainType(s){if(s.candidate)return '候选区';return ['自建','内置','平台'].find(c=>s.cats.includes(c))||s.cats.find(c=>typeTokens[c])||'全部';}
function icon(s){const type=mainType(s),brand=s.brand;return '<span class="skill-icon" style="--type-col:var(--type-'+typeTokens[type]+')" data-icon-type="'+type+'">'+(brand?.kind==='glyph'?'<span class="brand-line-glyph" aria-hidden="true">'+esc(brand.value)+'</span>':'<i data-lucide="'+s.icon+'" aria-hidden="true"></i>')+'</span>';}

const nameCompare=(a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base',numeric:true})||a.name.localeCompare(b.name,'en');
let nodes=[],w=800,h=560,drag=null,hover=null,filtered=[],ignoreClick=false;

categories.forEach(c=>{const b=document.createElement('button');b.type='button';b.dataset.category=c;b.className='cursor-interaction';b.style.setProperty('--type-col','var(--type-'+typeTokens[c]+')');const count=c==='全部'?skills.length:c==='候选区'?skills.filter(s=>s.candidate).length:skills.filter(s=>s.cats.includes(c)).length;b.innerHTML='<span>'+(c==='全部'||c==='候选区'?c:categoryTitle(c))+'</span><em>'+count+'</em>';b.onclick=()=>{closeContext();st.range='';st.category=c;st.page=0;st.expanded=null;st.action=null;st.batchAction=null;st.onlySelected=false;render();};q('[data-categories]').append(b);});
const moreTodos=document.createElement('details');moreTodos.className='more-todos';moreTodos.innerHTML='<summary>其余 '+Math.max(0,todos.length-3)+' 项</summary>';if(todos.length>3)q('[data-todos]').append(moreTodos);if(!todos.length)q('[data-todos]').hidden=true;todos.forEach((t,i)=>{const b=document.createElement('button');b.type='button';b.dataset.todo=t.id;b.className='todo cursor-interaction';b.setAttribute('aria-expanded','false');b.innerHTML='<span class="num">0'+(i+1)+'</span><span><b>'+esc(t.title)+'</b><small>'+esc(t.note)+'</small></span><i data-lucide="arrow-up-right" aria-hidden="true"></i>';b.onclick=()=>{if(st.task!==t.id)taskReturn=captureView(b);st.task=st.task===t.id?null:t.id;taskDetail();st.task?reveal(q("[data-taskdetail]")):restoreView(taskReturn,true);};if(i<3)q('[data-todos]').insertBefore(b,moreTodos.parentElement?moreTodos:null);else moreTodos.append(b);});

const compareSkills=(a,b)=>{
 if(st.sort==='installed'){
 const av=a.installed_at?Date.parse(a.installed_at):null,bv=b.installed_at?Date.parse(b.installed_at):null;
 return av===null&&bv===null?nameCompare(a,b):av===null?1:bv===null?-1:bv-av||nameCompare(a,b);}
 if(st.sort==='frequency'){
 const av=a.usage_count,bv=b.usage_count;
 return av===null&&bv===null?nameCompare(a,b):av===null?1:bv===null?-1:bv-av||nameCompare(a,b);}
 if(st.sort==='scene')return scenes.indexOf(a.group)-scenes.indexOf(b.group)||nameCompare(a,b);
 return nameCompare(a,b)*(st.sort==='reverse'?-1:1);};
function filter(){filtered=skills.filter(s=>(!st.range||s.install_scope===st.range)&&(!st.onlySelected||st.checked.includes(s.id))&&(st.category==='全部'||(st.category==='候选区'?s.candidate:s.cats.includes(st.category)))&&(!st.search||[s.name,s.label,s.group,s.use,globalThis.AcManagerLists.summary(s),globalThis.AcManagerLists.keywords(s),globalThis.AcManagerLists.sourceLine(s),s.why,s.next,s.health?.label].join(' ').toLowerCase().includes(st.search.trim().toLowerCase()))).sort(compareSkills);const max=Math.max(0,Math.ceil(filtered.length/pageSize())-1);st.page=Math.min(max,st.page);}
function render(){filter();q('[data-clear-range]').hidden=!st.range;q('[data-clear-range]').textContent=(st.range||'')+' ×';qa('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===st.category)));const unknown=['installed','frequency'].includes(st.sort)&&filtered.some(s=>st.sort==='installed'?!s.installed_at:s.usage_count===null);q('[data-notice]').hidden=!unknown;q('[data-notice]').textContent=unknown?(st.sort==='installed'?'安装时间':'近30天使用次数')+'含未知项；有记录的在前，未知项按名称排列。':'';renderList();taskDetail();draw();}
function rowMarkup(s){
 const source=globalThis.AcManagerLists.provenance(s),summary=globalThis.AcManagerLists.summary(s);
 const actions=payload.read_only?'<button type="button" data-copy-row="'+s.id+'">复制原名</button>':['invoke','dissect','edit'].map(op=>'<button type="button" data-row-action="'+op+'" aria-label="'+({invoke:'使用',dissect:'拆解',edit:'编辑'})[op]+' '+esc(s.name)+'">'+({invoke:'使用',dissect:'拆解',edit:'编辑'})[op]+'</button>').join('')+'<button type="button" class="edit-button cursor-interaction" data-edit="'+s.id+'" aria-haspopup="dialog" aria-expanded="false" aria-label="更多操作 '+esc(s.name)+'">更多</button>';
 return '<div class="row-grid"><div class="identity-cell"><label class="selectbox"><input type="checkbox" data-check="'+s.id+'" aria-label="选择 '+esc(s.name)+'" '+(st.checked.includes(s.id)?'checked':'')+'></label><button type="button" class="identity-button cursor-interaction" data-skill="'+s.id+'" aria-expanded="'+(st.expanded===s.id)+'">'+icon(s)+'<span class="identity-copy"><span class="original-name">'+esc(s.name)+'</span><span class="cn-name">'+esc(s.label+' / '+s.install_scope)+'</span></span></button></div><div class="purpose"><span class="purpose-text">'+esc(summary)+'</span><span class="purpose-keywords">'+esc(globalThis.AcManagerLists.keywords(s))+'</span></div><div class="type-state">'+(s.candidate?'候选 · ':'')+s.cats.map(globalThis.AcManagerLists.categoryLabel).join(' / ')+'<span class="availability '+(s.health?(s.health.level==='normal'?'':'pending '+esc(s.health.level)):!s.visible?'pending':'')+'">'+esc(s.health?.label||(s.visible?'会话可见':s.visibility_known?'入口待核':'可见性待核'))+'</span></div><div class="source-cell" title="'+esc(source.evidence)+'">'+'<span class="source-line">'+esc(globalThis.AcManagerLists.sourceLine(s))+'</span></div><button type="button" class="row-advice" data-advice="'+s.id+'">'+esc(s.action)+'</button><div class="row-actions">'+actions+'</div></div>';
}
async function copyRowName(skill,button){let clipboard;try{clipboard=navigator.clipboard;}catch{}const result=await globalThis.AcManagerPrompt.copyPrompt(skill.name,null,clipboard);if(result.stage==='copied'){button.textContent='已复制';}else{const panel=openRequest('复制技能原名',skill.name);panel.querySelector('[data-prompt-preview]').value=skill.name;panel.querySelector('[data-copy-intent]').onclick=()=>copyRequest(panel);positionRequest();}}
function renderList(){const host=q('[data-list]');host.replaceChildren();const page=filtered.slice(st.page*pageSize(),st.page*pageSize()+pageSize());if(!page.length){const empty=document.createElement('div');empty.className='empty';empty.textContent=st.category==='官方'?'暂无已归类的官方技能。':st.category==='精选'?'暂无已归类的精选技能。':st.category==='候选区'?'暂无候选技能。':'没有匹配项，试试其他名称或查看全部。';host.append(empty);}
page.forEach(s=>{const row=document.createElement('div');row.className='collection-row'+(st.expanded===s.id?' is-expanded':'')+(st.checked.includes(s.id)?' selected':'');row.dataset.row=s.id;const unknown=['installed','frequency'].includes(st.sort),note=unknown?(st.sort==='installed'?(s.installed_at?'安装 '+s.installed_at.slice(0,10):'安装时间未知'):(s.usage_count===null?'使用次数未知':'近30天 '+s.usage_count+' 次')):s.group;
row.innerHTML=rowMarkup(s);row.querySelector('[data-copy-row]')?.addEventListener('click',e=>{e.stopPropagation();copyRowName(s,e.currentTarget);});
row.querySelector('.row-grid').onclick=e=>{if(e.target.closest('[data-copy-row]')||e.target.closest('[data-edit]')||e.target.closest('[data-row-action]')||e.target.closest('.selectbox')||e.target.closest('[data-advice]'))return;closeContext();closeAction(false);const view=st.expanded===s.id?detailReturn:captureView();if(st.expanded!==s.id)detailReturn=view;st.expanded=st.expanded===s.id?null:s.id;st.action=null;renderList();st.expanded?reveal(q("[data-passport]")):restoreView(view,true);};
row.querySelector('[data-advice]')?.addEventListener('click',()=>{if(payload.read_only){detailReturn=captureView();st.expanded=s.id;renderList();reveal(q("[data-passport]"));return;}if(['优化','修复'].includes(s.action))showAction([s],'improve');else if(['组合','整合'].includes(s.action)){st.checked=[...new Set([...st.checked,s.id])];renderBatch();q('[data-selection-summary]').textContent='已选 '+st.checked.length+' 项；再选择相关技能即可比较或组合。';}else{detailReturn=captureView();st.expanded=s.id;renderList();restoreView(detailReturn);}});
row.querySelector('[data-check]').onchange=e=>{closeContext();closeAction(false);if(e.target.checked)st.checked=[...new Set([...st.checked,s.id])];else st.checked=st.checked.filter(id=>id!==s.id);st.batchAction=null;if(st.onlySelected){filter();}renderList();q('[data-check="'+s.id+'"]')?.focus({preventScroll:true});};
row.querySelectorAll('[data-row-action]').forEach(b=>b.onclick=e=>{e.stopPropagation();performAction([s],b.dataset.rowAction);});
if(!payload.read_only)row.querySelector('[data-edit]').onclick=e=>{e.stopPropagation();const r=e.currentTarget.getBoundingClientRect();openContext(st.checked.includes(s.id)?st.checked:[s.id],r.right,r.bottom,s.id,true,true);};
row.oncontextmenu=e=>{if(payload.read_only)return;if(e.target.closest('input,textarea,select'))return;e.preventDefault();openContext(st.checked.includes(s.id)?st.checked:[s.id],e.clientX,e.clientY,s.id,false);};
row.onkeydown=e=>{if(payload.read_only)return;if((e.shiftKey&&e.key==='F10')||e.key==='ContextMenu'){e.preventDefault();const r=row.querySelector('[data-skill]').getBoundingClientRect();openContext(st.checked.includes(s.id)?st.checked:[s.id],r.left,r.bottom,s.id,true);}};
if(st.expanded===s.id){const passport=document.createElement('div');passport.className='passport';passport.dataset.passport=s.id;passport.innerHTML=passportMarkup(s);row.append(passport);passport.querySelector('[data-open-folder]')?.addEventListener('click',()=>openDirectory(s));passport.querySelector('[data-collapse-skill]').onclick=()=>{st.expanded=null;renderList();restoreView(detailReturn,true);};passport.querySelector('[data-copy-original]')?.addEventListener('click',async()=>{let clipboard;try{clipboard=navigator.clipboard;}catch{}const result=await globalThis.AcManagerPrompt.copyPrompt(s.name,null,clipboard),status=passport.querySelector('[data-name-copy-status]');if(result.stage==='copied')status.textContent='原名称已复制。';else{const field=document.createElement('textarea');field.value=s.name;field.readOnly=true;passport.append(field);field.focus();field.select();status.textContent='已选中原名，请手动复制。';}});}

host.append(row);});
const pages=Math.max(1,Math.ceil(filtered.length/pageSize()));q('[data-result]').textContent=filtered.length?(st.page*pageSize()+1)+'–'+Math.min(filtered.length,st.page*pageSize()+pageSize())+' / '+filtered.length+' 项':'0 项';q('[data-pagenumber]').textContent=(st.page+1)+' / '+pages;q('[data-prev]').disabled=st.page===0;q('[data-next]').disabled=st.page>=pages-1;renderBatch();icons();}
function passportMarkup(s){
 const caps=s.capabilities||[],join=(key)=>[...new Set(caps.flatMap(c=>c[key]||[]))].join('；'),cell=(label,value)=>'<th scope="row">'+label+'</th><td>'+esc(value||'未记录')+'</td>',row=(a,b,c,d)=>'<tr>'+cell(a,b)+cell(c,d)+'</tr>';
 const source=s.source_ref?.repository||s.package||s.source?.split(/[\\/]/).filter(Boolean).slice(-2).join('/')||'来源待核';
 return '<div class="passport-head">'+icon(s)+'<span>关于技能</span><button type="button" data-collapse-skill>收起</button></div><table class="passport-table"><tbody>'+row('名称',s.name+' · '+s.label,'分类与状态',[...(s.candidate?['候选']:[]),...s.cats.map(globalThis.AcManagerLists.categoryLabel),s.adoption==='adopted'?'已采用':s.adoption==='conflict'?'采用冲突':'采用未确认',s.health?.label||(s.visible?'会话可见':'入口待核')].join(' / '))+(s.health?row('健康诊断',s.health.label+' · '+s.health.reason,'核对依据',s.health.facts.join(' · ')+(s.health.at?' · 宿主核对于 '+new Date(s.health.at).toLocaleString('zh-CN',{hour12:false}):'')):'')+row('来源',source+(s.cats.includes('内置')?' · 移除保护：'+(s.actual?.protection===true?'已保护':s.actual?.protection===false?'未保护':'待核实'):''),'版本与安装',(s.version||s.package_version||'版本未记录')+' · '+(s.installed_at?s.installed_at.slice(0,10):'安装时间未记录'))+row('能做什么',s.use,'适合何时用',(s.scenes?.length?s.scenes.join('；'):s.group)) +row('输入 → 输出',(join('inputs')||'输入待核')+' → '+(join('outputs')||'产物待核'),'适用边界',join('boundaries')||join('conditions')||'尚无边界记录，使用前核对主说明')+'</tbody></table>'+(!payload.read_only&&s.location?'<div class="local-path">本地安装目录　<button type="button" data-open-folder>'+esc(directoryOf(s))+'</button></div>':'')+'<div class="passport-recommendation"><b>'+esc(s.health&&s.health.label!=='会话可见'?'档案建议 · '+s.action:s.action)+'</b><p>'+esc(s.why)+'</p><span>'+esc(s.next)+'</span></div><div class="passport-copy"><button type="button" data-copy-original="'+s.id+'">复制原名</button><span data-name-copy-status="'+s.id+'" class="action-status" role="status"></span></div><details class="full-analysis"><summary>完整分析与依据</summary><p>来源位置：'+esc(s.source)+'<br>已记录依据：'+esc(s.evidence_refs.join('；')||'未记录')+'</p>'+deepDetails(s)+'</details>';
}

function performAction(picked,operation,extra={}){if(operation==='directory'){nextReturn=null;openDirectory(picked[0]);return;}const selector={select_matches:'[data-select-matches]',show_selected:'[data-show-selected]',clear_selection:'[data-clear-selection]'}[operation];if(selector){q(selector).click();return;}if(operation==='about'){detailReturn=nextReturn||captureView();nextReturn=null;st.expanded=picked[0].id;renderList();reveal(q("[data-passport]"));return;}if(operation==='copy_name'){performAction(picked,'about');q('[data-copy-original="'+picked[0].id+'"]').click();return;}const destructive=operation==='remove'||operation==='uncandidate'||operation==='relationship'&&extra.decision==='withdraw'||operation==='classify'&&extra.mode==='remove'||operation==='todo'&&extra.decision==='rejected';if(destructive){askConfirm(operation==='remove'?'准备移除评估？':operation==='uncandidate'?'取消候选标记？':'确认调整？',picked.map(s=>s.name).join('、')+'。'+(operation==='remove'?'将生成影响评估请求，本次不删除文件。':'将生成所选范围的调整请求，发送后才处理；不删除技能文件。'),'继续',()=>showAction(picked,operation,extra));return;}showAction(picked,operation,extra);}
function actionsFor(s){return globalThis.AcManagerActions.singleActions(s);}
function closeContext(restoreFocus=false){const view=contextState?.view,source=contextState?.origin;contextState=null;q('[data-context]').hidden=true;qa('[data-edit]').forEach(b=>b.setAttribute('aria-expanded','false'));if(restoreFocus)(source?q('[data-edit="'+source+'"]'):q('[data-batch-edit]'))?.focus({preventScroll:true});if(restoreFocus)restoreView(view,true);}
function placePopup(el,x,y,preferLeft=false){
 const vv=window.visualViewport;
 const left=(vv?.offsetLeft||0)+9,top=(vv?.offsetTop||0)+9;
 const width=(vv?.width||innerWidth)-18,height=(vv?.height||innerHeight)-18;
 el.style.maxHeight=height+'px';el.style.maxWidth=width+'px';
 el.classList.remove('dense-menu');
 if(el.scrollHeight>height)el.classList.add('dense-menu');
 const {width:w,height:h}=el.getBoundingClientRect();
 const flip=preferLeft?x-w-5>=left:x+5+w>left+width;
 el.style.left=Math.max(left,Math.min(left+width-w,flip?x-w-5:x+5))+'px';
 const above=y+5+h>top+height&&y-top>height/2;
 el.style.top=Math.max(top,Math.min(top+height-h,above?y-h-5:y+5))+'px';
}
function positionMenu(){
 if(contextState)placePopup(q('[data-context]'),contextState.x,contextState.y,contextState.keyboard);
}
for(const surface of [window,window.visualViewport])surface?.addEventListener('resize',positionMenu);
window.visualViewport?.addEventListener('scroll',positionMenu);
function openContext(ids,clientX,clientY,origin,keyboard,compact=false){
 if(compact&&origin&&contextState?.origin===origin&&!q('[data-context]').hidden){closeContext(true);return;}
 closeContext();const picked=skills.filter(s=>ids.includes(s.id));if(!picked.length)return;
 const multi=picked.length>1;let options=multi?globalThis.AcManagerActions.multiActions(picked,relations):actionsFor(picked[0]);if(!multi&&directoryOf(picked[0]))options.push({id:'directory',label:'打开技能目录',icon:'panels-top-left'});if(compact&&!multi)options=options.filter(o=>!['invoke','dissect','edit'].includes(o.id));if(!origin&&st.checked.length)options.push({id:'select_matches',label:'选择全部匹配',icon:'layers'},{id:'show_selected',label:st.onlySelected?'返回原范围':'只看已选',icon:'scan-eye'},{id:'clear_selection',label:'清空选择',icon:'copy'});const group=id=>['select_matches','show_selected','clear_selection'].includes(id)?4:['invoke','dissect','edit','inspect','about','directory','copy_name'].includes(id)?0:['improve','impact','compare','workflow','consolidate'].includes(id)?1:id==='remove'?3:2;options.sort((a,b)=>group(a.id)-group(b.id));const menu=q('[data-context]');contextState={ids:picked.map(s=>s.id),origin,view:captureView(origin?q('[data-edit="'+origin+'"]'):document.activeElement)};
 menu.innerHTML='<div class="context-heading"><div class="context-label">'+(multi?'多技能操作 · '+picked.length+' 项':esc(picked[0].name))+'</div><button type="button" class="context-close" data-close-context aria-label="关闭更多操作">×</button></div>'+options.map((o,i)=>(i===0||group(options[i-1].id)!==group(o.id)?'<div class="menu-group">'+['使用与资料','分析与改进','维护与采用','移除评估','选择范围'][group(o.id)]+'</div>':'')+'<button type="button" class="cursor-interaction '+(o.primary?'primary-menu ':'')+(o.id==='remove'?'destructive':'')+'" data-context-action="'+o.id+'" '+(o.disabled?'disabled':'')+'><i data-lucide="'+o.icon+'" aria-hidden="true"></i>'+o.label+'</button>').join('');
 menu.hidden=false;icons();menu.scrollTop=0;
 contextState.x=clientX;contextState.y=clientY;contextState.keyboard=keyboard;
 positionMenu();
 if(payload.presentation_mode==='inline')menu.scrollIntoView({block:'nearest'});
 if(origin)q('[data-edit="'+origin+'"]')?.setAttribute('aria-expanded','true');
 menu.querySelector('[data-close-context]').onclick=e=>{e.stopPropagation();closeContext(true);};
 menu.querySelectorAll('[data-context-action]').forEach(b=>b.onclick=e=>{e.stopPropagation();nextReturn=contextState?.view;closeContext();performAction(picked,b.dataset.contextAction);});menu.querySelector('[data-context-action]:not(:disabled)')?.focus({preventScroll:true});
}
function renderBatch(){
 const picked=skills.filter(s=>st.checked.includes(s.id)),page=filtered.slice(st.page*pageSize(),st.page*pageSize()+pageSize()),onPage=page.filter(s=>st.checked.includes(s.id)).length,inFilter=filtered.filter(s=>st.checked.includes(s.id)).length,header=q('[data-checkpage]');
 header.disabled=!page.length;header.checked=!!page.length&&onPage===page.length;header.indeterminate=onPage>0&&onPage<page.length;q('[data-batchbar]').hidden=!picked.length;q('[data-selection-summary]').textContent='已选 '+picked.length+'项';q('[data-select-matches]').textContent='选全部匹配（'+filtered.length+'）';q('[data-show-selected]').textContent=st.onlySelected?'返回原范围':'查看已选';q('[data-batchpanel]').hidden=true;q('[data-batchpanel]').replaceChildren();
 q('[data-quick-multi]').innerHTML=picked.length>1?globalThis.AcManagerActions.multiActions(picked,relations).slice(0,2).map(a=>'<button type="button" data-quick-action="'+a.id+'">'+({compare:'对比',workflow:'组合'}[a.id]||a.label)+'</button>').join(''):'';
 qa('[data-quick-action]').forEach(b=>b.onclick=()=>showAction(picked,b.dataset.quickAction));
}
let activeRequest=null,requestOrigin=null;
function closeAction(focus=true){const dialog=q('[data-request-dialog]'),view=requestView;if(dialog.open)dialog.close();q('[data-action-dock]').hidden=true;q('[data-action-dock]').replaceChildren();activeRequest=null;requestOrigin=null;requestView=null;st.action=null;if(focus)restoreView(view,true);}
function openRequest(title,targets){requestView=nextReturn||captureView();nextReturn=null;requestOrigin=requestView.element;closeExport();closeContext();const dialog=q('[data-request-dialog]'),panel=q('[data-action-dock]');panel.hidden=false;panel.innerHTML='<div class="action-heading"><h3>'+esc(title)+'</h3><button type="button" data-close-action aria-label="关闭提示词">×</button></div>'+(targets?'<p class="request-targets">'+esc(targets)+'</p>':'')+'<textarea class="prompt-preview" data-prompt-preview readonly aria-label="完整操作提示词"></textarea><p class="action-status" data-transfer-status role="status"></p><div class="request-toolbar"><button type="button" data-copy-intent disabled>复制提示词</button><button type="button" data-cancel-intent>关闭</button></div>';panel.querySelector('[data-close-action]').onclick=()=>closeAction();panel.querySelector('[data-cancel-intent]').onclick=()=>closeAction();positionDialog(dialog,requestView);if(!dialog.open)dialog.showModal();restoreView(requestView);positionRequest();return panel;}
function positionRequest(){const d=q('[data-request-dialog]');if(d.open)positionDialog(d,requestView);}
q('[data-request-dialog]').addEventListener('cancel',e=>{e.preventDefault();closeAction();});new ResizeObserver(positionRequest).observe(root);

async function copyRequest(panel){const field=panel.querySelector('[data-prompt-preview]'),status=panel.querySelector('[data-transfer-status]');let clipboard;try{clipboard=navigator.clipboard;}catch{}const r=await globalThis.AcManagerPrompt.copyPrompt(field.value,field,clipboard);status.textContent=r.stage==='copied'?'已复制，请粘贴到当前对话框并发送。':'已选中全文，请手动复制、粘贴并发送。';}

function showAction(picked,operation,extra={}){
 closeAction(false);if(operation==='organize')operation='edit';const def=globalThis.AcManagerActions.definitions[operation];if(!def)return;
 const chosen=operation==='promote'?picked.filter(s=>s.candidate):picked,shared=chosen.length&&chosen.every(s=>s.group===chosen[0].group)?chosen[0].group:'';
 const panel=openRequest(def.label,chosen.slice(0,3).map(s=>s.name).join('、')+(chosen.length>3?' 等'+chosen.length+'项':''));activeRequest={picked,operation,extra};
 const c={...extra};delete c.related_records;
 if(['invoke','workflow_run'].includes(operation))c.task=c.task||'围绕当前主对话中我明确提出的任务处理；缺少必要目标或材料时，先在主对话询问，不自行猜测。';
 if(operation==='workflow'){c.goal=c.goal||shared||'根据当前主对话任务，识别所选技能适合共同完成的具体目标；目标未明确时先提供建议';c.pattern=c.pattern||'auto';}
 if(operation==='relationship'){c.reason=c.reason||'依据当前主说明、任务和版本核对这条关系；没有明确纠正依据时，先报告核对结果。';c.decision=c.decision||'review';}
 if(operation==='classify'){c.labels=[];c.mode='review';}
 if(operation==='compare'||operation==='consolidate')c.goal=c.goal||shared;
 if(operation==='improve')c.problem=c.problem||chosen.filter(s=>['优化','修复'].includes(s.action)).map(s=>s.why).join('；');
 if(operation==='todo')c.decision=c.decision||'process';
 if(operation==='environment')c.choice='inspect';
 if(operation==='dissect'){c.mode='flying';c.format='text';c.dependency='ac-paoding-skill';}
 const output=panel.querySelector('[data-prompt-preview]'),copy=panel.querySelector('[data-copy-intent]'),status=panel.querySelector('[data-transfer-status]');
 if(def.min&&chosen.length<def.min||operation==='promote'&&!chosen.length){status.textContent=operation==='promote'?'没有明确候选。':'请至少选择两项技能。';return;}
 const d={schema:'ac.skills.intent/2',id:'intent-'+Date.now().toString(36),operation,authorization:'none',scope:payload.scope,snapshot_date:payload.snapshot_date,targets:chosen.map(targetRef),changes:c,related_records:extra.related_records||[],invocation_prefix:payload.host?.invocation_prefix??null};
 output.value=globalThis.AcManagerPrompt.requestText(globalThis.AcManagerPrompt.draftPrompt(d,chosen),d);copy.disabled=false;copy.onclick=()=>copyRequest(panel);positionRequest();
}
function targetRef(s){return {record_id:s.record_id,subject_id:s.subject_id,instance_id:s.instance_id,management_unit:s.management_unit,source_fingerprint:s.source_fingerprint,location:s.location};}

function deepDetails(s){const block=(title,body)=>body?'<details class="deep-details"><summary>'+title+'</summary>'+body+'</details>':'';return block('能力与适用边界',s.capabilities.map(c=>'<h4>'+esc(c.job)+'</h4><p>输入：'+esc((c.inputs||[]).join('、'))+'<br>输出：'+esc((c.outputs||[]).join('、'))+'<br>条件：'+esc((c.conditions||[]).join('；'))+'<br>边界：'+esc((c.boundaries||[]).join('；'))+'<br>依据：'+esc(c.evidence_ref)+'</p>').join(''))+block('五轴判断',s.assessments.map(a=>'<h4>'+esc(a.job)+' · '+esc(a.version_ref)+'</h4>'+Object.entries(a.axes||{}).map(([k,v])=>'<p><b>'+esc(({trust:'来路',risk:'影响',health:'健康',quality:'效果',fit:'适配'})[k]||k)+'</b> · '+esc(v.status)+'<br>'+esc(v.summary)+'</p>').join('')+'<p>依据：'+esc(a.evidence_ref)+'</p>').join(''))+block('工作流交接',s.workflow_refs.map(w=>'<h4>'+esc(w.job)+'</h4><ol>'+w.steps.map(x=>'<li>'+esc(x.subject_id)+'：'+esc(x.input_contract)+' → '+esc(x.output_contract)+'<br>前置步骤：'+esc((x.depends_on||[]).join('、')||'无已记录前置')+'</li>').join('')+'</ol><p>验证：'+esc(w.verification)+'<br>备选：'+esc(w.fallback)+'<br>依据：'+esc(w.evidence_ref)+'</p>').join(''))+block('期望与当前状态',s.intents.map(i=>'<p>期望：'+esc(JSON.stringify(i.desired))+'<br>依据：'+esc(i.authorization_basis||'不含操作授权')+'</p>').join('')+(s.intents.length?'<p>已记录实际状态：'+esc(JSON.stringify(s.actual))+'；未记录字段保持未知。</p>':''))+block('已实施后的效果观察',s.effect_followups.map(f=>'<p>'+esc(f.change||f.rationale)+'<br>后续核对：'+esc(f.verification)+'<br>重看条件：'+esc(f.revisit)+'</p>').join(''))+block('使用记录覆盖',s.usage_observation?'<p>窗口内已记录 '+s.usage_observation.observed_count+' 次；'+(s.usage_observation.complete?'覆盖完整。':'观察不完整，不能当全量频率。')+'<br>未核实发生时间：'+s.usage_observation.untimed_events+' 项。</p>':'');}
function taskDetail(){
 const t=todos.find(t=>t.id===st.task);qa('[data-todo]').forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.todo===st.task)));const panel=q('[data-taskdetail]');panel.hidden=!t;if(!t)return;
 const targets=skills.filter(s=>s.subject_id===t.subject_id||t.subject_ids?.includes(s.subject_id));
 panel.innerHTML='<div class="detail-heading"><b>'+esc(t.title)+'</b><button type="button" data-collapse-task>收起</button></div><p>'+esc(t.next||'核对这项决定的具体范围。')+'</p>'+(t.evidence?'<details><summary>为什么需要处理</summary><p>'+esc(t.evidence)+'</p></details>':'')+'<div class="action-foot"><button type="button" data-todo-choice="process">处理</button><button type="button" data-todo-choice="deferred">稍后</button><button type="button" data-todo-choice="rejected">无需处理</button></div>';
 panel.querySelector('[data-collapse-task]').onclick=()=>{st.task=null;taskDetail();restoreView(taskReturn,true);};panel.querySelectorAll('[data-todo-choice]').forEach(b=>b.onclick=()=>{
  const actionMap={optimize:'improve',repair:'improve',remove:'remove',disable:'availability',archive:'availability'};
  const related=t.record_id&&t.source_fingerprint?[{record_id:t.record_id,source_fingerprint:t.source_fingerprint}]:[];
  const op=b.dataset.todoChoice==='process'&&actionMap[t.action]&&targets.length? actionMap[t.action]:'todo';
  performAction(targets,op,{title:t.title,decision:b.dataset.todoChoice,related_records:related});
 });
}

const currentSettings=payload.settings||{answers:{},missing:['self','candidate'],complete:false,fingerprint:''};
const dateLabel=stamp=>globalThis.AcManagerSettings.localDate(stamp,payload.host?.timezone);
const categoryKeys={'内置':'builtin','平台':'platform','官方':'official','元技能':'meta','精选':'curated','自建':'self_created'};
let settingChanges=new Map(),categoryChanges=new Map();
function togglePanel(selector,open){const panel=q(selector),show=open===undefined?panel.hidden:open;if(show&&panel.hidden)settingsReturn=captureView();panel.hidden=!show;qa('[data-show-settings]').forEach(b=>b.setAttribute('aria-expanded',String(show)));if(!show){removalModes.clear();for(const label of ['自建','候选区','内置','平台','官方','元技能','精选'])renderCategory(label);restoreView(settingsReturn,true);}else reveal(panel);}

function ruleValue(key){const mode=q('[data-rule-mode="'+key+'"]:checked')?.value||'',pattern=q('[data-rule-pattern="'+key+'"]').value.trim();return {mode,field:key==='self'?'name':'auto',pattern,...(key==='candidate'?{promotion:'manual'}:{})};}
function matchesRule(value,pattern,key){if(typeof value!=='string'||!pattern)return false;const p=pattern.split('*').map(v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*');const count=currentSettings.answers[key]?.segment_count;if(count&&value.split('-').length!==count)return false;return new RegExp('^'+p+'$','u').test(value);}
function settingsDirty(){const n=settingChanges.size+categoryChanges.size;q('[data-settings-progress]').textContent=n?'有 '+n+' 项修改待保存':'已有设置继续沿用，其他分类可按需复核。';qa('[data-confirm-settings]').forEach(b=>b.disabled=!n);}
function updateRule(key){const v=ruleValue(key),old=currentSettings.answers[key]||{};q('[data-rule-input="'+key+'"]').hidden=v.mode!=='rule';if(v.mode!==old.mode||v.mode==='rule'&&v.pattern!==(old.pattern||'')||!currentSettings.confirmed?.includes(key))settingChanges.set(key,v);else settingChanges.delete(key);const found=v.mode==='rule'?skills.filter(s=>(key==='self'?[s.name]:[s.display_name,s.name,s.title]).some(n=>matchesRule(n,v.pattern,key))):[];q('[data-rule-preview="'+key+'"]').textContent=v.mode==='rule'?(found.length?'命中 '+found.length+' 项：'+found.slice(0,4).map(s=>s.name).join('、')+(found.length>4?'…':''):'当前没有匹配项'):v.mode==='manual'?'不按名称自动归类，逐项确认。':'请选择识别方式。';settingsDirty();}
function categoryChoice(s,label){if(label==='候选区')return s.candidate;const x=categoryChanges.get(s.record_id+'|'+categoryKeys[label]);if(x)return x.choice==='auto'?s.automatic_cats.includes(label):x.choice==='include';return s.cats.includes(label);}
function setCategory(s,label,choice,confirm=false){const key=s.record_id+'|'+categoryKeys[label];if(!confirm&&choice!=='auto'&&((choice==='include')===s.cats.includes(label)))categoryChanges.delete(key);else categoryChanges.set(key,{record_id:s.record_id,subject_id:s.subject_id,source_fingerprint:s.source_fingerprint,category:categoryKeys[label],choice,name:s.name});renderCategory(label);settingsDirty();}
function renderCategory(label){
 const section=q('[data-review-category="'+label+'"]');if(!section)return;const view=captureView(),members=skills.filter(s=>categoryChoice(s,label)),available=skills.filter(s=>!categoryChoice(s,label)),removing=removalModes.has(label);
 section.querySelector('[data-category-count]').textContent=members.length;const status=section.querySelector('[data-category-review-state]'),changes=[...categoryChanges.values()].filter(x=>x.category===categoryKeys[label]);if(status)status.textContent=changes.length?changes.length+'项待保存':'';
 section.querySelector('[data-category-members]').innerHTML=members.length?members.map(s=>'<div class="category-member" data-category-skill="'+s.id+'">'+icon(s)+'<span>'+esc(s.name)+'</span>'+(removing?'<button type="button" data-remove-member="'+s.id+'" aria-label="从'+categoryTitle(label)+'移出 '+esc(s.name)+'">−</button>':'')+'</div>').join(''):'<p class="category-empty">尚无已归类技能</p>';
 const picker=section.querySelector('[data-category-picker]');picker.innerHTML='<label>加入'+categoryTitle(label)+'<select data-add-member aria-label="加入'+categoryTitle(label)+'"><option value="">选择技能</option>'+available.map(s=>'<option value="'+s.id+'">'+esc(s.name)+'</option>').join('')+'</select></label><button type="button" data-close-picker>收起</button>';
 const minus=section.querySelector('[data-toggle-removal]');minus.disabled=!members.length;minus.textContent=removing?'完成移除':'－ 移除';minus.setAttribute('aria-pressed',String(removing));minus.onclick=()=>preserveView(()=>{if(removing)removalModes.delete(label);else removalModes.add(label);renderCategory(label);});
 const plus=section.querySelector('[data-add-category]');plus.disabled=!available.length;plus.setAttribute('aria-expanded','false');plus.onclick=()=>{const open=picker.hidden;if(open&&removalModes.has(label)){removalModes.delete(label);renderCategory(label);const p=section.querySelector('[data-category-picker]');p.hidden=false;section.querySelector('[data-add-category]').setAttribute('aria-expanded','true');p.querySelector('select').focus();}else preserveView(()=>{picker.hidden=!open;plus.setAttribute('aria-expanded',String(open));if(open)requestAnimationFrame(()=>picker.querySelector('select').focus());});};
 picker.querySelector('[data-close-picker]').onclick=()=>preserveView(()=>{picker.hidden=true;plus.setAttribute('aria-expanded','false');});
 picker.querySelector('[data-add-member]').onchange=e=>{if(!e.target.value)return;const s=skills.find(s=>s.id===e.target.value);preserveView(()=>{picker.hidden=true;if(label==='候选区')performAction([s],'candidate');else setCategory(s,label,'include');});};
 section.querySelectorAll('[data-remove-member]').forEach(b=>b.onclick=()=>{const s=skills.find(s=>s.id===b.dataset.removeMember);askConfirm('从'+categoryTitle(label)+'移出？','技能：「'+s.name+'」。'+(label==='候选区'?'取消候选标记，不等于转正，不删除技能。确认后生成请求，发送后才生效。':'仅调整本类归属，技能文件和其他分类保留；保存并发送请求后生效。'),'确认移出',()=>{if(label==='候选区')showAction([s],'uncandidate');else setCategory(s,label,'exclude');});});
 const restore=section.querySelector('[data-auto-category]');if(restore)restore.onclick=()=>{const affected=skills.filter(s=>s.category_overrides[categoryKeys[label]]||categoryChanges.has(s.record_id+'|'+categoryKeys[label]));if(!affected.length)return;askConfirm('恢复'+categoryTitle(label)+'的自动判断？','将撤回本类 '+affected.length+' 项手动分类调整或草稿，其他类别与技能源文件保留。保存并发送后生效。','确认恢复',()=>{for(const s of skills){if(s.category_overrides[categoryKeys[label]])categoryChanges.set(s.record_id+'|'+categoryKeys[label],{record_id:s.record_id,subject_id:s.subject_id,source_fingerprint:s.source_fingerprint,category:categoryKeys[label],choice:'auto',name:s.name});else categoryChanges.delete(s.record_id+'|'+categoryKeys[label]);}renderCategory(label);settingsDirty();});};
 icons();restoreView(view);
}

function categoryTitle(label){return label==='候选区'?'候选技能':label==='元技能'?label:label+'技能';}
function categoryCard(label,compact=false){return '<section class="category-card '+(compact?'compact-category':'')+'" data-review-category="'+label+'" style="--category-col:var(--type-'+typeTokens[label]+')"><div class="category-card-heading"><h4>'+categoryTitle(label)+' <span data-category-count></span></h4><small data-category-review-state></small><div class="category-card-actions">'+(label==='候选区'?'':'<button type="button" data-auto-category="'+label+'" class="subtle-action">恢复自动</button>')+'<button type="button" data-add-category aria-label="添加'+categoryTitle(label)+'" aria-expanded="false">＋ 添加</button><button type="button" data-toggle-removal aria-pressed="false">－ 移除</button></div></div><div class="category-members" data-category-members></div><div class="category-picker" data-category-picker hidden></div></section>';}
function settingsForm(){
 settingChanges=new Map();categoryChanges=new Map();removalModes.clear();const a=currentSettings.answers||{},panel=q('[data-settings-form]');
 const rule=(key,title)=>{const v=a[key]||{};return '<section class="naming-panel '+key+'-rule"><div class="settings-block-title"><span class="type-dot" style="background:var(--type-'+(key==='self'?'self':'candidate')+')"></span><h4>'+title+'</h4></div><div class="rule-choices">'+[['rule','按命名识别'],['manual','逐项确认']].map(([mode,label])=>'<label><input type="radio" name="'+key+'-mode" data-rule-mode="'+key+'" value="'+mode+'" '+((v.mode==='none'?'manual':v.mode)===mode?'checked':'')+'>'+label+'</label>').join('')+'</div><div data-rule-input="'+key+'"><label>命名规则<input type="text" maxlength="200" data-rule-pattern="'+key+'" value="'+esc(v.pattern||'')+'" placeholder="'+(key==='self'?'例如 ac-*-*':'例如 *（Beta）')+'"></label></div><p class="field-help" data-rule-preview="'+key+'"></p>'+categoryCard(key==='self'?'自建':'候选区',true)+'</section>';};
 panel.innerHTML='<div class="naming-pair">'+rule('self','自建技能命名规则')+rule('candidate','候选技能命名规则')+'</div><div class="category-sections">'+['内置','平台','官方','元技能','精选'].map(label=>categoryCard(label)).join('')+'</div>';
 for(const key of ['self','candidate']){panel.querySelectorAll('[data-rule-mode="'+key+'"],[data-rule-pattern="'+key+'"]').forEach(e=>e.oninput=()=>updateRule(key));const v=a[key]||{};q('[data-rule-input="'+key+'"]').hidden=v.mode!=='rule';const found=v.mode==='rule'?skills.filter(s=>(key==='self'?[s.name]:[s.display_name,s.name,s.title]).some(n=>matchesRule(n,v.pattern,key))):[];q('[data-rule-preview="'+key+'"]').textContent=v.mode==='rule'?(found.length?'当前命中 '+found.length+'项':'当前没有匹配项'):v.mode==='manual'?'逐项确认，不自动套用名称。':'请设置识别方式。';}
 for(const label of ['自建','候选区','内置','平台','官方','元技能','精选'])renderCategory(label);
 settingsDirty();q('[data-onboarding]').hidden=currentSettings.complete;q('[data-onboarding-summary]').textContent=currentSettings.missing.length+'项识别规则可完善';const submitSettings=()=>{
 const changed_keys=[...settingChanges.keys()],category_changes=[...categoryChanges.values()];if(!changed_keys.length&&!category_changes.length)return;const answers=structuredClone(a);for(const key of changed_keys)answers[key]=settingChanges.get(key);answers.storage={mode:a.storage?.mode==='session'||currentSettings.storage_mode==='session'?'session':'local',location:a.storage?.location||payload.scope.project};answers.environment={choice:'restricted',summary:'能力按实际观察，未授予额外权限。'};
 const c={settings_version:3,answers,changed_keys,category_changes,preferences:currentSettings.preferences||{},host:payload.host,expected_fingerprint:currentSettings.fingerprint};try{globalThis.AcManagerSettings.validateChanges(c);}catch{q('[data-settings-progress]').textContent='请填好已选择的命名规则。';return;}
 const selected=skills.filter(s=>category_changes.some(x=>x.record_id===s.record_id)),d={schema:'ac.skills.intent/2',id:'settings-'+Date.now().toString(36),operation:'settings',authorization:'none',scope:payload.scope,targets:selected.map(targetRef),related_records:[],changes:c},dialog=openRequest('保存设置',changed_keys.length+'条规则 · '+category_changes.length+'项分类调整');activeRequest={operation:'settings'};dialog.querySelector('[data-prompt-preview]').value=globalThis.AcManagerPrompt.requestText(globalThis.AcManagerPrompt.draftPrompt(d,skills),d);const copy=dialog.querySelector('[data-copy-intent]');copy.disabled=false;copy.onclick=()=>copyRequest(dialog);positionRequest();
 };qa('[data-confirm-settings]').forEach(b=>b.onclick=submitSettings);
}

qa('[data-show-settings]').forEach(b=>b.onclick=()=>{closeExport();togglePanel('[data-settings-panel]');});qa('[data-close-settings]').forEach(b=>b.onclick=()=>togglePanel('[data-settings-panel]',false));qa('[data-cancel-settings]').forEach(b=>b.onclick=()=>{const cancel=()=>{settingsForm();togglePanel('[data-settings-panel]',false);};if(settingChanges.size+categoryChanges.size)askConfirm('放弃未保存的修改？','只丢弃这次设置草稿，已有规则与分类不变。','放弃修改',cancel);else cancel();});
qa('[data-top]').forEach(b=>b.onclick=()=>root.scrollIntoView({block:'start',behavior:'smooth'}));
const archive=payload.archive||{};q('[data-footer-meta]').textContent='v'+(archive.skill_version||'1.20.0')+' · '+(payload.host?.label||'当前Agent')+' · '+payload.counts.skills+'项技能 · 核对 '+dateLabel(archive.inventory_verified_at);settingsForm();

let viewBusy=false,exportUrls=[];
function closeExport(){q('[data-export-popover]').hidden=true;q('[data-show-export]').setAttribute('aria-expanded','false');}
function positionExport(){const b=q('[data-show-export]').getBoundingClientRect();placePopup(q('[data-export-popover]'),b.right,b.bottom,true);}
function openExport(){const pop=q('[data-export-popover]');if(!pop.hidden){closeExport();return;}pop.hidden=false;positionExport();q('[data-show-export]').setAttribute('aria-expanded','true');pop.querySelector('input')?.focus({preventScroll:true});}
new ResizeObserver(()=>{if(!q('[data-export-popover]').hidden)positionExport();}).observe(root);
q('[data-show-export]').onclick=openExport;q('[data-close-export]').onclick=closeExport;
root.addEventListener('click',e=>{if(!e.target.closest('[data-export-popover]')&&!e.target.closest('[data-show-export]'))closeExport();});root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!q('[data-export-popover]').hidden){e.preventDefault();closeExport();q('[data-show-export]').focus({preventScroll:true});}});
function allExportSkills(){return skills.slice().sort(compareSkills);}
function readingData(){
 const data={...payload,read_only:true,presentation_mode:'offline',view_state:{sort:st.sort,expanded:st.expanded,selected:st.selected,graph_view:{...graphView},zoom:st.zoom},scope:{owner:'local',environment:'reader',project:'offline'},archive:{skill_version:payload.archive?.skill_version,inventory_verified_at:payload.archive?.inventory_verified_at},environment_profile:null,environment_decision:null,management_log:[],settings:null,effect_followups:[],unknown_relations:[]};
 data.skills=skills.map(s=>({...s,source:s.provenance?.label||s.package||'来源待核',location:'',source_fingerprint:null,usage_observation:null,evidence_refs:[],workflow_refs:[],actual:{},effect_followups:[]}));
 return JSON.parse(JSON.stringify(data,(k,v)=>typeof v==='string'&&/(?:[A-Za-z]:[\\/]|^\/(?:home|Users|mnt|var|tmp)\/|^\\\\)/.test(v.replace(/https?:\/\//g,''))?'本机路径已隐藏':v));
}
function readingHTML(data){
 const holder=document.createElement('div');holder.innerHTML=pristineMarkup;const saved=holder.firstElementChild;

 saved.querySelector('#ac-manager-data').textContent=JSON.stringify(data).replaceAll('<','\\u003c');
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;script-src &apos;unsafe-inline&apos;;style-src &apos;unsafe-inline&apos;;img-src data: blob:;base-uri &apos;none&apos;;form-action &apos;none&apos;"><title>技能管理阅读版</title><style>body{margin:0}</style></head><body>'+saved.outerHTML+'</body></html>';
}

function printFragment(ordered,viewEdges){
 const clone=root.cloneNode(true);clone.id='skill-export-root';clone.querySelectorAll('.is-chosen').forEach(el=>el.classList.remove('is-chosen'));clone.querySelectorAll('script,dialog,.back-to-top,[data-collapse-skill],[data-collapse-graph],[data-onboarding],.settings-panel,[data-confirm-dialog],[data-export-popover],.action-panel,.context,.batchbar,.batchpanel,.taskdetail,.management-log,.chrome-actions,.controls,.notice,.paging,.graph-options,.graph-controls,.close-recommendation-more,.graph-tools,.relation-actions,.footer-links,[data-close-action],.row-actions,.selectbox,[data-copy-original]').forEach(e=>e.remove());
 clone.querySelectorAll('style').forEach(s=>s.textContent=s.textContent.replaceAll('#skill-family','#skill-export-root'));const list=clone.querySelector('[data-list]');list.replaceChildren();
 for(const s of ordered){const row=document.createElement('div');row.className='collection-row';row.setAttribute('data-export-skill',s.id);row.innerHTML=rowMarkup(s);const activePassport=q('[data-passport="'+s.id+'"]');if(activePassport){row.append(activePassport.cloneNode(true));}list.append(row);}
 clone.querySelectorAll('.full-analysis').forEach(el=>el.remove());
 clone.querySelectorAll('details').forEach(el=>{
  if(!el.open){el.remove();return;}
  const block=document.createElement('div');block.className=el.className;
  block.style.overflowWrap='anywhere';block.append(...el.childNodes);el.replaceWith(block);
 });
 clone.querySelectorAll('.row-actions,.selectbox,.recommendation-batch,.recommendation-group-select,.recommendation-group-actions,[data-install-whole-group],[data-collapse-skill],[data-copy-original],[data-name-copy-status]').forEach(e=>e.remove());clone.querySelectorAll('.recommendation-group .recommendation-more').forEach(d=>d.hidden=false);clone.querySelectorAll('[data-toggle-recommendations]').forEach(e=>e.remove());clone.querySelectorAll('.recommendation-actions button,[data-collapse-recommendation],.recommendation-vacancies,.graph-side-help').forEach(e=>e.remove());clone.querySelectorAll('.identity-cell').forEach(e=>e.replaceWith(...e.children));const headers=clone.querySelector('.list-labels');if(headers?.lastElementChild)headers.lastElementChild.remove();clone.querySelectorAll('.recommendation-labels').forEach(h=>h.lastElementChild?.remove());
 clone.querySelectorAll('[data-lucide]').forEach(e=>{const span=document.createElement('span');span.innerHTML=iconSet[e.dataset.lucide]||iconSet.compass;e.replaceWith(span.firstElementChild);});
 clone.querySelectorAll('[data-recommendation-address]').forEach(b=>{const item=recommendationCatalog.items.find(i=>i.key===b.dataset.recommendationAddress);if(!item)return;const a=document.createElement('span');a.className=b.className;a.textContent='见阅读版';b.replaceWith(a);});
 clone.querySelectorAll('button').forEach(b=>{const span=document.createElement('span');span.className=b.className;span.innerHTML=b.innerHTML;if(b.hasAttribute('style'))span.setAttribute('style',b.getAttribute('style'));if(b.hasAttribute('data-category')){span.className='export-category';span.setAttribute('data-category',b.dataset.category);}b.replaceWith(span);});
 clone.querySelectorAll('a').forEach(a=>a.removeAttribute('download'));clone.querySelectorAll('textarea,input,select').forEach(e=>e.remove());
 const network=clone.querySelector('[data-network]'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),NS='http://www.w3.org/2000/svg',W=928,H=Math.round(928*h/w);svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('class','export-network');svg.setAttribute('role','img');svg.setAttribute('aria-label','技能关系图谱');svg.style.color=getComputedStyle(root).color;
 const defs=q('.edges defs').cloneNode(true);defs.querySelector('marker').id='export-network-arrow';svg.append(defs);
 const contour=document.createElementNS(NS,'polygon');contour.setAttribute('points',q('[data-contour]').getAttribute('points').split(' ').map(pair=>{const [x,y]=pair.split(',').map(Number);return x/w*W+','+y/h*H;}).join(' '));const rim=getComputedStyle(q('[data-contour]'));contour.setAttribute('fill','none');contour.setAttribute('stroke',rim.stroke);contour.setAttribute('stroke-width',rim.strokeWidth);contour.setAttribute('opacity',rim.opacity);contour.setAttribute('data-export-contour','');svg.append(contour);
 for(const source of q('[data-edges]').children){const line=source.cloneNode(false);for(const key of ['x1','x2'])line.setAttribute(key,Number(source.getAttribute(key))/w*W);for(const key of ['y1','y2'])line.setAttribute(key,Number(source.getAttribute(key))/h*H);line.removeAttribute('class');const style=getComputedStyle(source);line.style.cssText='stroke:'+style.stroke+';stroke-width:'+style.strokeWidth+';opacity:'+style.opacity; if(source.hasAttribute('marker-end'))line.setAttribute('marker-end','url(#export-network-arrow)');svg.append(line);}
 for(const b of q('[data-nodes]').querySelectorAll('[data-node]')){if(b.hidden)continue;const x=parseFloat(b.style.left)/w*W,y=parseFloat(b.style.top)/h*H,circle=document.createElementNS(NS,'circle');circle.setAttribute('cx',x);circle.setAttribute('cy',y);const dot=getComputedStyle(b.querySelector('i'));circle.setAttribute('r',parseFloat(dot.width)/2*W/w);circle.setAttribute('fill',b.classList.contains('graph-object')?'none':dot.backgroundColor);circle.setAttribute('stroke',dot.borderTopColor);circle.setAttribute('stroke-width','1');circle.setAttribute('opacity',getComputedStyle(b).opacity);svg.append(circle);if(!b.classList.contains('omit-label')){const text=document.createElementNS(NS,'text');text.setAttribute('x',x);text.setAttribute('y',y+18);text.setAttribute('text-anchor','middle');text.setAttribute('font-size','12');text.setAttribute('fill',getComputedStyle(b.querySelector('span')).color);text.textContent=b.querySelector('span').textContent;svg.append(text);}}
 network.replaceChildren(svg);network.className='export-network-holder';network.removeAttribute('data-network');clone.querySelectorAll('.zoom').forEach(e=>e.remove());
 clone.querySelectorAll('[title]').forEach(node=>node.removeAttribute('title'));
 clone.querySelectorAll('.local-path,[data-review-finding],[data-clear-range],[data-local-status]').forEach(e=>e.remove());
 const css=document.createElement('style');css.textContent='#skill-export-root{width:1000px!important;max-width:none!important;color-scheme:light;background:#fbfaf6}#skill-export-root main{padding-inline:36px!important}#skill-export-root .overview{grid-template-columns:1fr 1fr!important;margin-inline:-36px!important;padding:32px 36px!important;min-height:260px!important}#skill-export-root .todo-panel{border-top:0!important;border-left:1px solid var(--deep-line)!important;padding:14px 0 14px 28px!important}#skill-export-root .row-grid,#skill-export-root .list-labels{display:grid!important;grid-template-columns:190px 230px 112px 220px 52px!important;justify-content:space-between!important;gap:18px!important}#skill-export-root .row-grid>*{grid-column:auto!important;grid-row:auto!important;margin:0!important;align-self:center!important}#skill-export-root .row-advice{justify-self:stretch!important;text-align:center}#skill-export-root .row-advice:before{content:none!important}#skill-export-root .list-labels>span{display:block!important}#skill-export-root .list-labels:after{content:none!important}#skill-export-root .identity-button{display:flex!important}#skill-export-root .original-name{font-size:16px!important}#skill-export-root .purpose{font-size:14px!important}#skill-export-root .export-category{display:inline-flex;gap:8px;padding:8px 12px;background:var(--type-col);color:var(--on-type);font-size:12px;border-radius:3px}#skill-export-root .graph-stage{display:grid!important;grid-template-columns:132px minmax(0,1fr) 132px!important;gap:20px!important}#skill-export-root .graphsection{padding:0!important;margin-inline:-36px!important}#skill-export-root .graph-atlas{padding:88px 36px!important}#skill-export-root .graph-atlas-heading{left:36px!important;right:36px!important}#skill-export-root .export-network-holder{height:auto!important;width:100%;min-width:0}#skill-export-root .export-network{height:auto!important;width:100%;display:block;overflow:hidden}#skill-export-root .signoff{margin-inline:-36px!important}#skill-export-root .chrome{padding:26px 36px!important}#skill-export-root .brand-caption{display:inline!important}#skill-export-root .onboarding-strip{justify-content:flex-start}';clone.prepend(css);
 const printStyle=document.createElement('style');printStyle.textContent='#skill-export-root .recommendation-row,#skill-export-root .recommendation-labels{grid-template-columns:190px 230px 112px 220px 64px!important;justify-content:space-between!important;column-gap:16px!important}#skill-export-root .recommendation-row>*{grid-column:auto!important;grid-row:auto!important;margin:0!important;align-self:center!important}#skill-export-root .recommendation-link{justify-self:start!important}#skill-export-root .recommendation-actions{display:none!important}#skill-export-root .recommendation-labels{display:grid!important}';clone.prepend(printStyle);
 return clone.outerHTML;
}
function markdownView(ordered,viewEdges){
 const details=[];
 for(const s of ordered){
  const el=q('[data-passport="'+s.id+'"]');
  if(el){
   const lines=[...el.querySelectorAll('.passport-table tr,.passport-recommendation')];
   details.push({name:s.name,text:lines.map(row=>row.innerText).join('\n')});
  }
 }
 const clean=v=>String(v??'').replaceAll('|','\\|').replace(/\r?\n/g,' ');let markdown='# 技能小管家\n\n'+dateLabel(payload.snapshot_date)+' · '+(payload.host?.label||'当前Agent')+'\n\n## 概况\n\n'+payload.counts.skills+'项技能，'+payload.counts.instances+'处安装记录，'+payload.counts.management_units+'个管理对象。\n\n'+(payload.coverage||'')+(payload.checkup?'\n\n## 状态评估与管理建议\n\n'+(payload.checkup.findings.map(f=>'- '+f.title+'：'+f.items.join('、')+'。'+f.advice).join('\n')||'已检范围内未发现需处理的问题')+'\n\n可见入口名称及说明共 '+payload.checkup.chars+' 字符，实际启动 Token 未知。'+(payload.checkup.startup?.advice||''):'')+'\n\n会话可见：'+skills.filter(s=>s.visible).length+'；入口待核：'+skills.filter(s=>!s.visible).length+'；自建：'+skills.filter(s=>s.cats.includes('自建')).length+'。\n\n## 待办\n\n'+(todos.length?todos.map(t=>'- '+t.title+(t.note?'：'+t.note:'')).join('\n'):'暂无待办')+'\n\n## 分类概况\n\n'+categories.filter(c=>c!=='全部').map(c=>'- '+c+'：'+skills.filter(s=>c==='候选区'?s.candidate:s.cats.includes(c)).length).join('\n')+'\n\n## 全部技能\n\n| 技能原名 | 中文说明 | 摘要 | 关键词 | 主要用途 | 场景 | 类型 | 可用性 | 来源 | 建议 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n'+ordered.map(s=>'| '+[s.name,s.label,globalThis.AcManagerLists.summary(s),globalThis.AcManagerLists.keywords(s),s.use,s.group,(s.candidate?'候选 · ':'')+s.cats.map(globalThis.AcManagerLists.categoryLabel).join('／'),s.visible?'会话可见':s.visibility_known?'入口待核':'可见性待核',globalThis.AcManagerLists.sourceLine(s),s.action].map(clean).join(' | ')+' |').join('\n')+'\n\n';for(const d of details)markdown+='### '+d.name+'\n\n'+d.text+'\n\n';markdown+='## 技能关系图谱\n\n'+viewEdges.map(e=>'- '+(graphSkills.find(s=>s.id===e[0])?.name||e[0])+(e[4]?.directed?' → ':' ↔ ')+(graphSkills.find(s=>s.id===e[1])?.name||e[1])+'：'+e[2]).join('\n')+'\n\n'+(q('[data-graphinfo]').hidden?'':q('[data-graphinfo]').innerText+'\n\n')+'## 技能推荐（推荐不等于已安装）\n\n'+recommendationCatalog.groups.map(g=>'### '+g.title+'\n\n'+recommendationCatalog.items.filter(i=>i.groups.includes(g.id)).map(i=>'- '+i.name+'（'+i.label+'）：'+i.purpose+' 来源：'+i.url+'；'+globalThis.AcManagerRecommendations.status(i,skills).label+'。').join('\n')).join('\n\n')+'\n\n每一个技能，都是点燃创造的星星之火。\n\n'+q('[data-footer-meta]').textContent+'\n\n作者：阿昌 丨 公众号：阿昌正传\n';
 return markdown;
}
function visibleEdges(){
 const visibleIds=new Set([...q('[data-nodes]').querySelectorAll('[data-node]')].filter(b=>!b.hidden).map(b=>b.dataset.node)),viewEdges=graphProjection().edges.filter(e=>visibleIds.has(e[0])&&visibleIds.has(e[1]));
 return viewEdges;
}
function buildViewSnapshot(formats){
 const full=formats===undefined,want=f=>full||formats.includes(f);
 const print=want('png')||want('pdf'),ordered=allExportSkills();
 let viewEdges=[];
 if(print||want('md')){
 settleReturns();if(drag?.id){const n=nodes.find(n=>n.id===drag.id);if(n)n.world={...sphereLayout.get(n.id)};}draw();
  viewEdges=visibleEdges();
 }
 const fragment=print?printFragment(ordered,viewEdges):'';
 const html=full?'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';img-src data:;base-uri \'none\'"><title>技能管理报告</title><style>body{margin:0;background:#ebe7df}#skill-export-root{margin:auto}@media(max-width:700px){#skill-export-root{width:100%!important}#skill-export-root .overview{grid-template-columns:1fr!important}#skill-export-root .todo-panel{border-left:0!important;border-top:1px solid var(--deep-line)!important;padding:18px 0 0!important}#skill-export-root .row-grid{display:block!important}#skill-export-root .row-grid>*{margin:9px 0!important}#skill-export-root .list-labels{display:none!important}#skill-export-root .brand-caption{display:none!important}}</style></head><body>'+fragment+'</body></html>':'';
 const model=want('html')?readingData():null;
 return {schema:'ac.skills.page/1',fragment,html,reading_data:full?model:undefined,
  reading_html:model?readingHTML(model):undefined,markdown:want('md')?markdownView(ordered,viewEdges):'',
  skill_count:skills.length,skill_ids:ordered.map(s=>s.id)};
}
Object.defineProperty(root,'acExportView',{value:buildViewSnapshot});
const chosenFormats=()=>qa('[data-export-check]:checked').map(e=>e.value);
function clearViewFiles(){for(const url of exportUrls)URL.revokeObjectURL(url);exportUrls=[];}
qa('[data-export-check]').forEach(e=>e.onchange=()=>{clearViewFiles();q('[data-export-status]').textContent='';});
q('[data-export-confirm]').onclick=async()=>{if(viewBusy)return;const formats=chosenFormats(),status=q('[data-export-status]');if(!formats.length){status.textContent='请至少选择一种格式。';return;}viewBusy=true;clearViewFiles();qa('[data-export-check],[data-export-confirm]').forEach(e=>e.disabled=true);status.textContent='正在生成报告…';try{try{const sandbox=window.frameElement?.getAttribute('sandbox');if(sandbox!==null&&sandbox!==undefined&&!sandbox.split(/\s+/).includes('allow-downloads'))throw Error('DOWNLOAD_BLOCKED');}catch(e){if(e.message==='DOWNLOAD_BLOCKED')throw e;}const snapshot=buildViewSnapshot(formats),files=await globalThis.AcManagerPageExport.generate(snapshot,formats),result=globalThis.AcManagerPageExport.bundle(files),url=URL.createObjectURL(new Blob([result.bytes],{type:result.mime}));exportUrls.push(url);const link=document.createElement('a');link.href=url;link.download='技能管理报告-'+dateLabel(payload.snapshot_date)+'.'+result.extension;link.hidden=true;root.append(link);link.click();link.remove();status.textContent='已发起下载 · '+snapshot.skill_count+'项技能'+(formats.length>1?' · 多格式ZIP':'');}catch(e){status.textContent=e.message==='DOWNLOAD_BLOCKED'?'当前宿主限制页面下载，请使用宿主提供的文件下载入口。':'当前环境未完成导出，可重试或先选择HTML／MD。';}finally{viewBusy=false;qa('[data-export-check],[data-export-confirm]').forEach(e=>e.disabled=false);}};

root.addEventListener('click',e=>{if(contextState&&!e.target.closest('[data-context]')&&!e.target.closest('[data-edit]')&&!e.target.closest('[data-batch-edit]'))closeContext();});
root.addEventListener('keydown',e=>{if(e.key==='Escape'){if(contextState){e.preventDefault();closeContext(true);return;}if(activeRequest){e.preventDefault();closeAction();return;}}if(contextState&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const items=[...q('[data-context]').querySelectorAll('[data-context-action]:not(:disabled)')],i=items.indexOf(document.activeElement),next=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;items[next]?.focus();}});
q('[data-checkpage]').onchange=e=>{closeContext();closeAction(false);const ids=filtered.slice(st.page*pageSize(),st.page*pageSize()+pageSize()).map(s=>s.id);st.checked=e.target.checked?[...new Set([...st.checked,...ids])]:st.checked.filter(id=>!ids.includes(id));st.batchAction=null;if(st.onlySelected)filter();renderList();q('[data-checkpage]').focus({preventScroll:true});};
q('[data-batch-edit]').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();openContext(st.checked,r.left+252,r.bottom,null,true);};
q('[data-select-matches]').onclick=()=>{st.checked=[...new Set([...st.checked,...filtered.map(s=>s.id)])];st.batchAction=null;renderList();};
q('[data-clear-selection]').onclick=()=>{closeContext();st.checked=[];st.batchAction=null;if(st.onlySelected){st.onlySelected=false;filter();}renderList();draw();};
q('[data-show-selected]').onclick=()=>{closeContext();if(!st.onlySelected){priorSelectionScope={category:st.category,search:st.search,page:st.page};st.onlySelected=true;st.category='全部';st.search='';st.page=0;}else{st.onlySelected=false;if(priorSelectionScope)Object.assign(st,priorSelectionScope);}st.batchAction=null;q('[data-search]').value=st.search;render();};
window.addEventListener('resize',()=>closeContext());
function nearby(id,depth){const ids=new Set(id?[id]:[]);for(let i=0;i<depth;i++){const current=[...ids];relations.forEach(e=>{if(current.includes(e[0])||current.includes(e[1])){ids.add(e[0]);ids.add(e[1]);}});}return ids;}
function baseGraphInfo(){const s=graphSkills.find(s=>s.id===st.selected);q('[data-graphinfo]').hidden=!s;if(!s)return;const links=relations.filter(e=>e[0]===s.id||e[1]===s.id);q('[data-graphinfo]').innerHTML='<div class="selected-identity">'+icon(s)+'<span><span class="original-name">'+esc(s.name)+'</span><span class="cn-name">'+esc(s.label+' / '+s.install_scope)+' · '+esc(s.node_type||s.action)+'</span></span></div><p>'+esc(s.why)+'</p>'+links.map((e,i)=>{const o=graphSkills.find(x=>x.id===(e[0]===s.id?e[1]:e[0])),m=e[4],direction=m.directed?(e[0]===s.id?'出向 → ':'入向 ← '):'双向 · ';return '<div class="relation-evidence"><button data-neighbor="'+o.id+'">'+direction+esc(e[2])+' · '+esc(o.name)+'</button><details><summary>依据与适用范围</summary><p>任务：'+esc(m.job)+'<br>证据：'+esc(({declared:'已声明',static_supported:'静态支持',observed:'实际观察',inferred:'推测',reported:'转述',unknown:'未知'})[m.evidence_status]||m.evidence_status)+' · '+esc(m.evidence_ref)+'<br>版本：'+esc(m.source_version)+' → '+esc(m.target_version)+' · '+esc(m.version_status)+'<br>条件：'+esc(m.conditions.join('；')||'未单独记录')+'<br>环境：'+esc(m.environment)+'</p></details></div>';}).join('')+(!links.length?'<p>暂无已记录连线；不代表没有依赖。</p>':'');qa('[data-neighbor]').forEach(b=>b.onclick=()=>{st.selected=b.dataset.neighbor;graphInfo();draw();});const own=skills.find(x=>x.id===s.id);if(own&&!payload.read_only){q('[data-graphinfo]').insertAdjacentHTML('beforeend','<div class="action-foot"><button type="button" data-graph-pick>'+ (st.checked.includes(own.id)?'移出多选':'加入多选')+'</button><button type="button" data-graph-impact>检查影响</button></div>');q('[data-graph-pick]').onclick=()=>{closeAction(false);st.checked=st.checked.includes(own.id)?st.checked.filter(x=>x!==own.id):[...st.checked,own.id];renderList();graphInfo();};q('[data-graph-impact]').onclick=()=>showAction([own],'impact');}
const editable=links.filter(e=>skills.some(x=>x.id===e[0])&&skills.some(x=>x.id===e[1])&&e[4]?.id&&e[4].record_fingerprint);if(editable.length&&!payload.read_only){const box=document.createElement('div');box.className='relation-actions';editable.forEach(e=>{const b=document.createElement('button');b.type='button';b.textContent='核对关系 · '+e[2];b.onclick=()=>showAction(skills.filter(x=>x.id===e[0]||x.id===e[1]),'relationship',{related_records:[{record_id:e[4].id,source_fingerprint:e[4].record_fingerprint}],relation:e[4].relation});box.append(b);});q('[data-graphinfo]').append(box);}
for(const flow of payload.read_only?[]:own?.workflow_refs||[]){if(!flow.record_fingerprint)continue;const b=document.createElement('button');b.type='button';b.textContent='运行工作流 · '+flow.job;b.onclick=()=>showAction(skills.filter(x=>flow.steps.some(step=>step.subject_id===x.subject_id)),'workflow_run',{related_records:[{record_id:flow.record_id,source_fingerprint:flow.record_fingerprint}],task:flow.job});q('[data-graphinfo]').append(b);}icons();}
function graphProjection(){
 const purpose=st.graphPurpose||'important',selected=st.selected,all=new Set(graphSkills.map(n=>n.id));let edges=relations;
 const important=relations.filter(e=>!['same_category','same_scenario','managed_with','installation_instance'].includes(e[4]?.relation));
 let note='以任务、交接和影响为主；选择节点可查看范围与依据。';
 if(purpose==='important')edges=important;
 else if(purpose==='all')note='显示本范围已记录关系；未记录不等于不存在。';
 else if(!selected){q('[data-graph-purpose-note]').textContent='请先选择一个节点，再查看'+({alternatives:'替代候选',partners:'协作搭档',impact:'变更影响',evidence:'关系依据'})[purpose]+'。';return {edges:important,scope:all};}
 else if(purpose==='alternatives'){edges=relations.filter(e=>(e[0]===selected||e[1]===selected)&&['overlaps','alternative_to','covers','supersedes'].includes(e[4]?.relation));note=edges.length?'只显示已记录的相似、覆盖和替代候选；结论需结合具体任务。':'暂无已记录替代关系；可多选两项后发起对比。';}
 else if(purpose==='partners'){edges=relations.filter(e=>(e[0]===selected||e[1]===selected)&&['hands_off_to','precedes','produces','accepts','complements','parallel_with','invokes','workflow_step'].includes(e[4]?.relation));note=edges.length?'查看输入输出交接与互补；制定工作流前核对条件和写入冲突。':'暂无已记录协作关系；可选择相关技能制定工作流方案。';}
 else if(purpose==='impact'){
  const graph={edges:relations.map(([source,target,,,meta],id)=>({...meta,source,target,id}))},ids=new Set();
  for(const job of new Set(graph.edges.map(e=>e.job))){
   const {paths,review}=globalThis.AcImpact.analyze(graph,selected,job);
   for(const e of [...paths,...review])ids.add(e.id);
  }
  edges=relations.filter((_,id)=>ids.has(id));
  note='按任务分别追踪反向依赖。潜在依赖、可选依赖和工作流需复核，不能直接判定为阻断。';
 }
 else if(purpose==='evidence'){edges=relations.filter(e=>e[0]===selected||e[1]===selected);note='连线依据可展开；静态支持、用户说明和真实运行分别标注。';}
 const scopeSet=['important','all'].includes(purpose)?all:new Set([selected,...edges.flatMap(e=>[e[0],e[1]])]);q('[data-graph-purpose-note]').textContent=note;return {edges,scope:scopeSet};
}
function graphInfo(){baseGraphInfo();if(!q('[data-graphinfo]').hidden){q('[data-graphinfo]').insertAdjacentHTML('afterbegin','<button type="button" data-collapse-graph class="collapse-graph">收起</button>');q('[data-collapse-graph]').onclick=()=>{st.selected=null;graphInfo();draw();restoreView(graphReturn,true);};}const own=skills.find(s=>s.id===st.selected);if(!own)return;const panel=q('[data-graphinfo]');panel.insertAdjacentHTML('beforeend','<div class="graph-tools"><button type="button" data-graph-compare>对比已选技能</button><button type="button" data-graph-workflow>为已选技能制定工作流</button></div>');
 panel.querySelector('[data-graph-compare]').onclick=()=>{const picked=skills.filter(s=>st.checked.includes(s.id));if(picked.length<2){if(!st.checked.includes(own.id))st.checked.push(own.id);renderList();q('[data-graph-purpose-note]').textContent='已选入当前技能，请再选择至少一项。';return;}showAction(picked,'compare');};
 panel.querySelector('[data-graph-workflow]').onclick=()=>{const picked=skills.filter(s=>st.checked.includes(s.id));if(picked.length<2){q('[data-graph-purpose-note]').textContent='请先将至少两项技能加入多选，再补充工作流目标。';return;}showAction(picked,'workflow');};
 if(st.graphPurpose==='evidence')panel.querySelectorAll('.relation-evidence details').forEach(d=>d.open=true);
}

const sphere=globalThis.AcManagerSphere,sphereLayout=sphere.layout(graphSkills.map(s=>s.id));

const graphView={yaw:0,pitch:0};let wheelZoom=false;
const returningNodes=new Map();let returnFrame=0;
function stopReturn(id){returningNodes.delete(id);if(!returningNodes.size&&returnFrame){cancelAnimationFrame(returnFrame);returnFrame=0;}}
function settleReturns(){if(returnFrame)cancelAnimationFrame(returnFrame);returnFrame=0;for(const id of returningNodes.keys()){const n=nodes.find(n=>n.id===id);if(n)n.world={...sphereLayout.get(id)};}returningNodes.clear();}
function tickReturns(time){returnFrame=0;for(const [id,item] of returningNodes){const n=nodes.find(n=>n.id===id);if(!n){returningNodes.delete(id);continue;}const t=Math.min(1,(time-item.start)/360);n.world=sphere.returnHome(item.from,sphereLayout.get(id),t);if(t>=1){n.world={...sphereLayout.get(id)};returningNodes.delete(id);}}draw();if(returningNodes.size)returnFrame=requestAnimationFrame(tickReturns);}
function returnNode(id){const n=nodes.find(n=>n.id===id);if(!n)return;if(matchMedia('(prefers-reduced-motion: reduce)').matches){n.world={...sphereLayout.get(id)};draw();return;}returningNodes.set(id,{from:{...n.world},start:performance.now()});if(!returnFrame)returnFrame=requestAnimationFrame(tickReturns);}

function resize(){const canvas=q('[data-network]'),atlas=q('.graph-atlas'),stage=q('.graph-stage'),heading=q('.graph-atlas-heading'),rect=canvas.getBoundingClientRect();if(!rect.width)return;const tail=Math.max(0,stage.getBoundingClientRect().height-rect.height),balance=Math.ceil(Math.max(heading.getBoundingClientRect().height+24,tail+20));atlas.style.setProperty('--atlas-top',balance+'px');atlas.style.setProperty('--atlas-bottom',(balance-tail)+'px');w=rect.width;h=rect.height;if(!nodes.length)nodes=graphSkills.map(s=>({...s,world:{...sphereLayout.get(s.id)},x:0,y:0,z:0}));draw();}
function selectGraph(id,element){
 if(st.selected!==id)graphReturn=captureView(element);
 st.selected=st.selected===id?null:id;graphInfo();draw();
 if(st.selected)reveal(q('[data-graphinfo]'));else restoreView(graphReturn,true);
}
function draw(){
 const projection=graphProjection(),focus=hover||st.selected,connections=focus?nearby(focus,1):null,scope=st.depth?nearby(st.selected||skills[0]?.id,st.depth):new Set(graphSkills.map(n=>n.id));for(const id of [...scope])if(!projection.scope.has(id))scope.delete(id);
 const matches=new Set(filtered.map(s=>s.id));nodes.forEach(n=>Object.assign(n,sphere.project(n.world,w,h,{...graphView,zoom:st.zoom,panX:st.panX,panY:st.panY})));const byId=new Map(nodes.map(n=>[n.id,n]));q('.edges').setAttribute('viewBox','0 0 '+w+' '+h);q('[data-edges]').replaceChildren();

 q('[data-contour]').setAttribute('points',sphere.contour(w,h,{zoom:st.zoom,panX:st.panX,panY:st.panY}).map(p=>p.x+','+p.y).join(' '));q('[data-network-empty]').hidden=nodes.length>0;
 for(const e of projection.edges){if(!scope.has(e[0])||!scope.has(e[1]))continue;const a=byId.get(e[0]),b=byId.get(e[1]);if(!a||!b)continue;const meta=sphere.edgeStyle(e[4]),line=document.createElementNS('http://www.w3.org/2000/svg','line'),linked=!!focus&&(e[0]===focus||e[1]===focus);for(const [key,value] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(key,value);if(meta.directed)line.setAttribute('marker-end','url(#ac-edge-arrow)');if(meta.dash)line.setAttribute('stroke-dasharray',meta.dash);line.setAttribute('class','edge'+(linked?' focus':''));line.dataset.relation=e[4].relation;line.style.opacity=linked?'1':focus?'.22':String(.48+.38*(a.depth+b.depth)/2);q('[data-edges]').append(line);}
 for(const n of nodes){let b=q('[data-node="'+n.id+'"]');if(!b){b=document.createElement('button');b.type='button';b.className='node'+(n.node_type?' graph-object':'');b.dataset.node=n.id;b.setAttribute('aria-label',n.label+'，'+n.group);b.innerHTML='<i></i><span>'+esc(n.label)+'</span>';b.onclick=()=>{if(!ignoreClick)selectGraph(n.id,b);};b.oncontextmenu=e=>{const own=skills.find(s=>s.id===n.id);if(own&&!payload.read_only){e.preventDefault();openContext(st.checked.includes(own.id)?st.checked:[own.id],e.clientX,e.clientY,null,false);}};b.onpointerenter=()=>{if(!drag){hover=n.id;draw();}};b.onpointerleave=()=>{hover=null;draw();};q('[data-nodes]').append(b);}
  b.style.setProperty('--type-col','var(--type-'+typeTokens[mainType(n)]+')');b.style.setProperty('--dot-size',(n.node_type?n.size-1:n.size+2)+'px');b.style.setProperty('--node-depth',String(n.depth));b.style.opacity=connections&&!connections.has(n.id)?'.28':String(.56+.44*n.depth);if(n.id===focus)b.style.opacity='1';if(!n.node_type&&!matches.has(n.id))b.style.opacity='.2';b.hidden=!scope.has(n.id);b.style.left=n.x+'px';b.style.top=n.y+'px';b.style.zIndex=n.id===focus?'150':String(10+Math.round(n.depth*100));b.dataset.depth=n.z.toFixed(5);b.dataset.detached=String(Math.hypot(n.world.x,n.world.y,n.world.z)>1.015);b.classList.toggle('is-detached',b.dataset.detached==='true');b.classList.remove('dim','unmatched');b.setAttribute('aria-pressed',String(st.selected===n.id));
 }
 const labels=[];[...nodes].sort((a,b)=>((b.id===focus?4:connections?.has(b.id)?2:0)+b.depth)-((a.id===focus?4:connections?.has(a.id)?2:0)+a.depth)).forEach(n=>{const b=q('[data-node="'+n.id+'"]');if(b.hidden)return;const label=b.querySelector('span'),tw=label.getBoundingClientRect().width,shift=Math.max(9-n.x+tw/2,Math.min(0,w-9-n.x-tw/2)),box={l:n.x-tw/2+shift-3,r:n.x+tw/2+shift+3,t:n.y+8,b:n.y+26};label.style.marginLeft=shift+'px';const collide=labels.some(p=>box.l<p.r&&box.r>p.l&&box.t<p.b&&box.b>p.t),hidden=n.id!==focus&&(collide||n.z<-.3&&!connections?.has(n.id)||st.zoom<.75&&!connections?.has(n.id));b.classList.toggle('omit-label',hidden);if(!hidden)labels.push(box);});
 q('[data-scale]').textContent=Math.round(st.zoom*100)+'%';
}

const recommendationCatalog=globalThis.AcManagerRecommendations.normalize(payload.recommendations);
if(recommendationCatalog.status==='final')q('.recommendation-note').textContent='新手必备技能';
const recommendationChecked=new Set(),recommendationExpanded=new Set();
const recommendationLabels={meta:'元技能',curated:'精选',official:'官方',advanced:'进阶'};
const groupItems=group=>recommendationCatalog.items.filter(i=>i.groups.includes(group));
const groupSelected=group=>globalThis.AcManagerLists.selectedInGroup(recommendationCatalog.items,recommendationChecked,group);
function recommendationMarkup(item,index,groupId){
 const status=globalThis.AcManagerRecommendations.status(item,skills),category=recommendationLabels[groupId],chosen=recommendationChecked.has(item.key);
 return '<article class="recommendation-item'+(chosen?' is-chosen':'')+'" data-recommendation="'+esc(item.key)+'"><div class="recommendation-row"><div class="identity-cell"><label class="selectbox"><input type="checkbox" data-recommendation-check="'+esc(item.key)+'" aria-label="选择推荐技能 '+esc(item.name)+'" '+(chosen?'checked':'')+'></label><button type="button" class="recommendation-identity" data-recommendation-details="'+esc(item.key)+'" aria-expanded="false">'+icon({cats:[category],icon:item.icon})+'<span><strong>'+esc(item.name)+'</strong><span class="cn-name">'+esc(item.label+' / '+suggestedScope(item))+'</span></span></button></div><div class="recommendation-purpose"><span class="purpose-text">'+esc(item.summary||item.purpose)+'</span><span class="purpose-keywords">'+esc(item.keywords)+'</span></div><div class="type-state">'+esc(item.groups.map(g=>globalThis.AcManagerLists.categoryLabel(recommendationLabels[g])).join(' / '))+'<span class="availability">'+status.label+'</span></div><div class="source-cell"><span class="source-line">'+esc((item.publisher||'来源待核')+(item.install_command?'':' · GitHub'))+'</span></div><button type="button" class="recommendation-link" data-recommendation-address="'+esc(item.key)+'" aria-label="查看 '+esc(item.name)+' 的技能地址">查看地址</button><div class="recommendation-actions"><button type="button" data-recommendation-install="'+esc(item.key)+'">安装此技能</button></div></div></article>';
}
function syncRecommendationSelection(){
 qa('[data-recommendation-check]').forEach(c=>{c.checked=recommendationChecked.has(c.dataset.recommendationCheck);c.closest('article').classList.toggle('is-chosen',c.checked);});
 qa('[data-recommendation-checkgroup]').forEach(c=>{const keys=groupItems(c.dataset.recommendationCheckgroup).map(i=>i.key),n=keys.filter(k=>recommendationChecked.has(k)).length;c.checked=!!keys.length&&n===keys.length;c.indeterminate=n>0&&n<keys.length;});
 qa('[data-recommendation-group]').forEach(section=>{const group=section.dataset.recommendationGroup,n=groupSelected(group).length,actions=section.querySelector('[data-group-actions]'),install=section.querySelector('[data-group-install]'),clear=section.querySelector('[data-group-clear]');actions.classList.toggle('has-selection',n>0);actions.setAttribute('aria-hidden',String(n===0));install.disabled=clear.disabled=n===0;install.innerHTML='安装所选 <span class="installation-quantity">'+n+'项</span> 技能';install.setAttribute('aria-label',recommendationLabels[group]+'：安装所选 '+n+'项 技能');});
}
function showRequestText(title,subject,content){
 const panel=openRequest(title,subject);
 panel.querySelector('[data-prompt-preview]').value=content;
 const copy=panel.querySelector('[data-copy-intent]');
 copy.disabled=false;
 copy.onclick=()=>copyRequest(panel);
 positionRequest();
}
function directoryOf(s){
 return (s.location||'').replace(/[\\/]SKILL\.md$/i,'');
}
let messageTimer;
function notifyLocal(text){
 const el=q('[data-local-status]');el.textContent=text;el.hidden=false;
 if(payload.presentation_mode==='inline'){
  const y=document.activeElement?.getBoundingClientRect().bottom||0;
  el.style.bottom='auto';
  el.style.top=Math.max(8,Math.min(innerHeight-el.offsetHeight-8,y+8))+'px';
  el.scrollIntoView({block:'nearest'});
 }
 clearTimeout(messageTimer);messageTimer=setTimeout(()=>el.hidden=true,6500);
}
async function openDirectory(s){
 if(payload.read_only||!directoryOf(s))return;
 if(!root.localAction)return notifyLocal('此页面无法打开电脑文件夹。请用「启动技能小管家」打开本机管理页。');
 try{await root.localAction('folder',s.id);notifyLocal('已请求文件管理器打开 '+s.name+'。');}
 catch{notifyLocal('未能打开目录。请确认本机管理页仍在运行、技能位置未变。');}
}
function suggestedScope(item){
 if(item.name.includes('待上传'))return '待上传';
 if(item.install_scope)return item.install_scope;
 return '按需选择';
}
const dashboardTitles={overview:['技能概况','Overview'],status:['状态评估','Status'],advice:['管理建议','Advice']};
function dashboardTitle(key){
 const [title,en]=dashboardTitles[key];
 return '<h3 class="board-title" data-heading="'+key+'"><small aria-hidden="true">'+en+'</small><b>'+title+'</b></h3>';
}
function renderCheckup(){
 q('[data-overview-title]').innerHTML=dashboardTitle('overview');
 const report=payload.checkup;
 const scopes=['全局级','项目级','系统内置','平台托管'];
 for(const s of skills)if(!scopes.includes(s.install_scope))scopes.push(s.install_scope);
 const metrics=(labels,category)=>labels.map(label=>{
  const count=skills.filter(s=>category?(label==='候选区'?s.candidate:s.cats.includes(label)):s.install_scope===label).length;
  return '<button type="button" '+(category?'data-stat-cat':'data-stat-scope')+'="'+esc(label)+'"><span>'+esc(category?globalThis.AcManagerLists.categoryLabel(label):label)+'</span><b>'+count+'</b></button>';
 }).join('');
 q('[data-counts]').innerHTML='<div class="scope-grid">'+metrics(scopes,false)+'</div><div class="cat-grid">'+metrics(categories.slice(1),true)+'</div>';
 const jump=()=>{
  Object.assign(st,{page:0,expanded:null,search:'',onlySelected:false});
  q('[data-search]').value='';
  render();q('.library').scrollIntoView({block:'start'});
 };
 qa('[data-stat-cat]').forEach(b=>b.onclick=()=>{st.range='';st.category=b.dataset.statCat;jump()});
 qa('[data-stat-scope]').forEach(b=>b.onclick=()=>{st.category='全部';st.range=b.dataset.statScope;jump()});
 q('[data-clear-range]').onclick=()=>{st.range='';jump()};
 q('[data-rescan]').hidden=payload.read_only;
 const scan=q('[data-rescan]');
 scan.textContent='↻ 重新检测';
 scan.title='此快照不能重检，请打开本机管理页';
 scan.onclick=async()=>{
  if(scan.disabled)return;
  if(!root.localAction)return notifyLocal('此页是检测快照。请从「启动技能小管家」进入本机管理页，点击重新检测。');
  scan.disabled=true;scan.textContent='检测中…';
  try{await root.localAction('rescan');try{sessionStorage.setItem('completed',location.pathname)}catch{}location.reload();}
  catch{scan.disabled=false;scan.textContent='↻ 重新检测';notifyLocal('重新检测未完成，已保留上次报告。请检查目录权限，或重新启动本机管理页。');}
 };
 const right=q('[data-evaluation]');
 if(!report){right.textContent='此快照缺少实测数据，请重新检测。';return;}
 const findings=report.findings, startup=report.startup;
 const levels={critical:['🔴','立即处理'],warning:['🟠','尽快处理'],notice:['🟡','建议关注']};
 const blocks=findings.map(f=>{
  const [dot,label]=levels[f.severity]||levels.notice;
  const title=f.title==='会话入口待核'?'有 '+f.items.length+' 个技能未出现在会话里':f.title;
  return '<div class="finding"><b><span aria-hidden="true">'+dot+'</span> '+esc(title)+'</b><small>'+label+'</small><p>'+esc(f.impact||'')+'</p><div class="affected">'+f.items.map(esc).join('、')+'</div></div>';
 });
 right.innerHTML='<div class="health-heading">'+dashboardTitle('status')+'<span>'+(findings.length?findings.length+' 类提醒':'')+'</span></div>'+
 (blocks.join('')||'<div class="finding">🟢 本次已检查的范围内，未发现需要处理的问题。</div>')+
 dashboardTitle('advice')+
 findings.map((f,i)=>'<div class="suggestion"><span><b>'+esc(f.area)+'</b>　'+esc(f.advice)+'</span>'+(payload.read_only?'':'<button type="button" data-review-finding="'+i+'">复核 ›</button>')+'</div>').join('')+
 '<div class="suggestion startup"><span><b>启动上下文</b>　'+(!report.visible&&!startup?.complete?'尚未取得会话清单，无法判断启动占用。请在智能体会话里核对。':'可见技能名称和说明共 '+esc(report.chars)+' 字符，'+esc(startup?.comparison||'暂无对比')+'。'+esc(startup?.advice||'实际占用未知。'))+'</span></div>';
 qa('[data-review-finding]').forEach(b=>b.onclick=()=>{
  const f=findings[Number(b.dataset.reviewFinding)];
  showRequestText('复核建议',f.title,'请使用 $ac-skills-manager 复核以下检测结果：'+f.title+'。涉及 '+f.items.join('、')+'。'+f.advice+' 先提供证据、影响与可选方案，等我确认后再做变更。');
 });
 q('[data-health-time]').textContent='检测于 '+new Date(report.at).toLocaleString('zh-CN',{hour12:false});
 const facts=[
  ['检查范围',report.coverage],
  ['会话可见性',report.visibilityAt?'清单核对于 '+new Date(report.visibilityAt).toLocaleString('zh-CN',{hour12:false})+'，其中 '+report.visible+' 项可见。文件存在不代表能直接调用。':'未取得会话清单，暂时无法判断实际可见性。'],
  ['文件变化','检查 '+report.entries+' 个入口，记录了 '+report.hashed+' 份引用文件的指纹。仅对有历史记录的文件比较变化。'],
  ['安全与冲突','检查入口摘要中的下载执行命令、同名技能、相同说明和已记录的重叠或冲突。没有运行技能，也未全面审计权限。'],
  ['启动上下文',report.visible?'可见技能名称及说明共 '+report.chars+' 字符。较长的有 '+report.largest.map(x=>x.name+'（'+x.chars+'）').join('、')+'。实际加载量和 Token 数未知。':'没有可用于估算启动占用的会话数据。'],
  ...(report.health?[['健康诊断',Object.entries(report.health).map(([label,n])=>label+' '+n+' 项').join('，')+'。按需调用、条件未开放和已确认的主动停用不单独报警。详情可查看依据。']]:[]),
  ['安装范围','跨项目复用的技能可保留全局级。仅在一个项目使用时，先核对依赖再考虑迁移。']
 ];
 const notes=[['已排除的示例路径',report.examples],['需要核实的文档路径',report.unresolved]];
 q('[data-coverage-body]').innerHTML='<ol>'+facts.map(([title,body],index)=>
  '<li><b>'+title+'</b><span>'+esc(body)+'</span>'+(index===2?notes.filter(([,items])=>items?.length).map(([label,items])=>
   '<details><summary>'+label+'（'+items.length+'）</summary><ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>').join(''):'')+'</li>').join('')+'</ol>';
}
function openInstallationRequest(items){
 const chosen=globalThis.AcManagerLists.batch(items),panel=openRequest(chosen.length>1?'批量安装提示词':'安装提示词',chosen.map(i=>i.name).join('、'));activeRequest={operation:'install'};
 panel.querySelector('[data-prompt-preview]').value=globalThis.AcManagerLists.batchPrompt(chosen,payload.host);
 panel.querySelector('[data-copy-intent]').disabled=false;
 panel.querySelector('[data-copy-intent]').onclick=()=>copyRequest(panel);
 positionRequest();
}
let addressView=null;
function closeAddress(){const dialog=q('[data-address-dialog]'),view=addressView;if(dialog.open)dialog.close();dialog.replaceChildren();addressView=null;restoreView(view,true);}
function openAddress(item,button){
 addressView=captureView(button);closeContext();closeAction(false);closeExport();
 const dialog=q('[data-address-dialog]');dialog.innerHTML='<section class="address-panel"><div class="action-heading"><h3>技能地址</h3><button type="button" data-close-address aria-label="关闭技能地址">×</button></div><p class="address-target">'+esc(item.name)+' · '+esc(item.repository)+'</p><textarea class="address-value" data-address-value readonly aria-label="完整技能地址"></textarea><div class="address-toolbar"><button type="button" data-copy-address>复制地址</button><a class="address-open" data-open-address href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">跳转到地址</a><button type="button" data-close-address-bottom>关闭</button></div><p class="action-status" data-address-status role="status"></p></section>';
 const value=dialog.querySelector('[data-address-value]');value.value=item.url;
 dialog.querySelector('[data-close-address]').onclick=closeAddress;dialog.querySelector('[data-close-address-bottom]').onclick=closeAddress;
 dialog.querySelector('[data-copy-address]').onclick=async()=>{let clipboard;try{clipboard=navigator.clipboard;}catch{}const result=await globalThis.AcManagerPrompt.copyPrompt(item.url,value,clipboard);dialog.querySelector('[data-address-status]').textContent=result.stage==='copied'?'地址已复制。':'已选中完整地址，请手动复制。';};
 positionDialog(dialog,addressView);if(!dialog.open)dialog.showModal();restoreView(addressView);positionDialog(dialog,addressView);
}
q('[data-address-dialog]').addEventListener('cancel',e=>{e.preventDefault();closeAddress();});
q('[data-address-dialog]').addEventListener('click',e=>{if(e.target!==e.currentTarget)return;const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeAddress();});
new ResizeObserver(()=>{const dialog=q('[data-address-dialog]');if(dialog.open)positionDialog(dialog,addressView);}).observe(root);
function recommendationDetail(row,item,button){
 const existing=row.querySelector('.recommendation-detail');if(existing){existing.remove();button.setAttribute('aria-expanded','false');restoreView(button.returnPoint,true);return;}
 button.returnPoint=captureView(button);const d=document.createElement('div');d.className='recommendation-detail';d.innerHTML='<dl><dt>推荐理由</dt><dd>'+esc(item.reason)+'</dd><dt>技能地址</dt><dd><button type="button" data-detail-address>查看完整地址</button></dd><dt>使用条件</dt><dd>' +esc(item.requirements)+'</dd>'+(item.install_command?'<dt>安装指令</dt><dd style="white-space:pre-wrap">'+esc(item.install_command)+'</dd>':'')+'<dt>核对日期</dt><dd>'+esc(item.verified_at||'未记录')+' · '+esc(item.evidence)+'</dd></dl><button type="button" data-collapse-recommendation>收起详情</button>';row.append(d);button.setAttribute('aria-expanded','true');d.querySelector('[data-detail-address]').onclick=e=>openAddress(item,e.currentTarget);d.querySelector('[data-collapse-recommendation]').onclick=()=>recommendationDetail(row,item,button);reveal(d);
}
function renderRecommendations(){
 q('[data-recommendation-groups]').innerHTML=recommendationCatalog.groups.map(g=>{const items=groupItems(g.id),more=items.length>3,on=recommendationExpanded.has(g.id);return '<section class="recommendation-group" data-recommendation-group="'+g.id+'" style="--recommendation-col:var(--type-'+g.id+')"><div class="recommendation-group-heading"><h4>'+esc(g.title)+'</h4><button type="button" data-install-whole-group="'+g.id+'" title="生成本榜安装提示词，复制发送后处理">一键安装本榜 '+items.length+' 项</button><span>'+items.length+' 项</span><div class="recommendation-group-actions" data-group-actions aria-hidden="true"><button type="button" data-group-clear="'+g.id+'" aria-label="清空'+recommendationLabels[g.id]+'本类已选" disabled>清空</button><button type="button" data-group-install="'+g.id+'" disabled>安装所选 0项 技能</button></div>'+(more?'<button type="button" data-toggle-recommendations="'+g.id+'" aria-expanded="'+on+'">'+(on?'收起为 3 项':'展开全部 '+items.length+' 项')+'</button>':'')+'</div><p class="recommendation-caption">'+esc(g.caption)+'</p><label class="recommendation-group-select"><input type="checkbox" data-recommendation-checkgroup="'+g.id+'" aria-label="全选本组推荐 '+esc(g.title)+'">全选本组 '+items.length+' 项</label><div class="recommendation-labels"><div class="identity-cell"><label class="selectbox"><input type="checkbox" data-recommendation-checkgroup="'+g.id+'" aria-label="选择本组全部推荐 '+esc(g.title)+'"></label><span>技能 / 中文说明</span></div><span>主要用途</span><span>类型 / 状态</span><span>来源</span><span>技能地址</span><span>安装</span></div>'+items.slice(0,3).map((item,i)=>recommendationMarkup(item,i,g.id)).join('')+(more?'<div class="recommendation-more" '+(on?'':'hidden')+'>'+items.slice(3).map((item,i)=>recommendationMarkup(item,i+3,g.id)).join('')+'<button type="button" class="close-recommendation-more">收起为 3 项 ↑</button></div>':'')+'</section>';}).join('');
 qa('[data-recommendation-group]').forEach(group=>{const id=group.dataset.recommendationGroup,b=group.querySelector('[data-toggle-recommendations]'),more=group.querySelector('.recommendation-more');if(!b)return;let anchor=null;function setExpanded(on){if(on)anchor=captureView(b);preserveView(()=>{more.hidden=!on;if(on)recommendationExpanded.add(id);else recommendationExpanded.delete(id);b.setAttribute('aria-expanded',String(on));b.textContent=on?'收起为 3 项':'展开全部 '+groupItems(id).length+' 项';},on?captureView(b):anchor||captureView(b));if(on)requestAnimationFrame(()=>reveal(group));}b.onclick=()=>setExpanded(more.hidden);group.querySelector('.close-recommendation-more').onclick=()=>setExpanded(false);});
 qa('[data-recommendation-details]').forEach(b=>b.onclick=()=>recommendationDetail(b.closest('article'),recommendationCatalog.items.find(i=>i.key===b.dataset.recommendationDetails),b));
 qa('[data-recommendation-address]').forEach(b=>b.onclick=()=>openAddress(recommendationCatalog.items.find(i=>i.key===b.dataset.recommendationAddress),b));
 qa('[data-recommendation-install]').forEach(b=>b.onclick=()=>openInstallationRequest([recommendationCatalog.items.find(i=>i.key===b.dataset.recommendationInstall)]));
 qa('[data-recommendation-check]').forEach(c=>c.onchange=()=>preserveView(()=>{if(c.checked)recommendationChecked.add(c.dataset.recommendationCheck);else recommendationChecked.delete(c.dataset.recommendationCheck);syncRecommendationSelection();},captureView(c)));
 qa('[data-recommendation-checkgroup]').forEach(c=>c.onchange=()=>preserveView(()=>{const on=c.checked;for(const item of groupItems(c.dataset.recommendationCheckgroup)){if(on)recommendationChecked.add(item.key);else recommendationChecked.delete(item.key);}syncRecommendationSelection();},captureView(c)));
 qa('[data-group-clear]').forEach(b=>b.onclick=()=>preserveView(()=>{for(const item of groupItems(b.dataset.groupClear))recommendationChecked.delete(item.key);syncRecommendationSelection();},captureView(b.closest('[data-recommendation-group]').querySelector('h4'))));
 qa('[data-install-whole-group]').forEach(b=>b.onclick=()=>openInstallationRequest(groupItems(b.dataset.installWholeGroup)));
 qa('[data-group-install]').forEach(b=>b.onclick=()=>openInstallationRequest(groupSelected(b.dataset.groupInstall)));
 syncRecommendationSelection();icons();
}
renderRecommendations();

const canvas=q('[data-network]');
canvas.onpointerdown=e=>{if(e.button!==0||e.pointerType==='touch'&&!e.target.closest('[data-node]'))return;const b=e.target.closest('[data-node]');if(b)stopReturn(b.dataset.node);drag={id:b?.dataset.node||null,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,pan:e.shiftKey&&!b};canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(!drag)return;const fromX=drag.moved?drag.x:drag.startX,fromY=drag.moved?drag.y:drag.startY;if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<=4)return;drag.moved=true;const dx=e.clientX-fromX,dy=e.clientY-fromY;drag.x=e.clientX;drag.y=e.clientY;if(drag.id){const n=nodes.find(n=>n.id===drag.id);if(n){const targetX=Math.max(20,Math.min(w-20,n.x+dx)),targetY=Math.max(20,Math.min(h-32,n.y+dy));n.world=sphere.dragNode(n.world,targetX-n.x,targetY-n.y,w,h,{...graphView,zoom:st.zoom});}}else if(drag.pan){st.panX+=dx;st.panY+=dy;}else Object.assign(graphView,sphere.rotateDrag(graphView,dx,dy));hover=drag.id;draw();};
function endDrag(e,cancelled=false){if(!drag)return;const d=drag;drag=null;ignoreClick=true;if(d.moved&&d.id)returnNode(d.id);if(!cancelled&&!d.moved&&d.id)selectGraph(d.id,q('[data-node="'+d.id+'"]'));if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);setTimeout(()=>ignoreClick=false,0);}
canvas.onpointerup=e=>endDrag(e);canvas.onpointercancel=e=>endDrag(e,true);canvas.onlostpointercapture=e=>{if(drag)endDrag(e,true);};
function zoom(delta){st.zoom=Math.max(.55,Math.min(2.5,st.zoom*delta));if(st.selected){const own=nodes.find(n=>n.id===st.selected);if(own){const p=sphere.project(own.world,w,h,{...graphView,zoom:st.zoom,panX:st.panX,panY:st.panY});st.panX+=Math.max(32-p.x,Math.min(0,w-32-p.x));st.panY+=Math.max(32-p.y,Math.min(0,h-32-p.y));}}draw();}
qa('[data-zoom]').forEach(b=>b.onclick=()=>zoom(b.dataset.zoom==='in'?1.2:1/1.2));
function setWheelZoom(on){wheelZoom=on;q('[data-wheel-zoom]').setAttribute('aria-pressed',String(on));q('[data-wheel-zoom]').textContent='滚轮缩放 · '+(on?'开':'关');}
q('[data-wheel-zoom]').onclick=()=>setWheelZoom(!wheelZoom);canvas.addEventListener('wheel',e=>{if(!wheelZoom||e.ctrlKey||e.metaKey)return;e.preventDefault();zoom(e.deltaY<0?1.08:1/1.08);},{passive:false});root.addEventListener('keydown',e=>{if(e.key==='Escape'&&wheelZoom){setWheelZoom(false);e.preventDefault();}});
q('[data-reset]').onclick=()=>{settleReturns();Object.assign(graphView,{yaw:0,pitch:0});nodes.forEach(n=>n.world={...sphereLayout.get(n.id)});st.zoom=1;st.panX=st.panY=0;st.selected=null;st.depth=0;st.graphPurpose='important';q('[data-graph-purpose]').value='important';q('[data-depth]').value='0';hover=null;setWheelZoom(false);graphInfo();draw();};q('[data-depth]').onchange=e=>{st.depth=Number(e.target.value);if(st.depth&&!st.selected)st.selected=skills[0]?.id||null;graphInfo();draw();};
q('[data-display-mode]').onchange=e=>{st.showAll=e.target.value==='all';st.page=0;renderList();};
q('[data-search]').oninput=e=>{st.search=e.target.value;st.page=0;st.expanded=null;render();};q('[data-sort]').onchange=e=>{st.sort=e.target.value;st.page=0;st.expanded=null;render();};q('[data-prev]').onclick=()=>{st.page--;st.expanded=null;renderList();reveal(q(".library"));};q('[data-next]').onclick=()=>{st.page++;st.expanded=null;renderList();reveal(q(".library"));};
q('[data-graph-purpose]').onchange=e=>{st.graphPurpose=e.target.value;graphInfo();draw();};
function sync(){q('[data-search]').value=st.search;q('[data-sort]').value=st.sort;q('[data-depth]').value=String(st.depth);render();graphInfo();}st.sort=payload.view_state?.sort||payload.settings?.preferences?.sort||'name';st.expanded=skills.some(x=>x.id===payload.view_state?.expanded)?payload.view_state.expanded:null;st.selected=graphSkills.some(x=>x.id===payload.view_state?.selected)?payload.view_state.selected:null;if(payload.view_state?.graph_view){const v=payload.view_state.graph_view;for(const k of ['yaw','pitch'])if(Number.isFinite(v[k]))graphView[k]=v[k];}if(Number.isFinite(payload.view_state?.zoom))st.zoom=Math.max(.55,Math.min(2.5,payload.view_state.zoom));if(st.expanded){filter();const index=filtered.findIndex(s=>s.id===st.expanded);if(index>=0)st.page=Math.floor(index/pageSize());}renderCheckup();sync();resize();const graphObserver=new ResizeObserver(resize);[canvas,q('.graph-atlas-heading'),q('.graph-legend'),q('.graph-controls')].forEach(el=>graphObserver.observe(el));


})();
