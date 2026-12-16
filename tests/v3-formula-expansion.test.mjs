import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {sourceFallbackPlan,directStudyDetails} from '../api/_knowledge/v3-source-fallback.mjs';
import {pythonRequests,resolveV3Interpretation} from '../api/_knowledge/python-v3-bridge.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const cases=[
 ['EE','An ideal series RLC circuit has an inductance of 100 mH and a capacitance of 10 µF. Find the resonant frequency in Hz.',1/(2*Math.PI*Math.sqrt(.1*10e-6)),'Hz'],
 ['EE','An ideal series RLC circuit has an inductance of 40 mH and a capacitance of 250 nF. Determine resonant frequency in kHz.',1/(2*Math.PI*Math.sqrt(.04*250e-9))/1000,'kHz'],
 ['MATH','An ellipse has a semimajor axis of 13 cm and a semiminor axis of 5 cm. Find the distance from its center to one focus in cm.',12,'cm'],
 ['MATH','An ellipse has a semimajor axis of 0.5 m and a semiminor axis of 30 cm. Calculate distance from its center to one focus in mm.',400,'mm'],
 ['ESAS','A static liquid has a density of 1000 kg/m³. Find the gauge pressure at a depth of 5 m below its atmospheric free surface using gravity of 9.81 m/s² in kPa.',49.05,'kPa'],
 ['ESAS','A static liquid has a density of 800 kg/m³. Determine gauge pressure at a depth of 2.5 m below its atmospheric free surface using gravity of 9.8 m/s² in Pa.',19600,'Pa']
];
const all=cases.map(([subject,stem,expected,unit],i)=>{
 const choices=[expected*.6,expected,expected*1.4,expected*2].map((v,j)=>({letter:'ABCD'[j],text:v.toFixed(6)+' '+unit}));
 return {subject,stem,expected,unit,choices,q:{id:'new'+i,needsImage:false,question:stem+'\n'+choices.map(c=>c.letter+'. '+c.text).join('\n')}};
});
test('new source-grounded formulas route to real Python and match independently calculated results',()=>{
 const records=all.map(({q,choices})=>{
  const p=sourceFallbackPlan(q);assert.ok(p,q.question);
  assert.equal(checkPlanEvidence(p,q.question).status,'source-matched');
  const item={batchId:q.id,itemType:'FORMULA',pythonPlan:p};
  const requests=pythonRequests([item],[q],()=>choices);
  assert.equal(requests.length,1);
  assert.equal(resolveV3Interpretation(item,q,()=>choices,checkPlanEvidence).source,'ai');
  return requests[0];
 });
 const script="import json,sys\nfrom api._knowledge.v3_engine import calculate,match_choices\nfrom api._knowledge.vault_v3 import lookup_for_plan\nout=[]\nfor r in json.load(sys.stdin):\n a=calculate(r['plan']);a.update(match_choices(a,r['choices']));a['vault']=lookup_for_plan(r['plan']);out.append(a)\nprint(json.dumps(out))";
 const proc=spawnSync('python',['-c',script],{input:JSON.stringify(records),encoding:'utf8',timeout:20000});
 assert.equal(proc.status,0,proc.stderr);
 const results=JSON.parse(proc.stdout);
 for(const [i,r] of results.entries()){
  assert.ok(Math.abs(r.value-all[i].expected)<1e-7*Math.max(1,all[i].expected));
  assert.equal(r.unit,all[i].unit);assert.equal(r.letter,'B');assert.equal(r.status,'unique-match');
  assert.equal(r.vault.linkStatus,'complete');
  assert.ok(directStudyDetails(records[i],r,{status:'source-matched'}).formula);
 }
});
test('reject changed source values, assumptions, dimensions and image dependency',()=>{
 for(const row of all){
  const p=sourceFallbackPlan(row.q);
  const fake=structuredClone(p);const k=Object.keys(fake.givens)[0];fake.givens[k].value*=2;
  assert.equal(checkPlanEvidence(fake,row.q.question).status,'source-unconfirmed');
  assert.equal(pythonRequests([{batchId:row.q.id,itemType:'FORMULA',pythonPlan:fake}],[row.q],()=>row.choices).length,0);
  assert.equal(sourceFallbackPlan({...row.q,needsImage:true}),null);
 }
 for(const [i,from,to] of [[0,'ideal series','lossy parallel'],[2,'13 cm','3 cm'],[4,'gauge pressure','absolute pressure'],[4,'atmospheric free surface','pressurized free surface'],[0,'100 mH','100 MH']]){
  const row=all[i];assert.equal(sourceFallbackPlan({...row.q,question:row.q.question.replace(from,to)}),null);
 }
});
