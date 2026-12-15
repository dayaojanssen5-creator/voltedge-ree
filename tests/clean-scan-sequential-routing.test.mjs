import test from "node:test";
import assert from "node:assert/strict";
import {extract,createCooldowns,warmCooldowns} from "../api/_scan/providers.mjs";
import {orchestrate} from "../api/_scan/orchestrator.mjs";
const keys={groq:"fixture",gemini:"fixture",openrouter:"fixture"};
const order=["groq","gemini","openrouter"];
const item={id:"q1",stem:"Which law states the algebraic sum of currents at a node is zero?",choices:[{letter:"A",text:"Ohm's Law"},{letter:"B",text:"Faraday's Law"},{letter:"C",text:"Kirchhoff's Current Law"},{letter:"D",text:"Lenz's Law"}],type:"theory",givens:[],target:"",targetUnit:"",roles:[],missingCritical:[]};
const input={text:[item.stem,...item.choices.map(c=>c.letter+". "+c.text)].join("\n")};
const response=(status,data)=>({status,json:async()=>data});
const valid=()=>response(200,{choices:[{message:{content:JSON.stringify({items:[item]})}}]});
const geminiValid=()=>response(200,{candidates:[{content:{parts:[{text:JSON.stringify({items:[item]})}]}}]});
const timeout=()=>({status:200,json:async()=>{throw Object.assign(new Error("body timeout"),{name:"AbortError"})}});
const provider=url=>url.includes("api.groq.com")?"groq":url.includes("googleapis.com")?"gemini":"openrouter";
const run=(fetcher,opts={})=>extract(input,{freeKeys:keys,textOrder:order,timeoutMs:10000,totalTimeoutMs:30000,now:()=>1000,fetcher,...opts});
test("two stalled providers leave 10 seconds for third",async()=>{
 let time=0,active=0,max=0;const calls=[];
 const r=await run(async(url)=>{const p=provider(url);calls.push(p);active++;max=Math.max(max,active);return {status:200,json:async()=>{try{if(p!=="openrouter"){time+=10000;throw Object.assign(new Error("stall"),{name:"AbortError"})}return await valid().json()}finally{active--}}}},{clock:()=>time});
 assert.deepEqual(calls,order);assert.equal(max,1);assert.deepEqual(r.attempts.map(a=>a.attemptTimeoutMs),[10000,10000,10000]);assert.equal(r.provider,"openrouter");assert.equal(r.items.length,1);
});
test("third provider gets only remaining budget",async()=>{
 let t=0;const r=await run(async url=>{if(provider(url)!=="openrouter"){t+=10250;return timeout()}return valid()},{clock:()=>t});
 assert.deepEqual(r.attempts.map(a=>a.attemptTimeoutMs),[10000,10000,9500]);
});
test("budget exhaustion prevents extra provider request",async()=>{
 let t=0,calls=0;const r=await run(async()=>{calls++;t+=15000;return timeout()},{clock:()=>t});
 assert.equal(calls,2);assert.equal(r.attempts[2].status,"budget-exhausted");
});
test("malformed output cools primary and uses secondary",async()=>{
 const c=createCooldowns(),calls=[];const r=await run(async url=>{const p=provider(url);calls.push(p);return p==="groq"?response(200,{choices:[{message:{content:"{broken"}}]}):geminiValid()},{cooldowns:c});
 assert.deepEqual(calls,["groq","gemini"]);assert.equal(r.attempts[0].status,"invalid-provider-output");assert.equal(r.attempts[0].httpStatus,200);assert.equal(r.attempts[0].diagnosticCode,"malformed-content-json");assert.equal(r.attempts[0].failurePhase,"validation");assert.equal(c.check("groq",1001).until,16000);assert.equal(r.provider,"gemini");
 calls.length=0;const next=await run(async url=>{calls.push(provider(url));return geminiValid()},{cooldowns:c});assert.deepEqual(calls,["gemini"]);assert.equal(next.attempts[0].status,"cooldown");
});
test("schema failure and network failure continue to third provider",async()=>{
 const c=createCooldowns();const r=await run(async url=>{switch(provider(url)){case "groq":return response(200,{choices:[{message:{content:JSON.stringify({items:[{...item,pickedChoice:"C"}]})}}]});case "gemini":throw new TypeError("network failure");default:return valid()}},{cooldowns:c});
 assert.deepEqual(r.attempts.map(a=>a.status),["invalid-provider-output","network-error",200]);assert.equal(r.attempts[0].diagnosticCode,"schema-rejected");assert.equal(r.provider,"openrouter");assert.equal(c.check("groq",1001).until,16000);assert.equal(c.check("gemini",1001).until,16000);
});
test("all malformed outputs fail closed with no extracted items",async()=>{
 const r=await run(async()=>response(200,{}));assert.deepEqual(r.attempts.map(a=>a.provider),order);assert.equal(r.error,"invalid-provider-output");assert.equal(r.items.length,0);
});
test("429 has fifteen second minimum and honors longer Retry-After",()=>{
 const c=createCooldowns();c.trip("groq",{status:429},1000);assert.equal(c.check("groq",1001).until,16000);
 c.trip("groq",{status:429,retryAfter:60},2000);assert.equal(c.check("groq",2001).until,62000);
});
test("owner orchestrator uses 10s cap and reserves each attempt sequentially",async()=>{
 for(const p of order)warmCooldowns.check(p,Number.MAX_SAFE_INTEGER);
 const calls=[];let reserves=0;
 const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"scan-clean-rebuild",CLEAN_SCAN_ENABLED:"true",GROQ_API_KEY:"fixture",GEMINI_API_KEY:"fixture",OPENROUTER_API_KEY:"fixture",CLEAN_GROQ_FREE_CONFIRMED:"true",CLEAN_GEMINI_FREE_CONFIRMED:"true",CLEAN_OPENROUTER_FREE_CONFIRMED:"true"};
 const r=await orchestrate(input,{env,reserve:async()=>{reserves++;return true},calculate:async()=>assert.fail("theory cannot call Python"),fetcher:async url=>{const p=provider(url);calls.push(p);return p==="groq"?response(429,{}):p==="gemini"?response(503,{}):valid()}});
 assert.deepEqual(calls,order);assert.equal(reserves,3);assert.ok(r.attempts.every(a=>a.attemptTimeoutMs<=10000));assert.equal(r.results[0].status,"study");assert.equal(r.results[0].pickedChoice,null);
 for(const p of order)warmCooldowns.check(p,Number.MAX_SAFE_INTEGER);
});
