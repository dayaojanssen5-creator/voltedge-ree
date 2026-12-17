import fs from 'node:fs';
const raw=fs.readFileSync(new URL('../data/quiz-stage-bank.js',import.meta.url),'utf8');
const bank=new Function(raw+';return globalThis.VE_QUIZ_STAGE_BANK;')();
const rows=Object.values(bank).flat();
const holds=rows.filter(q=>q.releaseEligibility!=='approved');
if(holds.length){console.error('Quiz public-release BLOCKED: '+holds.length+' records not approved.');process.exitCode=1;}
else console.log('Quiz source/editorial approval gate passed.');
