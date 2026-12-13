import {evolveAlgorithms} from '../src/evolution.js';
for(const seed of [22022,22023])console.log(JSON.stringify(evolveAlgorithms(seed),null,2));
