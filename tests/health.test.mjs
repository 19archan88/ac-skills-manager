import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {inspectSkills} from '../scripts/checkup.mjs';
import {hostEvidence} from '../scripts/health.mjs';
import {refreshHost} from '../scripts/host-check.mjs';

function fixture(t){
 const project=fs.mkdtempSync(path.join(os.tmpdir(),'health-'));
 t.after(()=>fs.rmSync(project,{force:true,recursive:true}));
 const dir=path.join(project,'.agents/skills/demo'),file=path.join(dir,'SKILL.md');
 fs.mkdirSync(path.join(dir,'agents'),{recursive:true});
 const policy=path.join(dir,'agents/openai.yaml');
 fs.writeFileSync(file,'---\nname: demo\ndescription: test\n---\nreferences/help.md');
 fs.writeFileSync(policy,'policy:\n  allow_implicit_invocation: false\n');
 const root={kind:'skill',path:dir,visible:false};
 const set=(enabled,opts)=>root.health=hostEvidence(dir,enabled===null?[]:[{path:file,enabled}],opts);
 const run=(options={})=>{
  const skill={name:'demo',location:file};
  const {checkup}=inspectSkills({scope:{project},skills:[skill]},[root],[],options);
  return {...skill.health,findings:checkup.findings.map(f=>f.title),visible:checkup.visible};
 };
 set(true);return {dir,file,root,policy,set,run,project};
}
for(const [label,enabled,opts] of [
 ['按需调用',true,{}],['待核实',null,{}],['主动停用',false,{requestedOff:true}],
 ['使用受限',false,{}],['条件未开放',null,{condition:'gated'}],
 ['使用受限',true,{condition:'blocked'}],['待核实',true,{condition:'gated'}],
 ['待核实',true,{at:'2000-01-01'}],['待核实',true,{at:'2099-01-01'}]
])test(label+JSON.stringify(opts),t=>{
 const {set,run}=fixture(t);set(enabled,opts);const v=run();
 assert.equal(v.label,label);assert.equal(v.visible,0);
 assert.equal(v.findings.includes('健康依据待核'),label==='待核实');
 assert.equal(v.findings.includes('使用受限'),label==='使用受限');
 assert.ok(v.findings.includes('部分文档未能核对'));
});
test('confirmed missing dependency overrides manual policy and example exemption',t=>{
 const {run,root}=fixture(t);
 const files={[root.health.main]:['references/help.md']};
 assert.deepEqual(run({examples:files}).findings,[]);
 const v=run({required:files,examples:files});
 assert.equal(v.label,'加载异常');assert.equal(v.findings[0],'缺少已确认的必需文件');
});
test('no host evidence or path mismatch cannot hide a missing listing',t=>{
 const {root,run}=fixture(t);root.health.file+='x';assert.equal(run().label,'待核实');
 delete root.health;assert.ok(run().findings.includes('会话入口待核'));
});
test('file changes invalidate proof, missing entry dominates',t=>{
 const {file,run}=fixture(t);fs.appendFileSync(file,'\nnew');assert.equal(run().label,'待核实');
 fs.unlinkSync(file);assert.equal(run().label,'加载异常');
});
test('policy mutation and duplicate keys fail closed',t=>{
 const {policy,run,set}=fixture(t);fs.appendFileSync(policy,'  allow_implicit_invocation: true\n');
 assert.equal(run().label,'待核实');assert.equal(set(true),null);
});
test('visibility and readiness are independent',t=>{
 const {root,run,policy,set}=fixture(t);
 fs.unlinkSync(policy);root.visible=true;set(true);assert.equal(run().label,'会话可见');
 set(true,{condition:'ready'});assert.equal(run().label,'正常可用');
 set(false,{requestedOff:true});assert.equal(run().label,'使用受限');
});
test('probe failure discards stale proof',async t=>{
 const {root,project}=fixture(t);root.verifyHost=true;
 const next=await refreshHost({context:{project},roots:[root]},'invalid');
 assert.deepEqual(next.roots[0].health,{});
});
