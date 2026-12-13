import {createFrontier} from './engine.js';

export function createRecursiveLab(seed=107){
 if(!Number.isInteger(seed)||seed<0||seed>1000000)throw Error("Invalid seed");
 const families=["linear","interaction","threshold"];
 const genomes=[["momentum","fast","fast"],["momentum","fast"],["fast","fast"],["grow","momentum","fast","fast"],["momentum","fast","fast","fast"],["momentum","grow","fast"],["jitter","momentum","fast"],["train"]];
 const reference=[0,0,1],limit=18,budget=12000;
 const copy=x=>JSON.parse(JSON.stringify(x)),mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const rng=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const random=rng(seed^0x712993),clip=(x,a,b)=>Math.max(a,Math.min(b,x));
 const fixed={shared:.5,explore:.25,prior:.2,rate:.4,adaptive:false};
 let policy=copy(fixed),generation=0,accepted=0,searchWork=0,searchTrials=0,journal=[];
 const seeds=(phase,episode,step,f)=>((Math.imul(seed+1,2654435761)+Math.imul(phase+1,1000003)+Math.imul(episode+1,73856093)+Math.imul(step+1,19349663)+Math.imul(f+1,83492791))>>>0);
 // Cache deterministic observations only within one comparison. Each arm is
 // charged for all observations it requests, including shared references.
 function evaluation(phase,episodes,policies){
 const cache=new Map();let executedWork=0;
 function trial(f,a,id){
 const k=f+":"+a+":"+id;
 if(!cache.has(k)){
 const e=createFrontier(id,{family:families[f]});
 const s=e.evolve({genomes:[genomes[a]],budget});
 if(!Number.isFinite(s.mse)||s.mse<=0)throw Error("Nonfinite trial");
 cache.set(k,{error:s.mse,work:s.work});executedWork+=s.work
 }
 return cache.get(k)
 }
 function episode(p,index,mode){
 const rand=rng(seeds(phase,index,91,0));
 const global=Array(8).fill(0),local=Array.from({length:3},()=>Array(8).fill(0)),count=Array.from({length:3},()=>Array(8).fill(0)),visits=[0,0,0],uncertainty=[0,0,0];
 let work=0,trialCount=0,rewards=[],evalWork=0;
 function get(f,a,id,audit=false){const t=trial(f,a,id);if(audit)evalWork+=t.work;else{work+=t.work;trialCount++}return t.error}
 function value(f,a){return (1-p.shared)*local[f][a]+p.shared*global[a]+(a===reference[f]?p.prior:0)}
 function chosen(f,explore){
 if(mode==="reference")return reference[f];
 const s=genomes.map((_,a)=>mode==="random"?(count[f][a]?local[f][a]:-Infinity):value(f,a)+(explore?p.explore/Math.sqrt(1+count[f][a]):0));
 if(mode==="random"&&explore)return Math.floor(rand()*8);
 if(s.every(v=>v===-Infinity))return reference[f];
 return s.indexOf(Math.max(...s))
 }
 for(let k=0;k<limit;k++){
 let f=k%3;
 if(p.adaptive&&k>=6&&mode==="learned"){
 const scores=visits.map((n,i)=>uncertainty[i]+.6/Math.sqrt(n+1)-.035*n);
 f=scores.indexOf(Math.max(...scores))
 }
 const a=chosen(f,true),id=seeds(phase,index,k,f);
 const b=get(f,reference[f],id),v=get(f,a,id),y=clip(Math.log(b/v),-3,3);
 const err=y-value(f,a);count[f][a]++;visits[f]++;
 if(mode==="random")local[f][a]+=(y-local[f][a])/count[f][a];
 else{global[a]+=p.rate*p.shared*err;local[f][a]+=p.rate*(1-p.shared)*err}
 uncertainty[f]=.65*uncertainty[f]+.35*Math.abs(err);rewards.push(y)
 }
 const recommendations=families.map((_,f)=>chosen(f,false));
 const rows=families.map((family,f)=>{
 const id=seeds(phase,index,100,f),b=get(f,reference[f],id,true),v=get(f,recommendations[f],id,true);
 return {family,genome:genomes[recommendations[f]].slice(),error:v,reference:b,regret:Math.log(v/b)}
 });
 return {loss:mean(rows.map(x=>x.regret)),rows,work,evalWork,trialCount,meanReward:mean(rewards),visits}
 }
 const results=policies.map(({p,mode="learned",name})=>{
 const e=Array.from({length:episodes},(_,i)=>episode(p,i,mode));
 return {name,loss:mean(e.map(x=>x.loss)),work:e.reduce((s,x)=>s+x.work,0),evalWork:e.reduce((s,x)=>s+x.evalWork,0),trials:e.reduce((s,x)=>s+x.trialCount,0),meanReward:mean(e.map(x=>x.meanReward)),episodes:e}
 });
 return {results,executedWork}
 }
 function snapshot(){return copy({generation,accepted,policy,searchWork,searchTrials,journal})}
 function mutate(p){
 const c=copy(p),which=Math.floor(random()*5),factor=random()<.5?-.18:.18;
 if(which===0)c.shared=clip(c.shared+factor,0,1);
 if(which===1)c.explore=clip(c.explore+factor,0,1.5);
 if(which===2)c.prior=clip(c.prior+factor,0,1);
 if(which===3)c.rate=clip(c.rate+factor,.05,.95);
 if(which===4)c.adaptive=!c.adaptive;
 return c
 }
 function charge(v){for(const x of v.results){searchWork+=x.work+x.evalWork;searchTrials+=x.trials}return v.results}
 function step(){
 if(generation>=12)throw Error("Meta budget exhausted");
 generation++;
 const candidates=[copy(policy),...Array.from({length:3},()=>mutate(policy))];
 const fit=charge(evaluation(generation*2,2,candidates.map((p,i)=>({p,name:String(i)}))));
 const order=fit.map((x,i)=>({i,loss:x.loss})).sort((a,b)=>a.loss-b.loss),best=order[0].i;
 let pass=false,gate=null;
 if(best!==0&&fit[best].loss<fit[0].loss-.002){
 const g=charge(evaluation(generation*2+1,3,[{p:policy,name:"incumbent"},{p:candidates[best],name:"candidate"}]));
 gate={incumbent:g[0].loss,candidate:g[1].loss};
 if(gate.candidate<gate.incumbent-.002){policy=candidates[best];accepted++;pass=true}
 }
 journal.push({generation,candidates,fitLosses:fit.map(x=>x.loss),best,gate,pass,searchWork});
 return snapshot()
 }
 function audit(){
 const v=evaluation(1000,6,[{p:policy,name:"evolved"},{p:fixed,name:"fixed"},{p:fixed,mode:"random",name:"random"},{p:fixed,mode:"reference",name:"reference"}]);
 return {results:v.results,searchWork,searchTrials,auditExecutedWork:v.executedWork,vsFixed:Math.exp(v.results[1].loss-v.results[0].loss),vsRandom:Math.exp(v.results[2].loss-v.results[0].loss),vsReference:Math.exp(-v.results[0].loss)}
 }
 return {step,snapshot,audit}
}
