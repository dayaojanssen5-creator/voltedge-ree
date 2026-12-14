import test from "node:test";
import assert from "node:assert/strict";
import {createCooldowns,extract} from "../api/_scan/providers.mjs";
test("429 honors long retry header and expires",()=>{
 const c=createCooldowns();c.trip("gemini",{status:429,retryAfter:86400},1000);
 assert.equal(c.check("gemini",2000).until,86401000);
 assert.equal(c.check("gemini",86401000),null);
});
test("402 stays locked for warm instance",()=>{
 const c=createCooldowns();c.trip("gemini",{status:402},1000);
 assert.equal(c.check("gemini",100000000).reason,"payment-lock");
 assert.equal(c.check("gemini",100000000).until,Infinity);
});
test("timeout expires; shorter failure cannot shorten existing hold",()=>{
 const c=createCooldowns();c.trip("groq",{status:"timeout"},1000);
 assert.equal(c.check("groq",2000).until,16000);
 c.trip("groq",{status:429,retryAfter:100},2000);
 c.trip("groq",{status:503},3000);
 assert.equal(c.check("groq",16000).until,102000);
 assert.equal(c.check("groq",102000),null);
});
test("subsequent extraction skips cooled provider without network request",async()=>{
 const c=createCooldowns(),calls=[];
 const opts={freeKeys:{gemini:"fixture",openrouter:"fixture",groq:"fixture"},cooldowns:c,now:()=>1000,fetcher:async(url)=>{
 calls.push(url);
 return {status:url.includes("googleapis")?429:402,headers:{get:()=>"120"},json:async()=>({error:{code:429}})};
 }};
 const first=await extract({text:"question"},opts);
 assert.equal(calls.length,3);
 assert.deepEqual(first.attempts.map(a=>a.provider),["gemini","openrouter","groq"]);
 const second=await extract({text:"question"},opts);
 assert.equal(calls.length,3);
 assert.ok(second.attempts.every(a=>a.status==="cooldown"));
 assert.equal(second.error,"extraction-unavailable");
});
