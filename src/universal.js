export function createUniversalKernel({mode="shared",budget=5000}={}){
 if(!["shared","isolated","enumerate","directed"].includes(mode)||!Number.isInteger(budget)||budget<50||budget>60000)throw Error("Invalid configuration");
 const copy=x=>JSON.parse(JSON.stringify(x)),domains=new Map(),journal=[];
 const fresh=()=>({w:[[0,0,0,0],[0,0,0,0]],n:[0,0]});
 const shared=fresh();let work=0;
 function register(spec){
 if(domains.size>=8||!spec||typeof spec.id!=="string"||!/^[a-z][a-z0-9_]{0,31}$/.test(spec.id)||domains.has(spec.id)||!Number.isInteger(spec.q)||spec.q<2||spec.q>5||!Array.isArray(spec.ops)||!spec.ops.length||spec.ops.length>4)throw Error("Invalid domain");
 const q=spec.q,N=q*q;
 if(spec.ops.some(o=>!o||typeof o.name!=="string"||!/^[a-z][a-z0-9_]{0,31}$/.test(o.name)||!Array.isArray(o.table)||o.table.length!==N||o.table.some(v=>!Number.isInteger(v)||v<0||v>=q))||new Set(spec.ops.map(o=>o.name)).size!==spec.ops.length)throw Error("Invalid operation tables");
 const d={spec:copy(spec),nodes:[],map:new Map(),cursor:[0,0,0],policy:fresh(),setup:0};
 for(let a=0;a<2;a++){const values=Array.from({length:N},(_,i)=>a===0?i%q:Math.floor(i/q));const key=values.join("");d.map.set(key,d.nodes.length);d.nodes.push({values,arg:a});d.setup+=N}
 domains.set(spec.id,d);work+=d.setup;return spec.id
 }
 function verify(d,id){
 let checks=0;const q=d.spec.q,N=q*q;
 for(let cell=0;cell<N;cell++){
 // Evaluate proof independently, using topological node identifiers.
 const memo=new Map();
 function ev(i){
 if(memo.has(i))return memo.get(i);
 const n=d.nodes[i];checks++;
 const v=n.arg!==undefined?(n.arg===0?cell%q:Math.floor(cell/q)):d.spec.ops[n.op].table[ev(n.a)*q+ev(n.b)];
 memo.set(i,v);return v
 }
 if(ev(id)!==d.nodes[id].values[cell])throw Error("Proof mismatch")
 }
 return checks
 }
 function probe(d,op,a,b){
 const q=d.spec.q,table=d.spec.ops[op].table;
 return d.nodes[a].values.map((v,i)=>table[v*q+d.nodes[b].values[i]])
 }
 function publish(d,v,op,a,b){
 const key=v.join("");if(d.map.has(key))return 0;
 // Independently check the stored semantic vector against the proof.
 const q=d.spec.q,table=d.spec.ops[op].table;
 for(let c=0;c<q*q;c++)if(v[c]!==table[d.nodes[a].values[c]*q+d.nodes[b].values[c]])throw Error("Invalid derivation");
 d.map.set(key,d.nodes.length);d.nodes.push({values:v,op,a,b});return q*q
 }
 function solve({domain,target,owner="worker"}){
 const d=domains.get(domain);
 if(!d||!Array.isArray(target)||target.length!==d.spec.q**2||target.some(v=>!Number.isInteger(v)||v<0||v>=d.spec.q)||typeof owner!=="string"||!owner||owner.length>40||journal.length>=256)throw Error("Invalid task");
 const q=d.spec.q,N=q*q,key=target.join(""),hit=d.map.has(key),policy=mode==="shared"?shared:d.policy;
 const x=[1,q/5,new Set(target).size/q,Math.log1p(d.nodes.length)/12];
 const pred=k=>policy.w[k].reduce((s,v,i)=>s+v*x[i],0);
 let arm=mode==="directed"?1:0;
 if(!hit&&["shared","isolated"].includes(mode)){
 const untried=policy.n.indexOf(0);
 arm=untried>=0?untried:(pred(0)-.6/Math.sqrt(policy.n[0])<=pred(1)-.6/Math.sqrt(policy.n[1])?0:1)
 }
 let probes=0,scan=0,pub=0,semantic=0,directedHit=false;
 // Domain-neutral inverse search: build per-operation inverse compatibility
 // tables for the requested output, then filter known left operands.
 if(!hit&&arm===1){
 const cap=Math.floor(budget*.3);
 outer:for(let op=0;op<d.spec.ops.length;op++){
 const table=d.spec.ops[op].table,allowed=Array.from({length:q},(_,t)=>Array.from({length:q},(_,a)=>Array.from({length:q},(_,b)=>table[a*q+b]===t).some(Boolean)));
 semantic+=q*q*q;
 for(let a=0;a<d.nodes.length;a++){
 if(probes+scan>=cap)break outer;
 scan++;let ok=true;for(let c=0;c<N;c++){semantic++;if(!allowed[target[c]][d.nodes[a].values[c]]){ok=false;break}}
 if(!ok)continue;
 for(let b=0;b<d.nodes.length;b++){
 if(probes+scan>=cap)break outer;
 probes++;const v=probe(d,op,a,b);semantic+=N;
 if(v.join("")===key){pub+=publish(d,v,op,a,b);directedHit=true;break outer}
 }
 }
 }
 }
 // Enumerate ordered pairs, including both directions for noncommutative operations.
 while(!d.map.has(key)&&probes+scan<budget&&d.cursor[0]<d.nodes.length){
 const [i,j,o]=d.cursor,a=i,b=j<=i?j:i;
 const left=j<=i?a:j-i-1,right=j<=i?b:i;
 const v=probe(d,o,left,right);semantic+=N;probes++;pub+=publish(d,v,o,left,right);
 d.cursor[2]++;
 if(d.cursor[2]===d.spec.ops.length){d.cursor[2]=0;d.cursor[1]++;if(d.cursor[1]===2*i+1){d.cursor[1]=0;d.cursor[0]++}}
 }
 const solved=d.map.has(key),verification=solved?verify(d,d.map.get(key)):0;
 const cost=probes+scan+semantic+pub+verification+1;
 let model=0;
 if(!hit&&["shared","isolated"].includes(mode)){
 const error=Math.log1p(cost)+(solved?0:4)-pred(arm);
 for(let i=0;i<4;i++)policy.w[arm][i]+=.2*error*x[i];
 policy.n[arm]++;model=24
 }
 work+=cost+model;
 const row={domain,target:target.slice(),owner,arm,hit,solved,directedHit,probes,scan,semantic,publication:pub,verification,model,work:cost+model,states:d.nodes.length};
 journal.push(row);return copy(row)
 }
 function snapshot(){return copy({version:1,config:{mode,budget},domains:[...domains.values()].map(d=>d.spec),shared,journal,work,states:[...domains].map(([id,d])=>({id,nodes:d.nodes.length,cursor:d.cursor,policy:d.policy}))})}
 return {register,solve,snapshot}
}

export function restoreUniversal(state){
 if(!state||state.version!==1||!Array.isArray(state.domains)||!Array.isArray(state.journal)||state.domains.length>8||state.journal.length>256)throw Error("Invalid checkpoint");
 // Replay registrations in recorded order; registration is independent of requests.
 const k=createUniversalKernel(state.config);
 for(const d of state.domains)k.register(d);
 for(const row of state.journal)k.solve(row);
 if(JSON.stringify(k.snapshot())!==JSON.stringify(state))throw Error("Checkpoint mismatch");
 return k
}

export function runUniversalBenchmark(seed=19019){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error("Invalid seed");
 const spec=(id,q,ops)=>({id,q,ops:ops.map(([name,fn])=>({name,table:Array.from({length:q*q},(_,i)=>fn(Math.floor(i/q),i%q))}))});
 const specs=[spec("boolean",2,[["nand",(a,b)=>1-(a&b)]]),spec("mod3",3,[["add",(a,b)=>(a+b)%3],["mul",(a,b)=>(a*b)%3],["sub",(a,b)=>(a-b+3)%3]]),spec("mod5",5,[["add",(a,b)=>(a+b)%5],["mul",(a,b)=>(a*b)%5],["sub",(a,b)=>(a-b+5)%5]]),spec("lattice",3,[["min",Math.min],["max",Math.max],["imp",(a,b)=>Math.min(2,2-a+b)]])];
 let r=seed>>>0,generationWork=0;
 const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296),pick=a=>a[Math.floor(rand()*a.length)];
 const stream=[];
 for(const d of specs){
 const q=d.q,N=q*q,base=[Array.from({length:N},(_,i)=>i%q),Array.from({length:N},(_,i)=>Math.floor(i/q))],seen=new Set(base.map(x=>x.join("")));
 const count=d.id==="boolean"?10:18;
 for(let tries=0;stream.filter(t=>t.domain===d.id).length<count&&tries<10000;tries++){
 let history=base.slice(),v=base[0];
 for(let step=0,n=2+Math.floor(rand()*5);step<n;step++){const a=pick(history),b=pick(history),op=pick(d.ops);v=a.map((x,i)=>op.table[x*q+b[i]]);generationWork+=N;history.push(v)}
 const key=v.join("");if(!seen.has(key)){seen.add(key);stream.push({domain:d.id,target:v,owner:"w"+(stream.length%3)})}
 }
 if(stream.filter(t=>t.domain===d.id).length!==count)throw Error("Generator exhausted")
 }
 const arms={};
 for(const mode of ["shared","isolated","enumerate","directed"]){
 const k=createUniversalKernel({mode});for(const d of specs)k.register(d);
 const rows=stream.map(t=>k.solve(t)),state=k.snapshot();
 const byDomain=Object.fromEntries(specs.map(d=>{const a=rows.filter(x=>x.domain===d.id);return [d.id,{solved:a.filter(x=>x.solved).length,tasks:a.length,work:a.reduce((s,x)=>s+x.work,0)}]}));
 arms[mode]={solved:rows.filter(x=>x.solved).length,tasks:rows.length,work:state.work+generationWork,byDomain,rows}
 }
 return {seed,generationWork,domains:specs.map(x=>x.id),arms}
}
