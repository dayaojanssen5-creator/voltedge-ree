const assert=require('node:assert/strict');
require('../js/volt-train-bank.js');
const {methods,make,match}=global.veTrainBank;
assert.equal(methods.length,12);
for(const m of methods){
  for(let n=0;n<9;n++)for(const mode of ['recall','setup','calc']){
    const q=make(m,mode,n);
    assert.equal(q.choices.length,4);assert.equal(new Set(q.choices).size,4);
    assert(q.choices.includes(q.answer));assert(q.explanation.length>5);
    assert.equal(q.subject,m.subject);
  }
  assert(match(m,{subject:m.subject,topic:m.topic}));
  assert(!match(m,{subject:'OTHER',topic:m.topic}));
  assert(!match(m,{subject:m.subject,topic:'Unsupported topic'}));
}
const checks={ohm:'6 A',power:'288 W',transformer:'42 V',speed:'1200 rpm',force:'54 N',heat:'720 kJ',interest:'6050 PHP',pressure:'58.86 kPa',ap:'55',det:'74',derivative:'648',distance:'25'};
// At variant 4, independently calculated selected expected outputs.
Object.assign(checks,{power:'288 W',speed:'1200 rpm',force:'54 N',heat:'720 kJ',ap:'55',det:'74',derivative:'648'});
for(const m of methods)assert.equal(make(m,'calc',4).answer,checks[m.id],m.id);
console.log('PASS: 324 drill shapes, unique choices, explicit topic matching, 12 independent calculation checks');
