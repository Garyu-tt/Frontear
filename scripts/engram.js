import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import {createEngramScientist,restoreEngram} from '../src/researcher.js';
const path=process.argv[2]??'.engram.json',steps=Number(process.argv[3]??3);
if(!Number.isInteger(steps)||steps<0||steps>24)throw Error('Invalid steps');
const s=existsSync(path)?restoreEngram(JSON.parse(readFileSync(path,'utf8'))):createEngramScientist();
if(s.snapshot().round+steps>24)throw Error('Round limit');
for(let i=0;i<steps;i++){s.step();const tmp=path+'.'+process.pid+'.tmp';writeFileSync(tmp,JSON.stringify(s.checkpoint()),{mode:0o600,flag:'wx'});renameSync(tmp,path)}
console.log(JSON.stringify({state:s.snapshot(),audit:s.audit()},null,2));
