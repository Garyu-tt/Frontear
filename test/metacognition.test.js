import test from 'node:test';
import assert from 'node:assert/strict';
import {createMetacognition} from '../src/metacognition.js';
import {createFrontier} from '../src/engine.js';
test('learned researcher covers all arms and accounts for paired reference costs',()=>{const m=createMetacognition();for(let i=0;i<24;i++)m.step();const s=m.snapshot();assert.equal(s.round,24);assert.equal(s.policyUpdates,48);assert.ok(s.counts.every(r=>r.every(n=>n===1)));assert.equal(s.randomCounts.flat().reduce((a,b)=>a+b,0),24);assert.ok(s.work>0&&s.randomWork>0);assert.ok(s.journal.every((x,i)=>i===0||x.work>s.journal[i-1].work))});
test('held-out audit is read-only and has explicit strong and random controls',()=>{const m=createMetacognition();m.step();const s=m.snapshot(),a=m.audit();assert.equal(a.rows.length,3);assert.ok(a.rows.every(r=>[r.learnedError,r.randomError,r.referenceError,r.plainError].every(x=>Number.isFinite(x)&&x>0)));assert.ok(a.auditWork>0);assert.deepEqual(m.snapshot(),s)});
test('reproducibility and guarded transfer',()=>{const a=createMetacognition(),b=createMetacognition();for(let i=0;i<3;i++){a.step();b.step()}assert.deepEqual(a.snapshot(),b.snapshot());const e=createFrontier();e.evolve({genomes:[['train'],a.recommend('linear')]});assert.equal(e.snapshot().attempt,1);assert.throws(()=>a.recommend('invalid'));assert.throws(()=>createMetacognition(-1))});
