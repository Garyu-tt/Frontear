import {createFrontier} from './engine.js';

export function createMetacognition(seed=91){
 if(!Number.isInteger(seed)||seed<0||seed>1000000)throw Error("Invalid seed");
 const families=["linear","interaction","threshold"];
 const actions=[["train"],["momentum","fast"],["fast","fast"],["momentum","fast","fast"],["grow","momentum","fast"],["momentum","fast","grow"],["slow","momentum"],["jitter","fast"]];
 const K=actions.length,F=families.length;
 const rng=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const random=rng(seed^0xabc987),copy=x=>JSON.parse(JSON.stringify(x)),mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const ids=(phase,n)=>Array.from({length:n},(_,i)=>(Math.imul(seed+1,2654435761)+phase*1000003+i*7919)>>>0);
 const ref=1,budget=25000;
 const weights=Array(K).fill(0),local=Array.from({length:F},()=>Array(K).fill(0));
 const counts=Array.from({length:F},()=>Array(K).fill(0));
 let round=0,work=0,randomWork=0,policyUpdates=0,journal=[],randomCounts=Array.from({length:F},()=>Array(K).fill(0));
 let randomRewards=Array.from({length:F},()=>Array(K).fill(0));
 function predict(f,a){return weights[a]+local[f][a]}
 function choose(f,explore){
 const scores=actions.map((_,a)=>predict(f,a)+(explore?.28/Math.sqrt(1+counts[f][a]):0));
 if(explore&&counts[f].some(n=>n===0))return counts[f].findIndex(n=>n===0);
 return scores.indexOf(Math.max(...scores))
 }
 function trial(f,a,seeds){
 let work=0;const errors=seeds.map(id=>{const e=createFrontier(id,{family:families[f]});const s=e.evolve({genomes:[actions[a]],budget});work+=s.work;return s.mse});
 return {error:mean(errors),work}
 }
 function reward(base,v){return Math.max(-3,Math.min(3,Math.log((base.error+1e-12)/(v.error+1e-12))))}
 function randomRecommendation(f){
 const seen=randomCounts[f].map((n,a)=>n?randomRewards[f][a]/n:-Infinity);
 if(seen.every(x=>x===-Infinity))return ref;
 return seen.indexOf(Math.max(...seen))
 }
 function step(){
 if(round>=96)throw Error("Research round limit");
 const f=round%F,fit=ids(round+1,3),a=choose(f,true),ra=Math.floor(random()*K);
 const base=trial(f,ref,fit),candidate=trial(f,a,fit),control=trial(f,ra,fit);
 work+=base.work+candidate.work;randomWork+=base.work+control.work;
 const y=reward(base,candidate),ry=reward(base,control),err=y-predict(f,a);
 weights[a]+=.15*err;local[f][a]+=.25*err;policyUpdates+=2;counts[f][a]++;
 randomCounts[f][ra]++;randomRewards[f][ra]+=ry;
 round++;
 journal.push({round,family:families[f],action:a,randomAction:ra,reward:y,randomReward:ry,predictionError:err,work,randomWork});
 return snapshot()
 }
 function snapshot(){return copy({round,work,randomWork,policyUpdates,weights,local,counts,randomCounts,randomRewards,journal,actions,families})}
 function audit(){
 const seeds=ids(10000,12);let auditWork=0;
 const rows=families.map((family,f)=>{
 const learned=choose(f,false),uniform=randomRecommendation(f);
 const evaluated=new Map();
 function get(a){if(!evaluated.has(a)){const v=trial(f,a,seeds);auditWork+=v.work;evaluated.set(a,v)}return evaluated.get(a)}
 const b=get(ref),l=get(learned),u=get(uniform),plain=get(0);
 return {family,learned:actions[learned].slice(),randomSearch:actions[uniform].slice(),reference:actions[ref].slice(),learnedError:l.error,randomError:u.error,referenceError:b.error,plainError:plain.error,learnedWork:l.work,randomWork:u.work,referenceWork:b.work}
 });
 const L=mean(rows.map(x=>x.learnedError));
 return {rows,learnedVsReference:mean(rows.map(x=>x.referenceError))/L,learnedVsRandom:mean(rows.map(x=>x.randomError))/L,learnedVsPlain:mean(rows.map(x=>x.plainError))/L,work,randomWork,policyUpdates,auditWork}
 }
 function recommend(family){const f=families.indexOf(family);if(f<0)throw Error("Unknown family");return actions[choose(f,false)].slice()}
 return {step,snapshot,audit,recommend}
}
