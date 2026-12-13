import {runUniversalBenchmark} from '../src/universal.js';
for(const seed of [19019,19020])console.log(JSON.stringify(runUniversalBenchmark(seed),null,2));
