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
