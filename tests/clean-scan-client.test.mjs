import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {createPythonClient} from "../api/_scan/python-client.mjs";
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"scan-clean-rebuild",CLEAN_SCAN_ENABLED:"true",CLEAN_SCAN_SECRET:"x".repeat(32),VERCEL_URL:"example.vercel.app"};
test("production and wrong branch disabled",()=>{assert.equal(createPythonClient({env:{...env,VERCEL_ENV:"production"}}),null);assert.equal(createPythonClient({env:{...env,VERCEL_GIT_COMMIT_REF:"main"}}),null);});
test("signed same-deployment request",async()=>{const client=createPythonClient({env,fetcher:async(url,opt)=>{assert.equal(url,"https://example.vercel.app/api/python-clean");assert.equal(opt.redirect,"error");assert.equal(opt.headers["X-Clean-Signature"],createHmac("sha256",env.CLEAN_SCAN_SECRET).update(opt.headers["X-Clean-Time"]+"."+opt.body).digest("hex"));return {status:200,json:async()=>({results:[{id:"item",result:{value:15}}]})};}});assert.deepEqual(await client({method:"test"}),{value:15});});
test("failed Python response stays failure",async()=>{const client=createPythonClient({env,fetcher:async()=>({status:403})});await assert.rejects(client({}),/python-http-403/);});

test("five validated plans share one signed request and retain result identity",async()=>{
 let calls=0;
 const client=createPythonClient({env,fetcher:async(_url,opt)=>{
  calls++;
  const rows=JSON.parse(opt.body).plans;
  assert.equal(rows.length,5);
  assert.equal(new Set(rows.map(r=>r.id)).size,5);
  return {status:200,json:async()=>({results:rows.map(r=>({id:r.id,result:{value:r.plan.value}})).reverse()})};
 }});
 const results=await Promise.all([1,2,3,4,5].map(value=>client({value})));
 assert.equal(calls,1);assert.deepEqual(results.map(r=>r.value),[1,2,3,4,5]);
});
test("one rejected or missing calculation cannot erase successful neighbors",async()=>{
 const client=createPythonClient({env,fetcher:async(_url,opt)=>{
  const [a,b]=JSON.parse(opt.body).plans;
  return {status:200,json:async()=>({results:[{id:a.id,result:{value:10}},{id:b.id,error:"calculation-rejected"}]})};
 }});
 const r=await Promise.allSettled([client({}),client({}),client({})]);
 assert.equal(r[0].value.value,10);assert.equal(r[1].reason.message,"python-calculation-rejected");assert.equal(r[2].reason.message,"invalid-python-response");
});
test("hard deadline covers a stuck response body even if transport ignores abort",async()=>{
 let signal;
 const client=createPythonClient({env,timeoutMs:15,fetcher:async(_url,opt)=>{signal=opt.signal;return {status:200,json:()=>new Promise(()=>{})};}});
 await assert.rejects(client({}),/python-timeout/);assert.equal(signal.aborted,true);
});
