import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {extract,createCooldowns} from "../api/_scan/providers.mjs";
const item={id:"q1",stem:"A series RLC circuit",choices:[],type:"numeric",givens:[],target:"impedance",targetUnit:"Ω",roles:[],missingCritical:[]};
const envelope={choices:[{message:{content:JSON.stringify({items:[item]})}}]};
const error=name=>Object.assign(new Error(name),{name});
const response=(status,data)=>({status,json:async()=>data});
const valid=()=>response(200,envelope);
const bodyError=(name,status=200)=>({status,json:async()=>{throw error(name)}});
const run=(fetcher,opts={})=>extract({text:"fixture"},{freeKeys:{openrouter:"offline"},fetcher,timeoutMs:20000,totalTimeoutMs:30000,now:()=>1000,...opts});
for(const name of ["AbortError","TimeoutError"])test(name+" in HTTP 200 body trips cooldown",async()=>{const c=createCooldowns();const r=await run(async()=>bodyError(name),{cooldowns:c});assert.equal(r.attempts[0].status,"timeout");assert.equal(r.attempts[0].httpStatus,200);assert.equal(r.attempts[0].diagnosticCode,"body-timeout");assert.equal(c.check("openrouter",1001).until,16000);assert.equal(c.check("openrouter",16000),null)});
test("warm-instance cooldown skips next request",async()=>{let n=0;const c=createCooldowns(),f=async()=>{n++;return bodyError("AbortError")};await run(f,{cooldowns:c});const r=await run(f,{cooldowns:c});assert.equal(n,1);assert.equal(r.attempts[0].status,"cooldown")});
test("fallback gets remaining ten seconds",async()=>{let n=0,elapsed=0;const r=await run(async()=>{if(++n===1){elapsed+=20000;return bodyError("AbortError")}return valid()},{freeKeys:{openrouter:"offline",groq:"offline"},clock:()=>elapsed});assert.equal(n,2);assert.equal(r.provider,"groq");assert.deepEqual(r.attempts.map(a=>a.attemptTimeoutMs),[20000,10000])});
test("aggregate cap skips third provider",async()=>{let n=0,elapsed=0;const r=await run(async()=>{elapsed+=++n===1?20000:10000;return bodyError("TimeoutError")},{freeKeys:{gemini:"offline",openrouter:"offline",groq:"offline"},clock:()=>elapsed});assert.equal(n,2);assert.deepEqual(r.attempts.slice(0,2).map(a=>a.attemptTimeoutMs),[20000,10000]);assert.equal(r.attempts[2].status,"budget-exhausted")});
test("fast failure preserves second provider allowance",async()=>{let n=0,elapsed=0;const r=await run(async()=>{if(++n===1){elapsed+=4000;return response(503,{})}return valid()},{freeKeys:{openrouter:"offline",groq:"offline"},clock:()=>elapsed});assert.deepEqual(r.attempts.map(a=>a.attemptTimeoutMs),[20000,20000])});
test("reservation and body duration reduce remaining allowance",async()=>{let n=0,elapsed=0;const r=await run(async()=>{if(++n===1){elapsed+=2500;return {status:200,json:async()=>{elapsed+=17500;throw error("AbortError")}}}return valid()},{freeKeys:{openrouter:"offline",groq:"offline"},clock:()=>elapsed});assert.deepEqual(r.attempts.map(a=>a.attemptTimeoutMs),[20000,10000])});
test("no configured fallback means one attempt",async()=>{let n=0;const r=await run(async()=>{n++;return bodyError("AbortError")});assert.equal(n,1);assert.equal(r.error,"extraction-unavailable")});
test("header timeout distinct from body timeout",async()=>{const r=await run(async()=>{throw error("TimeoutError")});assert.equal(r.attempts[0].diagnosticCode,"headers-timeout");assert.equal(r.attempts[0].httpStatus,null)});
test("malformed outer JSON is not a timeout",async()=>{const c=createCooldowns();const r=await run(async()=>bodyError("SyntaxError"),{cooldowns:c});assert.equal(r.attempts[0].diagnosticCode,"malformed-response-json");assert.equal(r.attempts[0].status,"invalid-provider-output");assert.equal(c.check("openrouter",1001).until,16000)});
test("broken body becomes network error",async()=>{const r=await run(async()=>bodyError("TypeError"));assert.equal(r.attempts[0].status,"network-error");assert.equal(r.attempts[0].diagnosticCode,"body-read-failed")});
for(const [name,data,code] of [["missing content",{},"missing-model-content"],["malformed content",{choices:[{message:{content:"{broken"}}]},"malformed-content-json"],["invalid envelope",{choices:[{message:{content:'{"items":[]}'}}]},"invalid-envelope"],["strict schema rejects extra field",{choices:[{message:{content:JSON.stringify({items:[{...item,extra:true}]})}}]},"schema-rejected"]])test(name,async()=>{const r=await run(async()=>response(200,data));assert.equal(r.attempts[0].diagnosticCode,code);assert.equal(r.items.length,0)});
test("valid response accepted",async()=>assert.equal((await run(async()=>valid())).items.length,1));
test("402 payment lock survives body abort",async()=>{const c=createCooldowns();const r=await run(async()=>bodyError("AbortError",402),{cooldowns:c});assert.equal(r.attempts[0].status,402);assert.equal(c.check("openrouter",1001).until,Infinity)});
test("429 Retry-After survives body abort",async()=>{const c=createCooldowns();const r=await run(async()=>({...bodyError("AbortError",429),headers:{get:()=>"60"}}),{cooldowns:c});assert.equal(r.attempts[0].status,429);assert.equal(c.check("openrouter",1001).until,61000)});
test("400 never falls back",async()=>{let n=0;await run(async()=>{n++;return response(400,{})},{freeKeys:{openrouter:"offline",groq:"offline"}});assert.equal(n,1)});
test("real loopback HTTP body stall is distinct from header stall and malformed JSON",async()=>{
 const server=http.createServer((req,res)=>{if(req.url==="/headers")return;res.writeHead(200,{"Content-Type":"application/json"});res.flushHeaders();if(req.url==="/body"){res.write('{"choices":');return;}if(req.url==="/bad")return res.end('{broken');res.end(JSON.stringify(envelope));});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const root="http://127.0.0.1:"+server.address().port;
 try{const request=path=>run((url,opt)=>fetch(root+path,opt),{timeoutMs:500,totalTimeoutMs:1500});assert.equal((await request("/good")).items.length,1);const b=await request("/body");assert.equal(b.attempts[0].httpStatus,200);assert.equal(b.attempts[0].status,"timeout");assert.equal(b.attempts[0].diagnosticCode,"body-timeout");const h=await request("/headers");assert.equal(h.attempts[0].diagnosticCode,"headers-timeout");assert.equal((await request("/bad")).attempts[0].diagnosticCode,"malformed-response-json");}
 finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
