import test from "node:test";
import assert from "node:assert/strict";
import {createKernel, ABI} from "../src/kernel.js";
import {scenePlugin, validateScene} from "../src/plugins/scene.js";
import {domPlugin} from "../src/plugins/dom.js";
const p = (id, requires=[], provides=[], activate=()=>({services:{}})) => ({id,abi:ABI,requires,provides,activate});
test("dependency order, service access and unload", () => {
  const k = createKernel(); let disposed = 0;
  assert.throws(()=>k.install(domPlugin), /Missing service/);
  k.install(scenePlugin); k.install(domPlugin);
  k.install(p("consumer",["render.dom.v1"],[],({get})=>{
    assert.equal(typeof get("render.dom.v1").mount,"function");
    assert.throws(()=>get("scene.v1"),/Undeclared/);
    return {dispose(){disposed++;}};
  }));
  assert.throws(()=>k.uninstall("frontear.dom"),/in use/);
  k.uninstall("consumer"); k.uninstall("frontear.dom"); k.uninstall("frontear.scene");
  assert.equal(disposed,1); assert.deepEqual(k.list(),[]);
});
test("failed activation is not published",()=>{
  const k=createKernel(); let cleaned=0;
  assert.throws(()=>k.install(p("bad",[],["x"],()=>({services:{y:1},dispose(){cleaned++;}}))),/mismatch/);
  assert.equal(cleaned,1); assert.equal(k.has("y"),false); assert.deepEqual(k.list(),[]);
  assert.throws(()=>k.install(p("throw",[],[],()=>{throw new Error("fail");})),/fail/);
  assert.deepEqual(k.list(),[]);
});
test("duplicate id and service, failed disposal and ABI",()=>{
  const k=createKernel(); const plugin=p("a",[],["x"],()=>({services:{x:1},dispose(){throw new Error("fail");}}));
  k.install(plugin);
  assert.throws(()=>k.install(plugin),/Duplicate plugin/);
  assert.throws(()=>k.install(p("b",[],["x"])),/Duplicate service/);
  assert.throws(()=>k.install({...p("z"),abi:999}),/Invalid plugin/);
  assert.throws(()=>k.uninstall("a"),/fail/); assert.equal(k.get("x"),1);
});
test("scene validation",()=>{
  const root={id:"a",kind:"box",children:[{id:"b",kind:"text",text:"hello"}]};
  assert.equal(validateScene({version:1,root}).root,root);
  assert.throws(()=>validateScene({version:2,root}));
  assert.throws(()=>validateScene({version:1,root:{...root,children:[root]}}));
  assert.throws(()=>validateScene({version:1,root:{...root,html:"<script>"}}));
});
function fakeHost() {
  const doc={createElement(tag){return {tag,children:[],style:{setProperty(){}},listeners:{},
    appendChild(n){this.children.push(n);},addEventListener(e,fn){this.listeners[e]=fn;}};}};
  return {ownerDocument:doc,children:[],replaceChildren(...nodes){this.children=nodes;}};
}
test("DOM mount, event, atomic invalid update and cleanup",()=>{
  const k=createKernel();k.install(scenePlugin);k.install(domPlugin);
  const host=fakeHost(), calls=[];
  const scene={version:1,root:{id:"a",kind:"button",text:"<hello>",action:"go"}};
  const mount=k.get("render.dom.v1").mount(host,scene,(...args)=>calls.push(args));
  assert.equal(host.children[0].textContent,"<hello>");
  host.children[0].listeners.click();assert.deepEqual(calls,[["go","a"]]);
  assert.throws(()=>mount.update({version:1,root:{id:"a",kind:"unknown"}}));
  assert.equal(host.children[0].tag,"button");
  assert.throws(()=>k.get("render.dom.v1").mount(host,scene),/already mounted/);
  mount.update({version:1,root:{id:"b",kind:"text",text:"new"}});
  assert.equal(host.children[0].textContent,"new");
  k.uninstall("frontear.dom");assert.deepEqual(host.children,[]);
  assert.throws(()=>mount.update(scene),/disposed/);
});

test("stale render service and detached actions are revoked",()=>{
  const k=createKernel(); k.install(scenePlugin); k.install(domPlugin);
  const service=k.get("render.dom.v1"), host=fakeHost(), calls=[];
  const scene={version:1,root:{id:"a",kind:"button",action:"go"}};
  const mount=service.mount(host,scene,()=>calls.push("go"));
  const old=host.children[0];
  mount.update(scene); old.listeners.click(); assert.deepEqual(calls,[]);
  const current=host.children[0];
  k.uninstall("frontear.dom"); current.listeners.click(); assert.deepEqual(calls,[]);
  assert.throws(()=>service.mount(host,scene),/Renderer disposed/);
});
