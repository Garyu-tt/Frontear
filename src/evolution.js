import {createKnowledgeGraph} from './collective.js';

export function validateProgram(program){
 let nodes=0;
 function walk(p,depth){
 if(++nodes>31||depth>5||!Array.isArray(p))throw Error("Invalid program bound");
 if(["expand","inverse","index"].includes(p[0])){
 if(p.length!==2||!Number.isInteger(p[1])||p[1]<1||p[1]>10)throw Error("Invalid allocation");return
 }
 if(p[0]==="seq"&&p.length===3){walk(p[1],depth+1);walk(p[2],depth+1);return}
 if(p[0]==="if"&&p.length===5&&["density","memory","remaining"].includes(p[1])&&Number.isInteger(p[2])&&p[2]>=1&&p[2]<=9){walk(p[3],depth+1);walk(p[4],depth+1);return}
 throw Error("Invalid program")
 }
 walk(program,0);return nodes
}

export function evaluateAlgorithm(program,targets,budget=6000){
 const complexity=validateProgram(program);
 if(!Array.isArray(targets)||!targets.length||targets.length>128||targets.some(t=>!Number.isInteger(t)||t<0||t>65535)||!Number.isInteger(budget)||budget<50||budget>60000)throw Error("Invalid experiment");
 const graph=createKnowledgeGraph(),order=[],mask=65535,rows=[];
 let i=0,j=0;
 function publish(n){if(graph.publish(n))order.push(n.truth)}
 for(let a=0;a<4;a++)publish({truth:graph.inputs[a],op:"arg",arg:a,owner:"kernel"});
 const pop=x=>{let n=0;while(x){x&=x-1;n++}return n};
 for(const target of targets){
 let used=0,vm=0,verification=0;const before=graph.checks(),hit=graph.has(target),ops={expand:0,inverse:0,index:0};
 const req=mask^target;
 function phase(kind,cap){
 const stop=Math.min(budget,used+cap);
 const tick=()=>{if(used>=stop||graph.has(target))return false;used++;ops[kind]++;return true};
 if(kind==="expand"){
 while(i<order.length&&tick()){
 const a=order[i],b=order[j],t=mask^(a&b);
 if(!graph.has(t))publish({truth:t,op:"nand",parents:[a,b],owner:"search"});
 if(++j>i){i++;j=0}
 }
 }else if(kind==="inverse"){
 const eligible=[];
 for(const a of order){if(!tick())return;if((a&req)===req)eligible.push(a)}
 for(let a=0;a<eligible.length;a++)for(let b=a;b<eligible.length;b++){
 if(!tick())return;
 if((eligible[a]&eligible[b])===req){publish({truth:target,op:"nand",parents:[eligible[a],eligible[b]],owner:"inverse"});return}
 }
 }else{
 // Exact inverse NAND via enumeration of free bits of the second operand.
 for(const a of order){
 if(!tick())return;if((a&req)!==req)continue;
 const free=mask^a;let subset=free;
 while(true){
 if(!tick())return;
 const b=req|subset;
 if(graph.has(b)){publish({truth:target,op:"nand",parents:[a,b],owner:"index"});return}
 if(!subset)break;subset=(subset-1)&free
 }
 }
 }
 }
 function execute(p){
 if(graph.has(target)||used>=budget)return;vm++;
 if(p[0]==="seq"){execute(p[1]);execute(p[2]);return}
 if(p[0]==="if"){
 const x=p[1]==="density"?pop(target)/16:p[1]==="memory"?Math.min(1,order.length/4096):(budget-used)/budget;
 execute(x>=p[2]/10?p[3]:p[4]);return
 }
 phase(p[0],Math.floor(budget*p[1]/10))
 }
 execute(program);
 // Identical fallback ensures no arbitrary code or unbounded search.
 phase("expand",budget-used);
 const solved=graph.has(target);if(solved)verification=graph.verify(target);
 const publication=graph.checks()-before;
 rows.push({target,solved,hit,used,vm,ops,publication,verification,work:used+vm+publication+verification+1})
 }
 return {solved:rows.filter(x=>x.solved).length,work:64+rows.reduce((s,x)=>s+x.work,0),complexity,rows}
}

export function evolveAlgorithms(seed=22022,{generations=3,budget=6000}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(generations)||generations<1||generations>6)throw Error("Invalid evolution");
 let r=seed>>>0,genWork=0;const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296),pick=a=>a[Math.floor(rand()*a.length)],copy=x=>JSON.parse(JSON.stringify(x));
 const seen=new Set(),base=[0xaaaa,0xcccc,0xf0f0,0xff00],mask=65535;
 function stream(n){
 const out=[];
 for(let tries=0;out.length<n&&tries<30000;tries++){
 const a=base.slice(),h=a.slice();
 while(a.length>1){const x=a.splice(Math.floor(rand()*a.length),1)[0],y=a.splice(Math.floor(rand()*a.length),1)[0],t=mask^(x&y);genWork++;a.push(t);h.push(t)}
 let t=a[0],extra=Math.floor(rand()*9);
 for(let j=0;j<extra;j++){t=mask^(t&pick(h));genWork++;h.push(t)}
 if(!seen.has(t)&&[0,1,2,3].every(j=>Array.from({length:16},(_,i)=>i).some(i=>((t>>i)&1)!==((t>>(i^(1<<j)))&1)))){seen.add(t);out.push(t)}
 }
 if(out.length!==n)throw Error("Generator exhausted");return out
 }
 const sets=Array.from({length:generations},()=>({fit:stream(12),gate:stream(12)})),audit=stream(24);
 const baseline=[["expand",10],["inverse",2],["inverse",5],["index",2],["index",5]];
 const compact=({solved,work,complexity})=>({solved,work,complexity});
 const better=(a,b)=>a.solved>b.solved||(a.solved===b.solved&&a.work<b.work*.99);
 const rank=(a,b)=>b.result.solved-a.result.solved||a.result.work-b.result.work||a.result.complexity-b.result.complexity;
 let incumbent=copy(baseline[1]),researchWork=0,accepted=0,attempts=0;const journal=[];
 function leaf(){return [pick(["expand","inverse","index"]),pick([1,2,3,5,8,10])]}
 function mutate(p){
 for(let k=0;k<16;k++){
 const next=copy(p),paths=[];
 function walk(a,path=[]){paths.push(path);if(a[0]==="seq"){walk(a[1],[...path,1]);walk(a[2],[...path,2])}else if(a[0]==="if"){walk(a[3],[...path,3]);walk(a[4],[...path,4])}}
 walk(next);
 const path=pick(paths);let node=next;for(const i of path)node=node[i];
 const replacement=pick([leaf(),["seq",copy(node),leaf()],["seq",leaf(),copy(node)],["if",pick(["density","memory","remaining"]),pick([2,4,6,8]),copy(node),leaf()]]);
 let out=next;
 if(!path.length)out=replacement;else{let at=next;for(const i of path.slice(0,-1))at=at[i];at[path.at(-1)]=replacement}
 try{validateProgram(out);if(JSON.stringify(out)!==JSON.stringify(p))return out}catch{}
 }
 return leaf()
 }
 function measure(p,t){const v=evaluateAlgorithm(p,t,budget);researchWork+=v.work;attempts++;return compact(v)}
 for(const {fit,gate} of sets){
 const candidates=[incumbent,...Array.from({length:5},()=>mutate(incumbent))].map(program=>({program:copy(program),result:measure(program,fit)}));
 const best=candidates.slice().sort(rank)[0],current=candidates[0];
 let decision=false,gateResult=null;
 if(JSON.stringify(best.program)!==JSON.stringify(incumbent)&&better(best.result,current.result)){
 const old=measure(incumbent,gate),next=measure(best.program,gate);gateResult={old,next};
 if(better(next,old)){incumbent=copy(best.program);accepted++;decision=true}
 }
 journal.push({candidates,gate:gateResult,accepted:decision,incumbent:copy(incumbent)})
 }
 const results=[...baseline.map((program,i)=>({name:"fixed"+i,program})),{name:"evolved",program:incumbent}].map(({name,program})=>({name,program:copy(program),...compact(evaluateAlgorithm(program,audit,budget))}));
 return {seed,budget,generations,sets,audit,incumbent,journal,accepted,attempts,researchWork,generationWork:genWork,results}
}
