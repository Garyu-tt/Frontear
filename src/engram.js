export function createEngram(){
 const ops=["grow","prune","fast","slow","momentum","jitter","train"],families=["linear","interaction","threshold"];
 const nodes=new Map(), events=[],copy=x=>JSON.parse(JSON.stringify(x));
 const key=g=>{
 if(!Array.isArray(g)||g.length<1||g.length>6||g.some(x=>!ops.includes(x)))throw Error("Invalid genome");
 return g.join("+")
 };
 function record({genome,family,round,parents=[],baseline,candidate,strong,incumbent}){
 const id=key(genome);
 if(!families.includes(family)||!Number.isInteger(round)||round<1||events.some(e=>e.round===round)||![baseline,candidate,strong,incumbent].every(x=>Number.isFinite(x)&&x>0)||!(candidate<baseline*.99))throw Error("Invalid evidence");
 if(!Array.isArray(parents)||parents.some(p=>!nodes.has(p)))throw Error("Unknown parent");
 const existing=nodes.get(id);
 if(!existing)nodes.set(id,{id,genome:genome.slice(),parents:[...new Set(parents)].filter(p=>p!==id),firstRound:round,reference:["momentum+fast","fast+fast"].includes(id)});
 const event={id,family,round,baseline,candidate,strong,incumbent,ratio:baseline/candidate,strongRatio:strong/candidate,promoted:candidate<incumbent*.99,novel:!existing};
 events.push(event);return copy(event)
 }
 function snapshot(){return copy({nodes:[...nodes.values()],events})}
 function get(id){return nodes.has(id)?copy(nodes.get(id)):null}
 function recommend(family){
 if(!families.includes(family))throw Error("Invalid family");
 // Only successful paired comparisons against the strong or previous incumbent
 // can replace the reference. Retain the last independently accepted promotion.
 const e=events.filter(e=>e.family===family&&e.promoted).at(-1);
 return e?nodes.get(e.id).genome.slice():["momentum","fast"]
 }
 return {record,snapshot,get,recommend,key}
}
