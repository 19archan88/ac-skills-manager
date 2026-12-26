import {isEvent,scoped} from './queries.mjs';

// Pure preparation only. The caller verifies old snapshots and invalidation
// receipts, reviews this plan, then uses the revision/readback state writer.
export function planEventMigration(records,context,{previousRecords=[],invalidatedIds=[],evidence_ref}={}){
 const before=new Map(previousRecords.map(r=>[r.id,r])),invalidated=new Set(invalidatedIds),updates=[],restored=[],kept_pending=[];
 for(const original of records){if(!scoped(original,context)||!isEvent(original))continue;const r=structuredClone(original);let changed=false;
  if(r.links.length){r.subject_refs=[...new Set([...(r.subject_refs??[]),...r.links])];r.links=[];changed=true;}
  if(r.status==='pending'){
   const old=before.get(r.id),same=old&&scoped(old,context)&&old.status==='active'&&JSON.stringify(old.data)===JSON.stringify(original.data)&&JSON.stringify(old.basis)===JSON.stringify(original.basis);
   if(evidence_ref&&invalidated.has(r.id)&&same){r.status='active';changed=true;restored.push({id:r.id,evidence_ref,reason:'Recorded automatic invalidation of an unchanged historical event'});}else kept_pending.push(r.id);
  }
  if(changed)updates.push(r);
 }
 return {updates,restored,kept_pending,not_applied:true,changes_only_event_associations_and_proven_occurrence_status:true};
}
