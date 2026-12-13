import {createUniversalKernel} from './universal.js';

export function discoverDomain({id,q,operations,observe,validate,mode="active",maxQueries=1000}){
 if(typeof id!=="string"||!/^[a-z][a-z0-9_]{0,31}$/.test(id)||!Number.isInteger(q)||q<2||q>5||!Array.isArray(operations)||operations.length<1||operations.length>4||new Set(operations).size!==operations.length||operations.some(x=>typeof x!=="string"||!/^[a-z][a-z0-9_]{0,31}$/.test(x))||typeof observe!=="function"||typeof validate!=="function"||!["active","sequential","exhaustive"].includes(mode)||!Number.isInteger(maxQueries)||maxQueries<1||maxQueries>1000)throw Error("Invalid discovery configuration");
 const N=q*q,copy=x=>JSON.parse(JSON.stringify(x)),mod=x=>((x%q)+q)%q;
 const catalog=new Map();
 function add(name,fn){
 const table=Array.from({length:N},(_,i)=>fn(Math.floor(i/q),i%q)),key=table.join("");
 if(!catalog.has(key))catalog.set(key,{name,table})
 }
 for(let a=0;a<q;a++)for(let b=0;b<q;b++)for(let c=0;c<q;c++)add("affine",(x,y)=>mod(a*x+b*y+c));
 for(let c=0;c<q;c++)add("product",(x,y)=>mod(x*y+c));
 add("min",Math.min);add("max",Math.max);add("implication",(x,y)=>Math.min(q-1,q-1-x+y));add("equal",(x,y)=>x===y?q-1:0);add("nand",(x,y)=>q-1-Math.min(x,y));
 const all=[...catalog.values()],records=[],ops=[];
 let observations=0,verification=0,hypothesisChecks=0;
 const total=()=>observations+verification;
 function read(fn,name,i,audit){
 if(total()>=maxQueries)throw Error("Query budget exhausted");
 if(audit)verification++;else observations++;
 const v=fn(name,Math.floor(i/q),i%q);
 if(!Number.isInteger(v)||v<0||v>=q)throw Error("Invalid observation");
 return v
 }
 for(const name of operations){
 const seen=new Map(),trace=[];let candidates=all.slice(),fallback=false,initialHypothesis=null,validationPasses=0;
 function sample(i){
 const v=read(observe,name,i,false);seen.set(i,v);trace.push({cell:i,value:v});
 candidates=candidates.filter(h=>{hypothesisChecks++;return h.table[i]===v})
 }
 function next(){
 const unseen=Array.from({length:N},(_,i)=>i).filter(i=>!seen.has(i));
 if(mode!=="active"||candidates.length<2)return unseen[0];
 let best=unseen[0],score=-1;
 for(const i of unseen){const bins=Array(q).fill(0);for(const h of candidates){bins[h.table[i]]++;hypothesisChecks++}
 const gain=candidates.length**2-bins.reduce((s,n)=>s+n*n,0);
 if(gain>score){score=gain;best=i}}
 return best
 }
 if(mode==="exhaustive")while(seen.size<N)sample(next());
 else while(candidates.length>1&&seen.size<N)sample(next());
 let table;
 if(candidates.length===1&&mode!=="exhaustive"){initialHypothesis=candidates[0].name;table=candidates[0].table.slice()}
 else{fallback=mode!=="exhaustive";while(seen.size<N)sample(next());table=Array.from({length:N},(_,i)=>seen.get(i))}
 function gate(t){
 validationPasses++;let mismatches=0,conflicts=0;
 for(let i=0;i<N;i++){const v=read(validate,name,i,true);if(v!==t[i])mismatches++;if(seen.has(i)&&seen.get(i)!==v)conflicts++}
 return {mismatches,conflicts}
 }
 let g=gate(table);
 if(g.conflicts)throw Error("Conflicting observation and validation");
 if(g.mismatches){
 fallback=true;while(seen.size<N)sample(next());table=Array.from({length:N},(_,i)=>seen.get(i));g=gate(table);
 if(g.mismatches||g.conflicts)throw Error("Unverified operation");
 }
 ops.push({name,table});
 records.push({name,initialHypothesis,fallback,observed:seen.size,validationPasses,trace});
 }
 return copy({spec:{id,q,ops},records,observations,verification,totalQueries:total(),hypothesisChecks,catalogSize:all.length});
}

export function runDiscoveryBenchmark(seed=20020){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error("Invalid seed");
 let r=seed>>>0;const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
 // Opaque operation identifiers; only the harness holds the true tables.
 const make=(id,q,functions)=>({id,q,ops:functions.map((fn,i)=>({name:"op"+i,table:Array.from({length:q*q},(_,j)=>fn(Math.floor(j/q),j%q))}))});
 const fixtures=[make("worlda",2,[(a,b)=>1-(a&b)]),make("worldb",3,[(a,b)=>(a+2*b+1)%3,(a,b)=>a*b%3]),make("worldc",5,[(a,b)=>(3*a+2*b+4)%5,(a,b)=>a*b%5]),make("worldd",3,[Math.min,Math.max,(a,b)=>Math.min(2,2-a+b)]),make("worlde",5,[()=>Math.floor(rand()*5),(a,b)=>(a+b)%5])];
 const modes=["active","sequential","exhaustive"],arms={};
 for(const mode of modes){
 const kernel=createUniversalKernel({mode:"shared",budget:5000}),rows=[];let observations=0,verification=0,hypothesisChecks=0,operations=0,solved=0,cells=0;
 for(const world of fixtures){
 const oracle=(name,a,b)=>world.ops.find(x=>x.name===name).table[a*world.q+b];
 const d=discoverDomain({id:world.id,q:world.q,operations:world.ops.map(x=>x.name),observe:oracle,validate:oracle,mode});
 if(JSON.stringify(d.spec)!==JSON.stringify(world))throw Error("Domain mismatch");
 kernel.register(d.spec);observations+=d.observations;verification+=d.verification;hypothesisChecks+=d.hypothesisChecks;operations+=world.ops.length;cells+=world.ops.length*world.q**2;
 // Downstream target is evaluated by the environment, not by the learned table.
 const tasks=world.ops.map((op,i)=>Array.from({length:world.q**2},(_,cell)=>{
 const a=cell%world.q,b=Math.floor(cell/world.q);
 return oracle(op.name,oracle(op.name,a,b),oracle(world.ops[(i+1)%world.ops.length].name,b,a))
 }));
 const results=tasks.map(target=>kernel.solve({domain:world.id,target}));solved+=results.filter(x=>x.solved).length;
 rows.push({id:world.id,q:world.q,records:d.records,observations:d.observations,verification:d.verification,hypothesisChecks:d.hypothesisChecks,results})
 }
 arms[mode]={observations,verification,totalQueries:observations+verification,hypothesisChecks,operations,cells,solved,synthesisWork:kernel.snapshot().work,rows};
 }
 return {seed,arms}
}
