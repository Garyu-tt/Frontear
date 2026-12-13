export function createFrontier(seed=42,{family="linear"}={}){
 let r=seed>>>0;
 const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const sig=v=>1/(1+Math.exp(-clamp(v,-30,30)));
 const clone=x=>JSON.parse(JSON.stringify(x));
 const pick=a=>a[Math.floor(rand()*a.length)];
 const ops=["grow","prune","fast","slow","momentum","jitter","train"];
 if(!["linear","interaction","threshold"].includes(family))throw Error("Unknown family");
 function init(){const row=n=>Array.from({length:n},()=>rand()-.5);return {w:[row(7),row(7)],v:[row(3),row(3),row(3)],lr:.2,mu:0}}
 function size(m){return 10*m.w.length+3}
 function forward(m,x){const h=m.w.map(w=>sig(w[6]+x.reduce((s,v,j)=>s+v*w[j],0)));return {h,y:m.v.map(w=>sig(w[h.length]+h.reduce((s,v,j)=>s+v*w[j],0)))}}
 function data(n){return Array.from({length:n},()=>{const x=Array.from({length:6},rand);let y;
 if(family==="interaction")y=[sig(-3+5*x[0]*x[1]+2*x[2]),sig(-3+5*x[3]*x[1]+x[5]),sig(-2+4*x[0]*x[4]+x[5])];
 else if(family==="threshold")y=[sig(12*(x[0]+x[1]-1)),sig(10*(x[3]-.5)),sig(9*(x[4]+x[5]-1))];
 else y=[sig(-2+3*x[0]+2*x[1]+x[2]),sig(-2+3*x[3]+x[1]),sig(-2+2*x[0]+2*x[4]+x[5])];
 return {x,y}})}
 function loss(m,d){return d.reduce((s,a)=>s+forward(m,a.x).y.reduce((t,y,i)=>t+(y-a.y[i])**2,0),0)/(3*d.length)}
 const fit=data(128),selection=data(64),audit=data(96);
 function train(m,d,budget){let n=Math.floor(budget/size(m)),wv=m.w.map(w=>w.map(()=>0)),vv=m.v.map(w=>w.map(()=>0));
 const step=(w,v,j,g)=>{v[j]=m.mu*v[j]+m.lr*g;w[j]+=v[j]};
 for(let k=0;k<n;k++){const a=d[k%d.length],{h,y}=forward(m,a.x),dy=y.map((v,i)=>(a.y[i]-v)*v*(1-v)),dh=h.map((v,j)=>v*(1-v)*dy.reduce((s,z,i)=>s+z*m.v[i][j],0));
 m.v.forEach((w,i)=>{h.forEach((v,j)=>step(w,vv[i],j,dy[i]*v));step(w,vv[i],h.length,dy[i])});
 m.w.forEach((w,i)=>{a.x.forEach((v,j)=>step(w,wv[i],j,dh[i]*v));step(w,wv[i],6,dh[i])})}
 return n*size(m)}
 function apply(m,g){for(const op of g){const h=m.w.length;
 if(op==="grow"&&h<8){m.w.push(Array.from({length:7},()=>rand()-.5));m.v.forEach(v=>v.splice(h,0,0))}
 if(op==="prune"&&h>2){let j=0;for(let k=1;k<h;k++)if(m.v.reduce((s,v)=>s+Math.abs(v[k]),0)<m.v.reduce((s,v)=>s+Math.abs(v[j]),0))j=k;m.w.splice(j,1);m.v.forEach(v=>v.splice(j,1))}
 if(op==="fast")m.lr=clamp(m.lr*1.5,.02,1);
 if(op==="slow")m.lr=clamp(m.lr/1.5,.02,1);
 if(op==="momentum")m.mu=m.mu?0:.65;
 if(op==="jitter")for(const w of [...m.w,...m.v])for(let j=0;j<w.length;j++)w[j]+=(rand()-.5)*.08;
 }}
 let model=init(),genome=["train"],attempt=0,accepted=0,work=train(model,fit,25000),memory=[],history=[];
 const quality=(m,d)=>loss(m,d)+size(m)*.000001;
 function proposal(){let g=genome.slice();const mode=Math.floor(rand()*3),i=Math.floor(rand()*g.length);
 if(mode===0&&g.length<6)g.splice(i,0,pick(ops));else if(mode===1&&g.length>1)g.splice(i,1);else g[i]=pick(ops);return g}
 function snapshot(){return {attempt,accepted,genome:genome.slice(),params:size(model),hidden:model.w.length,work,mse:loss(model,audit),lr:model.lr,optimizer:model.mu?"Momentum":"SGD",memory:clone(memory),history:history.slice()}}
 history.push(loss(model,audit));
 function evolve({genomes=null,budget=25000}={}){
 if(!Number.isInteger(budget)||budget<100||budget>2000000)throw Error("Invalid budget");
 if(genomes!==null&&(!Array.isArray(genomes)||!genomes.length||genomes.length>6||genomes.some(g=>!Array.isArray(g)||!g.length||g.length>6||g.some(op=>!ops.includes(op)))))throw Error("Invalid genome");
 attempt++;const gate=data(64),old=model;
 let best=null;
 const candidates=genomes===null?[["train"],genome.slice(),...Array.from({length:4},proposal)]:genomes.map(g=>g.slice());
 for(const g of candidates){const m=clone(old);apply(m,g);work+=train(m,fit,budget);const score=quality(m,selection);if(Number.isFinite(score)&&(!best||score<best.score))best={g,m,score}}
 const pass=best&&best.score<quality(old,selection)-1e-8&&quality(best.m,gate)<quality(old,gate)-1e-8;
 if(pass){model=best.m;genome=best.g;accepted++;memory.push({attempt,genome:genome.slice(),selectionGain:quality(old,selection)-best.score});if(memory.length>64)memory.shift()}
 history.push(loss(model,audit));return {...snapshot(),pass:!!pass}}
 function layout(items,goal,cols){return items.map(n=>{const y=forward(model,[n.tag===goal||goal==="all"?1:0,clamp(n.priority??.5,0,1),clamp((n.uses??0)/5,0,1),+(cols===2),+(typeof n.value==="number"),+(typeof n.value==="boolean")]).y;return {id:n.id,score:y[0],span:cols===2&&y[1]>.65?2:1,detail:y[2]>.6}}).sort((a,b)=>b.score-a.score)}
 return {evolve,snapshot,layout}
}
