import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const api=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8');
const client=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const start=api.indexOf("const SCAN_CONSENT_VERSION=");
const end=api.indexOf("export default async function handler",start);
const allowed=new Function(api.slice(start,end)+';return scanConsentAllowed;')();
const now=Date.parse('2026-12-14T05:00:00Z');
const consent={version:'2026-12-14-scan-v1',purpose:'solve-only',accepted:true,accountId:'user1',scope:'photo',acceptedAt:new Date(now).toISOString()};
test('versioned request consent is required',()=>{
 assert.equal(allowed({scanConsent:consent,imageBase64:'x'},'user1',now),true);
 assert.equal(allowed({imageBase64:'x'},'user1',now),false);
 assert.equal(allowed({scanConsent:{...consent,accepted:false}},'user1',now),false);
 assert.equal(allowed({scanConsent:{...consent,version:'old'}},'user1',now),false);
 assert.equal(allowed({scanConsent:{...consent,purpose:'training'}},'user1',now),false);
});
test('consent bound to account, time and action',()=>{
 assert.equal(allowed({scanConsent:consent},'user2',now),false);
 assert.equal(allowed({scanConsent:{...consent,acceptedAt:new Date(now-7*3600000).toISOString()}},'user1',now),false);
 assert.equal(allowed({scanConsent:{...consent,acceptedAt:new Date(now+120000).toISOString()}},'user1',now),false);
 assert.equal(allowed({scanConsent:{...consent,scope:'text'},operation:'extract'},'user1',now),false);
 assert.equal(allowed({scanConsent:{...consent,scope:'text'},textPrompt:'question'},'user1',now),true);
});
test('cancel creates no grant; legacy never stores permission',()=>{
 const i=client.indexOf('const VE_SCAN_CONSENT_VERSION='),j=client.indexOf('// Backend owns model fallback',i);
 const code=client.slice(i,j);
 assert.ok(!/localStorage/.test(code));
 const build=accepted=>new Function('currentAuthUser','window','showToast',code+';return veAskScanPermission;')({id:'user1'},{location:{search:""},confirm:()=>accepted},()=>{});
 assert.equal(build(false)('photo'),null);
 const c=build(true)('photo');
 assert.equal(c.accountId,'user1');assert.equal(c.purpose,'solve-only');assert.equal(c.accepted,true);
});
test('upload permission precedes processing and saving is explicit',()=>{
 const start=client.indexOf('async function handleImageScanAndSolve(event)');
 const end=client.indexOf('async function vePrepareScanPhoto',start);
 const body=client.slice(start,end);
 assert.ok(body.indexOf("veAskScanPermission('photo')")<body.indexOf('scanBatchInProgress = true'));
 assert.ok(body.includes("if(!scanConsent){event.target.value='';showToast('Upload cancelled.');return;}"));
 assert.ok(client.includes('renderAutoResultCards(withIds,{save:false})'));
 assert.ok(client.includes('{save: false, preserveReveal: true}'));
 assert.ok(client.includes("if(!window.confirm('Save this question and its solution"));
});
test('server rejects missing permission and shared learning before provider use',async()=>{
 const calls=[];
 const handler=new Function('fetch','process',api.replace('export default async function handler','async function handler')+';return handler;')(async url=>{calls.push(url);if(url.endsWith('/auth/v1/user'))return {ok:true,json:async()=>({id:'user1',email_confirmed_at:'confirmed'})};throw Error('Unexpected network call');},{env:{SUPABASE_URL:'https://mock.invalid',SUPABASE_SERVICE_ROLE_KEY:'test'}});
 for(const body of [{imageBase64:'x'},{scanConsent:{...consent,acceptedAt:new Date().toISOString()},autoLearn:true}]){
  let status,reply;await handler({method:'POST',headers:{authorization:'Bearer token'},body},{status(n){status=n;return this},json(v){reply=v;return this}});
  assert.equal(status,403);assert.ok(/Permission|Shared learning/.test(reply.error));
 }
 assert.equal(calls.length,2);assert.ok(calls.every(x=>x.endsWith('/auth/v1/user')));
});

test('V3 consent is reused in the same tab, keeps timestamp, binds account and expires',()=>{
 const i=client.indexOf('const VE_SCAN_CONSENT_VERSION='),j=client.indexOf('// Backend owns model fallback',i);
 const store=new Map();let confirms=0,accepted=true;
 const win={location:{search:'?scan=v3'},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},confirm:()=>{confirms++;return accepted}};
 const build=new Function('currentAuthUser','window','showToast',client.slice(i,j)+';return {ask:veAskScanPermission,clear:veClearV3ScanPermission,setUser:u=>currentAuthUser=u};');
 let a=build({id:'user1'},win,()=>{});
 accepted=false;assert.equal(a.ask('photo'),null);assert.equal(store.size,0);
 accepted=true;const first=a.ask('photo');assert.equal(confirms,2);
 const second=a.ask('text');assert.equal(confirms,2);assert.equal(second.scope,'text');assert.equal(second.acceptedAt,first.acceptedAt);
 a=build({id:'user1'},win,()=>{});assert.equal(a.ask('follow-up').acceptedAt,first.acceptedAt);assert.equal(confirms,2);
 a.setUser({id:'user2'});assert.equal(a.ask('photo').accountId,'user2');assert.equal(confirms,3);
 const key='ve_v3_scan_permission_v1',old=JSON.parse(store.get(key));store.set(key,JSON.stringify({...old,acceptedAt:new Date(Date.now()-7*3600000).toISOString()}));
 a.ask('photo');assert.equal(confirms,4);
 a.clear();assert.equal(store.size,0);a.ask('photo');assert.equal(confirms,5);
 win.location.search='';const legacy=build({id:'user1'},win,()=>{});legacy.ask('photo');legacy.ask('photo');assert.equal(confirms,7);
});
