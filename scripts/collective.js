import {createCollectiveLab} from '../src/collective.js';
for(const seed of [17017,17018])console.log(JSON.stringify(createCollectiveLab(seed).run(),null,2));
