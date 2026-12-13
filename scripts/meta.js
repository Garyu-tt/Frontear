import {createMetacognition} from '../src/metacognition.js';
const lab=createMetacognition();for(let i=0;i<48;i++)lab.step();console.log(JSON.stringify({state:lab.snapshot(),audit:lab.audit()},null,2));
