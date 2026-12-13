import {validateProgram,evaluateAlgorithm,evolveAlgorithms} from './evolution.js';

export function createLanguage(initial=[]){
 const copy=x=>JSON.parse(JSON.stringify(x)),library=[];
 function expand(program,limit=library.length){
 let visits=0;
 function walk(p,depth,ceiling){
 if(++visits>128||depth>12||!Array.isArray(p))throw Error("Expansion bound");
 if(p[0]==="call"){
 if(p.length!==2||!Number.isInteger(p[1])||p[1]<0||p[1]>=ceiling)throw Error("Unknown or forward macro");
 return walk(library[p[1]].body,depth+1,p[1])
 }
 if(p[0]==="seq"&&p.length===3)return ["seq",walk(p[1],depth+1,ceiling),walk(p[2],depth+1,ceiling)];
 if(p[0]==="if"&&p.length===5)return ["if",p[1],p[2],walk(p[3],depth+1,ceiling),walk(p[4],depth+1,ceiling)];
 if(["expand","inverse","index"].includes(p[0])&&p.length===2)return p.slice();
 throw Error("Invalid opcode")
 }
 const result=walk(program,0,limit);validateProgram(result);return result
 }
 function define(body){
 if(library.length>=16)throw Error("Library full");
 const expanded=expand(body),size=validateProgram(expanded);
 if(size<2)throw Error("Not a compound operation");
 const key=JSON.stringify(expanded);
 if(library.some(m=>m.key===key))return null;
 const id=library.length;library.push({id,body:copy(body),key,size});return id
 }
 function snapshot(){return copy(library.map(({id,body,size})=>({id,body,size})))}
 if(!Array.isArray(initial)||initial.length>16)throw Error("Invalid library");
 for(const m of initial){if(m.id!==library.length||define(m.body)!==m.id||library[m.id].size!==m.size)throw Error("Invalid library record")}
 return {expand,define,snapshot}
}

export function runLanguageEvolution(seed=23023,{generations=3,budget=6000}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(generations)||generations<1||generations>5||!Number.isInteger(budget)||budget<50||budget>60000)throw Error("Invalid experiment");
 const source=evolveAlgorithms(seed%2?22022:22023,{generations:3,budget}),copy=x=>JSON.parse(JSON.stringify(x));
 const inherited=new Map();
 function extract(program,pool){
 function walk(p){
 if(p[0]!=="seq"&&p[0]!=="if")return;
 const key=JSON.stringify(p),old=pool.get(key);
 if(old)old.support++;else pool.set(key,{body:copy(p),support:1,size:validateProgram(p)});
 if(p[0]==="seq"){walk(p[1]);walk(p[2])}else{walk(p[3]);walk(p[4])}
 }
 walk(program)
 }
 for(const j of source.journal)if(j.accepted)extract(j.incumbent,inherited);
 const ranked=[...inherited.values()].sort((a,b)=>(b.size-1)*b.support-(a.size-1)*a.support||JSON.stringify(a.body).localeCompare(JSON.stringify(b.body)));
 const inheritedLanguage=createLanguage();for(const m of ranked.slice(0,8))inheritedLanguage.define(m.body);
 const seedLibrary=inheritedLanguage.snapshot();
 const excluded=new Set([...source.sets.flatMap(s=>[...s.fit,...s.gate]),...source.audit]),base=[0xaaaa,0xcccc,0xf0f0,0xff00],mask=65535;
 let r=seed>>>0,generationWork=0;
 const random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296),pick=(a,rand)=>a[Math.floor(rand()*a.length)];
 function stream(n){
 const out=[];
 for(let tries=0;out.length<n&&tries<30000;tries++){
 const a=base.slice(),h=a.slice();
 while(a.length>1){const x=a.splice(Math.floor(random()*a.length),1)[0],y=a.splice(Math.floor(random()*a.length),1)[0],t=mask^(x&y);generationWork++;a.push(t);h.push(t)}
 let t=a[0],extra=Math.floor(random()*9);
 for(let j=0;j<extra;j++){t=mask^(t&pick(h,random));generationWork++;h.push(t)}
 if(!excluded.has(t)&&[0,1,2,3].every(j=>Array.from({length:16},(_,i)=>i).some(i=>((t>>i)&1)!==((t>>(i^(1<<j)))&1)))){excluded.add(t);out.push(t)}
 }
 if(out.length!==n)throw Error("Generator exhausted");return out
 }
 const sets=Array.from({length:generations},()=>({fit:stream(12),gate:stream(12)})),audit=stream(24);
 const compact=({solved,work,complexity})=>({solved,work,complexity});
 const better=(a,b)=>a.solved>b.solved||(a.solved===b.solved&&a.work<b.work*.99);
 const rank=(a,b)=>b.result.solved-a.result.solved||a.result.work-b.result.work||a.result.complexity-b.result.complexity;
 function arm(useMacros){
 const language=createLanguage(useMacros?seedLibrary:[]);let incumbent=["index",5],accepted=0,researchWork=0,attempts=0,macroProposals=0,macroAccepted=0;
 const journal=[];let rr=(seed^0xc89ad)>>>0;
 const rand=()=>((rr=(Math.imul(rr,1664525)+1013904223)>>>0)/4294967296);
 function leaf(){const entries=language.snapshot(),u=rand();if(useMacros&&entries.length&&u<.45)return ["call",pick(entries,rand).id];return [pick(["expand","inverse","index"],rand),pick([1,2,3,5,8,10],rand)]}
 function calls(p){return p[0]==="call"?1:p[0]==="seq"?calls(p[1])+calls(p[2]):p[0]==="if"?calls(p[3])+calls(p[4]):0}
 function mutate(p){
 for(let k=0;k<20;k++){
 const next=copy(p),paths=[];
 function walk(a,path=[]){paths.push(path);if(a[0]==="seq"){walk(a[1],[...path,1]);walk(a[2],[...path,2])}else if(a[0]==="if"){walk(a[3],[...path,3]);walk(a[4],[...path,4])}}
 walk(next);const path=pick(paths,rand);let node=next;for(const i of path)node=node[i];
 const replacement=pick([leaf(),["seq",copy(node),leaf()],["seq",leaf(),copy(node)],["if",pick(["density","memory","remaining"],rand),pick([2,4,6,8],rand),copy(node),leaf()]],rand);
 let out=next;if(!path.length)out=replacement;else{let at=next;for(const i of path.slice(0,-1))at=at[i];at[path.at(-1)]=replacement}
 try{language.expand(out);if(JSON.stringify(out)!==JSON.stringify(p))return out}catch{}
 }
 return ["index",2]
 }
 function measure(p,t){const v=evaluateAlgorithm(language.expand(p),t,budget);researchWork+=v.work;attempts++;return compact(v)}
 for(const {fit,gate} of sets){
 const candidates=[incumbent,...Array.from({length:5},()=>mutate(incumbent))].map(program=>({program:copy(program),result:measure(program,fit)}));
 macroProposals+=candidates.slice(1).filter(c=>calls(c.program)>0).length;
 const best=candidates.slice().sort(rank)[0],current=candidates[0],old=measure(incumbent,gate),next=measure(best.program,gate);
 const pass=better(best.result,current.result)&&better(next,old);
 let added=null;
 if(pass){
 incumbent=copy(best.program);accepted++;if(calls(incumbent))macroAccepted++;
 if(useMacros&&language.snapshot().length<16&&validateProgram(language.expand(incumbent))>1)added=language.define(incumbent)
 }
 journal.push({candidates,gate:{old,next},accepted:pass,added,incumbent:copy(incumbent)})
 }
 const expanded=language.expand(incumbent),result=evaluateAlgorithm(expanded,audit,budget);
 return {incumbent,expanded,library:language.snapshot(),accepted,macroProposals,macroAccepted,researchWork,attempts,journal,audit:compact(result)}
 }
 const plain=arm(false),macros=arm(true),fixed=compact(evaluateAlgorithm(["index",5],audit,budget));
 return {seed,budget,generations,seedLibrary,source:{accepted:source.accepted,targets:[...source.sets.flatMap(s=>[...s.fit,...s.gate]),...source.audit],researchWork:source.researchWork,auditWork:source.results.reduce((s,x)=>s+x.work,0),generationWork:source.generationWork},sets,audit,generationWork,plain,macros,fixed}
}
