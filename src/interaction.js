import {verifyLayout} from './verify.js';

export function createInteractionLab(seed=83){
 const goals=["infra","science","workspace"],kinds=["toggle","inspect","run"];
 const random=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const pick=(a,r)=>a[Math.floor(r()*a.length)],copy=x=>JSON.parse(JSON.stringify(x));
 const validNumber=(x)=>Number.isFinite(x)&&x>=0&&x<=1;
 const features=(n,t)=>[+(n.tag===t.goal),+(n.kind===t.intent),n.priority,n.usage,+(n.tag===t.goal&&n.kind===t.intent),n.urgent?1:0];
 function scenario(r,id){
 const goal=pick(goals,r),intent=pick(kinds,r),cols=r()<.5?1:2,items=[];
 for(let i=0;i<12;i++)items.push({id:"n"+i,name:"Object "+i,tag:pick(goals,r),kind:pick(kinds,r),priority:r(),usage:r(),urgent:r()<.22});
 const idx=Math.floor(r()*items.length);items[idx].tag=goal;items[idx].kind=intent;
 const eligible=items.filter(n=>n.tag===goal&&n.kind===intent);
 // The fixture represents a task requesting the most urgent matching object.
 const target=eligible.sort((a,b)=>(+b.urgent-+a.urgent)||b.priority-a.priority||a.id.localeCompare(b.id))[0].id;
 return {id,goal,intent,cols,items,target}
 }
 function suite(s,n){const r=random(s);return Array.from({length:n},(_,i)=>scenario(r,"s"+i))}
 function check(t){
 if(!t||!goals.includes(t.goal)||!kinds.includes(t.intent)||![1,2].includes(t.cols)||!Array.isArray(t.items)||!t.items.length||t.items.length>128)throw Error("Invalid task");
 const ids=new Set();
 for(const n of t.items){if(typeof n.id!=="string"||!n.id||ids.has(n.id)||!goals.includes(n.tag)||!kinds.includes(n.kind)||!validNumber(n.priority)||!validNumber(n.usage)||typeof n.urgent!=="boolean")throw Error("Invalid object");ids.add(n.id)}
 if(!ids.has(t.target))throw Error("Unknown target")
 }
 const reference=[1,1,.8,.3,1,0.5];
 let weights=reference.slice(),round=0,accepted=0,updates=0,observations=[],history=[];
 function layout(t,w=weights){
 check(t);
 if(!Array.isArray(w)||w.length!==6||w.some(x=>!Number.isFinite(x)))throw Error("Invalid weights");
 const raw=t.items.map(n=>({id:n.id,score:features(n,t).reduce((s,x,i)=>s+x*w[i],0),span:1,detail:true})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 return verifyLayout(t.items,raw,t.cols).out
 }
 function measure(tasks,w){
 let inspections=0,first=0,worst=0;const per={};
 for(const t of tasks){const i=layout(t,w).findIndex(x=>x.id===t.target)+1;if(!i)throw Error("Missing action");inspections+=i;first+=+(i===1);worst=Math.max(worst,i);const k=t.goal+":"+t.cols;const g=per[k]??(per[k]={sum:0,count:0});g.sum+=i;g.count++}
 return {count:tasks.length,meanInspections:inspections/tasks.length,firstRate:first/tasks.length,worst,groups:Object.fromEntries(Object.entries(per).map(([k,g])=>[k,g.sum/g.count]))}
 }
 function train(w,tasks,rate,epochs){
 const c=w.slice();
 for(let e=0;e<epochs;e++)for(const t of tasks){
 const good=features(t.items.find(n=>n.id===t.target),t);
 for(const n of t.items){if(n.id===t.target)continue;const bad=features(n,t),d=good.map((x,i)=>x-bad[i]),z=d.reduce((s,x,i)=>s+x*c[i],0),g=1/(1+Math.exp(Math.max(-30,Math.min(30,z))));
 for(let i=0;i<c.length;i++)c[i]=Math.max(-12,Math.min(12,c[i]+rate*g*d[i]));updates+=c.length}
 }return c
 }
 function step(){
 if(round>=32)throw Error("Research budget exhausted");
 round++;
 const fit=suite((seed+round*1619)>>>0,40),gate=suite((seed+round*7919+900000)>>>0,96);
 const old=measure(gate,weights),before=measure(fit,weights);
 const learning=fit.concat(observations.map(o=>o.task));
 const candidates=[.02,.1,.3].map(rate=>({rate,w:train(weights,learning,rate,3)}));
 for(const c of candidates)c.fit=measure(fit,c.w).meanInspections;
 candidates.sort((a,b)=>a.fit-b.fit);
 const best=candidates[0],next=measure(gate,best.w);
 const pass=best.fit<=before.meanInspections&&next.meanInspections<old.meanInspections-1e-9&&Object.keys(old.groups).every(k=>next.groups[k]<=old.groups[k]+1e-9);
 if(pass){weights=best.w;accepted++}
 history.push({round,pass,rate:best.rate,gateBefore:old.meanInspections,gateAfter:next.meanInspections,fitBefore:before.meanInspections,fitAfter:best.fit,updates});
 return snapshot()
 }
 function audit(){
 const tasks=suite((seed+300000000)>>>0,240);
 return {baseline:measure(tasks,reference),candidate:measure(tasks,weights),updates,observations:observations.length}
 }
 function snapshot(){return copy({round,accepted,updates,weights,history,observations:observations.length})}
 function begin(task,now=0){
 check(task);if(!Number.isFinite(now))throw Error("Invalid time");
 const t=copy(task),order=layout(t).map(x=>x.id);
 let done=false,actions=0,mistakes=0,last=now;
 function act(id,at){
 if(done)throw Error("Task already complete");
 if(!order.includes(id)||!Number.isFinite(at)||at<last)throw Error("Invalid action");
 last=at;actions++;if(id!==t.target){mistakes++;return {done:false,actions,mistakes}}
 done=true;return {done,actions,mistakes,elapsedMs:at-now,targetPosition:order.indexOf(id)+1}
 }
 function remember(resultOptIn){
 if(!done||resultOptIn!==true)return false;
 if(saved)return false;
 observations.push({task:t,actions,mistakes,elapsedMs:last-now});if(observations.length>32)observations.shift();saved=true;return true
 }
 let saved=false;
 return {order:order.slice(),act,remember}
 }
 function newTask(n){if(!Number.isInteger(n)||n<0||n>100000)throw Error("Invalid task index");return suite((seed+600000000+n*104729)>>>0,1)[0]}
 return {step,audit,snapshot,layout,begin,newTask}
}
