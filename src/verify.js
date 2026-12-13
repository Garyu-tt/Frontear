export function verifyLayout(items,layout,cols){
 if(![1,2].includes(cols))throw Error("Unsupported width");
 const valid=new Set(items.map(n=>n.id));if(valid.size!==items.length)throw Error("Duplicate source IDs");
 const seen=new Set(),out=[];let fixes=0;
 for(const p of layout){if(!valid.has(p.id)||seen.has(p.id)){fixes++;continue}seen.add(p.id);let span=p.span;if(!Number.isInteger(span)||span<1||span>cols){span=1;fixes++}out.push({id:p.id,span,score:Number.isFinite(p.score)?p.score:0,detail:!!p.detail})}
 for(const n of items)if(!seen.has(n.id)){out.push({id:n.id,span:1,score:0,detail:false});fixes++}
 return {out,fixes}
}
