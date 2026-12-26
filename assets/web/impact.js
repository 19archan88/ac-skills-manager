;(function(scope){
'use strict';
function analyze(graph,target,job){
 const edges=graph.edges.filter(e=>e.job===job),confirmed=new Set(['declared','static_supported','observed']);
 const visited=new Set([target]),queue=[target],affected=[];
 while(queue.length){const id=queue.shift();for(const e of edges.filter(e=>e.relation==='depends_on'&&e.target===id&&confirmed.has(e.evidence_status))){if(visited.has(e.source))continue;visited.add(e.source);queue.push(e.source);affected.push({subject_id:e.source,via:e.id,reason:'supported_required_dependency',evidence_status:e.evidence_status,evidence_ref:e.evidence_ref,version_status:e.version_status});}}
 const potential=[],potentialVisited=new Set(visited),work=[...visited];
 while(work.length){const id=work.shift();for(const e of edges.filter(e=>e.relation==='depends_on'&&e.target===id)){if(potentialVisited.has(e.source))continue;potentialVisited.add(e.source);work.push(e.source);potential.push({subject_id:e.source,via:e.id,evidence_status:e.evidence_status,evidence_ref:e.evidence_ref,reason:'potential_dependency_path'});}}
 const review=edges.filter(e=>['invokes','precedes','hands_off_to','optional_depends_on','workflow_step'].includes(e.relation)&&(potentialVisited.has(e.source)||potentialVisited.has(e.target)));
 const paths=edges.filter(e=>e.relation==='depends_on'&&potentialVisited.has(e.target));
 return {affected,potential,potentialVisited,review,paths};
}
if(typeof module!=='undefined'&&module.exports)module.exports={analyze};
else scope.AcImpact={analyze};
})(globalThis);
