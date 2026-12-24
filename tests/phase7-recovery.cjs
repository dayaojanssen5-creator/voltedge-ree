const assert=require('node:assert/strict');
require('../js/knowledge-index.js');require('../js/volt-train-bank.js');
const bank=veTrainBank,all=[...bank.methods,...bank.concepts];
const pairs=[['Capacitors','solving'],['Control Systems','solving'],['Control Systems','theory'],['DC Machines','solving'],['DC Machines','theory'],['Distribution Systems','solving'],['Distribution Systems','theory'],['Electric Circuits 1','solving'],['Electric Circuits 1','theory'],['Electric Circuits 2','solving'],['Electric Circuits 2','theory'],['Electrical Machines 1','solving'],['Electrical Machines 1','theory'],['Electrical Machines 2','theory'],['Electrical Measurements','solving'],['Electronics','solving'],['Induction Machines','solving'],['Instrumentation','solving'],['Instrumentation','theory'],['Insulation','theory'],['Magnetic Circuits','theory'],['Operational Amplifiers','solving'],['Power System Protection','solving'],['Power System Protection','theory'],['Power systems','solving'],['Power systems','theory'],['Semiconductor Devices','solving'],['Semiconductor Devices','theory'],['Synchronous Machines','solving'],['Transmission Lines','solving']];
for(const [topic,kind] of pairs){const p={subject:'EE',kind,topic,source:'quiz'};assert(all.some(m=>bank.match(m,p)),kind+' '+topic);assert(!all.some(m=>bank.match(m,{...p,subject:'MATH'})&&m.subject==='EE'));assert(!all.some(m=>bank.match(m,p)&&(m.kind||'solving')!==kind));}
const m=id=>all.find(x=>x.id===id);
assert.deepEqual(all.filter(x=>bank.match(x,{subject:'EE',topic:'Operational Amplifiers',kind:'solving',source:'quiz'})).map(x=>x.id),['qa-opamp-noninverting']);
const fmt=x=>String(Math.round(x*10000)/10000);
for(let n=0;n<9;n++){
 const energy=((10+n)*(3+n%3)*(12+n)*(16+n))/8;
 assert.equal(bank.make(m('qa-energy-charge'),'calc',n).answer,fmt(energy)+' PHP');
 const op=(4+n)*(3+n%3)/20;
 assert.equal(bank.make(m('qa-opamp-noninverting'),'calc',n).answer,fmt(op)+' V');
}
for(const id of ['qa-series-motor-load','qa-max-demand','qa-reluctance-concept','qa-zero-sequence','qa-pq-bus']){
 const x=m(id);assert(x);assert.notEqual(bank.make(x,'calc',0).prompt,bank.make(x,'calc',1).prompt);
 for(let n=0;n<9;n++){const q=bank.make(x,'calc',n);assert.equal(new Set(q.choices).size,4);assert(q.choices.includes(q.answer));}
}
assert.equal(bank.reference(m('qa-opamp-noninverting')),null);
assert.equal(bank.reference(m('qa-pq-bus')),null);
assert.equal(bank.reference(m('qa-series-motor-load')).level,'entry');
assert.equal(bank.reference(m('qa-reluctance-concept')).level,'related-formula');
console.log('PASS: 30/30 sampled topic/kind pairs; 18 independently calculated variants; 5 theory drills with distinct alternate prompts; no invented Vault references.');
