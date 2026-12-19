import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const source=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8')
 .replace('export default async function handler','async function handler').replaceAll('await import(', 'await loadModule(');
const build=new Function('fetch','process','AbortSignal','loadModule',source+';return handler');
const base={V3_PREVIEW_ENABLED:'true',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'scan-v3',
 V3_PYTHON_SECRET:'mock-preview-secret-'.repeat(2),VERCEL_URL:'test-preview.vercel.app',
 SUPABASE_URL:'https://mock.invalid',SUPABASE_SERVICE_ROLE_KEY:'test',OPENROUTER_API_KEY:'free-router',
 GEMINI_API_KEY:'unverified-key',GROQ_API_KEY:'unverified-key',ENABLE_OPENAI:'true',OPENAI_API_KEY:'paid-key'};
const verified={V3_GEMINI_FREE_API_KEY:'free-gemini',V3_GROQ_FREE_API_KEY:'free-groq'};
const question='An ideal single-phase transformer has 800 primary turns and 160 secondary turns. The primary voltage is 120 V RMS. What is the secondary RMS voltage?\nA. 12 V\nB. 20 V\nC. 24 V\nD. 600 V';
const providerOnlyQuestion=question.replace('The primary voltage is', 'Applied primary voltage is');
const plan={model:'symbolic',relations:['ideal_transformer_voltage'],target:'secondary_voltage',output_unit:'V',givens:{
 primary_turns:{value:800,unit:'turns'},secondary_turns:{value:160,unit:'turns'},primary_voltage:{value:120,unit:'V'}}};
const extract=(text=question,status='OK')=>({scanStatus:status,moreQuestions:false,questions:[{question:text,scanStatus:'OK',needsImage:false}]});
const answer=(pythonPlan)=>({scanStatus:'OK',problems:[{batchId:'typed1',answer:'C. 24 V',steps:'Apply the transformer turns ratio.',scanStatus:'OK',itemType:'FORMULA',required:'secondary RMS voltage',givens:[],pythonPlan}]});
async function run(sequence,{env=verified,typed=false,role='owner',body={},denyBudget=false,realPython=false}={}){
 const seen=[],reservations=[]; let pythonRows=[];
 const response=(v,status=200)=>({status,ok:status<400,headers:new Headers(),json:async()=>v});
 const fetchMock=async(url,opts)=>{
   if(url.endsWith('/auth/v1/user'))return response({id:'owner1',email_confirmed_at:'yes',user_metadata:{ve_v3_scan_consent:{version:'2026-12-14-v3-account-v1',purpose:'solve-only',accepted:true,accountId:'owner1',acceptedAt:new Date().toISOString()}}});
   if(url.includes('/ve_account_roles?'))return response([{role}]);
   if(url.endsWith('/ve_log_notice'))return response({});
   if(url.includes('/ve_reserve_ai')){reservations.push(JSON.parse(opts.body));return response({ok:!denyBudget})}
   if(url==='https://test-preview.vercel.app/api/python-v3'){
     pythonRows=JSON.parse(opts.body);
     if(realPython){
       const code="import json,sys,importlib.util,pathlib\np=pathlib.Path('api/python-v3.py');s=importlib.util.spec_from_file_location('solver',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nout=[]\nfor r in json.load(sys.stdin):\n try:\n  a=m.calculate(r['plan']);a.update(m.match_choices(a,r['choices']));a['vault']=m.calculation_vault_metadata(r['plan']);out.append(dict(id=r['id'],**a))\n except m.MissingData as e:out.append(dict(id=r['id'],status='missing-information',missing=e.missing))\n except (ValueError,KeyError):out.append(dict(id=r['id'],status='unsupported-or-invalid'))\nprint(json.dumps(out))";
       const result=spawnSync('python',['-c',code],{env:{...process.env,PYTHONUTF8:'1'},input:JSON.stringify(pythonRows),encoding:'utf8',timeout:12000});
       assert.equal(result.status,0,result.stderr);
       return response({results:JSON.parse(result.stdout)});
     }
     return response({results:pythonRows.map(r=>({id:r.id,model:r.plan.model,target:r.plan.target,relations:r.plan.relations,unit:r.plan.output_unit,value:24,letter:'C',status:'unique-match'}))});
   }
   const provider=url.includes('generativelanguage')?'gemini':url.includes('api.groq')?'groq':url.includes('openrouter.ai')?'openrouter':'UNEXPECTED';
   const payload=JSON.parse(opts.body);seen.push({provider,model:payload.model,key:opts.headers['x-goog-api-key']??opts.headers.Authorization?.slice(7),body:JSON.stringify(payload)});
   const entry=sequence[seen.length-1];assert.equal(provider,entry?.provider);
   if(entry.timeout)throw new DOMException('timeout','AbortError');
   if(entry.error){
    const failed=response(entry.errorBody||{},entry.error);
    if(entry.retryAfter)failed.headers.set('retry-after',entry.retryAfter);
    return failed;
   }
   if(entry.block)return response(provider==='gemini'?{promptFeedback:{blockReason:'SAFETY'}}:{choices:[{finish_reason:'content_filter'}]});
   const text=JSON.stringify(entry.payload);
   return response(provider==='gemini'?{candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]}:{model:payload.model,choices:[{finish_reason:'stop',message:{content:text}}]});
 };
 const load=async spec=>{
  const mod=await import(spec.startsWith('./')?new URL('../api/'+spec.slice(2),import.meta.url):spec);
  return spec.endsWith('python-v3-bridge.mjs')?{...mod,pythonBatch:(rows,opts)=>mod.pythonBatch(rows,{...opts,fetcher:fetchMock})}:mod;
 };
 const handler=build(fetchMock,{env:{...base,...env},cwd:process.cwd},AbortSignal,load);
 let status,reply;
 const scanConsent={version:'2026-12-14-scan-v1',purpose:'solve-only',accepted:true,accountId:'owner1',scope:typed?'text':'photo',acceptedAt:new Date().toISOString()};
 await handler({method:'POST',headers:{authorization:'Bearer token'},body:{scanVersion:'v3',scanConsent,
   ...(typed?{operation:'batch',batchQuestions:[{id:'typed1',question:providerOnlyQuestion,needsImage:false}]}:{operation:'extract',imageBase64:'fake',mimeType:'image/png'}),...body}},
   {status(n){status=n;return this},json(v){reply=v;return this}});
 return {status,reply,seen,pythonRows,reservations};
}
test('a complete single photo stops at Gemini even without a printed number',async()=>{
 const r=await run([{provider:'gemini',payload:extract()}]);assert.equal(r.status,200);
 assert.deepEqual(r.seen.map(x=>x.provider),['gemini']);assert.equal(r.seen[0].key,'free-gemini');
});
test('vision falls through 429 and unreadable response; only first attempt uses scan slot',async()=>{
 const r=await run([{provider:'gemini',error:429},{provider:'groq',payload:{questions:[]}},{provider:'openrouter',payload:extract()}]);
 assert.equal(r.status,200);assert.deepEqual(r.seen.map(x=>x.provider),['gemini','groq','openrouter']);
 assert.equal(r.seen[1].model,'qwen/qwen3.8-27b');assert.equal(r.seen[2].model,'openrouter/free');
 assert.equal(r.reply.attempts[1].reason,'no-readable-extraction');assert.deepEqual(r.reservations.map(x=>x.p_scan),[true,false,false]);
});
test('no legacy or paid credentials are borrowed',async()=>{
 const r=await run([{provider:'openrouter',payload:extract()}],{env:{}});
 assert.equal(r.status,200);assert.deepEqual(r.seen.map(x=>x.provider),['openrouter']);
});
test('an actual provider HTTP 422 is distinguishable from rejected extraction',async()=>{
 const r=await run([{provider:'openrouter',error:422}],{env:{}});assert.equal(r.status,422);assert.equal(r.reply.attempts[0].reason,'provider-http');
});
test('a conflicting number from the fallback is held, not passed to Python',async()=>{
 const r=await run([{provider:'gemini',payload:extract(question,'PARTIAL')},{provider:'groq',payload:extract(question.replace('160','180'))}]);
 assert.equal(r.status,200);assert.equal(r.reply.scanStatus,'PARTIAL');assert.equal(r.reply.questions[0].ocrEvidence,'reader disagreement');
 assert.equal(r.reply.questions[0].scanStatus,'UNREADABLE');assert.equal(r.seen.length,2);
});
test('an explicit content block is not routed to other providers',async()=>{
 const r=await run([{provider:'gemini',block:true}]);assert.equal(r.status,422);assert.equal(r.seen.length,1);
});
test('budget denial does not call any provider',async()=>{
 const r=await run([],{denyBudget:true});assert.equal(r.status,429);assert.equal(r.seen.length,0);
});
test('text V3 ignores client assignment and retries a missing plan with Gemini, then calls Python',async()=>{
 const r=await run([{provider:'groq',payload:answer()},{provider:'gemini',payload:answer(plan)}],{typed:true,body:{assignedProvider:'openrouter'}});
 assert.equal(r.status,200);assert.equal(r.reply.pythonPlanned,1);assert.equal(r.reply.pythonComputed,1);
 assert.deepEqual(r.seen.map(x=>x.provider),['groq','gemini']);assert.equal(r.seen[0].model,'openai/gpt-oss-120b');
 assert.equal(r.reply.attempts[0].reason,'no-supported-plan');assert.equal(r.pythonRows[0].plan.givens.secondary_turns.value,160);
});
test('a swapped plan stays unverified even after all fallbacks',async()=>{
 const bad={...plan,givens:{...plan.givens,secondary_turns:{value:800,unit:'turns'},primary_turns:{value:160,unit:'turns'}}};
 const r=await run([{provider:'groq',payload:answer(bad)},{provider:'gemini',payload:answer()},{provider:'openrouter',payload:answer()}],{typed:true});
 assert.equal(r.status,200);assert.equal(r.reply.pythonComputed,0);assert.equal(r.reply.pythonProposed,1);assert.equal(r.reply.pythonEvidenceRejected,1);
 assert.equal(r.reply.attempts[0].reason,'plan-evidence-rejected');
});

test('preview can use the unchanged project credentials only with the corresponding confirmation flags',async()=>{
 const r=await run([{provider:'gemini',error:429},{provider:'groq',payload:extract()}],
 {env:{VE_OWNER_GEMINI_FREE_CONFIRMED:'true',VE_OWNER_GROQ_FREE_CONFIRMED:'true',GEMINI_API_KEY:'confirmed-same-gemini',GROQ_API_KEY:'confirmed-same-groq'}});
 assert.equal(r.status,200);
 assert.deepEqual(r.seen.map(x=>x.key),['confirmed-same-gemini','confirmed-same-groq']);
});
test('a disabled provider confirmation does not expose its project key on the preview',async()=>{
 const r=await run([{provider:'openrouter',payload:extract()}],
 {env:{VE_OWNER_GEMINI_FREE_CONFIRMED:'false',VE_OWNER_GROQ_FREE_CONFIRMED:'TRUE'}});
 assert.equal(r.status,200);
 assert.deepEqual(r.seen.map(x=>x.provider),['openrouter']);
});

test('recognized transformer reaches Python with all provider keys absent',async()=>{
 const r=await run([],{typed:true,env:{OPENROUTER_API_KEY:'',GEMINI_API_KEY:'',GROQ_API_KEY:'',ENABLE_OPENAI:'false'},
   body:{batchQuestions:[{id:'typed1',question,needsImage:false}]}});
 assert.equal(r.status,200);
 assert.equal(r.reply.model,'python-v3-direct');
 assert.equal(r.reply.pythonComputed,1);
 assert.equal(r.reply.problems[0].answer,'C. 24 V');
 assert.equal(r.reply.problems[0].verificationStatus,'python-direct-source-conditional');
 assert.equal(r.reply.problems[0].reviewRequired,true);
 assert.deepEqual(r.seen,[]);
 assert.deepEqual(r.reservations,[]);
 assert.equal(r.pythonRows[0].plan.givens.secondary_turns.value,160);
});

test('all fallback reasoners receive per-question Vault and method guidance plus registered plan schema',async()=>{
 const r=await run([{provider:'groq',payload:answer()},{provider:'gemini',payload:answer()},{provider:'openrouter',payload:answer(plan)}],{typed:true});
 assert.equal(r.status,200);
 assert.equal(r.reply.pythonComputed,1);
 assert.deepEqual(r.seen.map(x=>x.provider),['groq','gemini','openrouter']);
 for(const seen of r.seen){
  assert.ok(seen.body.includes('vaultGuidance'));
  assert.ok(seen.body.includes('methodGuidance'));
  assert.ok(seen.body.includes('Transformer EMF Equation & Turns Ratio'));
  assert.ok(seen.body.includes('ideal_transformer_voltage'));
  assert.ok(seen.body.includes('pythonPlan'));
 }
});

test('batch retries only unresolved numerical IDs and keeps original answer for comparison',async()=>{
 const good={...answer(plan).problems[0],batchId:'ready'};
 const missing={...answer().problems[0],batchId:'retry',answer:'B. 20 V'};
 const theory={...answer().problems[0],batchId:'theory',itemType:'THEORY',answer:'A. induction'};
 const retry={...answer(plan).problems[0],batchId:'retry'};
 const r=await run([{provider:'groq',payload:{problems:[good,missing,theory]}},{provider:'gemini',payload:{problems:[retry]}}],{typed:true,body:{batchQuestions:[{id:'ready',question:providerOnlyQuestion,needsImage:false},{id:'retry',question:providerOnlyQuestion,needsImage:false},{id:'theory',question:'Which principle governs transformers?\nA. induction\nB. friction\nC. evaporation\nD. gravity',needsImage:false}]}});
 assert.equal(r.status,200);
 assert.equal(r.reply.pythonComputed,2);
 assert.equal(r.reply.attempts[1].requestedItems,1);
 assert.deepEqual(r.pythonRows.map(x=>x.id).sort(),['ready','retry']);
 assert.equal(r.reply.problems.find(x=>x.batchId==='retry').answer,'B. 20 V');
 assert.equal(r.seen.length,2);
 assert.equal(r.seen[1].body.includes('planRetry'),true);
});

test('full ten-item V3 handler regression with actual Python, simulated providers, and fresh inputs',async()=>{
 const q=(value,unit)=>({value,unit});
 const p=(relations,target,givens,output_unit)=>({model:'symbolic',relations,target,givens,output_unit});
 const rows=[
 ['An ideal transformer has 1,800 primary turns and 600 secondary turns. The secondary voltage is 180 V RMS. Determine primary RMS voltage.',540,'V',null],
 ['A four-pole, 60 Hz induction motor runs at 1,710 rpm. Determine rotor frequency.',3,'Hz',null],
 ['A forward-active BJT has emitter current 4.04 mA and beta 100. Determine base current.',40,'µA',p(['bjt_gain'],'base_current',{emitter_current:q(4.04,'mA'),beta_gain:q(100,'1')},'µA')],
 ['An ideal boost converter operating in continuous conduction mode has an input voltage of 24 V and a duty cycle of 40%. Determine output voltage.',40,'V',null],
 ['A balanced three-phase load draws 20 A from a 380 V line-to-line supply at 0.9 lagging power factor. Determine real power.',Math.sqrt(3)*380*20*.9/1000,'kW',null],
 ['A 250 µF capacitor stores 0.2 J of energy. Determine the voltage across the capacitor.',40,'V',p(['capacitor_energy'],'voltage',{capacitance:q(250,'µF'),energy:q(.2,'J')},'V')],
 ['A rod under axial tensile force 60 kN has area 300 mm² and Young’s modulus 200 GPa. Determine axial strain.',.001,'1',p(['axial_stress','hooke_axial'],'strain',{force:q(60,'kN'),area:q(300,'mm²'),young_modulus:q(200,'GPa')},'1')],
 ['An arithmetic progression has a first term of 8 and a common difference of 4. Determine the sum of its first 15 terms.',540,'1',p(['ap_nth','ap_sum'],'series_sum',{first_term:q(8,'1'),common_difference:q(4,'1'),term_count:q(15,'terms')},'1')],
 ['A lossless transmission line has an inductance of 1.2 mH/km and a capacitance of 12 nF/km. Find characteristic impedance.',Math.sqrt(1.2e6/12),'Ω',null],
 ['A 150 kVA transformer has core loss 800 W and full-load copper loss 1,600 W. Determine efficiency at 60% load and 0.85 power factor.',100*76500/(76500+800+1600*.6**2),'%',null]
 ];
 const batch=[],problems=[];
 for(const [i,[stem,value,unit,pythonPlan]] of rows.entries()){
   const id='live-regression-'+(i+1);
   const idx=i%4,vs=[value*.5,value*1.3,value*1.8];vs.splice(idx,0,value);
   const opts=vs.map((v,j)=>'ABCD'[j]+'. '+v.toFixed(6)+(unit==='1'?'':' '+unit));
   batch.push({id,question:stem+'\n'+opts.join('\n'),needsImage:false});
   problems.push({batchId:id,answer:opts[idx],steps:'Fixture answer for integration comparison only.',scanStatus:'OK',itemType:'FORMULA',required:'Requested quantity',givens:'Explicit stem data',pythonPlan});
 }
 const r=await run([{provider:'groq',payload:{problems}}],{typed:true,realPython:true,body:{batchQuestions:batch,quickAnswer:true}});
 assert.equal(r.status,200,JSON.stringify(r.reply));
 assert.equal(r.reply.pythonComputed,10,JSON.stringify(r.reply.pythonPlanDiagnostics));
 assert.equal(r.reply.pythonPlanned,10);
 assert.equal(r.seen.length,1,'source fallback should avoid additional provider calls');
 for(const [i,row] of r.reply.problems.entries()){
   assert.equal(row.pythonCheck?.status,'unique-match',JSON.stringify(row));
   assert.equal(row.pythonCheck?.letter,'ABCD'[i%4]);
   assert.ok(Math.abs(row.pythonCheck.value-rows[i][1])<=1e-8*Math.max(1,Math.abs(rows[i][1])));
   assert.equal(row.pythonCheck.vault.status,'available');
   assert.equal(row.verificationStatus,row.pythonDirect?'python-direct-source-conditional':'python-agreement-conditional');
 }
 console.log('V3_HANDLER_REAL_PYTHON 10/10; one simulated provider; Vault accessible 10/10');
});


test('trial 2 registered relationships: real Python with source-grounded plans',async()=>{
 const q=(value,unit)=>({value,unit});
 const rows=[
 ['A series RLC circuit has a resistance of 12 Ω, inductive reactance of 25 Ω and capacitive reactance of 16 Ω. Determine the magnitude of its impedance.',15,'Ω',['series_rlc_magnitude'],'impedance_magnitude',{resistance:q(12,'Ω'),inductive_reactance:q(25,'Ω'),capacitive_reactance:q(16,'Ω')}],
 ['A transformer has a full-load copper loss of 900 W. Determine its copper loss when operating at two-thirds of its rated current.',400,'W',['transformer_copper_loss'],'copper_loss',{full_load_copper_loss:q(900,'W'),load_fraction:q(2/3,'1')}],
 ['A capacitor stores 0.18 J of energy when charged to 300 V. Determine its capacitance.',4,'µF',['capacitor_energy'],'capacitance',{energy:q(.18,'J'),voltage:q(300,'V')}],
 ['A 240 V DC shunt motor draws a line current of 32 A. Its field current is 2 A and armature resistance is 0.4 Ω. Determine its back EMF.',228,'V',['shunt_armature_current','shunt_back_emf'],'back_emf',{terminal_voltage:q(240,'V'),line_current:q(32,'A'),field_current:q(2,'A'),armature_resistance:q(.4,'Ω')}],
 ['A 24 V ideal DC source supplies a 4 Ω resistor in series with an 8 Ω resistor. Another 8 Ω load resistor is connected in parallel with the original 8 Ω resistor. Determine the voltage across the load.',12,'V',['loaded_divider'],'load_voltage',{source_voltage:q(24,'V'),upper_resistance:q(4,'Ω'),lower_resistance:q(8,'Ω'),load_resistance:q(8,'Ω')}],
 ['A balanced delta-connected load consists of three 20 Ω resistors connected to a 400 V three-phase supply. Determine the line current.',20*Math.sqrt(3),'A',['delta_resistive_current'],'line_current',{phase_resistance:q(20,'Ω'),line_voltage:q(400,'V')}],
 ['A two-wire copper DC distribution circuit supplies a load located 250 m from the source. Each conductor has a cross-sectional area of 4 mm². Copper resistivity is 1.72 × 10⁻⁸ Ω·m. Determine the total loop resistance.',2.15,'Ω',['two_wire_loop'],'loop_resistance',{one_way_length:q(250,'m'),conductor_area:q(4,'mm²'),resistivity:q(1.72e-8,'Ω·m')}],
 ['The first term of a geometric progression is 3 and its common ratio is 2. Determine the sum of its first five terms.',93,'1',['gp_sum'],'series_sum',{first_term:q(3,'1'),common_ratio:q(2,'1'),term_count:q(5,'terms')}],
 ['A synchronous generator operates at 750 rpm and generates a frequency of 50 Hz. Determine the number of magnetic poles.',8,'poles',['synchronous_speed'],'poles',{synchronous_rpm:q(750,'rpm'),frequency:q(50,'Hz')}],
 ['A water pump delivers 0.025 m³/s against a total head of 18 m. Its efficiency is 75%. Assuming water density of 1000 kg/m³ and gravitational acceleration of 9.81 m/s², determine the required shaft input power.',5.886,'kW',['pump_input'],'shaft_input_power',{flow:q(.025,'m³/s'),head:q(18,'m'),efficiency:q(75,'%'),density:q(1000,'kg/m³'),gravity:q(9.81,'m/s²')}]
 ];
 const batch=[],problems=[];
 for(const [i,[stem,value,unit,relations,target,givens]] of rows.entries()){
  const id='trial2-'+i,answer='B. '+value+' '+(['poles','1'].includes(unit)?'':unit);batch.push({id,question:stem+'\nA. '+value/2+' '+(['poles','1'].includes(unit)?'':unit)+'\n'+answer+'\nC. '+value*2+' '+(['poles','1'].includes(unit)?'':unit)+'\nD. '+value*3+' '+(['poles','1'].includes(unit)?'':unit),needsImage:false});
  problems.push({batchId:id,subject:'EE',itemType:'FORMULA',answer:answer.trim(),scanStatus:'OK',required:target,givens:'Source quantities',pythonPlan:{model:'symbolic',relations,target,givens,output_unit:unit}});
 }
 const r=await run([{provider:'groq',payload:{problems}}],{typed:true,realPython:true,body:{batchQuestions:batch,quickAnswer:true}});
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.pythonComputed,10,JSON.stringify(r.reply.pythonPlanDiagnostics));
 for(const [i,row] of r.reply.problems.entries())assert.ok(Math.abs(row.pythonCheck.value-rows[i][1])<1e-6,JSON.stringify(row));
 const interpretations=problems.map(({answer,pythonPlan,...rest})=>({...rest,pythonPlan:null,interpretation:{target:pythonPlan.target,givens:pythonPlan.givens,output_unit:pythonPlan.output_unit}}));
 const planOnly=await run([{provider:'groq',payload:{problems:interpretations}}],{typed:true,realPython:true,body:{batchQuestions:batch,quickAnswer:true}});
 assert.equal(planOnly.reply.pythonComputed,10,JSON.stringify(planOnly.reply.pythonPlanDiagnostics));
 assert.equal(planOnly.seen.length,1);
 for(const [i,row] of planOnly.reply.problems.entries()){assert.equal(row.answerSource,'python');assert.equal(row.pythonCheck.letter,'B');assert.equal(row.pythonCheck.vault.linkStatus,'complete');assert.equal(row.pythonCheck.vault.linkedModelCount,row.pythonCheck.relations.length);assert.ok(row.pythonCheck.vault.linkedTitles.length>0);assert.ok(Math.abs(row.pythonCheck.value-rows[i][1])<1e-6,JSON.stringify(row));}
 console.log('V3_PLAN_FIRST_TRIAL2 10/10; real Python; simulated interpretation only; zero AI answers');
});

test('adaptive recovery uses smaller unresolved groups and skips rate-limited provider',async()=>{
 const batch=Array.from({length:5},(_,i)=>({id:'part'+i,question:providerOnlyQuestion,needsImage:false}));
 const good=i=>({...answer(plan).problems[0],batchId:'part'+i,givens:'Source quantities'});
 const r=await run([{provider:'groq',error:429},{provider:'gemini',payload:{problems:[good(0)]}},{provider:'gemini',payload:{problems:[good(1),good(2)]}},{provider:'gemini',payload:{problems:[good(3),good(4)]}}],{typed:true,env:{...verified,OPENROUTER_API_KEY:''},body:{batchQuestions:batch,quickAnswer:true}});
 assert.equal(r.reply.pythonComputed,5,JSON.stringify(r.reply));
 assert.deepEqual(r.reply.attempts.map(a=>a.requestedItems),[5,5,2,2]);
 assert.deepEqual(r.seen.map(x=>x.provider),['groq','gemini','gemini','gemini']);
 assert.equal(r.reply.missingIds.length,0);
 assert.ok(!r.seen[2].body.includes('"id":"part0"'));
});

test('V3 receives targeted methods rather than a truncated generic preamble',async()=>{
 const {retrieveV3MethodGuidance,identifyOwnerMethodCandidates}=await import('../api/_knowledge/method-bank.js');
 assert.match(retrieveV3MethodGuidance('A water pump delivers fluid against a head. Determine shaft input power.'),/pump shaft input divides by pump efficiency/);
 assert.match(retrieveV3MethodGuidance('A series RLC circuit has resistance. Determine impedance.'),/sqrt\(R²/);
 assert.match(retrieveV3MethodGuidance('A two-wire DC circuit. Determine loop resistance.'),/2ρℓ\/A/);
 const result=identifyOwnerMethodCandidates('A lossless transmission line. Determine characteristic impedance.',[{title:'Surge Impedance & SIL (Surge Impedance Loading)'}]);
 assert.equal(result.state,'candidate');
 assert.equal(result.candidates[0].title,'Surge Impedance & SIL (Surge Impedance Loading)');
});

test('plan-first accepts a numerical interpretation with no AI answer and calculates via real Python',async()=>{
 const question='A water pump delivers 0.02 m³/s against a total head of 20 m. Its efficiency is 80%. Assuming water density of 1000 kg/m³ and gravitational acceleration of 9.81 m/s², determine the required shaft input power.\nA. 3.924 kW\nB. 4.905 kW\nC. 3.139 kW\nD. 6.540 kW';
 const item={batchId:'pump',subject:'EE',itemType:'FORMULA',scanStatus:'OK',required:'shaft input power',givens:'Original source values',pythonPlan:null,interpretation:{target:'shaft_input_power',givens:{flow:'0.02 m³/s',head:'20 m',efficiency:'80 %',density:'1000 kg/m³',gravity:'9.81 m/s²'},output_unit:'kW'}};
 const r=await run([{provider:'groq',payload:{problems:[item]}}],{typed:true,realPython:true,body:{batchQuestions:[{id:'pump',question,needsImage:false}],quickAnswer:true}});
 assert.equal(r.reply.pythonComputed,1,JSON.stringify(r.reply));
 assert.equal(r.reply.problems[0].answer,'B. 4.905 kW');
 assert.equal(r.reply.problems[0].answerSource,'python');
 assert.equal(r.reply.pythonPlanDiagnostics[0].source,'ai-interpretation');
 assert.equal(r.reply.problems[0].verificationStatus,'python-primary-conditional');
 assert.equal(r.seen.length,1);
});
test('plan-first normalization repairs omitted relations without inferring source values',async()=>{
 const {resolveV3Interpretation}=await import('../api/_knowledge/python-v3-bridge.mjs');
 const {checkPlanEvidence}=await import('../api/_knowledge/python-v3-evidence.mjs');
 const q={id:'motor',needsImage:false,question:'A synchronous generator operates at 600 rpm and generates a frequency of 50 Hz. Determine the number of magnetic poles.'};
 const item={batchId:'motor',itemType:'FORMULA',interpretation:{target:'number of poles',givens:{synchronous_rpm:'600 rpm',frequency:'50 Hz'},output_unit:'count'}};
 const result=resolveV3Interpretation(item,q,()=>[],checkPlanEvidence);
 assert.equal(result.plan.target,'poles');assert.equal(result.plan.output_unit,'poles');assert.deepEqual(result.plan.relations,['synchronous_speed']);
 const wrong=resolveV3Interpretation({...item,interpretation:{...item.interpretation,givens:{synchronous_rpm:'999 rpm',frequency:'50 Hz'}}},q,()=>[],checkPlanEvidence);
 assert.equal(wrong.plan,undefined);assert.ok(wrong.issues.some(x=>x.includes('unconfirmed')));
});

test('quick V3 replaces a wrong AI numeric answer only with source-matched Python result',async()=>{
 const item={...answer(plan).problems[0],answer:'B. 20 V',givens:'Original source values'};
 const r=await run([{provider:'groq',payload:{problems:[item]}}],{typed:true,realPython:true,body:{quickAnswer:true}});
 assert.equal(r.reply.problems[0].answer,'C. 24 V');
 assert.equal(r.reply.problems[0].aiCandidateAnswer,'B. 20 V');
 assert.equal(r.reply.problems[0].verificationStatus,'python-primary-disagreement');
 assert.equal(r.reply.problems[0].reviewRequired,true);
});


test('V3 catalog uses actual linked formulas and applicability, not worked examples',async()=>{
 const {loadV3VaultCatalog,v3VaultCandidates,v3VaultGuidance}=await import('../api/_knowledge/v3-vault.mjs');
 const catalog=await loadV3VaultCatalog();
 assert.equal(catalog.status,'available');
 assert.equal(catalog.linkedModelCount,66);
 assert.equal(Object.keys(catalog.links).length,66);
 const rows=[
  ['A series RLC circuit. Determine impedance magnitude.','series_rlc_magnitude'],
  ['A DC shunt motor draws current. Determine back EMF.','shunt_back_emf'],
  ['A voltage divider supplies a load connected in parallel. Determine load voltage.','loaded_divider'],
  ['A balanced delta-connected load uses resistors. Determine line current.','delta_resistive_current'],
  ['A two-wire DC conductor. Determine loop resistance.','two_wire_loop'],
  ['A water pump delivers water. Determine shaft input power.','pump_input'],
  ['A geometric progression. Determine sum of terms.','gp_sum'],
  ['An ideal center tap rectifier. Determine peak inverse voltage.','center_tap_rectifier_piv'],
  ['A rectangle has length and width. Determine area.','rectangle_area'],
  ['A lossless line. Determine characteristic impedance.','lossless_impedance']
 ];
 for(const [question,id] of rows){
  const found=v3VaultCandidates(question,catalog);
  assert.ok(found.some(x=>x.title===catalog.links[id]),question);
  const text=v3VaultGuidance({id:'q',question},catalog);
  assert.ok(text.includes(catalog.links[id]),text);
  assert.ok(!text.includes('practiceQ'));
 }
 assert.equal(v3VaultCandidates('A diagram shown below: calculate pump input.',catalog).length,0);
 const bad=await loadV3VaultCatalog('/nonexistent-v3-vault');
 assert.equal(bad.status,'unavailable');
});

test('quick plan-only provider standalone record is recovered and real Python computes',async()=>{
 const item={id:'typed1',subject:'EE',interpretation:{target:'secondary_voltage',givens:plan.givens,output_unit:'V'},required:'secondary voltage',givens:'Source values'};
 const r=await run([{provider:'groq',payload:item}],{typed:true,realPython:true,body:{quickAnswer:true}});
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.pythonComputed,1);
 assert.equal(r.reply.attempts[0].responseEnvelope,'single');assert.equal(r.reply.attempts[0].recordCounts.accepted,1);
 assert.equal(r.reply.problems[0].answer,'C. 24 V');
});
test('bare array and alternate items envelope preserve exact input IDs',async()=>{
 const {normalizeV3QuickRecords}=await import('../api/_knowledge/scan-v3.mjs');
 const item={batchId:'a',interpretation:{target:'voltage',givens:{resistance:{value:2,unit:'Ω'}},output_unit:'V'}};
 for(const payload of [[item],{items:[item]}]){
  const r=normalizeV3QuickRecords(payload,new Set(['a']));
  assert.equal(r.items[0].batchId,'a');assert.equal(r.items[0].itemType,'FORMULA');
 }
 const dup=normalizeV3QuickRecords({problems:[item,item,{...item,batchId:'wrong'},{...item,batchId:'b',scanStatus:'UNREADABLE'}]},new Set(['a','b']));
 assert.equal(dup.items.length,0);assert.equal(dup.counts.duplicateId,2);assert.equal(dup.counts.unknownId,1);assert.equal(dup.counts.invalidStatus,1);
});
test('invalid provider envelopes are reported without exposing response contents',async()=>{
 const r=await run([{provider:'groq',payload:{result:'PRIVATE_RAW_RESPONSE'}},{provider:'gemini',payload:{problems:[{batchId:'wrong',scanStatus:'OK',answer:'A. 12 V',itemType:'FORMULA'}]}}],{typed:true,env:{...verified,OPENROUTER_API_KEY:''},body:{quickAnswer:true}});
 assert.equal(r.status,502);assert.equal(r.reply.attempts[0].responseEnvelope,'invalid');assert.equal(r.reply.attempts[1].recordCounts.unknownId,1);
 assert.ok(!JSON.stringify(r.reply).includes('PRIVATE_RAW_RESPONSE'));
});

test('recognized multi-question text uses real Python before AI with no keys',async()=>{
 const batch=[
 {id:'rlc',needsImage:false,question:'A series RLC circuit has a resistance of 9 Ω, inductive reactance of 20 Ω and capacitive reactance of 8 Ω. Determine the magnitude of its impedance.\nA. 9 Ω\nB. 15 Ω\nC. 28 Ω\nD. 37 Ω'},
 {id:'cap',needsImage:false,question:'A capacitor stores 0.32 J of energy when charged to 400 V. Determine its capacitance.\nA. 2 µF\nB. 4 µF\nC. 8 µF\nD. 16 µF'}
 ].map(q=>({...q,question:q.question.replaceAll('\\\n','\n')}));
 const r=await run([],{typed:true,realPython:true,env:{OPENROUTER_API_KEY:'',GEMINI_API_KEY:'',GROQ_API_KEY:'',ENABLE_OPENAI:'false'},body:{batchQuestions:batch,quickAnswer:true}});
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.pythonComputed,2);
 assert.equal(r.reply.pythonDirectComputed,2);assert.equal(r.reply.problems.map(p=>p.answer).join('|'),'B. 15 Ω|B. 4 µF');
 assert.deepEqual(r.seen,[]);assert.deepEqual(r.reservations,[]);
});
test('AI failure returns completed direct Python results and missing IDs',async()=>{
 const batch=[{id:'local',question,needsImage:false},{id:'unknown',question:'Which principle governs transformers?\nA. induction\nB. friction\nC. evaporation\nD. gravity',needsImage:false}].map(q=>({...q,question:q.question.replaceAll('\\\n','\n')}));
 const r=await run([{provider:'groq',error:502},{provider:'gemini',error:503}],{typed:true,realPython:true,env:{...verified,OPENROUTER_API_KEY:''},body:{batchQuestions:batch,quickAnswer:true}});
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.scanStatus,'PARTIAL');assert.deepEqual(r.reply.missingIds,['unknown']);assert.equal(r.reply.pythonComputed,1);
 assert.equal(r.reply.problems[0].answer,'C. 24 V');assert.equal(r.seen.length,2);assert.ok(r.seen.every(x=>!x.body.includes('800 primary turns')));
});

test('all 262 authorized formulas are discoverable; unsupported entries remain reference-only',async()=>{
 const {loadV3VaultCatalog,v3VaultCandidates,v3VaultGuidance}=await import('../api/_knowledge/v3-vault.mjs');
 const c=await loadV3VaultCatalog();
 assert.equal(c.formulaCount,262);assert.equal(c.theoryCount,156);assert.equal(c.linkedFormulaCount,40);
 const formulas=c.references.filter(e=>e.type==='FORMULA');
 for(const e of formulas){
  const matches=v3VaultCandidates(e.title,c);
  assert.ok(matches.some(x=>x.title===e.title),e.title);
  const guidance=v3VaultGuidance({question:e.title,needsImage:false},c);
  assert.ok(guidance.includes(e.title),e.title);
  if(e.referenceRequired){
   assert.ok(guidance.includes('No unverified rule values supplied'),e.title);
   assert.ok(!guidance.includes('Formula:'),e.title);
  }else if(!Object.values(c.links).includes(e.title)){
   assert.ok(guidance.includes('study reference only; no linked Python method'),e.title);
  }
 }
 assert.equal(formulas.filter(e=>e.referenceRequired).length,12);
 console.log('V3_COMPLETE_VAULT_ACCESS 262/262; 40 linked titles; 12 reference-required');
});

test('quick AI answers with optional null plans do not trigger another provider',async()=>{
 const q={id:'econ',needsImage:false,question:'A machine costs ₱120,000, has a salvage value of ₱20,000 and a useful life of 8 years. Determine its annual straight-line depreciation.\nA. ₱15,000\nB. ₱10,000\nC. ₱17,500\nD. ₱12,500'};
 const item={batchId:'econ',subject:'ESAS',itemType:'FORMULA',scanStatus:'OK',answer:'D ₱12,500',required:'annual depreciation',givens:'cost, salvage, life',pythonPlan:null};
 const r=await run([{provider:'groq',payload:{problems:[item]}}],{typed:true,body:{batchQuestions:[q],quickAnswer:true}});
 assert.equal(r.status,200);assert.equal(r.reply.problems[0].answer,'D. ₱12,500');assert.equal(r.reply.problems[0].answerSource,'ai');assert.equal(r.reply.problems[0].reviewRequired,true);assert.equal(r.seen.length,1);
});
test('fresh variants: copper loss, turbine output, free thermal expansion use actual Python without AI',async()=>{
 const batch=[
 {id:'copper',needsImage:false,question:'A 75 kVA transformer has a full-load copper loss of 1000 W. Determine the copper loss at 60% of rated current.\nA. 360 W\nB. 600 W\nC. 1000 W\nD. 400 W'},
 {id:'turbine',needsImage:false,question:'A water turbine receives a flow rate of 0.05 m³/s under a net head of 20 m. If its efficiency is 70%, determine its mechanical output power. Use water density of 1000 kg/m³ and gravity of 9.81 m/s².\nA. 9.81 kW\nB. 6.867 kW\nC. 14.014 kW\nD. 4.905 kW'},
 {id:'thermal',needsImage:false,question:'A steel rod with a length of 3 m experiences a temperature increase of 40°C. Its coefficient of linear thermal expansion is 11 × 10⁻⁶/°C. Determine its free expansion.\nA. 0.66 mm\nB. 1.1 mm\nC. 1.32 mm\nD. 13.2 mm'}
 ];
 const r=await run([],{typed:true,realPython:true,env:{OPENROUTER_API_KEY:'',GEMINI_API_KEY:'',GROQ_API_KEY:'',ENABLE_OPENAI:'false'},body:{batchQuestions:batch,quickAnswer:true}});
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.pythonComputed,3,JSON.stringify(r.reply));assert.deepEqual(r.reply.problems.map(x=>x.answer),['A. 360 W','B. 6.867 kW','C. 1.32 mm']);assert.deepEqual(r.seen,[]);
 for(const p of r.reply.problems)assert.equal(p.pythonCheck.vault.linkStatus,'complete');
});

test('V3 quick GPT-OSS uses strict closed schema and list interpretation reaches real Python',async()=>{
 const item={...answer().problems[0],subject:'EE',givens:'800 primary turns, 160 secondary turns, 120 V RMS',pythonPlan:undefined,interpretation:{target:'secondary_voltage',output_unit:'V',givens:Object.entries(plan.givens).map(([name,q])=>({name,...q}))}};
 const r=await run([{provider:'groq',payload:{problems:[item]}}],{typed:true,realPython:true,body:{quickAnswer:true}});
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.pythonComputed,1);
 const body=JSON.parse(r.seen[0].body);assert.equal(body.response_format.type,'json_schema');assert.equal(body.response_format.json_schema.strict,true);
 assert.equal(body.reasoning_effort,'low');assert.equal(body.include_reasoning,false);
 const schema=body.response_format.json_schema.schema;
 function check(s){if(s.type==='object'){assert.equal(s.additionalProperties,false);assert.deepEqual(s.required,Object.keys(s.properties));Object.values(s.properties).forEach(check);}if(s.type==='array')check(s.items);}
 check(schema);assert.ok(body.messages[0].content.includes('givens list'));
 assert.equal(r.reply.problems[0].answer,'C. 24 V');assert.equal(r.reply.attempts[0].responseMode,'strict-json-schema');
});
test('Groq JSON-validation 400 retains complete exact-ID records, retries only missing items',async()=>{
 const batch=[{id:'one',needsImage:false,question:providerOnlyQuestion},{id:'two',needsImage:false,question:providerOnlyQuestion}];
 const a={...answer(plan).problems[0],batchId:'one',givens:'source data'};
 const b={...a,batchId:'two'};
 const r=await run([{provider:'groq',error:400,errorBody:{error:{code:'json_validate_failed',message:'PRIVATE_MESSAGE',failed_generation:'{"problems":['+JSON.stringify(a)+',{"batchId":"two"'}}},{provider:'gemini',payload:{problems:[b]}}],{typed:true,realPython:true,body:{quickAnswer:true,batchQuestions:batch}});
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.pythonComputed,2);assert.deepEqual(r.reply.missingIds,[]);
 assert.equal(r.reply.attempts[0].httpStatus,400);assert.equal(r.reply.attempts[0].recoveredFromHttp400,true);assert.equal(r.reply.attempts[1].requestedItems,1);
 assert.ok(!r.seen[1].body.includes('"id":"one"'));assert.ok(!JSON.stringify(r.reply).includes('PRIVATE_MESSAGE'));
});
test('Groq invalid request 400 exposes only allowlisted diagnostics and falls back',async()=>{
 const r=await run([{provider:'groq',error:400,errorBody:{error:{code:'invalid_value',param:'response_format',message:'PRIVATE_MESSAGE',failed_generation:'PRIVATE_RAW'}}},{provider:'gemini',payload:answer(plan)}],{typed:true,body:{quickAnswer:true}});
 assert.equal(r.status,200);assert.equal(r.reply.attempts[0].reason,'groq-request-rejected');assert.equal(r.reply.attempts[0].errorCode,'invalid_value');assert.equal(r.reply.attempts[0].errorParam,'response_format');assert.ok(!JSON.stringify(r.reply).includes('PRIVATE_'));
});
test('V3 Groq OCR uses hidden reasoning; JSON-rejected readable records remain partial',async()=>{
 const q={question:'1. A resistor has a resistance of 2 Ω.\nA. 1\nB. 2\nC. 3\nD. 4',questionNumber:1,scanStatus:'OK',needsImage:false};
 const r=await run([{provider:'gemini',error:503},{provider:'groq',error:400,errorBody:{error:{code:'json_validate_failed',failed_generation:'{"questions":['+JSON.stringify(q)+',{"question":'}}},{provider:'openrouter',error:503}]);
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.questions.length,1);assert.equal(r.reply.scanStatus,'PARTIAL');assert.equal(r.reply.attempts[1].httpStatus,400);
 const b=JSON.parse(r.seen[1].body);assert.equal(b.reasoning_format,'hidden');assert.equal(b.reasoning_effort,'none');
});
test('400 safety rejection is not rerouted or recovered',async()=>{
 const r=await run([{provider:'groq',error:400,errorBody:{error:{code:'content_policy_violation',failed_generation:JSON.stringify(answer(plan))}}}],{typed:true,body:{quickAnswer:true}});
 assert.equal(r.status,422);assert.equal(r.seen.length,1);assert.equal(r.reply.attempts[0].reason,'provider-content-block');
});
test('invalid Groq quantity list gets one plan repair without losing the original answer',async()=>{
 const item={...answer().problems[0],givens:'source data',interpretation:{target:'secondary_voltage',output_unit:'V',givens:[{name:'primary_turns',value:800,unit:'turns'},{name:'primary_turns',value:160,unit:'turns'}]}};
 const r=await run([{provider:'groq',payload:{problems:[item]}},{provider:'gemini',payload:{problems:[item]}}],{typed:true,body:{quickAnswer:true}});
 assert.equal(r.status,200);assert.equal(r.reply.problems[0].answer,'C. 24 V');assert.equal(r.reply.problems[0].answerSource,'ai');assert.equal(r.reply.problems[0].reviewRequired,true);assert.equal(r.reply.pythonComputed,0);assert.equal(r.seen.length,2);
});

test('targeted reread excludes original reader even if independent free providers fail',async()=>{const r=await run([{provider:'groq',error:503},{provider:'openrouter',error:503}],{body:{targetQuestionNumber:4,ocrAvoidProvider:'gemini'}});assert.deepEqual(r.seen.map(x=>x.provider),['groq','openrouter']);assert.ok(r.status>=400);});
test('targeted reread with only original reader returns explicit unavailable',async()=>{const r=await run([],{env:{V3_GEMINI_FREE_API_KEY:'free-gemini',V3_GROQ_FREE_API_KEY:'',OPENROUTER_API_KEY:''},body:{targetQuestionNumber:4,ocrAvoidProvider:'gemini'}});assert.equal(r.status,503);assert.equal(r.reply.reason,'independent-reader-unavailable');assert.equal(r.seen.length,0);});

test('V3 provider timing is reported for extraction and direct Python does not count AI dispatches',async()=>{
 const r=await run([{provider:'gemini',payload:extract()}]);const t=r.reply.performanceV3;assert.equal(t.schemaVersion,1);assert.equal(t.providerCalls,1);assert.equal(t.quotaReservations,1);assert.ok(t.requestMs>=0);assert.ok(t.providerHeaderWaitMs>=0);assert.equal(t.pythonRoundTripMs,0);
 const direct=await run([],{typed:true,realPython:true,body:{quickAnswer:true,batchQuestions:[{id:'t',question,needsImage:false}]}});assert.equal(direct.status,200);assert.equal(direct.reply.performanceV3.providerCalls,0);assert.equal(direct.reply.performanceV3.quotaReservations,0);assert.ok(direct.reply.performanceV3.pythonRoundTripMs>=0);assert.equal(direct.reply.pythonComputed,1);
});


test('supported numerical null plan retries just once and real Python overrides the original wrong candidate',async()=>{
 const original={...answer().problems[0],answer:'B. 20 V',givens:'800 primary turns, 160 secondary turns, 120 V RMS',pythonPlan:null};
 const repaired={...original,answer:'C. 24 V',pythonPlan:plan};
 const r=await run([{provider:'groq',payload:{problems:[original]}},{provider:'gemini',payload:{problems:[repaired]}}],{typed:true,realPython:true,body:{quickAnswer:true}});
 assert.equal(r.status,200);assert.equal(r.seen.length,2);assert.equal(r.reply.pythonComputed,1);
 assert.equal(r.reply.problems[0].answer,'C. 24 V');assert.equal(r.reply.problems[0].aiCandidateAnswer,'B. 20 V');assert.equal(r.reply.problems[0].answerSource,'python');assert.equal(r.reply.problems[0].pythonInputEvidence.status,'source-matched');
});
test('numerical choice shapes and a supported target defeat erroneous THEORY classification',async()=>{
 const original={...answer().problems[0],itemType:'THEORY',givens:'source data',pythonPlan:null};
 const repaired={...original,itemType:'FORMULA',pythonPlan:plan};
 const r=await run([{provider:'groq',payload:{problems:[original]}},{provider:'gemini',payload:{problems:[repaired]}}],{typed:true,realPython:true,body:{quickAnswer:true}});
 assert.equal(r.status,200);assert.equal(r.reply.problems[0].itemType,'FORMULA');assert.equal(r.reply.problems[0].answerSource,'python');assert.equal(r.seen.length,2);
});
test('unavailable repair reader does not cascade into extra requests for a usable candidate',async()=>{
 const item={...answer().problems[0],givens:'source data',pythonPlan:null};
 const r=await run([{provider:'groq',payload:{problems:[item]}},{provider:'gemini',error:503}],{typed:true,body:{quickAnswer:true}});
 assert.equal(r.status,200);assert.equal(r.seen.length,2);assert.equal(r.reply.problems[0].answer,'C. 24 V');assert.equal(r.reply.problems[0].reviewRequired,true);
});

test('all three quick readers use one interpretation contract; Gemini schema and OpenRouter prompt reach real Python',async()=>{
 const item={...answer().problems[0],subject:'EE',givens:'800 primary turns, 160 secondary turns, 120 V RMS',pythonPlan:undefined,interpretation:{model:'symbolic',target:'secondary_voltage',output_unit:'V',givens:Object.entries(plan.givens).map(([name,q])=>({name,...q}))}};
 for(const provider of ['groq','gemini','openrouter']){
  const env=provider==='groq'?verified:provider==='gemini'?{V3_GEMINI_FREE_API_KEY:'free-gemini'}:{};
  const r=await run([{provider,payload:{problems:[item]}}],{typed:true,realPython:true,env,body:{quickAnswer:true}});
  assert.equal(r.status,200);assert.equal(r.reply.pythonComputed,1);assert.equal(r.seen.length,1);
  const request=JSON.parse(r.seen[0].body);
  const prompt=provider==='gemini'?request.contents[0].parts[0].text:provider==='groq'?request.messages[0].content:request.messages[0].content[0].text;
  assert.ok(prompt.includes('Do not return pythonPlan'));assert.ok(!prompt.includes('supply pythonPlan:'));assert.ok(!prompt.includes('Return null otherwise; never omit pythonPlan'));
  if(provider==='gemini'){const schema=request.generationConfig.responseSchema;assert.equal(schema.type,'OBJECT');assert.equal(schema.properties.problems.items.properties.interpretation.properties.givens.type,'ARRAY');assert.equal(r.reply.attempts[0].responseMode,'gemini-response-schema');}
  if(provider==='openrouter'){assert.equal(request.model,'openrouter/free');assert.equal(request.response_format.type,'json_object');}
 }
});

test('relation labels recover on first reader and strong source classification corrects mislabeled math',async()=>{
 const question='In a right triangle, leg a is 9 cm and leg b is 40 cm. Determine the hypotenuse.\nA. 41 cm\nB. 49 cm\nC. 32 cm\nD. 43 cm';
 const item={batchId:'tri',subject:'ESAS',itemType:'FORMULA',scanStatus:'OK',required:'hypotenuse',givens:'9 cm and 40 cm',answer:'B. 49 cm',interpretation:{model:'right_triangle',target:'hypotenuse',output_unit:'cm',givens:[{name:'leg_a',value:9,unit:'cm'},{name:'leg_b',value:40,unit:'cm'}]}};
 for(const provider of ['groq','gemini','openrouter']){
  const env=provider==='groq'?verified:provider==='gemini'?{V3_GEMINI_FREE_API_KEY:'free-gemini'}:{};
  const r=await run([{provider,payload:{problems:[item]}}],{typed:true,realPython:true,env,body:{batchQuestions:[{id:'tri',question,needsImage:false}],quickAnswer:true}});
  assert.equal(r.reply.pythonComputed,1,JSON.stringify(r.reply));
  assert.equal(r.reply.problems[0].answer,'A. 41 cm');
  assert.equal(r.reply.problems[0].subject,'MATH');
  assert.equal(r.reply.problems[0].answerSource,'python');
  assert.equal(r.seen.length,1);
 }
});

test('Gemini keeps all nonempty categorical enums but does not constrain its model field with an empty-string enum',async()=>{
 const {geminiV3QuickSchema,groqV3QuickSchema}=await import('../api/_knowledge/scan-v3.mjs');
 const g=geminiV3QuickSchema().properties.problems.items.properties;
 assert.deepEqual(g.itemType.enum,['FORMULA','THEORY']);
 assert.deepEqual(g.subject.enum,['EE','ESAS','MATH']);
 assert.equal(g.interpretation.properties.model.type,'STRING');
 assert.equal(g.interpretation.properties.model.enum,undefined);
 assert.ok(groqV3QuickSchema().json_schema.schema.properties.problems.items.properties.interpretation.properties.model.enum.includes('symbolic'));
});

test('fresh direct mathematics batch uses real local Python, makes no provider requests, preserves conditional review',async()=>{
 const r=await run([],{typed:true,realPython:true,body:{quickAnswer:true,batchQuestions:[
  {id:'math1',question:"If f(x)=-2x³+4x, find f′(-2).\nA. -20\nB. 20\nC. -16\nD. 0",needsImage:false},
  {id:'math2',question:"A bag contains 3 red and 5 blue balls. Two balls are drawn without replacement. Find the probability that both are red.\nA. 1/8\nB. 3/28\nC. 3/8\nD. 9/64",needsImage:false},
 ]}});
 assert.equal(r.status,200);assert.equal(r.seen.length,0);assert.equal(r.reply.pythonDirectComputed,2);
 assert.deepEqual(r.reply.problems.map(p=>p.answer),['A. -20','B. 3/28']);
 for(const p of r.reply.problems){assert.equal(p.subject,'MATH');assert.equal(p.verificationStatus,'python-direct-source-conditional');assert.equal(p.reviewRequired,true);assert.ok(p.formula);}
});

test('all 135 numerical benchmark items across EE, ESAS and Math route through true Python before any provider',async()=>{
 const batch=[],key=new Map();
 for(const set of 'ABC'){
  const questions=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-'+set+'-questions.json',import.meta.url)));
  for(const q of questions.filter(x=>x.kind==='FORMULA'))batch.push({...q,needsImage:false});
  for(const a of JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-'+set+'-key.json',import.meta.url))))key.set(a.id,a.key);
 }
 assert.equal(batch.length,135);
 let total=0,providerCalls=0,processingMs=0;
 for(let i=0;i<batch.length;i+=10){
  const portion=batch.slice(i,i+10),start=performance.now();
  const r=await run([],{typed:true,realPython:true,body:{quickAnswer:true,batchQuestions:portion}});
  processingMs+=performance.now()-start;providerCalls+=r.seen.length;
  assert.equal(r.status,200,JSON.stringify({ids:portion.map(q=>q.id),reply:r.reply}));
  assert.equal(r.reply.pythonDirectComputed,portion.length);
  assert.equal(r.reply.performanceV3.providerCalls,0);
  assert.equal(r.reservations.length,0);
  for(const p of r.reply.problems){
   const q=portion.find(q=>q.id===p.batchId);assert.ok(q);
   assert.equal(p.answer[0],key.get(q.id),q.id);assert.equal(p.subject,q.subject,q.id);
   assert.equal(p.pythonInputEvidence.status,'source-matched',q.id);assert.equal(p.verificationStatus,'python-direct-source-conditional',q.id);
   assert.equal(p.reviewRequired,true);assert.ok(p.steps,q.id);assert.equal(p.pythonCheck.status,'unique-match');
   if(q.id==='S2B-47')assert.deepEqual(p.pythonCheck.complexValue,{real:14,imag:5});
   total++;
  }
 }
 assert.equal(total,135);assert.equal(providerCalls,0);
 console.log('V3_ALL_SUBJECTS_LOCAL_DIRECT',JSON.stringify({total,providerCalls,processingMs:Math.round(processingMs)}));
});

const concept={id:'concept',needsImage:false,question:'Which physical quantity is measured in farads?\nA. Resistance\nB. Inductance\nC. Capacitance\nD. Conductance'};
const theoryRow={batchId:concept.id,subject:'EE',itemType:'THEORY',scanStatus:'OK',required:'measured quantity',givens:'SI unit farad',answer:'C. Capacitance'};
test('quick text: one bounded transient retry after a rate limit, outage and timeout, only for missing IDs',async()=>{
 const second={...concept,id:'second',question:'What is the SI unit of electric charge?\nA. Volt\nB. Coulomb\nC. Siemens\nD. Farad'};
 const payload={problems:[theoryRow,{...theoryRow,batchId:'second',required:'SI unit',givens:'charge',answer:'B. Coulomb'}]};
 const r=await run([{provider:'groq',error:429},{provider:'gemini',error:503},{provider:'openrouter',timeout:true},{provider:'gemini',payload}],
  {typed:true,realPython:true,body:{quickAnswer:true,batchQuestions:[{id:'alreadyComputed',question,needsImage:false},concept,second]}});
 assert.deepEqual(r.seen.map(s=>s.provider),['groq','gemini','openrouter','gemini']);
 assert.equal(r.reservations.length,4);
 assert.equal(r.reply.attempts[2].reason,'timeout');
 assert.equal(r.reply.attempts[3].transientRetry,true);
 assert.deepEqual(r.reply.missingIds,[]);
 assert.deepEqual(r.reply.problems.map(p=>p.answer),['C. 24 V','C. Capacitance','B. Coulomb']);
 assert.equal(r.reply.problems[0].answerSource,'python');
 assert.ok(r.reply.problems.every(p=>p.reviewRequired===true));
 for(const s of r.seen){
  assert.ok(!s.body.includes('alreadyComputed'));
  assert.ok(!s.body.includes('Models and givens:'));
  assert.ok(s.body.includes('full printed option text'));
 }
});
test('a retry cannot replace a previously answered item and cannot loop after a second outage',async()=>{
 const other={...concept,id:'other',question:'Which material is a good electrical conductor?\nA. Copper\nB. Glass\nC. Rubber\nD. Wood'};
 const r=await run([{provider:'groq',payload:{problems:[theoryRow]}},{provider:'gemini',error:503},{provider:'openrouter',timeout:true},{provider:'gemini',error:503}],
  {typed:true,body:{quickAnswer:true,batchQuestions:[concept,other]}});
 assert.equal(r.seen.length,4);assert.equal(r.reply.attempts[3].requestedItems,1);
 assert.ok(!r.seen.at(-1).body.includes('farads'));assert.ok(r.seen.at(-1).body.includes('conductor'));
 assert.deepEqual(r.reply.missingIds,['other']);assert.equal(r.reply.problems[0].answer,'C. Capacitance');
});
test('no transient retry for a long Retry-After, exhausted readers, budget refusal or a content block',async()=>{
 const opts={typed:true,body:{quickAnswer:true,batchQuestions:[concept]}};
 const rate=await run([{provider:'groq',error:429},{provider:'gemini',error:503,retryAfter:'90'},{provider:'openrouter',error:429}],opts);
 assert.equal(rate.seen.length,3);assert.equal(rate.status,429);
 const denied=await run([],{...opts,denyBudget:true});assert.equal(denied.seen.length,0);
 const blocked=await run([{provider:'groq',error:502},{provider:'gemini',block:true}],opts);
 assert.equal(blocked.status,422);assert.equal(blocked.seen.length,2);
});
test('compact text guidance leaves numerical, mixed and image inputs on the normal calculation path',async()=>{
 const {compactConceptBatch}=await import('../api/_knowledge/scan-v3.mjs');
 const choices=q=>[...q.matchAll(/\n([A-D])\. (.+)/g)].map(m=>({letter:m[1],text:m[2]}));
 assert.equal(compactConceptBatch([concept],choices),true);
 for(const other of [{...concept,needsImage:true},{...concept,registeredMethodHints:['dc_ohm']},{...concept,question:providerOnlyQuestion},
   {...concept,question:'What is the resistance?\nA. 1 Ω\nB. 2 Ω\nC. 3 Ω\nD. 4 Ω'},{...concept,question:'Which circuit is shown in the figure?\nA. low pass\nB. high pass\nC. notch\nD. band pass'}])
   assert.equal(compactConceptBatch([concept,other],choices),false);
});
test('timeout recovery respects each free provider cooldown and a later rejection',async()=>{
 const {recoveryReader}=await import('../api/_knowledge/scan-v3.mjs');
 const models=['groq','gemini','openrouter'].map(provider=>({provider}));
 const cooldown=new Map([['groq',5000]]);
 const transient=[{provider:'gemini',readyAt:2500}];
 const attempts=[{provider:'gemini',status:503},{provider:'openrouter',status:504,reason:'timeout'}];
 assert.equal(recoveryReader(models,attempts,cooldown,transient,4999).provider,'gemini');
 assert.equal(recoveryReader(models,attempts,cooldown,transient,5001).provider,'groq');
 assert.equal(recoveryReader(models,[{provider:'groq',status:429},...attempts],cooldown,transient,5001).provider,'groq');
 assert.equal(recoveryReader(models,[{provider:'groq',status:403},...attempts],cooldown,transient,5001).provider,'gemini');
 assert.equal(recoveryReader(models,attempts.slice(0,1),cooldown,transient,6000),null);
});
test('concept cues use only the stem, abstain for mixed domains and do not override a choice',async()=>{
 const {conceptContext}=await import('../api/_knowledge/scan-v3.mjs');
 assert.equal(conceptContext('Which workplace safety precaution applies here?\nA. Matrix rank').subject,'ESAS');
 assert.equal(conceptContext('Which three-phase network has a singular admittance matrix?'),null);
 assert.equal(conceptContext('What is a state variable?\nA. Probability'),null);
 const item={...concept,question:'Which matrix operation interchanges rows and columns?\nA. Multiplication\nB. Transposition\nC. Scaling\nD. Addition'};
 const r=await run([{provider:'groq',payload:{problems:[{...theoryRow,answer:'B. Transposition',required:'operation',givens:'interchange rows and columns'}]}}],{typed:true,body:{quickAnswer:true,batchQuestions:[item]}});
 assert.equal(r.reply.problems[0].subject,'MATH');
 assert.equal(r.reply.problems[0].answer,'B. Transposition');
 assert.equal(r.reply.problems[0].reviewRequired,true);
});
test('unseen engineering inputs support alternate requests without changing assumed units or targets',async()=>{
 const {engineeringSourcePlan}=await import('../api/_knowledge/v3-engineering-source.mjs');
 const stem='A 20 kVA transformer operates at 50% rated load and 0.8 power factor. Core loss is 120 W and full-load copper loss is 320 W. ';
 const options='\nA. 80 %\nB. 97.560976 %\nC. 98.3 %\nD. 95 %';
 const verbs=['Calculate','Obtain','compute','Determine','FIND','Work out'];
 const batch=verbs.map((verb,i)=>({id:'alt'+i,needsImage:false,question:stem+verb+' efficiency.'+options}));
 for(const q of batch)assert.deepEqual(engineeringSourcePlan(q),engineeringSourcePlan(batch[0]));
 for(const [a,b] of [['kVA','mVA'],['efficiency','maximum efficiency'],['W','kW'],['0.8','0.8 or 0.7']]){
  assert.equal(engineeringSourcePlan({...batch[0],question:batch[0].question.replace(a,b)}),null);
 }
 batch.push({id:'freq',needsImage:false,question:'An 8-pole, 60 Hz induction motor runs at 846 rpm. Obtain the rotor electrical frequency.\nA. 54 Hz\nB. 60 Hz\nC. 3.6 Hz\nD. 6 Hz'});
 const r=await run([],{typed:true,realPython:true,body:{quickAnswer:true,batchQuestions:batch}});
 assert.equal(r.seen.length,0);assert.equal(r.reply.pythonDirectComputed,batch.length);
 assert.deepEqual(r.reply.problems.map(q=>q.answer),[...verbs.map(()=>'B. 97.560976 %'),'C. 3.6 Hz']);
});
test('concepts get a linked Vault condition, no example data or automatic answer selection',async()=>{
 const q={id:'phase',needsImage:false,question:'Which phase connection provides a neutral in a three-phase supply?\nA. Wye\nB. Closed delta\nC. Open delta\nD. None'};
 const item={...theoryRow,batchId:q.id,answer:'B. Closed delta',required:'connection',givens:'three-phase supply'};
 const r=await run([{provider:'groq',payload:{problems:[item]}}],{typed:true,body:{quickAnswer:true,batchQuestions:[q]}});
 assert.equal(r.seen.length,1);assert.ok(r.seen[0].body.includes('Balanced Three-Phase Power (Line Values)'));
 assert.ok(r.seen[0].body.includes('Wye uses'));assert.ok(!r.seen[0].body.includes('Models and givens:'));
 assert.equal(r.reply.problems[0].answer,item.answer);
 assert.equal(r.reply.problems[0].reviewRequired,true);assert.equal(r.reply.problems[0].calculationChecked,false);
});
test('invalid final records allow recovery from an earlier outage for a single missing question',async()=>{
 const r=await run([{provider:'groq',error:429},{provider:'gemini',error:503},
  {provider:'openrouter',payload:{problems:[]}},{provider:'gemini',payload:{problems:[theoryRow]}}],
  {typed:true,body:{quickAnswer:true,batchQuestions:[concept]}});
 assert.equal(r.reply.attempts[2].reason,'no-usable-records');
 assert.deepEqual(r.seen.map(x=>x.provider),['groq','gemini','openrouter','gemini']);
 assert.equal(r.reply.problems[0].answer,theoryRow.answer);
 assert.deepEqual(r.reply.missingIds,[]);
});
test('one rejected recovery can use the other recovered reader within the two spare slots',async()=>{
 const r=await run([{provider:'groq',error:503},{provider:'gemini',error:503},
  {provider:'openrouter',timeout:true},{provider:'groq',error:429,retryAfter:'90'},
  {provider:'gemini',payload:{problems:[theoryRow]}}],
  {typed:true,body:{quickAnswer:true,batchQuestions:[concept]}});
 assert.equal(r.reservations.length,5);
 assert.deepEqual(r.seen.map(x=>x.provider),['groq','gemini','openrouter','groq','gemini']);
 assert.ok(r.reply.attempts.slice(3).every(x=>x.transientRetry));
 assert.deepEqual(r.reply.missingIds,[]);
});
test('throttled recovery never reuses the same reader or skips Retry-After',async()=>{
 const {recoveryReader}=await import('../api/_knowledge/scan-v3.mjs');
 const models=['groq','gemini','openrouter'].map(provider=>({provider}));
 const attempts=[{provider:'gemini',status:503},{provider:'openrouter',reason:'timeout',status:504},
  {provider:'groq',reason:'provider-http',status:429,transientRetry:true}];
 const transient=[{provider:'gemini',readyAt:4000}];
 const cooldown=new Map([['groq',1000],['gemini',4000]]);
 assert.equal(recoveryReader(models,attempts,cooldown,transient,3999),null);
 assert.equal(recoveryReader(models,attempts,cooldown,transient,4000).provider,'gemini');
 attempts.push({provider:'gemini',reason:'timeout',status:504,transientRetry:true});
 assert.equal(recoveryReader(models,attempts,cooldown,transient,5000),null);
});
test('quick extraction keeps original units and rejects a reader that invents a winding count',async()=>{
 const bad={...plan,givens:{...plan.givens,primary_turns:{value:999,unit:'turns'}}};
 const r=await run([{provider:'groq',payload:answer(bad)},{provider:'gemini',payload:answer(plan)}],
  {typed:true,body:{quickAnswer:true},realPython:true});
 assert.ok(r.seen[0].body.includes('original number and unit'));
 assert.equal(r.seen.length,2);
 assert.equal(r.pythonRows[0].plan.givens.primary_turns.value,800);
 assert.equal(r.reply.problems[0].answerSource,'python');
});
test('both numerical diagnostic sets survive a complete provider outage using real Python',async()=>{
 const {loadSets}=await import('./v3-stage2-fixtures.mjs');
 const {D,E}=loadSets();
 for(const fixture of [D,E]){
  for(let i=0;i<15;i+=5){
   const batchQuestions=fixture.rows.slice(i,i+5).map(({id,question})=>({id,question,needsImage:false}));
   const r=await run([],{typed:true,realPython:true,denyBudget:true,body:{quickAnswer:true,batchQuestions}});
   assert.equal(r.reservations.length,0);
   assert.equal(r.reply.pythonDirectComputed,5);
   for(const q of batchQuestions){
    const actual=r.reply.problems.find(a=>a.batchId===q.id);
    const key=fixture.key.get(q.id);
    assert.equal(actual.answer,key.key+'. '+key.expected);
    assert.equal(actual.pythonInputEvidence.status,'source-matched');
    assert.equal(actual.reviewRequired,true);
   }
  }
 }
});
test('independent wording, input changes and invalid assumptions for typed quantities',async()=>{
 const {sourceFallbackPlan}=await import('../api/_knowledge/v3-source-fallback.mjs');
 const a='A bar supports an axial tensile force of 15 kN over a cross-sectional area of 125 mm². Find axial stress.';
 const b='A particle travels at a speed of 8 m/s.';
 const c='A body of mass 3 kg travels at a speed of 8 m/s. Compute kinetic energy.';
 const opts='\nA. 70 MPa\nB. 90 MPa\nC. 100 MPa\nD. 120 MPa';
 const q=(id,stem,options=opts)=>({id,question:stem+options,needsImage:false});
 for(const bad of [a.replace('kN','KN'),a.replace('axial tensile','shear'),a.replace('15','15 or 16'),a.replace('125','0'),b]){
  assert.equal(sourceFallbackPlan(q('reject',bad)),null);
 }
 assert.equal(sourceFallbackPlan({...q('photo',c),needsImage:true}),null);
 const r=await run([],{typed:true,realPython:true,body:{quickAnswer:true,batchQuestions:[
  q('axial',a),q('travel',c,'\nA. 96 J\nB. 128 J\nC. 11 J\nD. 24 J')]}});
 assert.equal(r.seen.length,0);
 assert.deepEqual(r.reply.problems.map(x=>x.answer),['D. 120 MPa','A. 96 J']);
});
test('topology guidance distinguishes voltage from current and abstains on mixed cases',async()=>{
 const {conceptContext}=await import('../api/_knowledge/scan-v3.mjs');
 const stem='Which relationship applies to a balanced wye-connected load?';
 assert.match(conceptContext(stem).check,/I_line \/ I_phase = 1/);
 assert.match(conceptContext(stem.replace('wye','delta')).check,/V_line \/ V_phase = 1/);
 for(const w of ['unbalanced wye','balanced star and delta','balanced open-delta'])
  assert.equal(conceptContext(stem.replace('balanced wye',w)).topologySpecific,false);
});
test('OCR protects connection and balance qualifiers in both readers',async()=>{
 const {veV3OcrSignature}=await import('../api/_knowledge/v3-ocr-symbols.mjs');
 const ui=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const start=ui.indexOf('function veV3SymbolCanonical(');
 const browser=new Function(ui.slice(start,ui.indexOf('function veV3CompareTokenLists(',start))+';return veV3OcrSignature')();
 const s='A balanced star-connected load has line-to-line voltage 230 V.';
 for(const x of [s.replace('star','delta'),s.replace('balanced','unbalanced'),s.replace('line-to-line','line-to-neutral')]){
  assert.notEqual(veV3OcrSignature(s),veV3OcrSignature(x));
  assert.equal(veV3OcrSignature(x),browser(x));
 }
});
test('short remaining rate limit can be scheduled only at its exact reset',async()=>{
 const {recoveryReader}=await import('../api/_knowledge/scan-v3.mjs');
 const provider='groq',attempts=[{provider,status:429},{provider:'openrouter',reason:'timeout'}];
 const pick=until=>recoveryReader([{provider}],attempts,new Map([[provider,until]]),[],10000);
 assert.equal(pick(11501),null);
 assert.equal(pick(11500).readyAt,11500);
});
test('line and phase conflicts are independently checked before accepting a second reading',async()=>{
 const q={...concept,question:'For a balanced wye-connected load, compare line current and phase current.\nA. Line current is zero\nB. Phase current is three times line current\nC. Line current is √3 times phase current\nD. They are equal'};
 const reply=answer=>({problems:[{...theoryRow,answer,givens:'balanced load',required:'current ratio'}]});
 const bad=reply('C. Line current is √3 times phase current'),good=reply('D. They are equal');
 const opts={typed:true,body:{quickAnswer:true,batchQuestions:[q]}};
 const r=await run([{provider:'groq',payload:bad},{provider:'gemini',payload:good}],opts);
 assert.equal(r.seen.length,2);
 assert.ok(r.seen[1].body.includes('connection-ratio-conflict'));
 assert.equal(r.reply.problems[0].answer,'D. They are equal');
 assert.equal(r.reply.problems[0].reviewRequired,true);
 const fail=await run([{provider:'groq',payload:bad},{provider:'gemini',error:503},{provider:'openrouter',error:503}],opts);
 assert.equal(fail.reply.problems[0].reviewReason,'connection-ratio-conflict');
 const delta=await run([{provider:'groq',payload:bad}],{typed:true,body:{quickAnswer:true,batchQuestions:[{...q,question:q.question.replace('wye','delta')}]}});
 assert.equal(delta.seen.length,1);
 assert.equal(delta.reply.problems[0].answer,bad.problems[0].answer);
});

for (const failure of [{timeout:true},{payload:{problems:[]}}]) {
 test('Free router recovers once after '+(failure.timeout?'timeout':'empty response'),async()=>{
   const provider='openrouter';
   const r=await run([{provider,...failure},{provider,payload:answer(plan)}],{typed:true,env:{},body:{quickAnswer:true}});
   assert.equal(r.seen.length,2);
   assert.equal(r.status,200);
   assert.equal(r.reply.problems[0].answer,'C. 24 V');
   for(const call of r.seen){
     assert.equal(call.model,'openrouter/free');
     assert.equal(JSON.parse(call.body).reasoning.enabled,false);
   }
 });
}
test('Free router stops at quota limit',async()=>{
 const r=await run([{provider:'openrouter',error:429}],{typed:true,env:{},body:{quickAnswer:true}});
 assert.equal(r.seen.length,1);
});
for(const role of ['regular','beta','unknown'])for(const typed of [false,true]){
 test('V3 denies forged Owner '+role+' typed='+typed,async()=>{
 const r=await run([],{role,typed,body:{role:'owner',ownerMethodBank:true}});
 assert.equal(r.status,403);assert.equal(r.seen.length,0);assert.equal(r.reservations.length,0);
 });
}
test('Ideal valve invariant follows the choices and rejects conflicting conditions',async()=>{
 const {valveInvariant}=await import('../api/_knowledge/scan-v3.mjs');
 const stem='Which thermodynamic property stays constant across an ideal throttling valve with negligible kinetic and potential energy changes?';
 for(let i=0;i<4;i++){
 const opts=['Entropy','Pressure','Density'];opts.splice(i,0,'Specific enthalpy');
 const question=stem+'\n'+opts.map((v,j)=>'ABCD'[j]+'. '+v).join('\n');
 const r=await run([],{typed:true,body:{quickAnswer:true,batchQuestions:[{id:'valve',question,needsImage:false}]}});
 assert.equal(r.reply.problems[0].answer,'ABCD'[i]+'. Specific enthalpy');
 assert.equal(r.reply.pythonComputed,0);assert.equal(r.seen.length,0);
 for(const changed of ['nonideal throttling valve','nozzle','ideal throttling valve with heat input']){
 assert.equal(valveInvariant(question.replace('ideal throttling valve',changed),()=>{throw Error('unsafe match')}),null);
 }
 }
});
test('uncertain photo symbols stay available for review without a silent rewrite',async()=>{
 const text='1. A 220 iF capacitor charges. Find its energy.\nA. 1 J\nB. 2 J\nC. 3 J\nD. 4 J';
 const r=await run(['gemini','groq','openrouter'].map(provider=>({provider,payload:extract(text)})));
 assert.equal(r.reply.questions[0].question,text);
 assert.equal(r.reply.questions[0].scanStatus,'UNREADABLE');
 assert.ok(r.reply.questions[0].symbolIssues.includes('uncertain-unit'));
 assert.equal(r.reply.scanStatus,'PARTIAL');
});
test('DC transistor gain uses emitter minus collector before matching a shuffled option',async()=>{
 for(const [stem,choices,answer] of [
 ['If in a transistor, I_C = 100 mA and I_E = 100.5 mA, then the value of current amplification factor, β is ____.',[50,10,200,100],'C. 200'],
 ['A BJT has collector current of 6 mA and emitter current of 6.1 mA. Find the current gain.',[60,10,70,50],'A. 60']]){
 const question=stem+'\n'+choices.map((x,i)=>'ABCD'[i]+'. '+x).join('\n');
 const r=await run([],{typed:true,realPython:true,env:{},body:{quickAnswer:true,batchQuestions:[{id:'gain',question,needsImage:false}]}});
 const p=r.reply.problems?.[0];assert.equal(p?.answer,answer,JSON.stringify(r.reply).slice(0,520));assert.equal(p.answerSource,'python');assert.equal(r.seen.length,0);assert.match(p.steps,/dfrac/);
 }
});

test('camera follow-up: ten-item text batch includes pair roots through the signed Python bridge without AI',async()=>{
 const fixture=[
 ['Find the roots of x² - 7x + 12 = 0.',['2, 6','-3, -4','3, 4','1, 12'],'C. 3, 4'],
 ['An ideal transformer has 800 primary turns and 200 secondary turns. If the primary voltage is 240 V, find the secondary voltage.',['60 V','120 V','480 V','960 V'],'A. 60 V'],
 ['Find the sum of the first 12 terms of an arithmetic progression with first term 5 and common difference 3.',['258','246','228','264'],'A. 258'],
 ['Evaluate ∫₀² (3x² + 2) dx.',['8','12','16','10'],'B. 12'],
 ...Array.from({length:6},(_,i)=>['A '+(120+30*i)+' V source supplies a 30 Ω resistor. Find the current.',['1 A','2 A','3 A',(4+i)+' A'],'D. '+(4+i)+' A'])
 ];
 const batch=fixture.map(([stem,opts],i)=>({id:'q'+i,question:stem+'\n'+opts.map((v,j)=>'ABCD'[j]+'. '+v).join('\n'),needsImage:false}));
 const r=await run([],{typed:true,realPython:true,env:{OPENROUTER_API_KEY:'',GEMINI_API_KEY:'',GROQ_API_KEY:'',ENABLE_OPENAI:'false'},body:{batchQuestions:batch,quickAnswer:true}});
 assert.equal(r.status,200,JSON.stringify(r.reply));assert.equal(r.reply.pythonDirectComputed,10);
 assert.deepEqual(r.reply.problems.map(p=>p.answer),fixture.map(x=>x[2]));
 assert.deepEqual(r.reply.problems[0].pythonCheck.rootValues,[3,4]);
 assert.deepEqual(r.seen,[]);assert.deepEqual(r.reservations,[]);
});
