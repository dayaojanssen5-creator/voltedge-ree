const assert=require('node:assert/strict');
require('../js/knowledge-index.js');
require('../js/volt-train-bank.js');
const {methods,concepts,make,match,cardStatus,schedule,shuffle,orderedTopics}=global.veTrainBank;
assert.equal(methods.length,128);assert.equal(concepts.length,88);
assert.equal(new Set([...methods,...concepts].map(m=>m.id)).size,216);
for(const m of [...methods,...concepts]){
  for(let n=0;n<9;n++)for(const mode of (m.kind==='theory'?['calc']:['recall','setup','calc'])){
    const q=make(m,mode,n);
    assert.equal(q.choices.length,4);assert.equal(new Set(q.choices).size,4,m.id);
    assert(q.choices.includes(q.answer));assert(q.explanation.length>5);
    assert.equal(q.subject,m.subject);
  }
  assert(match(m,{subject:m.subject,topic:m.topic,kind:m.kind||'solving'}));
  assert(!match(m,{subject:m.subject,topic:m.topic,kind:m.kind==='theory'?'solving':'theory'}));
  assert(!match(m,{subject:'OTHER',topic:m.topic}));
  assert(!match(m,{subject:m.subject,topic:'Unsupported topic'}));
}
const checks={ohm:'6 A',power:'288 W',transformer:'42 V',speed:'1200 rpm',force:'54 N',heat:'720 kJ',interest:'6050 PHP',pressure:'58.86 kPa',ap:'55',det:'74',derivative:'648',distance:'25',
series:'27 Ω',divider:'16 V',rlc:'25 Ω',threephase:'7759.5876 W',flux:'3 Wb',dcemf:'92 V',slip:'5 %',energy:'96 kWh',loss:'162 W',capacitor:'2.5 J',meter:'5 %',lux:'140 lx',bjt:'140',feedback:'0.8571',stress:'140 MPa',strain:'1.8 %',flow:'120 L/s',cop:'8',carnot:'64.2857 %',depreciation:'4000 PHP',kinetic:'150 J',moment:'80 N·m',density:'1800 kg/m³',moles:'5 mol',bits:'256',logic:'128',wavelength:'4.2857 m',gp:'240',complex:'25',cosine:'18.0278',line:'5.4',integral:'40',ode:'2.943',combination:'36',variance:'36',newton:'3.25',laplace:'0.1667',discrepancy:'5 %','pec-study':'43 A',pert:'9 days','breaker-mva':'103.923 MVA',lens:'18 cm',molarity:'2.5 mol/L',rectifier:'8.9127 V'};
for(const [id,expected] of Object.entries(checks)){const m=methods.find(x=>x.id===id);assert(m,id);assert.equal(make(m,'calc',4).answer,expected,id);}
const now=100000,day=86400000;
assert.equal(cardStatus(undefined,now),'new');
let c=schedule(undefined,true,now);assert.equal(c.due,now+day);assert.equal(cardStatus(c,now),'scheduled');
assert.deepEqual(schedule(c,true,now+1),c);
assert.equal(cardStatus(c,now+day),'due');
c=schedule(c,true,c.due);assert.equal(c.level,2);assert.equal(c.due,now+4*day);
c=schedule(c,false,now);assert.equal(c.level,0);assert.equal(c.due,now+600000);
assert.equal(schedule(c,true,c.due).level,1);
assert.deepEqual(shuffle([1,2,3],()=>0).sort(),[1,2,3]);
assert.equal(orderedTopics('EE',methods.filter(x=>x.subject==='EE'))[0],'Electric Circuits 1');
console.log('PASS: 4,248 drill shapes, 56 legacy independent calculation checks, kind-safe topic matching, scheduling and shuffle');
