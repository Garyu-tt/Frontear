import {createAbstractionLab} from './abstraction.js';

export function createCurriculum(seed=14014,{rounds=12,budget=30000}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(rounds)||rounds<1||rounds>24||!Number.isInteger(budget)||budget<100||budget>180000)throw Error("Invalid curriculum limits");
 const source=createAbstractionLab(12123).train(),tables=[0xaaaa,0xcccc,0xf0f0,0xff00],mask=65535;
 const copy=x=>JSON.parse(JSON.stringify(x));
 const rng=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const pick=(a,r)=>a[Math.floor(r()*a.length)],nand=(a,b)=>mask^(a&b);
 const pop=x=>{let n=0;while(x){x&=x-1;n++}return n};
 const full=t=>[0,1,2,3].every(j=>Array.from({length:16},(_,i)=>i).some(i=>((t>>i)&1)!==((t>>(i^(1<<j)))&1)));
 const permutations=[];
 function perm(a,rest){if(!rest.length){permutations.push(a);return}for(const n of rest)perm([...a,n],rest.filter(x=>x!==n))}
 perm([],[0,1,2,3]);
 function transform(t,p){let out=0;for(let i=0;i<16;i++){let j=0;for(let k=0;k<4;k++)j|=((i>>p[k])&1)<<k;out|=((t>>j)&1)<<i}return out}
 function scalar(ast,values,bank,meter,depth=0){
 if(++meter.steps>250000||depth>96)throw Error("Interpreter limit");
 if(ast[0]==="arg")return values[ast[1]];
 if(ast[0]==="nand")return 1-(scalar(ast[1],values,bank,meter,depth+1)&scalar(ast[2],values,bank,meter,depth+1));
 if(ast[0]==="call"){const fn=bank[ast[1]];if(!fn)throw Error("Unknown function");return scalar(fn.ast,ast.slice(2).map(a=>scalar(a,values,bank,meter,depth+1)),bank,meter,depth+1)}
 throw Error("Unknown instruction")
 }
 function verify(ast,target,bank){let got=0,steps=0;for(let i=0;i<16;i++){const m={steps:0};got|=scalar(ast,[i&1,(i>>1)&1,(i>>2)&1,(i>>3)&1],bank,m)<<i;steps+=m.steps}if(got!==target)throw Error("Verification failed");return steps}
 const initial=source.selected.map(x=>({truth:x.truth|(x.truth<<8),ast:copy(x.ast),origin:"R12"}));
 for(const f of initial)verify(f.ast,f.truth,[]);
 function prepare(bank){let operations=0;const seen=new Set(),entries=[];
 for(let m=0;m<bank.length;m++)for(const p of permutations){const bits=transform(bank[m].truth,p);operations+=64;if(!seen.has(bits)){seen.add(bits);entries.push({bits,ast:["call",m,...p.map(i=>["arg",i])]})}}
 return {entries,operations}}
 function search(target,bank,max=budget){
 const prep=prepare(bank),levels=Array.from({length:33},()=>[]),seen=new Map();let probes=0;
 function add(bits,ast,cost){if(!seen.has(bits)){const n={bits,ast,cost};seen.set(bits,n);levels[cost].push(n)}}
 function probe(){if(probes>=max)return false;probes++;return true}
 function result(){const n=seen.get(target);if(!n)return {solved:false,probes,prep:prep.operations,verification:0};const verification=verify(n.ast,target,bank);return {solved:true,probes,prep:prep.operations,verification,ast:n.ast,cost:n.cost}}
 for(let i=0;i<4;i++){if(!probe())return result();add(tables[i],["arg",i],0)}
 for(let cost=1;cost<=32;cost++){
 if(cost===1)for(const n of prep.entries){if(!probe())return result();add(n.bits,n.ast,1);if(seen.has(target))return result()}
 for(let l=0;l<cost;l++){const r=cost-1-l;if(l>r)continue;
 for(let i=0;i<levels[l].length;i++)for(let j=l===r?i:0;j<levels[r].length;j++){
 if(!probe())return result();const a=levels[l][i],b=levels[r][j];add(nand(a.bits,b.bits),["nand",a.ast,b.ast],cost);if(seen.has(target))return result()
 }}
 if(seen.size===65536)break
 }
 return result()
 }
 // The generator creates specifications, never passes a witness to search.
 function pool(r,n){
 const out=new Map();let attempts=0,operations=0;
 while(out.size<n&&attempts++<n*120){
 let a=tables.slice(),history=a.slice(),complexity=0;
 while(a.length>1){let x=a.splice(Math.floor(r()*a.length),1)[0],y=a.splice(Math.floor(r()*a.length),1)[0];let t=nand(x,y);operations++;complexity++;a.push(t);history.push(t)}
 let t=a[0],extra=Math.floor(r()*8);
 for(let i=0;i<extra;i++){t=nand(t,pick(history,r));history.push(t);complexity++;operations++}
 if(full(t)&&!out.has(t))out.set(t,{truth:t,complexity})
 }
 if(out.size<n)throw Error("Task generation exhausted");
 return {tasks:[...out.values()],operations,attempts}
 }
 function features(t,bank){
 const near=bank.length?Math.min(...bank.map(f=>pop(f.truth^t.truth)))/16:.5;
 return [1,t.complexity/12,Math.abs(pop(t.truth)-8)/8,near]
 }
 const sig=x=>1/(1+Math.exp(-Math.max(-20,Math.min(20,x))));
 function makeArm(mode){
 const bank=copy(initial),seen=new Set(),journal=[],weights=[0,0,0,0];let work=0,modelUpdates=0,generationWork=0;
 const random=rng(seed^0x1caa512);
 function step(batch){
 const options=batch.tasks.filter(t=>!seen.has(t.truth));
 if(!options.length)throw Error("No novel task");
 generationWork+=batch.operations;
 const scores=options.map(t=>{const x=features(t,bank),p=sig(x.reduce((s,v,i)=>s+v*weights[i],0));return {t,x,p,score:1-Math.abs(p-.65)+.25*x[3]+.04*x[1]}});
 const chosen=mode==="adaptive"?scores.slice().sort((a,b)=>b.score-a.score||a.t.truth-b.t.truth)[0]:pick(scores,random);
 const t=chosen.t,res=search(t.truth,bank);seen.add(t.truth);
 work+=res.probes+res.prep+res.verification;
 if(mode==="adaptive"){for(let i=0;i<weights.length;i++)weights[i]+=.45*((+res.solved)-chosen.p)*chosen.x[i];modelUpdates+=weights.length}
 let added=false;
 if(res.solved&&!bank.some(f=>f.truth===t.truth)){bank.push({truth:t.truth,ast:res.ast,origin:"curriculum"});added=true}
 journal.push({truth:t.truth,complexity:t.complexity,predicted:chosen.p,solved:res.solved,added,probes:res.probes,preparation:res.prep,verification:res.verification,bankSize:bank.length});
 }
 return {step,state:()=>copy({mode,bank,journal,weights,work,modelUpdates,generationWork})}
 }
 let state=null;
 function train(){
 if(state)return copy(state);
 const adaptive=makeArm("adaptive"),uniform=makeArm("uniform");
 const r=rng(seed^0x4c119d),batches=Array.from({length:rounds},()=>pool(r,12));
 for(const b of batches){adaptive.step(b);uniform.step(b)}
 state={seed,rounds,budget,initial,adaptive:adaptive.state(),uniform:uniform.state(),sourceOverhead:source.discovery.probes+source.discovery.verification+source.discovery.visits+source.discovery.macroVerification+source.selectionWork};
 return copy(state)
 }
 function audit(){
 if(!state)throw Error("Train before audit");
 const trained=new Set([...state.adaptive.journal,...state.uniform.journal].map(x=>x.truth));
 const b=pool(rng(seed^0xf19b3d),48);
 const tasks=b.tasks.filter(t=>!trained.has(t.truth)).slice(0,16);
 if(tasks.length!==16)throw Error("Insufficient novel audit tasks");
 function measure(bank){let solved=0,work=0,probes=0,verification=0,preparation=0;
 const rows=tasks.map(t=>{const v=search(t.truth,bank);solved+=+v.solved;probes+=v.probes;verification+=v.verification;preparation+=v.prep;work+=v.probes+v.verification+v.prep;return {truth:t.truth,solved:v.solved,probes:v.probes,verification:v.verification,preparation:v.prep}});
 return {solved,work,probes,verification,preparation,rows}
 }
 return {tasks:tasks.map(x=>x.truth),excludedCollisions:b.tasks.filter(x=>trained.has(x.truth)).length,generationWork:b.operations,cold:measure(initial),adaptive:measure(state.adaptive.bank),uniform:measure(state.uniform.bank)}
 }
 return {train,audit}
}
