import {createFrontier} from './engine.js';

export function createScientist(seed=91){
 if(!Number.isInteger(seed)||seed<0||seed>1000000)throw Error("Invalid research seed");
 const families=["linear","interaction","threshold"],ops=["grow","prune","fast","slow","momentum","jitter","train"];
 let r=seed>>>0,round=0,work=0,accepted=0,library=[],journal=[];
 const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296),pick=a=>a[Math.floor(rand()*a.length)];
 const copy=x=>JSON.parse(JSON.stringify(x));
 const stats=Object.fromEntries(families.map(f=>[f,{visits:0,baseline:0}]));
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const seeds=(phase,n)=>Array.from({length:n},(_,i)=>(Math.imul(seed+1,2654435761)+phase*1000003+i*7919)>>>0);
 function trial(f,g,ids,budget=25000){
 let cost=0;
 const errors=ids.map(id=>{const e=createFrontier(id,{family:f});const s=e.evolve({genomes:[g],budget});cost+=s.work;return s.mse});
 return {error:mean(errors),work:cost}
 }
 function measured(f,g,ids){const v=trial(f,g,ids);work+=v.work;return v}
 function mutate(g){const a=g.slice(),i=Math.floor(rand()*a.length),mode=Math.floor(rand()*3);
 if(mode===0&&a.length<6)a.splice(i,0,pick(ops));else if(mode===1&&a.length>1)a.splice(i,1);else a[i]=pick(ops);
 return a}
 function chooseFamily(){return families.slice().sort((a,b)=>stats[a].visits-stats[b].visits||stats[b].baseline-stats[a].baseline)[0]}
 function snapshot(){return copy({round,accepted,work,library,journal,stats})}
 function step(){
 if(round>=100)throw Error("Research round limit");
 round++;const family=chooseFamily(),fit=seeds(round*2,3),gate=seeds(round*2+1,3);
 const parent=library.length?pick(library).genome:["momentum","fast"];
 const proposal=[["fast","fast"],mutate(parent),parent.slice(),mutate([pick(ops),pick(ops)])];
 const unique=[...new Map(proposal.filter(g=>g.join("+")!=="train").map(g=>[g.join("+"),g])).values()];
 const baseline=measured(family,["train"],fit);
 const ranked=unique.map(genome=>({genome,...measured(family,genome,fit)})).sort((a,b)=>a.error-b.error);
 const best=ranked[0];let evidence=null,pass=false;
 if(best&&best.error<baseline.error*.99){
 const base=measured(family,["train"],gate),candidate=measured(family,best.genome,gate);
 evidence={baseline:base.error,candidate:candidate.error,ratio:base.error/candidate.error};
 pass=candidate.error<base.error*.99;
 if(pass){accepted++;library.push({family,genome:best.genome.slice(),ratio:evidence.ratio,round});if(library.length>32)library.shift()}
 }
 stats[family].visits++;stats[family].baseline=baseline.error;
 journal.push({round,family,hypothesis:"Reduce held-out prediction error at approximately equal deployment training budget",parent:parent.slice(),proposals:ranked,baseline:baseline.error,evidence,pass,cumulativeWork:work});
 return snapshot()
 }
 function recommend(family="linear"){if(!families.includes(family))throw Error("Unknown family");
 const best=library.filter(x=>x.family===family).sort((a,b)=>b.ratio-a.ratio)[0];return best?best.genome.slice():["train"]}
 function audit(){
 const ids=seeds(10000,8);let auditWork=0;
 const rows=families.map(family=>{const genome=recommend(family),base=trial(family,["train"],ids),candidate=trial(family,genome,ids);auditWork+=base.work+candidate.work;return {family,genome,baseline:base.error,candidate:candidate.error,ratio:base.error/candidate.error,baselineWork:base.work,candidateWork:candidate.work}});
 return {rows,auditWork,researchWork:work,aggregateRatio:mean(rows.map(x=>x.baseline))/mean(rows.map(x=>x.candidate))}
 }
 return {step,snapshot,recommend,audit}
}
