import {runDistributed,generateTargets} from '../src/distributed.js';
for(const seed of [21021,21022]){const targets=generateTargets(seed);for(const workers of [1,3]){const {graph,rounds,...r}=await runDistributed(targets,{workers,inline:workers===1});console.log(JSON.stringify({seed,workers,...r,rounds:rounds.length},null,2))}}
