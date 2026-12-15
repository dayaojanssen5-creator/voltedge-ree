import test from "node:test";
import assert from "node:assert/strict";
import {extract,requestFor} from "../api/_scan/providers.mjs";
import {orchestrate} from "../api/_scan/orchestrator.mjs";
const stem="A balanced three-phase load has 400 V, 25 A, and 0.8 power factor. Determine total real power.";
const item={id:"q1",stem,choices:[{letter:"A",text:"13.86 kW"},{letter:"B",text:"24 kW"}],type:"numeric",givens:[{name:"voltage",value:400,unit:"V"},{name:"current",value:25,unit:"A"},{name:"power_factor",value:0.8,unit:"1"}],target:"real_power",targetUnit:"kW",roles:[],missingCritical:["line or phase"]};
const reply=content=>({status:200,json:async()=>({choices:[{message:{content}}]})});
const run=fetcher=>extract({text:stem},{only:"openrouter",freeKeys:{openrouter:"offline-fixture"},fetcher});
test("OpenRouter strict schema and free-only model",async()=>{
 const p=requestFor("openrouter",{text:stem},"offline-fixture");
 assert.equal(p.body.model,"openrouter/free");
 assert.equal(p.body.response_format.json_schema.strict,true);
 assert.equal(p.body.provider.require_parameters,true);
 const r=await run(async()=>reply(JSON.stringify({items:[item]})));
 assert.deepEqual(r.items,[item]);assert.equal(r.error,undefined);
});
test("reject invented choice, verification and missing fields",async()=>{
 for(const bad of [{...item,pickedChoice:"A"},{...item,verified:true},{...item,givens:undefined}]){
  const r=await run(async()=>reply(JSON.stringify({items:[bad]})));
  assert.equal(r.items.length,0);assert.equal(r.error,"invalid-provider-output");
 }
});
test("empty malformed and extra envelope fields fail closed",async()=>{
 for(const bad of ["","not JSON","{}",'{"items":[]}',JSON.stringify({items:[item],answer:"A"})]){
  const r=await run(async()=>reply(bad));assert.equal(r.error,"invalid-provider-output");assert.equal(r.items.length,0);
 }
 const r=await run(async()=>({status:200,json:async()=>{throw new SyntaxError("bad JSON")}}));
 assert.equal(r.error,"invalid-provider-output");assert.equal(r.items.length,0);
 assert.equal(r.attempts[0].diagnosticCode,"malformed-response-json");
});
test("body read failure is distinguished from malformed JSON",async()=>{
 const r=await run(async()=>({status:200,json:async()=>{throw Error("bad response")}}));
 assert.equal(r.error,"extraction-unavailable");assert.equal(r.items.length,0);
 assert.equal(r.attempts[0].status,"network-error");assert.equal(r.attempts[0].httpStatus,200);
 assert.equal(r.attempts[0].diagnosticCode,"body-read-failed");
});
test("429 stops without paid fallback and records numeric error",async()=>{
 let n=0;
 const r=await run(async()=>{n++;return {status:429,json:async()=>({error:{code:429,param:"model"}})}});
 assert.equal(n,1);assert.equal(r.error,"extraction-unavailable");assert.equal(r.attempts[0].errorCode,"429");assert.equal(r.attempts[0].errorParam,"model");
});
test("timeout returns diagnostic without crashing",async()=>{
 const r=await run(async()=>{throw new DOMException("timeout","TimeoutError")});
 assert.equal(r.error,"extraction-unavailable");assert.equal(r.attempts[0].status,"timeout");
});
test("ambiguous item never selects a choice even with valid extraction",async()=>{
 const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"scan-clean-rebuild",CLEAN_SCAN_ENABLED:"true",CLEAN_OPENROUTER_FREE_CONFIRMED:"true",OPENROUTER_API_KEY:"offline-fixture"};
 const result=await orchestrate({text:stem},{env,reserve:async()=>true,fetcher:async()=>reply(JSON.stringify({items:[item]})),calculate:async()=>{throw Error("unexpected solver call")}});
 assert.equal(result.results.length,1);assert.equal(result.results[0].status,"review");assert.equal(result.results[0].pickedChoice,null);
});
