import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrontier} from '../src/engine.js';
import {verifyLayout} from '../src/verify.js';
test('bounded evolution improves synthetic audit for seed 42',()=>{const e=createFrontier(42),a=e.snapshot();for(let i=0;i<12;i++)e.evolve();const b=e.snapshot();assert.equal(b.attempt,12);assert.ok(b.accepted>0);assert.ok(b.mse<a.mse);assert.equal(b.params,10*b.hidden+3);assert.ok(b.genome.length<=6);assert.ok(b.hidden>=2&&b.hidden<=8)});
test('reproducibility',()=>{const a=createFrontier(42),b=createFrontier(42);for(let i=0;i<3;i++){a.evolve();b.evolve()}assert.deepEqual(a.snapshot(),b.snapshot())});
test('four structural faults repaired',()=>{const items=[{id:'a'},{id:'b'}];const r=verifyLayout(items,[{id:'a',span:99},{id:'a',span:1},{id:'ghost',span:1}],2);assert.equal(r.fixes,4);assert.deepEqual(r.out.map(x=>x.id),['a','b']);assert.ok(r.out.every(x=>x.span===1))});
test('arbitrary new data is ranked',()=>{const e=createFrontier();const n=[{id:'new',value:true,priority:.9}];assert.equal(e.layout(n,'all',1)[0].id,'new');assert.equal(e.layout(n,'all',1)[0].span,1)});
test('invalid source graph rejected',()=>{assert.throws(()=>verifyLayout([{id:'a'},{id:'a'}],[],2));assert.throws(()=>verifyLayout([],[],9))});
