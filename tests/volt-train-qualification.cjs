const assert=require('node:assert/strict');
require('../js/knowledge-index.js');require('../js/volt-train-bank.js');
const b=global.veTrainBank,k=global.veKnowledgeIndex;
// Separate numerical oracle. Arithmetic is expressed independently from the drill generator where practical.
const oracle={
 ohm:n=>(3+n)*(2+n)/(3+n),power:n=>Math.pow(n+2,2)*(n+4),transformer:n=>(120+12*n)*150/600,
 speed:n=>60*(52+2*n)/(2+n%3),force:n=>(n+5)*(n+2),heat:n=>(2+n)*(10+5*n)*4,
 interest:n=>{let x=1000*(n+1);for(let i=0;i<2;i++)x+=x*.1;return x;},
 pressure:n=>1000*9.81*(n+2)/1000,ap:n=>{let a=n+3;for(let i=1;i<n+5;i++)a+=n+2;return a;},
 det:n=>(n+6)*(n+4)-6,derivative:n=>3*(n+2)**3,distance:n=>Math.hypot(3*(n+1),4*(n+1)),
 series:n=>(5+n)+(10+2*n),divider:n=>(12+3*n)/(2+4)*4,rlc:n=>Math.hypot(3*(n+1),6*(n+1)-2*(n+1)),
 threephase:n=>3*(400/Math.sqrt(3))*(10+n)*.8,flux:n=>(2+n)/2,dcemf:n=>120-2*(10+n),slip:n=>(1-(1500-15*(n+1))/1500)*100,
 energy:n=>(20+n)*4,loss:n=>.5*(10+2*n)*(10+2*n),capacitor:n=>(100+100*n)/1e6*100*100/2,meter:n=>100*((101+n)-100)/100,
 lux:n=>(1000+100*n)/10,bjt:n=>(10+n)*1e-3/(.1e-3),feedback:n=>1/(1+1/(2+n)),stress:n=>(20+2*n)*1000/200,
 strain:n=>100*(10+2*n)/1000,flow:n=>(2+n)*.02*1000,cop:n=>(12+3*n)/3,carnot:n=>(250+50*n)/(500+50*n)*100,
 depreciation:n=>(10000+2000*n-2000)/4,kinetic:n=>(4+2*n)*5**2/2,moment:n=>(20+5*n)*2,density:n=>(10+2*n)/.01,moles:n=>18*(n+1)/18,
 bits:n=>Math.pow(2,4+n),logic:n=>Math.pow(2,3+n),wavelength:n=>300e6/((30+10*n)*1e6),
 gp:n=>[0,1,2,3].reduce((x,i)=>x+(2+n)*3**i,0),complex:n=>Math.hypot(3*(n+1),4*(n+1)),cosine:n=>Math.hypot(4*(n+1)-3*(n+1)*Math.cos(Math.PI/3),3*(n+1)*Math.sin(Math.PI/3)),
 line:n=>Math.abs(3*(5+n))/Math.hypot(3,4),integral:n=>(3*(n+1))*8/3,ode:n=>(4+n)/Math.E,
 combination:n=>{let total=0;for(let i=0;i<5+n;i++)for(let j=i+1;j<5+n;j++)total++;return total;},
 variance:n=>{const a=[2,4+n,6+2*n],mean=a.reduce((p,c)=>p+c,0)/3;return a.reduce((p,c)=>p+(c-mean)**2,0)/2;},
 newton:n=>.5*(2+(5+n)/2),laplace:n=>1/(2*n+3-(n+1)),discrepancy:n=>(101+n)-100,
 'pec-study':n=>(12+4*n)*125/100+8,pert:n=>((2+n)+4*(4+n)+(12+n))/6,'breaker-mva':n=>3*10/Math.sqrt(3)*(2+n),
 lens:n=>1/(1/(5+n)-1/(10+2*n)),molarity:n=>(1+n)/2,rectifier:n=>(10+n)*2/Math.PI,
 parallel:n=>1/(1/(6+3*n)+1/(12+6*n)),conductor:n=>.01*(10+5*n),thevenin:n=>(12+6*n)/3,'rc-time':n=>(2+n)*1000*80/1e6,
 rms:n=>Math.sqrt((20+5*n)**2/2),'ac-reactive':n=>100*(3+n)*Math.sqrt(1-.8**2),resonance:n=>1/(2*Math.PI*Math.sqrt((10+5*n)/1000*.0001)),
 'two-watt':n=>500+100*n-100,faraday:n=>(50+10*n)*(.02/.1),'tr-eff':n=>100/(1+.5/(2+n)),'rotor-f':n=>50*(2+n)/100,hydro:n=>.8*1000*9.81*(2+n)*10/1000,
 'ct-ratio':n=>(100+50*n)/100,'luminous-efficacy':n=>(800+100*n)/10,buck:n=>48*(10+5*n)/100,
 spring:n=>(100+50*n)*.2*.2/2,momentum:n=>4*(3+n),young:n=>(30+10*n)*1e6/.001/1e9,thermal:n=>2*12e-6*(20+5*n)*1000,
 buoyancy:n=>1000*9.81*(2+n)/1000,gas:n=>(100+10*n)*450/300,'break-even':n=>(2000+500*n)/(50-30),dilution:n=>2*(100+25*n)/500,
 clock:n=>1e6/((2+n)*1e6),opamp:n=>(-6-2*n)/2,quadratic:n=>((6+n)*(-1))**2-4*5,'avg-speed':n=>2/(1/(20+5*n)+1/(40+10*n)),
 slope:n=>((11+4*n)-3)/4,'product-derivative':n=>3*4+2*(2+n)*2,disk:n=>Math.PI*(2+n)**2*3,
 cooling:n=>20+(40+5*n-20)/Math.E,dot:n=>4*(2+n)+3*5,zscore:n=>(60+5*n-50)/5,euler:n=>1.1*(2+n)+.2,
 convection:n=>(15+2*n)*(24+2*n),conduction:n=>(4+n)*.1*(20+2*n)*15,photon:n=>(3.3+.4*n)*(6.62607015/10),'sound-level':n=>10*(n+1),'hollow-cylinder':n=>5*Math.PI*4*(3+n)
};
// The additional Vault-gap and Phase 7 methods have independent references,
 // translated from the separately verified fractional-arithmetic QA oracle.
Object.assign(oracle,{
 'vg-coulomb':n=>9e9*((n+2)/1e6)*(4/1e6)/(.3**2),
 'vg-gauss':n=>18e9*((n+2)/1e9)/.2,
 'vg-gradient':n=>-((-(n+2)*(3+.01)**2)-(-(n+2)*(3-.01)**2))/.02,
 'vg-geometry':n=>8.85*((n+2)/100)/.001,
 'vg-layer':n=>8.85*((n+2)/100)/(.001/2+.002/4),
 'vg-capseries':n=>1/(1/(2*(n+2))+1/(6*(n+2))),
 'vg-wire':n=>2e-7*(n+2)/.04*1e6,
 'vg-reluctance':n=>500*(n+2)/200000*1000,
 'vg-parallel':n=>2e-7*(n+2)*10/.05*1e6,
 'vg-torque':n=>50*.4*(n+2)*.02,
 'vg-mutual':n=>Math.sqrt(4*(n+2)*9*(n+2))/2,
 'vg-maxwell':n=>n+2+3,
 'vg-wave':n=>1000/(100*(n+2)),
 'vg-rotor':n=>(3*(n+2)**2*(n+1))/(3*(n+2)**2),
 'vg-airgap':n=>.04*(5+n)*1000,
 'vg-wye':n=>(30+6*n)/3,
 'vg-capfactor':n=>(100+10*n)/(24*10)*100,
 'vg-loadfactor':n=>(30+5*n)/100*100,
 'vg-heatrate':n=>3600/((30+n)/100),
 'vg-boiler':n=>9.81*(10+n),
 'vg-tariff':n=>50+4*20+(100+10*n)*5,
 'vg-dispatch':n=>(20+100+5*n)/3,
 'vg-demand':n=>(n+2)*500/200*.8,
 'vg-ampacity':n=>(50+5*n)*.8*.9,
 'vg-am':n=>((12+n)-4)/((12+n)+4),
 'vg-damping':n=>Math.sqrt((n+3)**2),
 'vg-pollutant':n=>4*(10+n),
 'vg-binary':n=>parseInt((19+n).toString(2),2),
 'vg-adc':n=>4096/(2**(4+n)),
 'vg-demorgan':n=>(15^(n+1))|(15^11),
 'vg-margin':n=>(100+10*n)*30-(100+10*n)*18-500,
 'qa-energy-charge':n=>(10+n)*(3+n%3)*(12+n)*(16+n)/8,
 'qa-opamp-noninverting':n=>(4+n)*(3+n%3)/20
});
assert.deepEqual(Object.keys(oracle).sort(),b.methods.map(m=>m.id).sort());
let numerical=0;
for(const m of b.methods){
 const prompts=new Set();
 for(let n=0;n<9;n++){
  const q=b.make(m,'calc',n),v=oracle[m.id](n),raw=Number(q.answer.split(' ')[0]);
  assert(Number.isFinite(v),m.id);assert(Math.abs(v-raw)<=.00005000001,m.id+' variant '+n+': '+q.answer+' versus '+v);
  assert(q.explanation.includes('Answer: '+q.answer),m.id);
  prompts.add(q.prompt);numerical++;
 }
 assert.equal(prompts.size,9,m.id+' repeating numerical prompts');
}
for(const cat of ['EE','ESAS','MATH'])for(const bank of [b.methods,b.concepts])assert.deepEqual(b.orderedTopics(cat,bank.filter(m=>m.subject===cat)),k.groups(cat));
let exact=0;for(const m of [...b.methods,...b.concepts]){const ref=b.reference(m);if(ref?.level==='entry'){assert.equal(ref.row.cat,m.subject);assert.equal(ref.row.type,m.kind==='theory'?'THEORY':'FORMULA');exact++;}}
for(const m of b.methods.slice(56,90))assert.equal(b.reference(m)?.level,'entry',m.id);
const prompts=new Set(b.concepts.flatMap(m=>[0,1].map(n=>b.make(m,'calc',n).prompt)));
assert.equal(new Set(b.concepts.map(m=>b.make(m,'calc',0).prompt)).size,b.concepts.length);
assert.equal(prompts.size,108);
for(const id of ['convection','conduction','photon','sound-level','qa-opamp-noninverting'])assert.equal(b.reference(b.methods.find(m=>m.id===id)),null,id);
assert.equal(b.reference(b.methods.find(m=>m.id==='hollow-cylinder'))?.row.title,'Volumes of Revolution: Disk, Washer and Shell');
for(const m of b.methods.filter(m=>m.id.startsWith('vg-')||m.id==='qa-energy-charge'))assert.equal(b.reference(m)?.level,'entry',m.id);
for(const m of b.concepts.slice(56)){const ref=b.reference(m);if(m.id==='safety-isolation')assert.equal(ref?.row.title,'Isolation');else if(m.id==='qa-series-motor-load')assert.equal(ref?.row.title,'Series motor load');else if(ref)assert.equal(ref.level,'related-formula',m.id);}
assert(!b.concepts.some(m=>m.id==='safety'));
assert(b.methods.find(m=>m.id==='pec-study').calc(0)[0].includes('Classroom exercise only'));
assert.equal(b.cardStatus({level:99,due:Date.now()+1e7}),'new');assert.equal(b.cardStatus({due:'bad'}),'new');
assert.equal(b.schedule({level:99,due:0},true,0).level,1);
console.log(JSON.stringify({methods:b.methods.length,concepts:b.concepts.length,uniqueTheoryPrompts:prompts.size,numericalVariants:numerical,exactLinks:exact,topicGroups:35,heldConceptExcluded:true}));
