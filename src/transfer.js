import {createAbstractionLab} from './abstraction.js';

export function createTransferLab(seed=12123){
 const source=createAbstractionLab(seed),knowledge=source.train();
 const copy=x=>JSON.parse(JSON.stringify(x)),mask=65535;
 const dev=[
 ["and4",(a,b,c,d)=>a&b&c&d],
 ["or4",(a,b,c,d)=>a|b|c|d],
 ["pairs",(a,b,c,d)=>(a&b)|(c&d)],
 ["select_xor",(a,b,c,d)=>a?b:c^d],
 ["parity4",(a,b,c,d)=>a^b^c^d]
 ];
 const tests=[
 ["nand4",(a,b,c,d)=>1-(a&b&c&d)],
 ["nor4",(a,b,c,d)=>1-(a|b|c|d)],
 ["xnor4",(a,b,c,d)=>1-(a^b^c^d)],
 ["select_and",(a,b,c,d)=>a?b:c&d],
 ["select_or",(a,b,c,d)=>a?b:c|d],
 ["pair_xor_or",(a,b,c,d)=>(a^b)|(c^d)],
 ["carry_enable",(a,b,c,d)=>((a&b)|(a&c)|(b&c))&d],
 ["at_least_three",(a,b,c,d)=>+(a+b+c+d>=3)],
 ["exactly_one",(a,b,c,d)=>+(a+b+c+d===1)]
 ];
 const inputs=Array.from({length:16},(_,i)=>[i&1,(i>>1)&1,(i>>2)&1,(i>>3)&1]);
 const tables=[0xaaaa,0xcccc,0xf0f0,0xff00];
 const truth=fn=>inputs.reduce((s,x,i)=>s|(fn(...x)<<i),0);
 function evalAst(ast,values,bank,wordMask,meter,depth=0){
 if(++meter.steps>100000||depth>64)throw Error("Execution bound");
 if(ast[0]==="arg")return values[ast[1]];
 if(ast[0]==="nand")return wordMask^(evalAst(ast[1],values,bank,wordMask,meter,depth+1)&evalAst(ast[2],values,bank,wordMask,meter,depth+1));
 if(ast[0]==="macro"){
 const m=bank[ast[1]];if(!m)throw Error("Unknown macro");
 return evalAst(m.ast,ast.slice(2).map(a=>evalAst(a,values,bank,wordMask,meter,depth+1)),[],wordMask,meter,depth+1)
 }
 throw Error("Invalid expression")
 }
 function prepare(bank){
 const entries=[],seen=new Set();let steps=0;
 for(let m=0;m<bank.length;m++)for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++){
 const meter={steps:0},bits=evalAst(bank[m].ast,[tables[a],tables[b],tables[c]],[],mask,meter);steps+=meter.steps;
 if(!seen.has(bits)){seen.add(bits);entries.push({bits,ast:["macro",m,["arg",a],["arg",b],["arg",c]]})}
 }
 return {entries,steps}
 }
 function search(target,bank,prepared,budget){
 const levels=Array.from({length:33},()=>[]),seen=new Map();let probes=0;
 function add(bits,ast,cost){if(!seen.has(bits)){const n={bits,ast,cost};seen.set(bits,n);levels[cost].push(n)}}
 function check(){if(probes>=budget)return false;probes++;return true}
 function result(){
 const n=seen.get(target);if(!n)return {solved:false,probes,verification:0};
 let actual=0,verification=0;
 for(let i=0;i<16;i++){const m={steps:0};actual|=evalAst(n.ast,inputs[i],bank,1,m)<<i;verification+=m.steps}
 if(actual!==target)throw Error("Independent scalar verification failed");
 return {solved:true,probes,verification,ast:n.ast,cost:n.cost}
 }
 for(let i=0;i<4;i++){if(!check())return result();add(tables[i],["arg",i],0)}
 if(seen.has(target))return result();
 for(let cost=1;cost<=32;cost++){
 if(cost===1)for(const m of prepared.entries){if(!check())return result();add(m.bits,m.ast,1);if(seen.has(target))return result()}
 for(let l=0;l<cost;l++){
 const r=cost-1-l;if(l>r)continue;
 for(let i=0;i<levels[l].length;i++)for(let j=l===r?i:0;j<levels[r].length;j++){
 if(!check())return result();
 const a=levels[l][i],b=levels[r][j];add(mask^(a.bits&b.bits),["nand",a.ast,b.ast],cost);if(seen.has(target))return result()
 }}
 if(seen.size===65536)break
 }
 return result()
 }
 const budget=180000;
 function measure(tasks,bank,verifyWords=false){
 const prepared=prepare(bank);let probes=0,verification=0,solved=0,wordCases=0,wordSteps=0;
 const rows=tasks.map(([name,fn])=>{
 const target=truth(fn),s=search(target,bank,prepared,budget);
 probes+=s.probes;verification+=s.verification;solved+=+s.solved;
 let cases=0;
 if(s.solved&&verifyWords){
 // Check each independently constructed word against a bit-by-bit oracle.
 let r=(target+0xabc123)>>>0;
 const random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)>>>16)&255;
 for(let j=0;j<256;j++){
 const words=Array.from({length:4},random),meter={steps:0};
 const got=evalAst(s.ast,words,bank,255,meter);let expected=0;
 for(let bit=0;bit<8;bit++)expected|=fn(...words.map(w=>(w>>bit)&1))<<bit;
 if(got!==expected)throw Error("Word verification failed");
 wordSteps+=meter.steps;cases++
 }
 wordCases+=cases
 }
 return {name,target,solved:s.solved,probes:s.probes,verification:s.verification,cost:s.cost??null,wordCases:cases}
 });
 return {rows,solved,probes,verification,preparation:prepared.steps,wordCases,wordSteps,work:probes+verification+prepared.steps}
 }
 let selected=null;
 function train(){
 if(selected)return copy(selected);
 const pool=knowledge.ranked;
 const lengths=[...new Set([0,1,2,4,8,12].map(n=>Math.min(n,pool.length)))];
 const selection=lengths.map(n=>{const a=measure(dev,pool.slice(0,n));return {n,solved:a.solved,probes:a.probes,work:a.work}});
 const best=selection.slice().sort((a,b)=>b.solved-a.solved||a.work-b.work||a.n-b.n)[0];
 selected={seed,bank:pool.slice(0,best.n),poolSize:pool.length,selection,sourceOverhead:knowledge.discovery.probes+knowledge.discovery.verification+knowledge.discovery.visits+knowledge.discovery.macroVerification+knowledge.selectionWork,adaptationWork:selection.reduce((s,x)=>s+x.work,0),developmentTruth:dev.map(x=>truth(x[1])),auditTruth:tests.map(x=>truth(x[1]))};
 return copy(selected)
 }
 function audit(){
 if(!selected)throw Error("Train before audit");
 const cold=measure(tests,[],true),warm=measure(tests,selected.bank,true);
 return {cold,warm,budgetPerTask:budget,sourceOverhead:selected.sourceOverhead,adaptationWork:selected.adaptationWork,workRatio:cold.work/warm.work,fullCostRatio:cold.work/(warm.work+selected.sourceOverhead+selected.adaptationWork)}
 }
 return {train,audit}
}
