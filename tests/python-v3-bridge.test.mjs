import test from 'node:test';
import assert from 'node:assert/strict';
import {pythonRequests,pythonBatch,applyPythonCheck,pythonGuidanceForBatch,PYTHON_GUIDANCE} from '../api/_knowledge/python-v3-bridge.mjs';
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

const symbolic={model:'symbolic',relations:['dc_ohm','dc_power'],target:'power',givens:{voltage:{value:48,unit:'V'},resistance:{value:12,unit:'Ω'}},output_unit:'W'};
const symQ={id:'s1',needsImage:false,question:'A 48 V resistor has resistance 12 Ω. Find power.'};
const symRequests=p=>pythonRequests([{batchId:'s1',itemType:'FORMULA',pythonPlan:p}],[symQ],()=>[]);
test('symbolic plan retained',()=>assert.deepEqual(symRequests(symbolic)[0].plan,symbolic));
test('symbolic invalid relations rejected',()=>{
 for(const relations of [['dc_ohm','rectangle_area'],['__proto__'],['dc_ohm','dc_ohm']]) assert.equal(symRequests({...symbolic,relations}).length,0);
});
test('symbolic incompatible givens and target rejected',()=>{
 assert.equal(symRequests({...symbolic,target:'voltage'}).length,0);
 assert.equal(symRequests({...symbolic,givens:{...symbolic.givens,noise:{value:3,unit:'V'}}}).length,0);
});
const symResponse=async patch=>pythonBatch(symRequests(symbolic),{url:'https://test.invalid/api/python-v3',secret:'s'.repeat(32),sign:()=> 'mock',fetcher:async()=>({ok:true,json:async()=>({results:[{id:'s1',model:'symbolic',target:'power',relations:symbolic.relations,value:192,unit:'W',status:'unique-match',letter:'B',...patch}]})})});
test('symbolic response bound to selected target and relations',async()=>{
 assert.equal((await symResponse({})).results.get('s1').value,192);
 assert.equal((await symResponse({target:'current'})).results.size,0);
 assert.equal((await symResponse({relations:['dc_ohm']})).results.size,0);
});
test('symbolic disagreement does not certify or overwrite AI answer',async()=>{
 const x=applyPythonCheck({answer:'A. 96 W'},(await symResponse({})).results.get('s1'));
 assert.equal(x.answer,'A. 96 W');assert.equal(x.verificationStatus,'python-disagreement');assert.equal(x.reviewRequired,true);
});

const eeUnit=(value,unit)=>({value,unit});
const eeRequest=(question,relations,target,givens,output_unit)=>pythonRequests([{batchId:'ee1',itemType:'FORMULA',pythonPlan:{model:'symbolic',relations,target,givens,output_unit}}],[{id:'ee1',needsImage:false,question}],()=>[]).length;
const acRelations=['three_phase_va','ac_real_power'],acGivens={line_voltage:eeUnit(400,'V'),line_current:eeUnit(20,'A'),power_factor:eeUnit(.8,'1')};
test('expanded balanced three-phase context required',()=>{
 assert.equal(eeRequest('A balanced three-phase load.',acRelations,'real_power',acGivens,'kW'),1);
 for(const question of ['A balanced single-phase load.','An unbalanced three-phase load.','A three-phase load.'])assert.equal(eeRequest(question,acRelations,'real_power',acGivens,'kW'),0);
});
test('expanded transformer loss context and limit',()=>{
 const relations=['transformer_copper_loss'],givens={full_load_copper_loss:eeUnit(2000,'W'),load_fraction:eeUnit(.5,'1')};
 assert.equal(eeRequest('A transformer operates at half load.',relations,'copper_loss',givens,'W'),1);
 assert.equal(eeRequest('A transformer has maximum efficiency at half load.',relations,'copper_loss',givens,'W'),0);
});
test('expanded motor power only accepts supported operating context',()=>{
 const relations=['rotor_developed_power'],givens={airgap_power:eeUnit(30,'kW'),slip:eeUnit(.04,'1')};
 assert.equal(eeRequest('An induction motor develops power.',relations,'developed_power',givens,'kW'),1);
 assert.equal(eeRequest('An induction machine is generating.',relations,'developed_power',givens,'kW'),0);
});
test('original DC model remains available',()=>assert.equal(eeRequest('A resistor.',['dc_ohm'],'voltage',{current:eeUnit(2,'A'),resistance:eeUnit(3,'Ω')},'V'),1));

const exU=(value,unit)=>({value,unit});
const exPlan=(relations,target,givens,question,output_unit='1')=>pythonRequests([{batchId:'ex1',itemType:'FORMULA',pythonPlan:{model:'symbolic',relations,target,givens,output_unit}}],[{id:'ex1',needsImage:false,question}],()=>[]);
test('automatic DC chain fills intermediate current, not new givens',()=>{
 const r=exPlan(['dc_power'],'power',{voltage:exU(48,'V'),resistance:exU(12,'Ω')},'A resistor receives 48 V and has 12 Ω. Find power.','W');
 assert.deepEqual(r[0].plan.relations,['dc_ohm','dc_power']);
 assert.equal(Object.keys(r[0].plan.givens).length,2);
});
test('automatic BJT chain solves emitter current',()=>{
 const r=exPlan(['bjt_kcl'],'emitter_current',{base_current:exU(40,'µA'),beta_gain:exU(125,'1')},'A forward-active BJT has base current 40 µA and beta 125. Find emitter current.','mA');
 assert.deepEqual(r[0].plan.relations,['bjt_gain','bjt_kcl']);
});
test('BJT saturation is not accepted',()=>assert.equal(exPlan(['bjt_gain'],'collector_current',{base_current:exU(40,'µA'),beta_gain:exU(125,'1')},'A saturated BJT has base current 40 µA and beta 125. Find collector current.','mA').length,0));
test('buck requires ideal continuous conduction',()=>{
 const g={input_voltage:exU(48,'V'),duty_cycle:exU(25,'%')};
 assert.equal(exPlan(['buck_ideal'],'output_voltage',g,'An ideal buck converter in CCM has input voltage 48 V and duty cycle 25%. Find output voltage.','V').length,1);
 assert.equal(exPlan(['buck_ideal'],'output_voltage',g,'A buck converter has input voltage 48 V and duty cycle 25%. Find output voltage.','V').length,0);
});
test('unresolved quantities are not a verified result',()=>{
 const x=applyPythonCheck({answer:'A. 12 W'},{status:'missing-information',missing:['current']});
 assert.equal(x.verificationStatus,'python-missing-information');assert.equal(x.calculationChecked,false);assert.equal(x.reviewRequired,true);
});
test('typed missing-data response survives bridge',async()=>{
 const records=exPlan(['dc_ohm'],'voltage',{current:exU(2,'A')},'A resistor carries 2 A. Find voltage.','V');
 const x=await pythonBatch(records,{url:'https://test.invalid/api/python-v3',secret:'s'.repeat(32),sign:()=> 'mock',fetcher:async()=>({ok:true,json:async()=>({results:[{id:'ex1',status:'missing-information',missing:['resistance','voltage']}]})})});
 assert.equal(x.results.get('ex1').status,'missing-information');
});
test('compact prompts avoid irrelevant expanded guidance',()=>{
 assert.equal(pythonGuidanceForBatch([{question:'Find the current of an ideal boost converter.'}]),PYTHON_GUIDANCE);
 assert.ok(pythonGuidanceForBatch([{question:'Find synchronous speed of a motor.'}]).length<PYTHON_GUIDANCE.length);
});

const records=[{id:'x',plan:{model:'ohm_voltage',output_unit:'V'},choices:[]}];
const result={id:'x',model:'ohm_voltage',unit:'V',value:12,status:'unique-match',letter:'A'};
const call=async results=>pythonBatch(records,{url:'https://test.invalid/api/python-v3',secret:'s'.repeat(32),sign:()=> 'mock',fetcher:async()=>({ok:true,json:async()=>({results})})});
test('duplicate response ID rejected, regardless of order',async()=>{const conflicting={...result,letter:'B',value:18};for(const rows of [[result,conflicting],[conflicting,result]])assert.equal((await call(rows)).results.size,0);});
test('non-string response letter rejected',async()=>assert.equal((await call([{...result,letter:['A']}])).results.size,0));
test('Python agreement must not mask unconfirmed printed choice',()=>{const c={answer:'A. 18 V',verificationStatus:'choice-unconfirmed'};const r=applyPythonCheck(c,result);assert.equal(r.verificationStatus,'choice-unconfirmed');assert.equal(r.answer,c.answer);assert.equal(r.calculationChecked,false);});
test('Python agreement must not mask incomplete interpretation',()=>assert.equal(applyPythonCheck({answer:'A. 12 V',verificationStatus:'interpretation-incomplete'},result).verificationStatus,'interpretation-incomplete'));
test('Python agreement must not mask unconfirmed input evidence',()=>assert.equal(applyPythonCheck({answer:'A. 12 V',verificationStatus:'python-input-unconfirmed'},result).verificationStatus,'python-input-unconfirmed'));
test('valid unique response retained',async()=>assert.equal((await call([result])).results.get('x').value,12));
test('conditional agreement remains unverified',()=>{const r=applyPythonCheck({answer:'A. 12 V',verificationStatus:'choice-consistent'},result);assert.equal(r.verificationStatus,'python-agreement-conditional');assert.equal(r.calculationChecked,false);assert.equal(r.reviewRequired,true);});

test('preview bypass header limited to exactly the current scan-v3 deployment',async()=>{
 const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'scan-v3',VERCEL_URL:'test-preview.vercel.app',V3_PREVIEW_PROTECTION_BYPASS:'synthetic-bypass'};
 const previous=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
 Object.assign(process.env,env);
 try{
  for(const [host,branch,expected] of [['test-preview.vercel.app','scan-v3','synthetic-bypass'],['external.invalid','scan-v3',undefined],['test-preview.vercel.app','main',undefined]]){
   process.env.VERCEL_GIT_COMMIT_REF=branch;
   let observed;const call=await pythonBatch(pythonRequests([item],[question],choices),{url:'https://'+host+'/api/python-v3',secret:'s'.repeat(32),sign:()=> 'signature',fetcher:async(url,opts)=>{
    observed=opts; return {ok:true,json:async()=>({results:[]})};
   }});
   assert.equal(call.status,'completed');assert.equal(observed.headers['x-vercel-protection-bypass'],expected);assert.equal(observed.redirect,'error');
  }
 }finally{for(const [k,v] of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
