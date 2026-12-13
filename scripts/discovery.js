import {runDiscoveryBenchmark} from '../src/discovery.js';
for(const seed of [20020,20021])console.log(JSON.stringify(runDiscoveryBenchmark(seed),null,2));
