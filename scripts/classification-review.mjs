import crypto from 'node:crypto';
export const reviewCategories=['builtin','platform','official','meta','curated','self_created'];
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function reviewClassification(record,{category,choice},userBasis,at){
 if(!reviewCategories.includes(category)||!['include','exclude','auto'].includes(choice)||!userBasis?.trim())throw Error('EXPLICIT_CLASSIFICATION_REVIEW_REQUIRED');
 const r=structuredClone(record),c=r.data.classification||{labels:[]};
 const baseline=c.automatic_labels||c.labels||[],overrides={...(c.user_overrides||{})};
 if(choice==='auto')delete overrides[category];else overrides[category]={choice,basis:'user',statement:userBasis,at};
 const labels=reviewCategories.filter(k=>overrides[k]?overrides[k].choice==='include':baseline.includes(k));
 r.data.classification={...c,automatic_labels:[...baseline],labels,user_overrides:overrides};
 // Source evidence, publisher, adoption and runtime verification are not changed.
 return r;
}
export function verifyCategoryChanges(records,context,changes){
 if(!Array.isArray(changes)||changes.length>1800)throw Error('CATEGORY_CHANGES_REQUIRED');const seen=new Set(),updates=new Map();
 for(const c of changes){const key=c.record_id+'|'+c.category;if(seen.has(key))throw Error('DUPLICATE_CATEGORY_CHANGE');seen.add(key);const r=records.find(r=>r.id===c.record_id&&r.kind==='skill'&&r.data.type==='identity'&&r.status==='active'&&['owner','environment','project'].every(k=>r.scope[k]===context[k]));if(!r||hash(r.data)!==c.source_fingerprint)throw Error('CLASSIFICATION_SNAPSHOT_STALE');if(!reviewCategories.includes(c.category)||!['include','exclude','auto'].includes(c.choice))throw Error('CATEGORY_REVIEW_REQUIRED');updates.set(r.id,r);}
 return updates;
}
