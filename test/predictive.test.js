import test from 'node:test';
import assert from 'node:assert/strict';
import {createPredictiveLab} from '../src/predictive.js';
test('learned retrieval, disjoint audit, matched probe limits and deterministic selection',()=>{const l=createPredictiveLab(),s=l.train(),a=l.audit();assert.equal(new Set([...s.fit,...s.development,...a.targets]).size,64);assert.equal(s.updates,20480);assert.equal(s.selected,s.candidates.slice().sort((a,b)=>b.solved-a.solved||a.work-b.work)[0].policy);for(const arm of Object.values(a.summary)){assert.equal(arm.rows.length,24);assert.ok(arm.rows.every(x=>x.probes<=30000&&(!x.solved||x.verification>0)))}assert.deepEqual(l.train(),s);assert.deepEqual(createPredictiveLab().train(),s)});
test('second seed and guarded audit',()=>{const l=createPredictiveLab(15016);assert.throws(()=>l.audit());l.train();assert.equal(l.audit().targets.length,24);assert.throws(()=>createPredictiveLab(-1));assert.throws(()=>createPredictiveLab(1,{budget:0}))});
