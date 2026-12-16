// Offline source parsing, routing, actual Python arithmetic, choices, and solution substitutions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {sourceFallbackPlan,directStudyDetails} from '../api/_knowledge/v3-source-fallback.mjs';
import {pythonRequests,resolveV3Interpretation} from '../api/_knowledge/python-v3-bridge.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const cases=[
  [
    "EE",
    "A linear inductor has an inductance of 200 mH and its instantaneous current is 3 A. Find the stored magnetic energy in J.",
    0.9,
    "J"
  ],
  [
    "EE",
    "The inductance of a linear inductor is 50 mH and the current is 200 mA. Calculate energy stored in mJ.",
    1,
    "mJ"
  ],
  [
    "EE",
    "A linear inductor stores 0.45 J when its current is 3 A. Determine inductance in mH.",
    100,
    "mH"
  ],
  [
    "EE",
    "An impedance magnitude is 0.2 pu on an old base of 10 kV and 50 MVA. On the same winding side, find the new per-unit impedance magnitude on a base of 20 kV and 100 MVA.",
    0.1,
    "pu"
  ],
  [
    "EE",
    "On the same winding side, the old voltage base is 20 kV, the old power base is 100 MVA, and the impedance magnitude is 0.15 pu. Calculate the new per-unit impedance magnitude using 10000 V and 50000 kVA as the new bases.",
    0.3,
    "pu"
  ],
  [
    "MATH",
    "A hyperbola has a semitransverse axis of 3 cm and a semiconjugate axis of 4 cm. Find the center-to-focus distance in cm.",
    5,
    "cm"
  ],
  [
    "MATH",
    "The semitransverse axis of a hyperbola is 0.12 m and its semiconjugate axis is 5 cm. Determine distance from its center to one focus in mm.",
    130,
    "mm"
  ],
  [
    "MATH",
    "The probability of B is 40% and the probability of both A and B is 12%. Find the conditional probability of A given B in percent.",
    30,
    "%"
  ],
  [
    "MATH",
    "Given P(B) = 80% and P(A and B) = 20%. Calculate P(A given B) in percent.",
    25,
    "%"
  ],
  [
    "ESAS",
    "A reversible Carnot heat engine operates between a hot reservoir at 600 K and a cold reservoir at 300 K. Find thermal efficiency in percent.",
    50,
    "%"
  ],
  [
    "ESAS",
    "The cold reservoir of a reversible Carnot heat engine is at 280 K and the hot reservoir is at 700 K. Calculate thermal efficiency in percent.",
    60,
    "%"
  ],
  [
    "ESAS",
    "A rotating shaft transmits a torque of 120 N·m at 1500 rpm. Find mechanical power in kW.",
    18.84955592153876,
    "kW"
  ],
  [
    "ESAS",
    "A rotating shaft runs at 600 rpm and transmits a torque of 2 kN·m. Determine shaft power in kW.",
    125.66370614359172,
    "kW"
  ]
];
const negatives=[[0,"linear inductor","nonlinear inductor"],[0,"instantaneous current","RMS current"],[3,"same winding side","different winding side"],[5,"hyperbola","ellipse"],[7,"12%","50%"],[9,"300 K","700 K"],[9,"600 K","600 °C"],[11,"torque","force"],[11,"N·m","N"]];
const rows=cases.map(([subject,stem,expected,unit],i)=>{
 const choices=[expected*.6,expected,expected*1.4,expected*2].map((v,j)=>({letter:'ABCD'[j],text:v.toFixed(6)+' '+unit}));
 return {subject,expected,unit,choices,q:{id:'expand'+i,needsImage:false,question:stem+'\n'+choices.map(c=>c.letter+'. '+c.text).join('\n')}};
});
test('new calculation families and alternate source wording',()=>{
 const records=rows.map(row=>{
  const p=sourceFallbackPlan(row.q);assert.ok(p,row.q.question);
  assert.equal(checkPlanEvidence(p,row.q.question).status,'source-matched');
  const item={batchId:row.q.id,itemType:'FORMULA',pythonPlan:p};
  const req=pythonRequests([item],[row.q],()=>row.choices);
  assert.equal(req.length,1);
  assert.equal(resolveV3Interpretation(item,row.q,()=>row.choices,checkPlanEvidence).source,'ai');
  const fake=structuredClone(p);fake.givens[Object.keys(fake.givens)[0]].value*=2;
  assert.equal(checkPlanEvidence(fake,row.q.question).status,'source-unconfirmed');
  assert.equal(sourceFallbackPlan({...row.q,needsImage:true}),null);
  return req[0];
 });
 const script="import json,sys\nfrom api._knowledge.v3_engine import calculate,match_choices\nfrom api._knowledge.vault_v3 import lookup_for_plan\nout=[]\nfor r in json.load(sys.stdin):\n a=calculate(r['plan']);a.update(match_choices(a,r['choices']));a['vault']=lookup_for_plan(r['plan']);out.append(a)\nprint(json.dumps(out))";
 const proc=spawnSync('python',['-c',script],{input:JSON.stringify(records),encoding:'utf8',timeout:30000});
 assert.equal(proc.status,0,proc.stderr);
 const results=JSON.parse(proc.stdout);assert.equal(results.length,rows.length);
 for(const [i,r] of results.entries()){
  assert.ok(Math.abs(r.value-rows[i].expected)<=1e-7*Math.max(1,rows[i].expected),JSON.stringify(r));
  assert.equal(r.unit,rows[i].unit);assert.equal(r.status,'unique-match');assert.equal(r.letter,'B');
  assert.equal(r.vault.linkStatus,'complete');
  assert.ok(directStudyDetails(records[i],r,{status:'source-matched'}).steps.includes('Substitution'));
 }
});
test('new routes fail closed on incompatible assumptions, values and units',()=>{
 for(const [i,a,b] of negatives){const row=rows[i];const q={...row.q,question:row.q.question.replace(a,b)};assert.equal(sourceFallbackPlan(q),null,q.question);}
});
