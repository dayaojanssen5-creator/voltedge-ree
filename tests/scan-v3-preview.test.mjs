import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const api=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8');
const client=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const env={V3_PREVIEW_ENABLED:'true',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'scan-v3',V3_PYTHON_SECRET:'test-only-secret-'.repeat(3),VERCEL_URL:'test-preview.vercel.app',SUPABASE_URL:'https://mock.invalid',SUPABASE_SERVICE_ROLE_KEY:'test',GEMINI_API_KEY:'mock'};
const gate=new Function(api.slice(api.indexOf('function v3PreviewEnabled'),api.indexOf('export default async function handler'))+';return v3PreviewEnabled')();
test('explicit preview branch and environment are mandatory',()=>{
 assert.equal(gate(env),true);
 for(const change of [{VERCEL_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'main'},{V3_PREVIEW_ENABLED:'false'},{V3_PYTHON_SECRET:'short'},{VERCEL_URL:'test-previewXvercelXapp'},{VERCEL_URL:'external.example'}])assert.equal(gate({...env,...change}),false);
});
async function request(role,changes={},bodyChanges={}){
 const calls=[];
 const handler=new Function('fetch','process','AbortSignal',api.replace('export default async function handler','async function handler')+';return handler')(
  async url=>{
   calls.push(url);
   if(url.endsWith('/auth/v1/user'))return {ok:true,json:async()=>({id:'owner1',email_confirmed_at:'confirmed',user_metadata:{ve_v3_scan_consent:{version:'2026-12-14-v3-account-v1',purpose:'solve-only',accepted:true,accountId:'owner1',acceptedAt:new Date().toISOString()}}})};
   if(url.includes('/ve_account_roles?'))return {ok:true,json:async()=>[{role}]};
   throw Error('Unexpected provider or quota request');
  },{env:{...env,...changes}},{timeout:()=>null});
 let status,reply;
 const consent={version:'2026-12-14-scan-v1',purpose:'solve-only',accepted:true,accountId:'owner1',scope:'photo',acceptedAt:new Date().toISOString()};
 await handler({method:'POST',headers:{authorization:'Bearer token'},body:{scanConsent:consent,operation:'extract',scanVersion:'v3',imageBase64:'test',mimeType:'image/png',...bodyChanges}},{status(n){status=n;return this},json(v){reply=v;return this}});
 return {status,reply,calls};
}
test('disabled or production V3 is denied before provider use',async()=>{
 for(const changes of [{V3_PREVIEW_ENABLED:'false'},{VERCEL_ENV:'production'}]){
  const result=await request('owner',changes);
  assert.equal(result.status,403);assert.ok(result.reply.error.includes('disabled'));
  assert.ok(result.calls.every(url=>url.startsWith('https://mock.invalid/')));
 }
});
test('Beta and Regular cannot use V3 extraction even with a valid request',async()=>{
 for(const role of ['beta','regular']){
  const result=await request(role);
  assert.equal(result.status,403);assert.ok(result.calls.every(url=>url.startsWith('https://mock.invalid/')));
 }
});
test('typed V3 and missing consent are rejected',async()=>{
 assert.equal((await request('owner',{}, {operation:undefined,textPrompt:'Test'})).status,403);
 assert.equal((await request('owner',{}, {scanConsent:null})).status,403);
});
test('V3 free-provider restriction never falls back to configured Gemini',async()=>{
 const result=await request('owner');
 assert.equal(result.status,503);
 assert.ok(result.reply.error.includes('No compatible AI provider'));
 assert.ok(result.calls.every(url=>url.startsWith('https://mock.invalid/')));
});
test('photo preview explicitly sends v3 and bypasses legacy local preemption',()=>{
 assert.ok(client.includes("new URLSearchParams(window.location.search).get('scan')==='v3'"));
 assert.ok(client.includes("if(v3Preview&&veAccountRole!=='owner')"));
 assert.ok(client.includes("scanVersion:'v3'"));
 assert.ok(client.includes("if(!veV3PreviewRequested())for(const page of pages)"));
 assert.ok(client.includes("veV3PreviewRequested()?['openrouter']"));
 assert.ok(api.includes("m.provider!=='openrouter'||m.model==='openrouter/free'"));
 assert.ok(api.includes("const pythonUrl='https://'+process.env.VERCEL_URL+'/api/python-v3'"));
});
