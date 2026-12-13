import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompiler,runCurriculum} from '../src/compiler.js';
test('all eight functions verified on entire Boolean domain, including reuse',()=>{const b=runCurriculum(),c=createCompiler();c.restore(b.library);assert.ok(b.rows.every(x=>x.solved&&x.verifiedInputs===8));assert.ok(b.rows.some(x=>x.dependencies.length));for(const f of b.library.functions)for(let i=0;i<8;i++)assert.equal(c.run(f.name,[i&1,(i>>1)&1,(i>>2)&1]),(f.truth>>i)&1);assert.deepEqual(c.snapshot(),b.library)});
test('atomic checkpoint rejection and dependency checks',()=>{const b=runCurriculum().library,c=createCompiler();b.functions[0].truth^=1;assert.throws(()=>c.restore(b));assert.equal(c.snapshot().functions.length,0);assert.throws(()=>c.learn('x',0));assert.throws(()=>c.run('missing',[0,0,0]))});
test('bounded deterministic search',()=>{const c=createCompiler();const b=c.synthesize(0x96,{maxProbes:4});assert.equal(b.solved,false);assert.equal(b.probes,4);assert.equal(b.exhausted,true);assert.deepEqual(runCurriculum(),runCurriculum())});
