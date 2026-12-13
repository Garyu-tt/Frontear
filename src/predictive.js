import {createCurriculum} from './curriculum.js';

export function createPredictiveLab(seed=15015,{budget=30000}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(budget)||budget<100||budget>180000)throw Error("Invalid limits");
 const upstream=createCurriculum(),state=upstream.train(),bank=state.adaptive.bank,tables=[0xaaaa,0xcccc,0xf0f0,0xff00],mask=65535;
 const copy=x=>JSON.parse(JSON.stringify(x)),rng=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const pop=x=>{let n=0;while(x){x&=x-1;n++}return n};
 const permutations=[];
 function perm(a,r){if(!r.length){permutations.push(a);return}for(const i of r)perm([...a,i],r.filter(x=>x!==i))}
 perm([],[0,1,2,3]);
 function scalar(ast,values,m,depth=0){
 if(++m.steps>250000||depth>96)throw Error("Interpreter limit");
 if(ast[0]==="arg")return values[ast[1]];
 if(ast[0]==="nand")return 1-(scalar(ast[1],values,m,depth+1)&scalar(ast[2],values,m,depth+1));
 if(ast[0]==="call"){if(!bank[ast[1]])throw Error("Unknown macro");return scalar(bank[ast[1]].ast,ast.slice(2).map(a=>scalar(a,values,m,depth+1)),m,depth+1)}
 throw Error("Unknown instruction")
 }
 function verify(ast,target){let bits=0,steps=0;for(let i=0;i<16;i++){const m={steps:0};bits|=scalar(ast,[i&1,(i>>1)&1,(i>>2)&1,(i>>3)&1],m)<<i;steps+=m.steps}if(bits!==target)throw Error("Verification failure");return steps}
 let indexWork=0;
 const index=bank.map((f,id)=>{
 indexWork+=verify(f.ast,f.truth);
 const unique=new Map();
 for(const p of permutations){let t=0;for(let i=0;i<16;i++){let j=0;for(let k=0;k<4;k++){j|=((i>>p[k])&1)<<k;indexWork++}t|=((f.truth>>j)&1)<<i}
 if(!unique.has(t))unique.set(t,{bits:t,ast:["call",id,...p.map(i=>["arg",i])]})}
 return [...unique.values()]
 });
 function rank(target){
 let work=0;
 const a=index.map((entries,id)=>{let dist=16,compat=16;
 for(const e of entries){dist=Math.min(dist,pop(e.bits^target));compat=Math.min(compat,pop((mask^target)&(mask^e.bits)));work+=2}
 return {id,dist,compat}});
 a.sort((x,y)=>x.dist-y.dist||x.compat-y.compat||x.id-y.id);
 return {a,work,x:[1,pop(target)/16,a[0].dist/16,Math.min(...a.map(e=>e.compat))/16]}
 }
 function solve(target,ids){
 const levels=Array.from({length:33},()=>[]),seen=new Map();
 let probes=0,verification=0,retrieval=0;
 function add(bits,ast,cost){if(!seen.has(bits)){const n={bits,ast,cost};seen.set(bits,n);levels[cost].push(n)}}
 function probe(){if(probes>=budget)return false;probes++;return true}
 function result(){const n=seen.get(target);if(n)verification=verify(n.ast,target);return {solved:!!n,probes,verification,retrieval,work:probes+verification+retrieval}}
 for(let i=0;i<4;i++){if(!probe())return result();add(tables[i],["arg",i],0)}
 if(seen.has(target))return result();
 for(let cost=1;cost<=32;cost++){
 if(cost===1)for(const id of ids)for(const e of index[id]){retrieval++;if(!probe())return result();add(e.bits,e.ast,1);if(seen.has(target))return result()}
 for(let l=0;l<cost;l++){const r=cost-1-l;if(l>r)continue;for(let i=0;i<levels[l].length;i++)for(let j=l===r?i:0;j<levels[r].length;j++){
 if(!probe())return result();const a=levels[l][i],b=levels[r][j];add(mask^(a.bits&b.bits),["nand",a.ast,b.ast],cost);if(seen.has(target))return result()
 }}
 if(seen.size===65536)break
 }
 return result()
 }
 const excluded=new Set([...bank.map(x=>x.truth),...state.adaptive.journal.map(x=>x.truth),...state.uniform.journal.map(x=>x.truth),...upstream.audit().tasks]);
 const full=t=>[0,1,2,3].every(j=>Array.from({length:16},(_,i)=>i).some(i=>((t>>i)&1)!==((t>>(i^(1<<j)))&1)));
 function generate(){
 const r=rng(seed),out=new Set();let attempts=0,ops=0;
 while(out.size<64&&attempts++<20000){
 let a=tables.slice(),history=a.slice();
 while(a.length>1){const x=a.splice(Math.floor(r()*a.length),1)[0],y=a.splice(Math.floor(r()*a.length),1)[0],t=mask^(x&y);ops++;a.push(t);history.push(t)}
 let t=a[0],extra=Math.floor(r()*8);
 for(let i=0;i<extra;i++){t=mask^(t&history[Math.floor(r()*history.length)]);ops++;history.push(t)}
 if(full(t)&&!excluded.has(t))out.add(t)
 }
 if(out.size!==64)throw Error("Generation exhausted");
 return {targets:[...out],ops}
 }
 const generated=generate(),fit=generated.targets.slice(0,32),dev=generated.targets.slice(32,40),test=generated.targets.slice(40);
 const modes=[0,1,3,bank.length],natural=bank.map((_,i)=>i);
 const weights=modes.map(()=>[0,0,0,0]);
 let learned=null;
 function idsFor(k,ranking){return ranking.a.slice(0,modes[k]).map(e=>e.id)}
 function predict(k,x){return weights[k].reduce((s,v,i)=>s+v*x[i],0)}
 function label(r){return Math.log1p(r.work)+(r.solved?0:4)}
 function train(){
 if(learned)return copy(learned);
 let trainingWork=0,updates=0;
 const examples=[];
 for(const target of fit){const q=rank(target);trainingWork+=q.work;const outcomes=modes.map((_,k)=>solve(target,idsFor(k,q)));trainingWork+=outcomes.reduce((s,x)=>s+x.work,0);examples.push({x:q.x,y:outcomes.map(label)})}
 for(let e=0;e<40;e++)for(const row of examples)for(let k=0;k<modes.length;k++){const error=row.y[k]-predict(k,row.x);for(let j=0;j<4;j++){weights[k][j]+=.04*error*row.x[j];updates++}}
 let developmentWork=0;
 const checks=dev.map(target=>{const q=rank(target);developmentWork+=q.work;const r=modes.map((_,k)=>solve(target,idsFor(k,q)));developmentWork+=r.reduce((s,x)=>s+x.work,0);return {q,r}});
 const choose=q=>modes.map((_,k)=>predict(k,q.x)).reduce((best,v,i,a)=>v<a[best]?i:best,0);
 const candidates=[-1,0,1,2,3].map(k=>{let solved=0,work=0;for(const {q,r} of checks){const v=r[k<0?choose(q):k];solved+=+v.solved;work+=v.work+q.work+(k<0?16:0)}return {policy:k,solved,work}});
 const selected=candidates.slice().sort((a,b)=>b.solved-a.solved||a.work-b.work)[0].policy;
 learned={weights:copy(weights),selected,candidates,trainingWork,developmentWork,updates,indexWork,generationWork:generated.ops,librarySize:bank.length,fit:fit.slice(),development:dev.slice()};
 return copy(learned)
 }
 function audit(){
 if(!learned)throw Error("Train first");
 const names=["all","cold","nearest3","random3","learned","selected"],r=rng(seed^0x1abcde);
 const summary=Object.fromEntries(names.map(n=>[n,{solved:0,work:0,probes:0,verification:0,rows:[]}]));
 for(const t of test){const q=rank(t),k=modes.map((_,i)=>predict(i,q.x)).reduce((best,v,i,a)=>v<a[best]?i:best,0);
 const random=natural.slice();for(let i=random.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[random[i],random[j]]=[random[j],random[i]]}
 const c={all:[natural,0],cold:[[],0],nearest3:[idsFor(2,q),q.work],random3:[random.slice(0,3),random.length-1],learned:[idsFor(k,q),q.work+16],selected:[idsFor(learned.selected<0?k:learned.selected,q),q.work+(learned.selected<0?16:0)]};
 for(const name of names){const [ids,cost]=c[name],v=solve(t,ids),s=summary[name];s.solved+=+v.solved;s.work+=v.work+cost;s.probes+=v.probes;s.verification+=v.verification;s.rows.push({target:t,ids:ids.slice(),...v,work:v.work+cost})}
 }
 return {targets:test.slice(),summary,indexWork,trainingWork:learned.trainingWork,developmentWork:learned.developmentWork,updates:learned.updates,upstreamResearchWork:state.sourceOverhead+state.adaptive.work+state.adaptive.generationWork+state.adaptive.modelUpdates}
 }
 return {train,audit}
}
