import {Worker,isMainThread,parentPort,workerData,threadId} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {createKnowledgeGraph} from './collective.js';

const total=n=>n*(n+1)/2;
function pair(k){const i=Math.floor((Math.sqrt(8*k+1)-1)/2);return [i,k-total(i)]}
export function computeShard({values,start,end}){
 if(!Array.isArray(values)||values.length>65536||values.some(v=>!Number.isInteger(v)||v<0||v>65535)||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>total(values.length)||end-start>60000)throw Error('Invalid shard');
 const known=new Set(values),found=new Map();
 for(let k=start;k<end;k++){const [i,j]=pair(k),truth=65535^(values[i]&values[j]);if(!known.has(truth)&&!found.has(truth))found.set(truth,{k,truth})}
 return {start,end,probes:end-start,nodes:[...found.values()],threadId}
}
if(!isMainThread&&workerData?.frontear==='R21')parentPort.on('message',job=>{try{parentPort.postMessage(computeShard(job))}catch(e){parentPort.postMessage({error:String(e.message)})}});

export function validateShard(job,result){
 if(!result||result.start!==job.start||result.end!==job.end||result.probes!==job.end-job.start||!Array.isArray(result.nodes)||result.nodes.length>result.probes)throw Error('Invalid shard response');
 const seen=new Set(job.values);let last=job.start-1;
 return result.nodes.map(n=>{if(!n||!Number.isInteger(n.k)||n.k<=last||n.k>=job.end||seen.has(n.truth))throw Error('Invalid proposal');last=n.k;const [i,j]=pair(n.k),parents=[job.values[i],job.values[j]];if(n.truth!==(65535^(parents[0]&parents[1])))throw Error('Invalid proof');seen.add(n.truth);return {truth:n.truth,parents}})
}
function dispatch(worker,job,timeout){return new Promise((resolve,reject)=>{
 const cleanup=()=>{clearTimeout(timer);worker.off('message',message);worker.off('error',error);worker.off('exit',exit)};
 const error=e=>{cleanup();reject(e)},exit=code=>error(Error('Worker exited: '+code));
 const message=r=>{cleanup();if(r?.error)reject(Error(r.error));else resolve(r)};
 const timer=setTimeout(()=>error(Error('Worker deadline exceeded')),timeout);
 worker.once('message',message);worker.once('error',error);worker.once('exit',exit);
 try{worker.postMessage(job)}catch(e){error(e)}
})}
export async function runDistributed(targets,{workers=3,budget=120000,batch=2048,timeout=10000,inline=false}={}){
 if(!Array.isArray(targets)||!targets.length||targets.length>128||new Set(targets).size!==targets.length||targets.some(t=>!Number.isInteger(t)||t<0||t>65535)||!Number.isInteger(workers)||workers<1||workers>8||!Number.isInteger(budget)||budget<1||budget>2000000||!Number.isInteger(batch)||batch<1||batch>60000||!Number.isInteger(timeout)||timeout<1||timeout>60000||typeof inline!=='boolean')throw Error('Invalid limits');
 const graph=createKnowledgeGraph(),pool=[],threads=new Set(),pending=new Set(targets),rounds=[];
 let cursor=0,probes=0,duplicates=0,transferredValues=0,proposalCount=0,verification=0;
 const started=performance.now();
 for(let a=0;a<4;a++)graph.publish({truth:graph.inputs[a],op:'arg',arg:a,owner:'kernel'});
 for(const t of pending)if(graph.has(t))pending.delete(t);
 try{
 if(!inline)for(let i=0;i<workers;i++){const w=new Worker(new URL(import.meta.url),{workerData:{frontear:'R21'},execArgv:[],resourceLimits:{maxOldGenerationSizeMb:64}});w.on('error',()=>{});pool.push(w)}
 while(pending.size&&probes<budget){
 const values=graph.truths(),end=Math.min(total(values.length),cursor+batch,budget-probes+cursor);if(end===cursor)break;
 const width=Math.ceil((end-cursor)/workers),jobs=[];
 for(let s=cursor;s<end;s+=width)jobs.push({values,start:s,end:Math.min(end,s+width)});
 transferredValues+=inline?0:values.length*jobs.length;
 const replies=await Promise.all(jobs.map((job,i)=>inline?computeShard(job):dispatch(pool[i],job,timeout)));
 // Validate the entire round before publishing any of its discoveries.
 const proposals=replies.map((v,i)=>validateShard(jobs[i],v));
 for(let i=0;i<replies.length;i++){threads.add(replies[i].threadId);for(const node of proposals[i]){proposalCount++;if(!graph.publish({...node,op:'nand',owner:'w'+i}))duplicates++}}
 probes+=end-cursor;cursor=end;
 for(const t of pending)if(graph.has(t))pending.delete(t);
 rounds.push({cursor,states:graph.size(),solved:targets.length-pending.size});
 }
 const solved=targets.filter(t=>graph.has(t));for(const t of solved)verification+=graph.verify(t);
 return {solved,unsolved:[...pending],probes,cursor,states:graph.size(),publication:graph.checks(),verification,proposalCount,duplicates,transferredValues,threadIds:[...threads],rounds,graph:graph.snapshot(),elapsedMs:performance.now()-started};
 }finally{await Promise.all(pool.map(w=>w.terminate()))}
}
export function generateTargets(seed=21021,count=32){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(count)||count<1||count>128)throw Error('Invalid generator');
 let r=seed>>>0;const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296),out=new Set(),base=[0xaaaa,0xcccc,0xf0f0,0xff00];
 const full=t=>[0,1,2,3].every(j=>Array.from({length:16},(_,i)=>i).some(i=>((t>>i)&1)!==((t>>(i^(1<<j)))&1)));
 for(let attempt=0;out.size<count&&attempt<30000;attempt++){const a=base.slice(),history=a.slice();while(a.length>1){const x=a.splice(Math.floor(rand()*a.length),1)[0],y=a.splice(Math.floor(rand()*a.length),1)[0],t=65535^(x&y);a.push(t);history.push(t)}let t=a[0],n=Math.floor(rand()*9);for(let j=0;j<n;j++){t=65535^(t&history[Math.floor(rand()*history.length)]);history.push(t)}if(full(t))out.add(t)}
 if(out.size!==count)throw Error('Generator exhausted');return [...out]
}
