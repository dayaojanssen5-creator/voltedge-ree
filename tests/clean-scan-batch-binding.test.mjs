import test from "node:test";
import assert from "node:assert/strict";
import {orchestrate} from "../api/_scan/orchestrator.mjs";
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"scan-clean-rebuild",CLEAN_SCAN_ENABLED:"true",CLEAN_OPENROUTER_FREE_CONFIRMED:"true",OPENROUTER_API_KEY:"mock"};
const choices=[2,3,4,6].map((v,i)=>({letter:"ABCD"[i],text:v+" A"}));
const make=(i)=>({id:String(i),stem:"A "+(120*i)+" V DC source supplies a 30 Ω resistor. Find the current in amperes.",choices:[],type:"numeric",givens:[{name:"voltage",value:120*i,unit:"V"},{name:"resistance",value:30,unit:"Ω"}],target:"current",targetUnit:"A",roles:[{quantity:"voltage",role:"voltage",evidence:(120*i)+" V DC source"},{quantity:"resistance",role:"resistance",evidence:"30 Ω resistor"}],missingCritical:[]});
const input=rows=>({text:rows.map((r,i)=>[String(i+1)+". "+r.stem,...choices.map(c=>c.letter+". "+c.text)].join("\n")).join("\n\n")});
async function run(rows,raw=rows,inp=input(rows)){
 let calls=0,requests=0;
 const response=await orchestrate(inp,{env,reserve:async()=>true,fetcher:async()=>{requests++;return {status:200,json:async()=>({choices:[{message:{content:JSON.stringify({items:raw})}}]})}},calculate:async plan=>{
  calls++;const v=plan.givens.voltage.value/plan.givens.resistance.value;const c=plan.choices.find(c=>parseFloat(c.text)===v);
  return {value:v,unit:"A",exact:String(v),formula:"V/R",choice:{status:c?"exact-match":"no-match",letter:c?.letter??null}};
 }});
 return {response,calls,requests};
}
test("five items restore missing choices, preserve source order, and independently calculate",async()=>{
 const rows=Array.from({length:5},(_,i)=>make(i+1));const r=await run(rows,[...rows].reverse());
 assert.equal(r.requests,1);assert.equal(r.calls,5);
 assert.deepEqual(r.response.results.map(x=>x.id),["1","2","3","4","5"]);
 assert.deepEqual(r.response.results.map(x=>x.result.value),[4,8,12,16,20]);
 assert.ok(r.response.results.every(x=>x.choices.length===4&&x.pythonVerified));
});
test("a changed choice or wrong numerical extraction stays review without blocking neighbors",async()=>{
 const rows=[make(1),make(2),make(3)];
 const raw=structuredClone(rows);raw[0].choices=choices.map(c=>({...c}));raw[0].choices[1].text="33 A";raw[1].givens[0].value=999;
 const r=await run(rows,raw);assert.equal(r.calls,1);assert.deepEqual(r.response.results.map(x=>x.status),["review","review","no-match"]);
});
test("a missing provider item remains visible as review",async()=>{
 const rows=[make(1),make(2),make(3)];const r=await run(rows,[rows[0],rows[2]]);
 assert.equal(r.calls,2);assert.equal(r.response.results[1].reason,"typed-batch-source-mismatch");
});
test("ten are allowed; eleven typed items are rejected before provider use",async()=>{
 const ten=Array.from({length:10},(_,i)=>make(i+1));const a=await run(ten);assert.equal(a.calls,10);
 const b=await run([...ten,make(11)]);assert.equal(b.requests,0);assert.equal(b.calls,0);assert.equal(b.response.error,"scan-question-limit-exceeded");
});
test("eleven extracted image items are rejected before calculations",async()=>{
 const rows=Array.from({length:11},(_,i)=>make(i+1));const r=await run(rows,rows,{image:{mimeType:"image/png",data:"fake"}});
 assert.equal(r.calls,0);assert.equal(r.response.error,"scan-question-limit-exceeded");
});
