import {createInteractionLab} from '../src/interaction.js';
const lab=createInteractionLab();for(let i=0;i<8;i++)lab.step();console.log(JSON.stringify({state:lab.snapshot(),audit:lab.audit()},null,2));
