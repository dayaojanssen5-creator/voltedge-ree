import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {registeredMethodHints,pythonRequests} from '../api/_knowledge/python-v3-bridge.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
import {sourceFallbackPlan} from '../api/_knowledge/v3-source-fallback.mjs';
import {loadSets} from './v3-stage2-fixtures.mjs';
const {rows,key}=loadSets().D;
const gold=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-D-gold.json',import.meta.url),'utf8'));
const choices=q=>[...q.matchAll(/^([A-D])\. (.+)$/gm)].map(m=>({letter:m[1],text:m[2]}));
test('fresh diagnostic questions are eligible for interpretation and gold plans reach Python without direct fallback',()=>{
 assert.equal(rows.length,15);
 for(const row of rows){const q={...row,needsImage:false},g=gold.find(r=>r.id===q.id);assert.ok(g);assert.equal(sourceFallbackPlan(q),null,q.id);assert.ok(registeredMethodHints(q,choices).length,q.id);assert.equal(checkPlanEvidence(g.plan,q.question).status,'source-matched',q.id);assert.equal(pythonRequests([{batchId:q.id,itemType:'FORMULA',pythonPlan:g.plan}],[q],choices).length,1);}
 const code="import json,sys,importlib.util,pathlib\np=pathlib.Path('api/python-v3.py');s=importlib.util.spec_from_file_location('solver',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nout=[]\nfor r in json.load(sys.stdin):\n a=m.calculate(r['plan']);a.update(m.match_choices(a,r['choices']));out.append(dict(id=r['id'],**a))\nprint(json.dumps(out))";
 const r=spawnSync('python',['-c',code],{input:JSON.stringify(gold),encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 for(const solved of JSON.parse(r.stdout)){const g=key.get(solved.id);assert.equal(solved.status,'unique-match',solved.id);assert.equal(solved.letter,g.key,solved.id);assert.ok(Math.abs(solved.value-g.referenceValue)<=1e-9*Math.max(1,Math.abs(g.referenceValue)),solved.id);}
});
test('concept-only, unsupported, image-dependent and malformed questions do not create repair hints',()=>{
 for(const question of ['Which principle governs transformers?\nA. induction\nB. friction\nC. evaporation\nD. gravity','A machine costs ₱80,000 and has a useful life of 6 years. Determine straight-line depreciation.\nA. 2\nB. 4\nC. 6\nD. 8','A capacitor has 50 µF capacitance. Calculate capacitive reactance.\nA. 2\nB. 4\nC. 6\nD. 8'])assert.equal(registeredMethodHints({question,needsImage:false},choices).length,0);
 assert.equal(registeredMethodHints({...rows[0],needsImage:true},choices).length,0);
});

test('power factor binds exactly to a named source value, with decimal or percent representations',()=>{
 const q=rows.find(r=>r.id==='S2D-02'), plan=gold.find(r=>r.id===q.id).plan;
 const source=q.question.replace('0.84 lagging power factor','power factor is 84% lagging');
 assert.equal(checkPlanEvidence(plan,source).status,'source-matched');
 assert.equal(checkPlanEvidence({...plan,givens:{...plan.givens,power_factor:{value:84,unit:'%'}}},source).status,'source-matched');
 for(const text of [source.replace('84%','82%'),source.replace('84% lagging','84% lagging, corrected to 0.95 power factor'),source.replace('84% lagging','84% lagging or 0.82 power factor')]){
  assert.equal(checkPlanEvidence(plan,text).status,'source-unconfirmed');
 }
 assert.equal(checkPlanEvidence({...plan,givens:{...plan.givens,power_factor:{value:.84,unit:'%'}}},source).status,'source-unconfirmed');
});

test('fresh E variants have source-matched unique Python results, independently calculated references',()=>{
 const {rows,key}=loadSets().E;
 const gold=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-E-gold.json',import.meta.url),'utf8'));
 for(const row of rows){const q={...row,needsImage:false},g=gold.find(r=>r.id===q.id);assert.ok(g);assert.equal(checkPlanEvidence(g.plan,q.question).status,'source-matched',q.id);assert.equal(pythonRequests([{batchId:q.id,itemType:'FORMULA',pythonPlan:g.plan}],[q],choices).length,1);assert.ok(registeredMethodHints(q,choices).length,q.id);}
 const code="import json,sys,importlib.util,pathlib\np=pathlib.Path('api/python-v3.py');s=importlib.util.spec_from_file_location('solver',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nout=[]\nfor r in json.load(sys.stdin):\n a=m.calculate(r['plan']);a.update(m.match_choices(a,r['choices']));out.append(dict(id=r['id'],**a))\nprint(json.dumps(out))";
 const r=spawnSync('python',['-c',code],{input:JSON.stringify(gold),encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 for(const solved of JSON.parse(r.stdout)){const g=key.get(solved.id);assert.equal(solved.status,'unique-match',solved.id);assert.equal(solved.letter,g.key,solved.id);assert.ok(Math.abs(solved.value-g.referenceValue)<=1e-9*Math.max(1,Math.abs(g.referenceValue)),solved.id);}
});

test('all 30 numerical diagnostics recover relationship labels and plain family labels with verified source evidence',async()=>{
 const {resolveV3Interpretation,registeredHintSubject,quickInterpretationGuidance}=await import('../api/_knowledge/python-v3-bridge.mjs');
 const records=[];
 for(const set of ['D','E']){
  const {rows,key}=loadSets()[set];
  const gold=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-'+set+'-gold.json',import.meta.url),'utf8'));
  const compact=quickInterpretationGuidance(rows.map(q=>({...q,needsImage:false})),choices);
  assert.ok(compact.includes('NEVER the relation ID as model'));
  assert.ok(!compact.includes('center_tap_rectifier_piv'));
  for(const row of rows){
   const q={...row,needsImage:false};
   const g=gold.find(r=>r.id===q.id),{target,output_unit,givens,relations}=g.plan;
   assert.equal(registeredHintSubject(q,choices),row.subject,q.id);
   for(const label of [relations.at(-1),'descriptive family']){
    const item={batchId:q.id,itemType:'FORMULA',interpretation:{model:label,target,output_unit,givens}};
    const resolved=resolveV3Interpretation(item,q,choices,checkPlanEvidence);
    assert.ok(resolved.plan,JSON.stringify({id:q.id,label,issues:resolved.issues}));
    assert.deepEqual(resolved.plan.relations,relations,q.id);
    assert.equal(checkPlanEvidence(resolved.plan,q.question).status,'source-matched');
    if(label==='descriptive family')records.push({id:q.id,plan:resolved.plan,choices:g.choices,expected:key.get(q.id)});
   }
  }
 }
 const code="import json,sys,importlib.util,pathlib\np=pathlib.Path('api/python-v3.py');s=importlib.util.spec_from_file_location('solver',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nout=[]\nfor r in json.load(sys.stdin):\n a=m.calculate(r['plan']);a.update(m.match_choices(a,r['choices']));out.append(dict(id=r['id'],**a))\nprint(json.dumps(out))";
 const r=spawnSync('python',['-c',code],{input:JSON.stringify(records),encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 for(const solved of JSON.parse(r.stdout)){const expected=records.find(x=>x.id===solved.id).expected;assert.equal(solved.status,'unique-match',solved.id);assert.equal(solved.letter,expected.key,solved.id);assert.ok(Math.abs(solved.value-expected.referenceValue)<=1e-9*Math.max(1,Math.abs(expected.referenceValue)),solved.id);}
});
test('label recovery cannot bypass conflicting relation, invented input, image or unsupported stem',async()=>{
 const {resolveV3Interpretation}=await import('../api/_knowledge/python-v3-bridge.mjs');
 const q={id:'novel',needsImage:false,question:'A right triangle has leg a 9 cm and leg b 40 cm. Calculate its hypotenuse.\nA. 41 cm\nB. 49 cm\nC. 32 cm\nD. 43 cm'};
 const interpretation={model:'Pythagorean theorem',target:'hypotenuse',output_unit:'cm',givens:{leg_a:{value:9,unit:'cm'},leg_b:{value:40,unit:'cm'}}};
 const run=(raw,question=q)=>resolveV3Interpretation({batchId:q.id,itemType:'FORMULA',interpretation:raw},question,choices,checkPlanEvidence);
 assert.ok(run(interpretation).plan);
 assert.equal(run({...interpretation,model:'ap_nth'}).plan,undefined);
 assert.equal(run({...interpretation,model:'ohm_current'}).plan,undefined);
 assert.equal(run({...interpretation,model:'x = 9 + 40'}).plan,undefined);
 assert.equal(run({...interpretation,givens:{...interpretation.givens,leg_b:{value:49,unit:'cm'}}}).plan,undefined);
 assert.equal(run(interpretation,{...q,needsImage:true}).plan,undefined);
 assert.equal(run(interpretation,{...q,question:q.question.replace('right triangle','shape')}).plan,undefined);
});

test('equivalent SI current prefix is rebound to original source; wrong magnitudes and choices are rejected',async()=>{
 const {resolveV3Interpretation}=await import('../api/_knowledge/python-v3-bridge.mjs');
 const q={id:'fresh-bjt',needsImage:false,question:'For a forward-active BJT, the base current is 75 µA and beta is 64. Determine collector current.\nA. 4.8 mA\nB. 75 mA\nC. 7.5 mA\nD. 3.6 mA'};
 const givens={base_current:{value:.075,unit:'mA'},beta_gain:{value:64,unit:'1'}};
 const run=(base)=>resolveV3Interpretation({batchId:q.id,itemType:'FORMULA',interpretation:{model:'symbolic',target:'collector_current',output_unit:'mA',givens:{...givens,base_current:base}}},q,choices,checkPlanEvidence);
 const a=run(givens.base_current);
 assert.deepEqual(a.plan.givens.base_current,{value:75,unit:'µA'});
 assert.equal(checkPlanEvidence(a.plan,q.question).status,'source-matched');
 assert.equal(run({value:75,unit:'mA'}).plan,undefined);
 assert.equal(run({value:4.8,unit:'mA'}).plan,undefined);
});
