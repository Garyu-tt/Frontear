export function createAbstractionLab(seed=12012){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error("Invalid seed");
 const input=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,(i>>2)&1]),tables=[170,204,240];
 let rng=seed>>>0;
 const rand=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const domain=Array.from({length:256},(_,i)=>i);
 for(let i=255;i>0;i--){const j=Math.floor(rand()*(i+1));[domain[i],domain[j]]=[domain[j],domain[i]]}
 const split={train:domain.slice(0,24),development:domain.slice(24,36),audit:domain.slice(36,60)};
 let learned=null;
 function evalScalar(ast,values,bank,meter,depth=0){
 if(++meter.steps>65536||depth>64)throw Error("Interpreter bound");
 if(ast[0]==="arg")return values[ast[1]];
 if(ast[0]==="nand")return 1-(evalScalar(ast[1],values,bank,meter,depth+1)&evalScalar(ast[2],values,bank,meter,depth+1));
 if(ast[0]==="macro"){
 const fn=bank[ast[1]];
 if(!fn)throw Error("Unknown macro");
 return evalScalar(fn.ast,ast.slice(2).map(a=>evalScalar(a,values,bank,meter,depth+1)),[],meter,depth+1)
 }
 throw Error("Unknown instruction")
 }
 function verify(ast,target,bank=[]){
 const meter={steps:0};let actual=0;
 for(let i=0;i<8;i++)actual|=evalScalar(ast,input[i],bank,meter)<<i;
 if(actual!==target)throw Error("Independent exhaustive verification failed");
 return meter.steps
 }
 function bits(ast){if(ast[0]==="arg")return tables[ast[1]];return 255^(bits(ast[1])&bits(ast[2]))}
 function size(ast){return ast[0]==="arg"?0:1+size(ast[1])+size(ast[2])}
 function prepare(bank){
 const seen=new Set(),entries=[];let steps=0;
 for(let m=0;m<bank.length;m++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++){
 let mask=0;const meter={steps:0};
 for(let t=0;t<8;t++)mask|=evalScalar(bank[m].ast,[input[t][i],input[t][j],input[t][k]],[],meter)<<t;
 steps+=meter.steps;
 if(!seen.has(mask)){seen.add(mask);entries.push({bits:mask,ast:["macro",m,["arg",i],["arg",j],["arg",k]]})}
 }
 return {entries,steps}
 }
 function search(target,bank,prepared,maxProbes=100000){
 if(!Number.isInteger(target)||target<0||target>255||!Number.isInteger(maxProbes)||maxProbes<1||maxProbes>100000)throw Error("Invalid target or budget");
 const levels=Array.from({length:33},()=>[]),seen=new Map();let probes=0,verification=0;
 function add(mask,ast,cost){if(!seen.has(mask)){const n={bits:mask,ast,cost};seen.set(mask,n);levels[cost].push(n)}}
 function probe(){if(probes===maxProbes)return false;probes++;return true}
 function finish(){const n=seen.get(target);if(!n)return {solved:false,probes,verification};verification=verify(n.ast,target,bank);return {solved:true,probes,verification,cost:n.cost,ast:n.ast}}
 for(let i=0;i<3;i++){if(!probe())return finish();add(tables[i],["arg",i],0)}
 if(seen.has(target))return finish();
 for(let cost=1;cost<=32;cost++){
 if(cost===1)for(const m of prepared.entries){if(!probe())return finish();add(m.bits,m.ast,1);if(seen.has(target))return finish()}
 for(let l=0;l<cost;l++){const r=cost-1-l;if(l>r)continue;
 for(let i=0;i<levels[l].length;i++)for(let j=l===r?i:0;j<levels[r].length;j++){
 if(!probe())return finish();const a=levels[l][i],b=levels[r][j];add(255^(a.bits&b.bits),["nand",a.ast,b.ast],cost);if(seen.has(target))return finish()
 }}
 if(seen.size===256)break
 }
 return finish()
 }
 function measure(targets,bank){
 const prepared=prepare(bank);let probes=0,verification=0,solved=0;
 const rows=targets.map(target=>{const v=search(target,bank,prepared);probes+=v.probes;verification+=v.verification;solved+=+v.solved;return {target,solved:v.solved,probes:v.probes,verification:v.verification,cost:v.cost??null}});
 return {rows,solved,probes,verification,preparation:prepared.steps,work:probes+verification+prepared.steps}
 }
 function train(){
 if(learned)return copy(learned);
 const cold=prepare([]),pool=new Map();let discoveryProbes=0,discoveryVerify=0,miningVisits=0;
 for(const target of split.train){
 const p=search(target,[],cold);if(!p.solved)throw Error("Training synthesis failed");
 discoveryProbes+=p.probes;discoveryVerify+=p.verification;
 function visit(ast,root=false){
 miningVisits++;
 if(ast[0]!=="nand")return;
 const n=size(ast),t=bits(ast);
 if(!root&&n>=2&&n<=16&&!tables.includes(t)){
 const old=pool.get(t);
 if(!old)pool.set(t,{truth:t,ast:copy(ast),size:n,occurrences:1,support:new Set([target])});
 else{old.occurrences++;old.support.add(target);if(n<old.size){old.ast=copy(ast);old.size=n}}
 }
 visit(ast[1]);visit(ast[2])
 }
 visit(p.ast,true)
 }
 const ranked=[...pool.values()].filter(x=>x.support.size>=2).map(x=>({truth:x.truth,ast:x.ast,size:x.size,occurrences:x.occurrences,support:x.support.size,score:(x.size-1)*x.support.size})).sort((a,b)=>b.score-a.score||a.truth-b.truth);
 let macroVerify=0;
 for(const x of ranked)macroVerify+=verify(x.ast,x.truth);
 const sizes=[...new Set([0,1,2,4,8,12].map(x=>Math.min(x,ranked.length)))];
 const selection=sizes.map(n=>{const m=measure(split.development,ranked.slice(0,n));return {n,solved:m.solved,probes:m.probes,verification:m.verification,preparation:m.preparation,work:m.work}});
 const best=selection.slice().sort((a,b)=>b.solved-a.solved||a.work-b.work||a.n-b.n)[0];
 learned={split:copy(split),ranked,selected:ranked.slice(0,best.n),selection,discovery:{probes:discoveryProbes,verification:discoveryVerify,visits:miningVisits,macroVerification:macroVerify},selectionWork:selection.reduce((s,x)=>s+x.work,0)};
 return copy(learned)
 }
 function audit(){
 if(!learned)throw Error("Train before audit");
 const cold=measure(split.audit,[]),warm=measure(split.audit,learned.selected),all=measure(split.audit,learned.ranked.slice(0,12));
 const overhead=learned.discovery.probes+learned.discovery.verification+learned.discovery.visits+learned.discovery.macroVerification+learned.selectionWork;
 return {cold,warm,all,overhead,probeRatio:cold.probes/warm.probes,workRatio:cold.work/warm.work,fullCostRatio:cold.work/(warm.work+overhead)}
 }
 function solve(target,maxProbes=100000){
 if(!learned)throw Error("Train before synthesis");
 const bank=learned.selected,p=prepare(bank),r=search(target,bank,p,maxProbes);
 return copy({...r,preparation:p.steps})
 }
 return {train,audit,solve}
}
