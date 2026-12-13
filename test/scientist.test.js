import test from 'node:test';
import assert from 'node:assert/strict';
import {createScientist} from '../src/scientist.js';
import {createFrontier} from '../src/engine.js';
test('research coverage, accounting and fresh acceptance gate',()=>{const e=createScientist();for(let i=0;i<6;i++)e.step();const s=e.snapshot();assert.equal(s.round,6);assert.ok(s.work>0);assert.ok(s.accepted>0);assert.ok(Object.values(s.stats).every(x=>x.visits===2));assert.equal(s.library.length,s.accepted);assert.ok(s.library.every(x=>x.ratio>1/.99));assert.ok(s.journal.every((x,i)=>i===0||x.cumulativeWork>s.journal[i-1].cumulativeWork))});
test('audit is independent of research state and reports costs',()=>{const e=createScientist();e.step();const before=e.snapshot(),a=e.audit();assert.equal(a.rows.length,3);assert.ok(a.auditWork>0);assert.ok(a.rows.every(x=>Number.isFinite(x.ratio)));assert.deepEqual(e.snapshot(),before)});
test('deterministic research',()=>{const a=createScientist(),b=createScientist();for(let i=0;i<2;i++){a.step();b.step()}assert.deepEqual(a.snapshot(),b.snapshot())});
test('transfer remains gated and invalid operators are rejected atomically',()=>{const s=createScientist();s.step();const e=createFrontier();e.evolve({genomes:[['train'],s.recommend()]});const before=e.snapshot();assert.throws(()=>e.evolve({genomes:[['unknown']]}));assert.deepEqual(e.snapshot(),before);assert.throws(()=>e.evolve({budget:Infinity}));assert.deepEqual(e.snapshot(),before)});
