import {createFrontier} from './engine.js';
import {createEngram} from './engram.js';

export function createEngramScientist(seed=91){
 if(!Number.isInteger(seed)||seed<0||seed>1000000)throw Error("Invalid seed");
 const families=["linear","interaction","threshold"],ops=["grow","prune","fast","slow","momentum","jitter","train"];
 const graph=createEngram(),strong=["momentum","fast"];
 let r=seed>>>0,round=0,work=0,journal=[];
 const stats=Object.fromEntries(families.map(f=>[f,{visits:0,lastGap:0,promotions:0}]));
 const copy=x=>JSON.parse(JSON.stringify(x)),rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296),pick=a=>a[Math.floor(rand()*a.length)],mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const seeds=(phase,n)=>Array.from({length:n},(_,i)=>(Math.imul(seed+1,2654435761)+phase*1000003+i*7919)>>>0);
 function trial(f,g,ids){
 let cost=0;const errors=ids.map(id=>{const e=createFrontier(id,{family:f}),s=e.evolve({genomes:[g],budget:25000});cost+=s.work;return s.mse});
 return {error:mean(errors),work:cost}
 }
 function mutate(g){const a=g.slice(),i=Math.floor(rand()*a.length),mode=Math.floor(rand()*3);
 if(mode===0&&a.length<6)a.splice(i,0,pick(ops));else if(mode===1&&a.length>1)a.splice(i,1);else a[i]=pick(ops);return a}
 function snapshot(){return copy({round,work,stats,journal,graph:graph.snapshot()})}
 function step(){
 if(round>=24)throw Error("Research round limit (24)");
 round++;
 const family=families.slice().sort((a,b)=>stats[a].visits-stats[b].visits||stats[b].lastGap-stats[a].lastGap)[0];
 const incumbent=graph.recommend(family),known=graph.snapshot().nodes;
 const a=known.length?pick(known):null,b=known.length?pick(known):null;
 const base=a?.genome??incumbent;
 const source=a?[a.id]:[];
 const candidates=new Map();
 function add(genome,parents=[]){const id=graph.key(genome);if(!candidates.has(id))candidates.set(id,{id,genome,parents})}
 add(["train"]);add(strong.slice());add(incumbent);add(["fast","fast"]);
 add(mutate(base),source);
 if(a&&b&&a.id!==b.id)add([...a.genome,...b.genome].slice(0,6),[a.id,b.id]);
 else add([...base,pick(ops)].slice(0,6),source);
 add(mutate([pick(ops),pick(ops)]));
 const fit=seeds(round*2,3),gate=seeds(round*2+1,3);
 function measure(f,g,ids){const t=trial(f,g,ids);work+=t.work;return t.error}
 const results=[...candidates.values()].map(c=>({...c,error:measure(family,c.genome,fit)})).sort((a,b)=>a.error-b.error);
 const best=results[0],incumbentId=graph.key(incumbent),baselineFit=results.find(x=>x.id==="train").error;
 let evidence=null,gateScores=null;
 if(best.error<baselineFit*.99){
 const cache=new Map();
 function gateFor(g){const id=graph.key(g);if(!cache.has(id))cache.set(id,measure(family,g,gate));return cache.get(id)}
 gateScores={baseline:gateFor(["train"]),strong:gateFor(strong),incumbent:gateFor(incumbent),candidate:gateFor(best.genome)};
 if(gateScores.candidate<gateScores.baseline*.99)evidence=graph.record({genome:best.genome,family,round,parents:best.parents,...gateScores});
 }
 stats[family].visits++;
 stats[family].lastGap=results.find(x=>x.id===incumbentId).error;
 if(evidence?.promoted)stats[family].promotions++;
 journal.push({round,family,hypothesis:known.length?"Reuse and recombine verified operators to reduce held-out error":"Establish reusable reference evidence",incumbent:incumbentId,results,gateScores,evidence,cumulativeWork:work});
 return snapshot()
 }
 function recommend(family="linear"){return graph.recommend(family)}
 function audit(){
 const ids=seeds(10000,8);let auditWork=0;
 const rows=families.map(family=>{const genome=recommend(family),base=trial(family,["train"],ids),ref=trial(family,strong,ids),chosen=trial(family,genome,ids);
 auditWork+=base.work+ref.work+chosen.work;
 return {family,genome,baseline:base.error,strong:ref.error,candidate:chosen.error,ratio:base.error/chosen.error,strongRatio:ref.error/chosen.error,baselineWork:base.work,strongWork:ref.work,candidateWork:chosen.work}});
 return {rows,auditWork,researchWork:work,aggregateRatio:mean(rows.map(x=>x.baseline))/mean(rows.map(x=>x.candidate)),strongRatio:mean(rows.map(x=>x.strong))/mean(rows.map(x=>x.candidate))}
 }
 function checkpoint(){return {version:1,seed,round,state:snapshot()}}
 return {step,snapshot,recommend,audit,checkpoint}
}

export function restoreEngram(checkpoint){
 if(!checkpoint||checkpoint.version!==1||!Number.isInteger(checkpoint.round)||checkpoint.round<0||checkpoint.round>24||!checkpoint.state)throw Error("Invalid checkpoint");
 const s=createEngramScientist(checkpoint.seed);
 for(let i=0;i<checkpoint.round;i++)s.step();
 if(JSON.stringify(s.snapshot())!==JSON.stringify(checkpoint.state))throw Error("Checkpoint verification failed");
 return s
}
