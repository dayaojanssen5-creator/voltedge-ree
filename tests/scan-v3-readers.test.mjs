import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8')
 .replace('export default async function handler','async function handler').replaceAll('await import(', 'await loadModule(');
const build=new Function('fetch','process','AbortSignal','loadModule',source+';return handler');
const base={V3_PREVIEW_ENABLED:'true',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'scan-v3',
 V3_PYTHON_SECRET:'mock-preview-secret-'.repeat(2),VERCEL_URL:'test-preview.vercel.app',
 SUPABASE_URL:'https://mock.invalid',SUPABASE_SERVICE_ROLE_KEY:'test',OPENROUTER_API_KEY:'free-router',
 GEMINI_API_KEY:'unverified-key',GROQ_API_KEY:'unverified-key',ENABLE_OPENAI:'true',OPENAI_API_KEY:'paid-key'};
const verified={V3_GEMINI_FREE_API_KEY:'free-gemini',V3_GROQ_FREE_API_KEY:'free-groq'};
const question='An ideal single-phase transformer has 800 primary turns and 160 secondary turns. The primary voltage is 120 V RMS. What is the secondary RMS voltage?\nA. 12 V\nB. 20 V\nC. 24 V\nD. 600 V';
const providerOnlyQuestion=question.replace(' turns. The primary', ' turns; the primary');
const plan={model:'symbolic',relations:['ideal_transformer_voltage'],target:'secondary_voltage',output_unit:'V',givens:{
 primary_turns:{value:800,unit:'turns'},secondary_turns:{value:160,unit:'turns'},primary_voltage:{value:120,unit:'V'}}};
const extract=(text=question,status='OK')=>({scanStatus:status,moreQuestions:false,questions:[{question:text,scanStatus:'OK',needsImage:false}]});
const answer=(pythonPlan)=>({scanStatus:'OK',problems:[{batchId:'typed1',answer:'C. 24 V',steps:'Apply the transformer turns ratio.',scanStatus:'OK',itemType:'FORMULA',required:'secondary RMS voltage',givens:[],pythonPlan}]});
async function run(sequence,{env=verified,typed=false,body={},denyBudget=false}={}){
 const seen=[],reservations=[]; let pythonRows=[];
 const response=(v,status=200)=>({status,ok:status<400,headers:new Headers(),json:async()=>v});
 const fetchMock=async(url,opts)=>{
   if(url.endsWith('/auth/v1/user'))return response({id:'owner1',email_confirmed_at:'yes',user_metadata:{ve_v3_scan_consent:{version:'2026-12-14-v3-account-v1',purpose:'solve-only',accepted:true,accountId:'owner1',acceptedAt:new Date().toISOString()}}});
   if(url.includes('/ve_account_roles?'))return response([{role:'owner'}]);
   if(url.endsWith('/ve_log_notice'))return response({});
   if(url.includes('/ve_reserve_ai')){reservations.push(JSON.parse(opts.body));return response({ok:!denyBudget})}
   if(url==='https://test-preview.vercel.app/api/python-v3'){
     pythonRows=JSON.parse(opts.body);
     return response({results:pythonRows.map(r=>({id:r.id,model:r.plan.model,target:r.plan.target,relations:r.plan.relations,unit:r.plan.output_unit,value:24,letter:'C',status:'unique-match'}))});
   }
   const provider=url.includes('generativelanguage')?'gemini':url.includes('api.groq')?'groq':url.includes('openrouter.ai')?'openrouter':'UNEXPECTED';
   const payload=JSON.parse(opts.body);seen.push({provider,model:payload.model,key:opts.headers['x-goog-api-key']??opts.headers.Authorization?.slice(7),body:JSON.stringify(payload)});
   const entry=sequence[seen.length-1];assert.equal(provider,entry?.provider);
   if(entry.error)return response({},entry.error);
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
