export function createKnowledgeGraph(){
 const inputs=[0xaaaa,0xcccc,0xf0f0,0xff00],nodes=new Map(),copy=x=>JSON.parse(JSON.stringify(x));
 let checks=0;
 const valid=x=>Number.isInteger(x)&&x>=0&&x<=65535;
 function publish(node){
 if(!node||!valid(node.truth)||typeof node.owner!=="string"||!node.owner||node.owner.length>40)throw Error("Invalid node");
 let expected=0;
 if(node.op==="arg"){
 if(!Number.isInteger(node.arg)||node.arg<0||node.arg>3)throw Error("Invalid argument");
 for(let i=0;i<16;i++)expected|=((i>>node.arg)&1)<<i;
 }else if(node.op==="nand"){
 if(!Array.isArray(node.parents)||node.parents.length!==2||node.parents.some(p=>!nodes.has(p)))throw Error("Missing dependency");
 for(let i=0;i<16;i++)expected|=(1-(((node.parents[0]>>i)&1)&((node.parents[1]>>i)&1)))<<i;
 }else throw Error("Invalid operation");
 checks+=16;
 if(expected!==node.truth)throw Error("Incorrect truth");
 if(nodes.has(node.truth))return false;
 const clean=node.op==="arg"?{truth:node.truth,op:"arg",arg:node.arg,owner:node.owner}:{truth:node.truth,op:"nand",parents:node.parents.slice(),owner:node.owner};
 nodes.set(clean.truth,clean);return true
 }
 function verify(target){
 if(!nodes.has(target))throw Error("Missing result");
 // Independent scalar evaluation of the dependency DAG for every input.
 let steps=0,actual=0;
 for(let i=0;i<16;i++){
 const memo=new Map();
 function evalNode(t){if(memo.has(t))return memo.get(t);const n=nodes.get(t);steps++;
 const v=n.op==="arg"?((i>>n.arg)&1):1-(evalNode(n.parents[0])&evalNode(n.parents[1]));
 memo.set(t,v);return v}
 actual|=evalNode(target)<<i
 }
 if(actual!==target)throw Error("Verification failed");return steps
 }
 function snapshot(){return {version:1,nodes:copy([...nodes.values()])}}
 function restore(state){
 if(nodes.size||!state||state.version!==1||!Array.isArray(state.nodes)||state.nodes.length>65536)throw Error("Invalid restore");
 const staged=createKnowledgeGraph();
 for(const n of state.nodes)if(!staged.publish(n))throw Error("Duplicate node");
 for(const n of staged.snapshot().nodes)publish(n);
 return snapshot()
 }
 return {publish,verify,snapshot,restore,has:t=>nodes.has(t),owner:t=>nodes.get(t)?.owner,truths:()=>[...nodes.keys()],size:()=>nodes.size,checks:()=>checks,inputs:inputs.slice()}
}

export function createCollectiveLab(seed=17017,{workers=3,tasks=36,budget=30000}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(workers)||workers<2||workers>8||!Number.isInteger(tasks)||tasks<1||tasks>96||!Number.isInteger(budget)||budget<100||budget>60000)throw Error("Invalid limits");
 const copy=x=>JSON.parse(JSON.stringify(x)),mask=65535,inputs=[0xaaaa,0xcccc,0xf0f0,0xff00];
 let r=seed>>>0,generationWork=0;
 const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296),full=t=>[0,1,2,3].every(j=>Array.from({length:16},(_,i)=>i).some(i=>((t>>i)&1)!==((t>>(i^(1<<j)))&1)));
 const goals=new Set();let attempts=0;
 while(goals.size<tasks&&attempts++<30000){
 let a=inputs.slice(),h=a.slice();
 while(a.length>1){const x=a.splice(Math.floor(rand()*a.length),1)[0],y=a.splice(Math.floor(rand()*a.length),1)[0],t=mask^(x&y);generationWork++;a.push(t);h.push(t)}
 let t=a[0],extra=Math.floor(rand()*9);
 for(let i=0;i<extra;i++){t=mask^(t&h[Math.floor(rand()*h.length)]);h.push(t);generationWork++}
 if(full(t))goals.add(t)
 }
 if(goals.size!==tasks)throw Error("Generation exhausted");
 function frontier(){
 const graph=createKnowledgeGraph(),seen=new Set(),levels=Array.from({length:33},()=>[]);
 let ended=false;
 function add(t,c,owner,parents=null,arg=null){
 if(seen.has(t))return;
 if(!graph.has(t))graph.publish(parents?{truth:t,op:"nand",parents,owner}:{truth:t,op:"arg",arg,owner});
 seen.add(t);levels[c].push(t)
 }
 function* enumerate(){
 for(let i=0;i<4;i++)yield {t:inputs[i],c:0,arg:i};
 for(let c=1;c<=32;c++){
 for(let l=0;l<c;l++){const q=c-1-l;if(l>q)continue;
 for(let i=0;i<levels[l].length;i++)for(let j=l===q?i:0;j<levels[q].length;j++){
 const a=levels[l][i],b=levels[q][j];yield {t:mask^(a&b),c,parents:[a,b]}
 }}
 if(seen.size===65536)return
 }}
 const it=enumerate();
 function solve(t,owner,directed=false){
 let probes=0,lookup=0,verification=0,checks=graph.checks(),hit=graph.has(t),directedHit=false;
 if(!hit&&directed){
 // NAND inverse constraint: both operands must contain every bit of ~target.
 // Use only already verified intermediate results, not generator witnesses.
 const required=mask^t,eligible=[];
 for(const v of graph.truths()){
 if(probes+lookup>=Math.floor(budget/5))break;
 lookup++;if((v&required)===required)eligible.push(v)
 }
 outer:for(let i=0;i<eligible.length;i++)for(let j=i;j<eligible.length;j++){
 if(probes+lookup>=Math.floor(budget/5))break outer;
 probes++;
 if((eligible[i]&eligible[j])===required){graph.publish({truth:t,op:"nand",parents:[eligible[i],eligible[j]],owner});directedHit=true;break outer}
 }
 }
 while(!graph.has(t)&&probes+lookup<budget&&!ended){
 const n=it.next();if(n.done){ended=true;break}
 probes++;const v=n.value;add(v.t,v.c,owner,v.parents,v.arg)
 }
 if(graph.has(t))verification=graph.verify(t);
 const publication=graph.checks()-checks,author=graph.owner(t)??null;
 return {target:t,worker:owner,author,solved:graph.has(t),hit,directedHit,crossWorker:hit&&author!==owner,probes,lookup,publication,verification,work:probes+lookup+publication+verification+1}
 }
 return {solve,graph}
 }
 let result;
 function run(){
 if(result)return copy(result);
 const stream=[...goals],alone=Array.from({length:workers},frontier),serial=frontier(),shared=frontier(),directed=frontier();
 const arms={independent:[],serial:[],shared:[],directed:[]};
 stream.forEach((t,i)=>{const w="w"+(i%workers);
 arms.independent.push(alone[i%workers].solve(t,w));arms.serial.push(serial.solve(t,"single"));arms.shared.push(shared.solve(t,w));arms.directed.push(directed.solve(t,w,true))
 });
 const summaries={};
 for(const [name,rows] of Object.entries(arms)){
 const sum=k=>rows.reduce((s,x)=>s+(typeof x[k]==="boolean"?+x[k]:x[k]),0);
 summaries[name]={rows,solved:sum("solved"),hits:sum("hit"),crossWorker:sum("crossWorker"),directedHits:sum("directedHit"),probes:sum("probes"),lookup:sum("lookup"),publication:sum("publication"),verification:sum("verification"),work:sum("work")+generationWork};
 }
 result={seed,workers,tasks,budget,targets:stream,generationWork,arms:summaries,graphStates:{independent:alone.map(a=>a.graph.size()),serial:serial.graph.size(),shared:shared.graph.size(),directed:directed.graph.size()},authors:Object.fromEntries(Array.from({length:workers},(_,i)=>["w"+i,shared.graph.snapshot().nodes.filter(n=>n.owner==="w"+i).length]))};
 return copy(result)
 }
 return {run}
}
