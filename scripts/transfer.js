import {createTransferLab} from '../src/transfer.js';
const l=createTransferLab();console.log(JSON.stringify({state:l.train(),audit:l.audit()},null,2));
