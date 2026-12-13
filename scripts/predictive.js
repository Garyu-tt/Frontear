import {createPredictiveLab} from '../src/predictive.js';
for(const seed of [15015,15016]){const l=createPredictiveLab(seed);console.log(JSON.stringify({seed,state:l.train(),audit:l.audit()},null,2))}
