import {runLanguageEvolution} from '../src/language.js';
for(const seed of [23023,23024])console.log(JSON.stringify(runLanguageEvolution(seed),null,2));
