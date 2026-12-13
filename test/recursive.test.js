import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecursiveLab} from '../src/recursive.js';
test('outer mutation loop uses fresh promotion gate and accounts for search',()=>{const l=createRecursiveLab();for(let i=0;i<2;i++)l.step();const s=l.snapshot();assert.equal(s.generation,2);assert.ok(s.searchWork>0);assert.ok(s.journal.filter(x=>x.pass).every(x=>x.gate.candidate<x.gate.incumbent-.002));assert.equal(s.accepted,s.journal.filter(x=>x.pass).length)});
test('held-out audit charges equal trial counts and leaves state unchanged',()=>{const l=createRecursiveLab(),s=l.snapshot(),a=l.audit();assert.deepEqual(l.snapshot(),s);assert.ok(a.results.every(x=>x.trials===216&&x.work>0&&Number.isFinite(x.loss)));assert.equal(a.results[3].loss,0);assert.equal(a.vsFixed,1);assert.ok(a.auditExecutedWork>0)});
test('deterministic meta evolution and input validation',()=>{const a=createRecursiveLab(),b=createRecursiveLab();a.step();b.step();assert.deepEqual(a.snapshot(),b.snapshot());assert.throws(()=>createRecursiveLab(-1))});
