import {createAccelerationLab} from '../src/acceleration.js';
for(const seed of [16016,16017])console.log(JSON.stringify(createAccelerationLab(seed).run(),null,2));
