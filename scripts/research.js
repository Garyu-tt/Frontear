import {createScientist} from '../src/scientist.js';
const s=createScientist();for(let i=0;i<6;i++)s.step();console.log(JSON.stringify({state:s.snapshot(),audit:s.audit()},null,2));
