import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=read('js/app.js');
const lockSource=source.slice(source.indexOf('    function veQuizOpenedAt('),source.indexOf('    function veExpireDeck('));
const lock=new Function(lockSource+';return {veHasUnfinishedCloudQuiz,veDeckExpired};')();
test('unfinished legacy Quiz stays locked after 48 hours; completed set may expire',()=>{
  const now=Date.now(), id='slot__'+(now-172800000)+'_abc';
  const items=[{id,quizLockVersion:'1'}];
  assert.equal(lock.veHasUnfinishedCloudQuiz(items,{},now),true);
  assert.equal(lock.veDeckExpired(items,{},now),false);
  assert.equal(lock.veHasUnfinishedCloudQuiz(items,{[id]:{pickedCorrect:false}},now),false);
  assert.equal(lock.veDeckExpired(items,{[id]:{pickedCorrect:false}},now),true);
  assert.equal(lock.veHasUnfinishedCloudQuiz([],{},now),false);
});
test('staged SQL has no clock-based unfinished unlock',()=>{
  const sql=read('sql/pre_release_legacy_quiz_lock.sql');
  assert.match(sql,/if locked then/);
  assert.doesNotMatch(sql,/locked := false|86400 seconds/);
});
async function invoke(path,req,steps=[],env={}){
  const calls=[];
  const fetch=async (url,opts)=>{calls.push({url,opts});if(!steps.length)throw Error('unexpected fetch');return steps.shift();};
  const handler=new Function('fetch','process','AbortSignal',read(path).replace('export default','return'))(fetch,{env:{SUPABASE_SERVICE_ROLE_KEY:'mock',SUPABASE_URL:'https://example.invalid',...env}},AbortSignal);
  let status,body;const headers={};const res={setHeader(k,v){headers[k]=v;},status(v){status=v;return this;},json(v){body=v;return this;}};
  await handler(req,res);return {status,body,headers,calls};
}
const reply=(json,ok=true,status=200)=>({ok,status,json:async()=>json});
const request=body=>({method:'POST',headers:{authorization:'Bearer mock'},body});
const identity={id:'test-user',email_confirmed_at:'2026-01-01'};
for(const path of ['api/quiz.js','api/vault-practice.js','api/owner-quiz.js']){
 test(path+' rejects anonymous requests without network access',async()=>{
   const r=await invoke(path,{method:'POST',headers:{},body:{}});
   assert.equal(r.status,401);assert.equal(r.calls.length,0);
   assert.match(r.headers['Cache-Control'],/no-store/);
 });
}
test('stable Quiz accepts verified account and binds RPC to authenticated identity',async()=>{
 const r=await invoke('api/quiz.js',request({action:'start',subject:'EE',type:'MIXED',p_user:'other-user'}),[reply(identity),reply({ok:true})]);
 assert.equal(r.status,200);assert.equal(r.calls.length,2);
 assert.match(r.calls[1].url,/ve_secure_regular_quiz$/);
 assert.equal(JSON.parse(r.calls[1].opts.body).p_user,identity.id);
});
test('explicit maintenance switch preserves owner-only gate',async()=>{
 const r=await invoke('api/quiz.js',request({action:'start',subject:'EE',type:'MIXED'}),[reply(identity),reply([{role:'regular'}])],{VE_SECURE_QUIZ_RELEASE:'false'});
 assert.equal(r.status,503);assert.equal(r.calls.length,2);
});
test('stable Quiz rejects unverified identity',async()=>{
 const r=await invoke('api/quiz.js',request({action:'resume'}),[reply({id:'test-user'})]);
 assert.equal(r.status,403);assert.equal(r.calls.length,1);
});
test('owner quiz refuses unverified identity before RPC',async()=>{
 const r=await invoke('api/owner-quiz.js',request({action:'resume'}),[reply({id:'test-user'})]);
 assert.equal(r.status,403);assert.equal(r.calls.length,1);
});
test('Vault denies account when protected RPC refuses role',async()=>{
 const r=await invoke('api/vault-practice.js',request({action:'start',subject:'EE',topic:'Circuits'}),[reply(identity),reply({code:'42501'},false,403)]);
 assert.equal(r.status,403);assert.equal(r.calls.length,2);
 assert.equal(JSON.parse(r.calls[1].opts.body).p_user,identity.id);
});
