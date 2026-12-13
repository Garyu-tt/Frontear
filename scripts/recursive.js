import {createRecursiveLab} from '../src/recursive.js';
const lab=createRecursiveLab();for(let i=0;i<4;i++)lab.step();console.log(JSON.stringify({state:lab.snapshot(),audit:lab.audit()},null,2));
