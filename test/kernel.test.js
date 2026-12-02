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
  const doc = {activeElement:null, createTextNode(data){return {data,parentNode:null};},
    createElement(tag){return element(tag);}};
  function element(tag) {
    const styles=new Map();
    return {tag,ownerDocument:doc,parentNode:null,children:[],listeners:{},
      style:{setProperty(k,v){styles.set(k,v);},removeProperty(k){styles.delete(k);},getPropertyValue(k){return styles.get(k)??"";}},
      get childNodes(){return this.children;},
      get textContent(){return this.children.map(n=>n.data??n.textContent).join("");},
      get isConnected(){return this===host || Boolean(this.parentNode?.isConnected);},
      focus(){doc.activeElement=this;},
      insertBefore(n,before){
        if(n===before)return n;
        if(n.parentNode)n.parentNode.removeChild(n);
        const i=before===null?this.children.length:this.children.indexOf(before);
        if(i<0)throw Error("Invalid reference");
        this.children.splice(i,0,n);n.parentNode=this;return n;
      },
      removeChild(n){const i=this.children.indexOf(n);if(i<0)throw Error("Missing child");
        if(doc.activeElement===n)doc.activeElement=null;
        this.children.splice(i,1);n.parentNode=null;return n;},
      appendChild(n){return this.insertBefore(n,null);},
      replaceChildren(...nodes){for(const n of [...this.children])this.removeChild(n);for(const n of nodes)this.appendChild(n);},
      addEventListener(e,fn){this.listeners[e]=fn;},removeEventListener(e,fn){if(this.listeners[e]===fn)delete this.listeners[e];}
    };
  }
  const host=element("host");return host;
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
  const old=host.children[0], stale=old.listeners.click;
  mount.update({version:1,root:{...scene.root,id:"b"}});
  stale(); assert.deepEqual(calls,[]);
  const current=host.children[0], callback=current.listeners.click;
  k.uninstall("frontear.dom"); callback(); assert.deepEqual(calls,[]);
  assert.throws(()=>service.mount(host,scene),/Renderer disposed/);
});

test("retained nodes, keyed reorder, text and style updates",()=>{
  const k=createKernel();k.install(scenePlugin);k.install(domPlugin);
  const host=fakeHost(), calls=[];
  const child=(id,text,action,style)=>({id,kind:"button",text,action,style});
  const scene=(children,text)=>({version:1,root:{id:"r",kind:"row",text,children}});
  const m=k.get("render.dom.v1").mount(host,scene([child("a","A","first",{color:"red"}),child("b","B")],"prefix"),(...a)=>calls.push(a));
  const root=host.children[0], a=root.children[1], b=root.children[2], prefix=root.children[0];
  m.update(scene([child("b","B2","second"),child("a","A2")],"new"));
  assert.equal(host.children[0],root);assert.equal(root.children[0],prefix);
  assert.equal(root.children[1],b);assert.equal(root.children[2],a);
  assert.equal(root.textContent,"newB2A2");assert.equal(a.style.getPropertyValue("color"),"");
  a.listeners.click();b.listeners.click();assert.deepEqual(calls,[["second","b"]]);
  const stale=b.listeners.click;
  m.update(scene([{id:"b",kind:"text",text:"replacement"}]));
  assert.notEqual(root.children[0],b);assert.equal(root.textContent,"replacement");
  stale();assert.deepEqual(calls,[["second","b"]]);
});
test("unsupported descendant never partially updates existing DOM",()=>{
  const k=createKernel();k.install(scenePlugin);k.install(domPlugin);
  const host=fakeHost(), root={id:"r",kind:"box",children:[{id:"a",kind:"text",text:"before"}]};
  const m=k.get("render.dom.v1").mount(host,{version:1,root});
  const el=host.children[0], child=el.children[0];
  assert.throws(()=>m.update({version:1,root:{...root,children:[{...root.children[0],text:"after"},{id:"bad",kind:"invalid"}]}}),/Unsupported/);
  assert.equal(el.children[0],child);assert.equal(el.textContent,"before");
});
test("caller scene mutations do not alter active action or style snapshot",()=>{
  const k=createKernel();k.install(scenePlugin);k.install(domPlugin);
  const host=fakeHost(),calls=[],scene={version:1,root:{id:"b",kind:"button",action:"old",style:{color:"red"}}};
  const m=k.get("render.dom.v1").mount(host,scene,x=>calls.push(x));
  const el=host.children[0];scene.root.action="new";scene.root.style.color="blue";
  el.listeners.click();assert.deepEqual(calls,["old"]);assert.equal(el.style.getPropertyValue("color"),"red");
  m.update(scene);el.listeners.click();assert.deepEqual(calls,["old","new"]);assert.equal(el.style.getPropertyValue("color"),"blue");
});
