import test from 'node:test';
import assert from 'node:assert/strict';
import {runScanV2} from '../api/_knowledge/scan-v2.mjs';
const question='A resistor has voltage 90 V and resistance 15 ohm. Find power.\nA. 90 W\nB. 540 W\nC. 6 W\nD. 1350 W';
const semantic={model:'dc',assumption:'single-ohmic-resistor',givens:[{role:'voltage',value:90,unit:'V',evidence:'90 V'},{role:'resistance',value:15,unit:'ohm',evidence:'15 ohm'}],target:{role:'power',unit:'W'}};
const input={question,ownerAuthorized:true,needsImage:false};
const adapters={interpret:async stem=>{assert.ok(!stem.includes('B. 540 W'));return semantic;},compute:async s=>({status:'solved',unit:'W',value:s.givens[0].value**2/s.givens[1].value})};
test('agreement is still review-required',async()=>{const r=await runScanV2(input,adapters);assert.equal(r.status,'candidate-agreement');assert.equal(r.answer,'B. 540 W');assert.equal(r.reviewRequired,true);});
test('owner gate',async()=>assert.equal((await runScanV2({...input,ownerAuthorized:false},adapters)).status,'disabled'));
test('diagram gate',async()=>assert.equal((await runScanV2({...input,needsImage:true},adapters)).reason,'text-only-required'));
test('no Python adapter',async()=>assert.equal((await runScanV2(input,{interpret:adapters.interpret})).reason,'independent-adapter-unavailable'));
test('disagreement',async()=>assert.equal((await runScanV2(input,{...adapters,compute:async()=>({status:'solved',unit:'W',value:600})})).reason,'calculation-disagreement'));
test('partial evidence',async()=>assert.equal((await runScanV2({...input,question:question.replace('90 V','190 V')},adapters)).reason,'invalid-evidence'));
test('no matching choice',async()=>assert.equal((await runScanV2({...input,question:question.replace('540 W','550 W')},{...adapters,interpret:async()=>semantic})).reason,'no-matching-choice'));
test('ambiguous choice',async()=>assert.equal((await runScanV2({...input,question:question.replace('90 W','540 W')},{...adapters,interpret:async()=>semantic})).reason,'ambiguous-match'));

for(const choice of ['5.40e2 W','.540 kW','540000 mW']){
 test('equivalent choice '+choice,async()=>{
  const r=await runScanV2({...input,question:question.replace('540 W',choice)},adapters);
  assert.equal(r.status,'candidate-agreement');
  assert.equal(r.answer,'B. '+choice);
  assert.equal(r.reviewRequired,true);
 });
}
test('equivalent units remain ambiguous',async()=>{
 const r=await runScanV2({...input,question:question.replace('90 W','.540 kW')},adapters);
 assert.equal(r.reason,'ambiguous-match');
});
test('incompatible units fail closed',async()=>{
 const r=await runScanV2({...input,question:question.replace('540 W','540 VA')},adapters);
 assert.equal(r.reason,'unsupported-choice-format');
});
test('overflowing choice fails closed',async()=>{
 const r=await runScanV2({...input,question:question.replace('540 W','1e999 W')},adapters);
 assert.equal(r.reason,'unsupported-choice-format');
});
