import {createCurriculum} from '../src/curriculum.js';
const l=createCurriculum();console.log(JSON.stringify({state:l.train(),audit:l.audit()},null,2));
