import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {expansionPlan} from '../api/_knowledge/v3-expansion.mjs';
import {pythonBatch,directPlanSubject,pythonRequests} from '../api/_knowledge/python-v3-bridge.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
import {veV3OcrSignature} from '../api/_knowledge/v3-ocr-symbols.mjs';
const cases=[["A linear inductor carries an instantaneous current of 3 A and has an inductance of 200 mH. What is the stored magnetic energy in J?","inductor_energy","EE"],["An ellipse has a semiminor axis of 5 cm and a semimajor axis of 13 cm. Find center-to-focus distance in cm.","ellipse_focal_distance","MATH"],["A reversible Carnot heat engine has a cold reservoir at 300 K and a hot reservoir at 600 K. Find thermal efficiency in percent.","carnot_efficiency","ESAS"]];
test('alternate source wordings and subject labels',()=>{
 for(const [stem,id,subject] of cases){
  const p=expansionPlan(stem);assert.equal(p?.relations[0],id);assert.equal(directPlanSubject(p),subject);
  const q={id:'q',needsImage:false,question:stem+'\nA. 1\nB. 2\nC. 3\nD. 4'};
  assert.equal(checkPlanEvidence(p,q.question).status,'source-matched');
  assert.equal(pythonRequests([{batchId:'q',itemType:'FORMULA',pythonPlan:p}],[q],()=>[]).length,1);
 }
 assert.equal(expansionPlan(cases[0][0].replace('instantaneous','RMS')),null);
 assert.equal(expansionPlan(cases[2][0].replace('reversible','irreversible')),null);
});
test('20 records split into bounded batches and partial results survive',async()=>{
 const records=Array.from({length:20},(_,i)=>({id:'q'+i,plan:{model:'ohm_voltage',output_unit:'V',givens:{}}}));
 for(const fail of [false,true]){
  const sizes=[];
  const fetcher=async(url,opt)=>{
   const rows=JSON.parse(opt.body);sizes.push(rows.length);
   if(fail&&rows[0].id==='q10')return {ok:false};
   const results=rows.map(r=>({id:r.id,model:'ohm_voltage',unit:'V',value:12,status:'unique-match',letter:'A'}));
   return {ok:true,json:async()=>({results})};
  };
  const r=await pythonBatch(records,{url:'https://test.invalid/api/python-v3',secret:'s'.repeat(32),sign:()=> 'x',fetcher});
  assert.deepEqual(sizes,[10,10]);assert.equal(r.status,fail?'partial':'completed');assert.equal(r.results.size,fail?10:20);
 }
});
test('OCR semantic differences and browser/server parity',()=>{
 const src=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const f=new Function(src.slice(src.indexOf('function veV3SymbolCanonical('),src.indexOf('    function veV3CompareTokenLists('))+'return veV3OcrSignature;')();
 for(const [a,b] of [['0.2 pu','0.2 %'],['5 A instantaneous','5 A RMS'],['linear inductor 5 H','nonlinear inductor 5 H']]){
  assert.notEqual(veV3OcrSignature(a),veV3OcrSignature(b));assert.equal(f(a),veV3OcrSignature(a));assert.equal(f(b),veV3OcrSignature(b));
 }
});
