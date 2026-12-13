import {createAbstractionLab} from '../src/abstraction.js';
for(const seed of [12012,12123]){const lab=createAbstractionLab(seed);console.log(JSON.stringify({seed,state:lab.train(),audit:lab.audit()},null,2))}
