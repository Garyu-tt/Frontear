export function createCompiler(){
 const vars=["x","y","z"],mask=255,copy=v=>JSON.parse(JSON.stringify(v)),lib=new Map();
 const inputs=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,(i>>2)&1]);
 const tables=vars.map((_,j)=>inputs.reduce((m,a,i)=>m|(a[j]<<i),0));
 function validateId(id){if(typeof id!=="string"||!/^[a-z][a-z0-9_]{0,39}$/.test(id)||vars.includes(id))throw Error("Invalid function name")}
 function evaluate(ast,values,library=lib,depth=0,meter={steps:0}){
 if(++meter.steps>8192||depth>64)throw Error("Execution bound");
 if(!Array.isArray(ast))throw Error("Invalid expression");
 if(ast.length===2&&ast[0]==="arg"&&Number.isInteger(ast[1])&&ast[1]>=0&&ast[1]<3)return values[ast[1]];
 if(ast.length===3&&ast[0]==="nand")return 1-(evaluate(ast[1],values,library,depth+1,meter)&evaluate(ast[2],values,library,depth+1,meter));
 if(ast.length===5&&ast[0]==="call"&&library.has(ast[1])){
 const args=ast.slice(2).map(x=>evaluate(x,values,library,depth+1,meter));
 return evaluate(library.get(ast[1]).ast,args,library,depth+1,meter)
 }
 throw Error("Unknown instruction or invalid arity")
 }
 function truth(ast,library=lib){return inputs.reduce((m,a,i)=>m|(evaluate(ast,a,library)<<i),0)}
 function run(name,values){
 if(!lib.has(name)||!Array.isArray(values)||values.length!==3||values.some(x=>x!==0&&x!==1))throw Error("Invalid invocation");
 return evaluate(lib.get(name).ast,values)
 }
 function synthesize(target,{reuse=true,maxCost=24,maxProbes=100000}={}){
 if(!Number.isInteger(target)||target<0||target>255||!Number.isInteger(maxCost)||maxCost<0||maxCost>32||!Number.isInteger(maxProbes)||maxProbes<1||maxProbes>1000000)throw Error("Invalid synthesis request");
 const found=new Map(),levels=Array.from({length:maxCost+1},()=>[]);
 let probes=0,exhausted=false;
 function add(bits,ast,cost){if(!found.has(bits)){const n={bits,ast,cost};found.set(bits,n);levels[cost].push(n)}}
 function probe(){if(probes>=maxProbes){exhausted=true;return false}probes++;return true}
 const result=()=>{const n=found.get(target);if(!n)return {solved:false,probes,states:found.size,exhausted};
 if(truth(n.ast)!==target)throw Error("Independent verification failed");
 return {solved:true,probes,states:found.size,cost:n.cost,ast:copy(n.ast),truth:target,verifiedInputs:8}}
 for(let i=0;i<3;i++){if(!probe())return result();add(tables[i],["arg",i],0)}
 if(found.has(target))return result();
 for(let cost=1;cost<=maxCost;cost++){
 if(cost===1&&reuse){
 for(const name of lib.keys()){
 // All 27 argument substitutions, including repeats, are admissible.
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++){
 if(!probe())return result();
 const ast=["call",name,["arg",i],["arg",j],["arg",k]];add(truth(ast),ast,1);
 if(found.has(target))return result()
 }
 }
 }
 for(let left=0;left<cost;left++){
 const right=cost-1-left;if(left>right)continue;
 for(let i=0;i<levels[left].length;i++)for(let j=left===right?i:0;j<levels[right].length;j++){
 if(!probe())return result();
 const a=levels[left][i],b=levels[right][j];add(mask^(a.bits&b.bits),["nand",a.ast,b.ast],cost);
 if(found.has(target))return result()
 }
 }
 if(found.size===256)break
 }
 return result()
 }
 function dependencies(ast,out=new Set()){if(ast[0]==="call"){out.add(ast[1]);for(const a of ast.slice(2))dependencies(a,out)}else if(ast[0]==="nand"){dependencies(ast[1],out);dependencies(ast[2],out)}return [...out].sort()}
 function learn(name,target,options={}){
 validateId(name);if(lib.has(name)||lib.size>=24)throw Error("Duplicate or full library");
 const result=synthesize(target,options);if(!result.solved)return result;
 const deps=dependencies(result.ast);
 // Publish only after independent exhaustive execution on the complete domain.
 if(truth(result.ast)!==target||deps.some(id=>!lib.has(id)))throw Error("Verification failed");
 const record={name,ast:copy(result.ast),truth:target,dependencies:deps,cost:result.cost,probes:result.probes};
 lib.set(name,record);return {...result,record:copy(record)}
 }
 function snapshot(){return copy({version:1,functions:[...lib.values()]})}
 function restore(state){
 if(lib.size)throw Error("Restore requires empty compiler");
 if(!state||state.version!==1||!Array.isArray(state.functions)||state.functions.length>24)throw Error("Invalid checkpoint");
 const staged=new Map();
 for(const f of state.functions){
 validateId(f.name);
 if(staged.has(f.name)||!Number.isInteger(f.truth)||f.truth<0||f.truth>255||!Number.isInteger(f.cost)||f.cost<0||f.cost>32||!Number.isInteger(f.probes)||f.probes<1||f.probes>1000000)throw Error("Invalid record");
 if(truth(f.ast,staged)!==f.truth)throw Error("Truth mismatch");
 const deps=dependencies(f.ast);
 if(JSON.stringify(deps)!==JSON.stringify(f.dependencies))throw Error("Dependency mismatch");
 staged.set(f.name,copy(f))
 }
 for(const [name,f] of staged)lib.set(name,f);
 return snapshot()
 }
 return {synthesize,learn,run,snapshot,restore,truth}
}

export function runCurriculum(){
 const lab=createCompiler(),control=createCompiler();
 const fixtures=[["xor_xy",0x66],["xor_xyz",0x96],["xnor_xy",0x99],["majority",0xe8],["mux",0xca],["and_xyz",0x80],["nor_xy",0x11],["equiv_xyz",0x81]];
 const rows=[];
 for(const [name,target] of fixtures){
 const cold=control.synthesize(target),warm=lab.learn(name,target);
 rows.push({name,target,coldProbes:cold.probes,warmProbes:warm.probes,coldCost:cold.cost??null,warmCost:warm.cost??null,solved:warm.solved&&cold.solved,dependencies:warm.record?.dependencies??[],verifiedInputs:warm.verifiedInputs??0})
 }
 return {rows,library:lab.snapshot(),coldProbes:rows.reduce((s,x)=>s+x.coldProbes,0),warmProbes:rows.reduce((s,x)=>s+x.warmProbes,0)}
}
