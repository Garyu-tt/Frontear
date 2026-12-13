import {createKnowledgeGraph} from './collective.js';

export function createNoosphere({mode="learned",budget=30000,maxTasks=128}={}){
 const modes=["learned","enumerate","directed","wide"];
 if(!modes.includes(mode)||!Number.isInteger(budget)||budget<100||budget>60000||!Number.isInteger(maxTasks)||maxTasks<1||maxTasks>128)throw Error("Invalid configuration");
 const graph=createKnowledgeGraph(),order=[],journal=[],weights=Array.from({length:3},()=>[0,0,0,0]),counts=[0,0,0],fractions=[0,.2,.5],mask=65535;
 let i=0,j=0,work=0,updates=0;
 const copy=x=>JSON.parse(JSON.stringify(x)),pop=x=>{let n=0;while(x){x&=x-1;n++}return n};
 function publish(node){if(graph.publish(node))order.push(node.truth)}
 for(let k=0;k<4;k++)publish({truth:graph.inputs[k],op:"arg",arg:k,owner:"kernel"});
 const setup=graph.checks();work=setup;
 function features(t){return [1,pop(t)/16,Math.log1p(order.length)/Math.log(65537),graph.has(t)?1:0]}
 const predict=(k,x)=>weights[k].reduce((s,w,l)=>s+w*x[l],0);
 function choose(x){
 if(mode!=="learned")return modes.indexOf(mode)-1;
 const untried=counts.indexOf(0);if(untried>=0)return untried;
 const scores=counts.map((n,k)=>predict(k,x)-.7/Math.sqrt(n));return scores.indexOf(Math.min(...scores))
 }
 function solve(target,owner="researcher"){
 if(!Number.isInteger(target)||target<0||target>mask||typeof owner!=="string"||!owner||owner.length>40||journal.length>=maxTasks)throw Error("Invalid task or exhausted task limit");
 const x=features(target),hit=graph.has(target),arm=hit?0:choose(x),before=graph.checks(),authorBefore=graph.owner(target);
 let probes=0,lookup=0,directedHit=false;
 const cap=Math.floor(budget*fractions[arm]);
 if(!hit&&cap){
 const required=mask^target,eligible=[];
 for(const v of order){if(probes+lookup>=cap)break;lookup++;if((v&required)===required)eligible.push(v)}
 outer:for(let a=0;a<eligible.length;a++)for(let b=a;b<eligible.length;b++){
 if(probes+lookup>=cap)break outer;
 probes++;if((eligible[a]&eligible[b])===required){publish({truth:target,op:"nand",parents:[eligible[a],eligible[b]],owner});directedHit=true;break outer}
 }
 }
 // Explicit monotonic triangular pair cursor. Newly published functions,
 // including directed discoveries, join the same append-only frontier.
 while(!graph.has(target)&&probes+lookup<budget&&i<order.length){
 const a=order[i],b=order[j],t=mask^(a&b);
 probes++;
 if(!graph.has(t))publish({truth:t,op:"nand",parents:[a,b],owner});
 j++;if(j>i){i++;j=0}
 }
 const solved=graph.has(target),verification=solved?graph.verify(target):0,publication=graph.checks()-before;
 const research=probes+lookup+verification+publication+1;
 let modelWork=0;
 if(mode==="learned"&&!hit){
 const y=Math.log1p(research)+(solved?0:4),err=y-predict(arm,x);
 for(let k=0;k<4;k++)weights[arm][k]+=.25*err*x[k];
 counts[arm]++;updates+=4;modelWork=16;
 }
 work+=research+modelWork;
 const row={target,owner,arm,hit,crossWorker:hit&&authorBefore!==owner,directedHit,solved,author:graph.owner(target)??null,probes,lookup,verification,publication,modelWork,work:research+modelWork,states:order.length,cursor:[i,j]};
 journal.push(row);return copy(row)
 }
 function snapshot(){return copy({version:1,config:{mode,budget,maxTasks},graph:graph.snapshot(),cursor:[i,j],weights,counts,updates,work,setup,journal})}
 function stats(){return {mode,solved:journal.filter(x=>x.solved).length,tasks:journal.length,hits:journal.filter(x=>x.hit).length,directedHits:journal.filter(x=>x.directedHit).length,crossWorker:journal.filter(x=>x.crossWorker).length,states:order.length,work,updates,counts:counts.slice(),cursor:[i,j]}}
 return {solve,snapshot,stats}
}

export function restoreNoosphere(state){
 if(!state||state.version!==1||!state.config||!Array.isArray(state.journal)||state.journal.length>128)throw Error("Invalid checkpoint");
 const kernel=createNoosphere(state.config);
 for(const row of state.journal)kernel.solve(row.target,row.owner);
 if(JSON.stringify(kernel.snapshot())!==JSON.stringify(state))throw Error("Checkpoint verification failed");
 return kernel
}

export function runNoosphereBenchmark(seed=18018,{tasks=48,budget=30000}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(tasks)||tasks<1||tasks>96)throw Error("Invalid benchmark");
 let r=seed>>>0,generationWork=0;
 const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296),mask=65535,goals=new Set();
 const full=t=>[0,1,2,3].every(j=>Array.from({length:16},(_,i)=>i).some(i=>((t>>i)&1)!==((t>>(i^(1<<j)))&1)));
 for(let attempt=0;goals.size<tasks&&attempt<30000;attempt++){
 const a=[0xaaaa,0xcccc,0xf0f0,0xff00],h=a.slice();
 while(a.length>1){const x=a.splice(Math.floor(rand()*a.length),1)[0],y=a.splice(Math.floor(rand()*a.length),1)[0],t=mask^(x&y);generationWork++;a.push(t);h.push(t)}
 let t=a[0],extra=Math.floor(rand()*9);
 for(let k=0;k<extra;k++){t=mask^(t&h[Math.floor(rand()*h.length)]);h.push(t);generationWork++}
 if(full(t))goals.add(t)
 }
 if(goals.size!==tasks)throw Error("Generation exhausted");
 const stream=[...goals],arms={};
 for(const mode of ["learned","enumerate","directed","wide"]){
 const k=createNoosphere({mode,budget,maxTasks:tasks}),rows=[];
 for(let i=0;i<stream.length;i++)rows.push(k.solve(stream[i],"w"+(i%3)));
 const stats=k.stats();arms[mode]={...stats,fullWork:stats.work+generationWork,rows};
 }
 return {seed,tasks,budget,generationWork,targets:stream,arms}
}
