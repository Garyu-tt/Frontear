import {createCurriculum} from './curriculum.js';

export function createAccelerationLab(seed=16016,{blocks=4,blockSize=12,budget=30000}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(blocks)||blocks<1||blocks>8||!Number.isInteger(blockSize)||blockSize<1||blockSize>16||!Number.isInteger(budget)||budget<100||budget>60000)throw Error("Invalid limits");
 const inputs=[0xaaaa,0xcccc,0xf0f0,0xff00],mask=65535,copy=x=>JSON.parse(JSON.stringify(x));
 const upstream=createCurriculum(),s=upstream.train(),bank=s.adaptive.bank;
 // All upstream arms and their shared source are charged, including the audit
 // used to exclude old targets. These are heterogeneous approximate counters.
 const upstreamAudit=upstream.audit();
 const acquisition=s.sourceOverhead+s.adaptive.work+s.uniform.work+s.adaptive.modelUpdates+s.adaptive.generationWork+s.uniform.generationWork+
 upstreamAudit.generationWork+upstreamAudit.cold.work+upstreamAudit.adaptive.work+upstreamAudit.uniform.work;
 const excluded=new Set([...s.adaptive.journal,...s.uniform.journal].map(x=>x.truth).concat(upstreamAudit.tasks,bank.map(x=>x.truth)));
 const full=t=>[0,1,2,3].every(j=>Array.from({length:16},(_,i)=>i).some(i=>((t>>i)&1)!==((t>>(i^(1<<j)))&1)));
 let r=seed>>>0,generationWork=0;
 const random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
 const targets=new Set();let attempts=0;
 while(targets.size<blocks*blockSize&&attempts++<30000){
 let a=inputs.slice(),h=a.slice();
 while(a.length>1){const x=a.splice(Math.floor(random()*a.length),1)[0],y=a.splice(Math.floor(random()*a.length),1)[0],t=mask^(x&y);generationWork++;a.push(t);h.push(t)}
 let t=a[0],extra=Math.floor(random()*9);
 for(let i=0;i<extra;i++){t=mask^(t&h[Math.floor(random()*h.length)]);h.push(t);generationWork++}
 if(full(t)&&!excluded.has(t))targets.add(t)
 }
 if(targets.size!==blocks*blockSize)throw Error("Insufficient novel targets");
 function scalar(ast,values,m,depth=0){
 if(++m.steps>250000||depth>96)throw Error("Interpreter bound");
 if(ast[0]==="arg")return values[ast[1]];
 if(ast[0]==="nand")return 1-(scalar(ast[1],values,m,depth+1)&scalar(ast[2],values,m,depth+1));
 if(ast[0]==="call"&&bank[ast[1]])return scalar(bank[ast[1]].ast,ast.slice(2).map(a=>scalar(a,values,m,depth+1)),m,depth+1);
 throw Error("Invalid AST")
 }
 function verify(ast,target){
 let got=0,steps=0;for(let i=0;i<16;i++){const m={steps:0};got|=scalar(ast,[i&1,(i>>1)&1,(i>>2)&1,(i>>3)&1],m)<<i;steps+=m.steps}
 if(got!==target)throw Error("Independent verification failed");return steps
 }
 function prepare(){
 const perms=[];function p(a,b){if(!b.length){perms.push(a);return}for(const i of b)p([...a,i],b.filter(x=>x!==i))}p([],[0,1,2,3]);
 const entries=[],seen=new Set();let work=0;
 for(let id=0;id<bank.length;id++){const f=bank[id];work+=verify(f.ast,f.truth);
 for(const p of perms){let t=0;for(let i=0;i<16;i++){let j=0;for(let k=0;k<4;k++){j|=((i>>p[k])&1)<<k;work++}t|=((f.truth>>j)&1)<<i}
 if(!seen.has(t)){seen.add(t);entries.push({bits:t,ast:["call",id,...p.map(x=>["arg",x])]})}
 }}
 return {entries,work}
 }
 const prepared=prepare();
 // Persistent semantic frontier; never use the task generator's witness.
 // Every generator yield corresponds to exactly one enumerated candidate.
 function frontier(macros=[]){
 const seen=new Map(),levels=Array.from({length:33},()=>[]);
 let total=0,ended=false;
 function add(bits,ast,cost){if(!seen.has(bits)){const v={bits,ast,cost};seen.set(bits,v);levels[cost].push(v)}}
 function* enumerate(){
 for(let i=0;i<4;i++){add(inputs[i],["arg",i],0);yield 1}
 for(let c=1;c<=32;c++){
 if(c===1)for(const m of macros){add(m.bits,m.ast,1);yield 1}
 for(let l=0;l<c;l++){const q=c-1-l;if(l>q)continue;
 for(let i=0;i<levels[l].length;i++)for(let j=l===q?i:0;j<levels[q].length;j++){
 const a=levels[l][i],b=levels[q][j];add(mask^(a.bits&b.bits),["nand",a.ast,b.ast],c);yield 1
 }}
 if(seen.size===65536)return
 }}
 const it=enumerate();
 function advance(n){let probes=0;while(probes<n&&!ended){const v=it.next();if(v.done){ended=true;break}probes++;total++}return probes}
 function solve(t,n){
 const hit=seen.has(t);let probes=0;
 while(!seen.has(t)&&probes<n&&!ended){const v=it.next();if(v.done){ended=true;break}probes++;total++}
 const got=seen.get(t),verification=got?verify(got.ast,t):0;
 return {target:t,solved:!!got,hit,probes,verification,work:probes+verification+1,states:seen.size,totalProbes:total}
 }
 return {advance,solve}
 }
 let result=null;
 function run(){
 if(result)return copy(result);
 const stream=[...targets],persistent=frontier(),warm=frontier(prepared.entries),eager=frontier();
 const eagerSetup=eager.advance(budget);
 const arms={cold:{setup:0,acquisition:0,rows:[]},persistent:{setup:0,acquisition:0,rows:[]},eager:{setup:eagerSetup,acquisition:0,rows:[]},learnedLibrary:{setup:prepared.work,acquisition,rows:[]}};
 for(const t of stream){
 arms.cold.rows.push(frontier().solve(t,budget));
 arms.persistent.rows.push(persistent.solve(t,budget));
 // A strong nonlearning baseline with a one-time prepaid warmup.
 // It has the same total probe ceiling as other arms: deduct warmup
 // from its first request allowance.
 arms.eager.rows.push(eager.solve(t,arms.eager.rows.length===0?budget-eagerSetup:budget));
 arms.learnedLibrary.rows.push(warm.solve(t,budget))
 }
 for(const a of Object.values(arms)){
 let cost=a.setup+a.acquisition+generationWork,solved=0;
 a.blocks=[];
 for(let i=0;i<blocks;i++){
 const b=a.rows.slice(i*blockSize,(i+1)*blockSize),work=b.reduce((s,x)=>s+x.work,0),done=b.filter(x=>x.solved).length;
 cost+=work;solved+=done;
 a.blocks.push({block:i+1,solved:done,work,probes:b.reduce((s,x)=>s+x.probes,0),hits:b.filter(x=>x.hit).length,cumulativeCost:cost,cumulativeSolved:solved,efficiency:solved/cost})
 }
 a.solved=solved;a.requestWork=a.rows.reduce((s,x)=>s+x.work,0);a.fullWork=cost;
 a.probes=a.rows.reduce((s,x)=>s+x.probes,0);a.hits=a.rows.filter(x=>x.hit).length;
 a.costPerSolution=solved?cost/solved:null;
 }
 result={seed,budget,blocks,blockSize,targets:stream,generationWork,librarySize:bank.length,indexWork:prepared.work,acquisition,arms};
 return copy(result)
 }
 return {run}
}
