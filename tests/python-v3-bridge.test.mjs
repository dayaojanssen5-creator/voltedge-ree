import test from 'node:test';
import assert from 'node:assert/strict';
import {pythonRequests,pythonBatch,applyPythonCheck} from '../api/_knowledge/python-v3-bridge.mjs';
const p={model:'center_tap_rectifier_piv',givens:{half_secondary_rms:{value:80,unit:'V'}},output_unit:'V'};
const item={batchId:'q1',itemType:'FORMULA',pythonPlan:p};
const question={id:'q1',needsImage:false,question:'A center-tapped rectifier has 80 V RMS per half. Find PIV.'};
const choices=()=>[];
test('structured plan preserves given quantities',()=>assert.equal(pythonRequests([item],[question],choices)[0].plan.givens.half_secondary_rms.value,80));
test('wrong topology rejected',()=>assert.equal(pythonRequests([item],[{...question,question:'A bridge rectifier has 80 V RMS.'}],choices).length,0));
test('image-dependent plan skipped',()=>assert.equal(pythonRequests([item],[{...question,needsImage:true}],choices).length,0));
test('missing configuration cannot invoke provider',async()=>assert.equal((await pythonBatch(pythonRequests([item],[question],choices),{fetcher:()=>{throw Error('called')}})).status,'not-configured'));
test('signed configured call and matching response',async()=>{
 const records=pythonRequests([item],[question],choices);
 const r=await pythonBatch(records,{url:'https://test.invalid/api/python-v3',secret:'s'.repeat(32),sign:()=> 'signature',fetcher:async(url,opts)=>{
 assert.equal(opts.headers['X-V3-Signature'],'signature');assert.equal(opts.redirect,'error');assert.equal(JSON.parse(opts.body)[0].id,'q1');
 return {ok:true,json:async()=>({results:[{id:'q1',model:p.model,value:226.27,unit:'V',status:'no-matching-choice'}]})};
 }});
 assert.equal(r.results.get('q1').status,'no-matching-choice');
});
test('conditional agreement never certifies or overwrites',()=>{
 const x=applyPythonCheck({answer:'A. 12 V',calculationChecked:false},{status:'unique-match',letter:'A',value:12,unit:'V'});
 assert.equal(x.verificationStatus,'python-agreement-conditional');assert.equal(x.calculationChecked,false);assert.equal(x.reviewRequired,true);
});
test('disagreement retains candidate and flags review',()=>{
 const x=applyPythonCheck({answer:'A. 12 V'},{status:'unique-match',letter:'B',value:14,unit:'V'});
 assert.equal(x.answer,'A. 12 V');assert.equal(x.verificationStatus,'python-disagreement');
});
test('no choice result surfaced separately',()=>assert.equal(applyPythonCheck({answer:'A. 12 V'},{status:'no-matching-choice',value:15,unit:'V'}).verificationStatus,'python-no-matching-choice'));
