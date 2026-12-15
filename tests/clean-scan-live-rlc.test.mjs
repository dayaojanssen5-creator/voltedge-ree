import test from "node:test";
import assert from "node:assert/strict";
import {orchestrate} from "../api/_scan/orchestrator.mjs";

const stem="1. A series RLC circuit has a resistance of 9 Ω, inductive reactance of 20 Ω and capacitive reactance of 8 Ω. Determine the magnitude of its impedance.";
const choices=["12 Ω","15 Ω","21 Ω","37 Ω"].map((text,i)=>({letter:"ABCD"[i],text}));
const input={text:[stem,...choices.map(c=>c.letter+". "+c.text)].join("\n")};
const item={id:"q1",stem:"series RLC circuit impedance magnitude",choices,type:"numeric",givens:[{name:"R",value:9,unit:"Ω"},{name:"X_L",value:20,unit:"Ω"},{name:"X_C",value:8,unit:"Ω"}],target:"impedance magnitude",targetUnit:"Ω",roles:[{quantity:"R",role:"resistance",evidence:"9 Ω"},{quantity:"X_L",role:"inductive",evidence:"20 Ω"},{quantity:"X_C",role:"capacitive",evidence:"8 Ω"}],missingCritical:[]};
const clone=x=>JSON.parse(JSON.stringify(x));
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"scan-clean-rebuild",CLEAN_SCAN_ENABLED:"true",CLEAN_OPENROUTER_FREE_CONFIRMED:"true",OPENROUTER_API_KEY:"mock"};
async function run(raw,inp=input){
 let calls=0;
 const response=await orchestrate(inp,{env,reserve:async()=>true,fetcher:async()=>({status:200,json:async()=>({choices:[{message:{content:JSON.stringify({items:Array.isArray(raw)?raw:[raw]})}}]})}),calculate:async plan=>{
  calls++;const g=plan.givens,v=Math.hypot(g.resistance.value,g.inductive_reactance.value-g.capacitive_reactance.value);
  const idx=plan.choices.findIndex(c=>parseFloat(c.text)===v);
  return {value:v,unit:plan.targetUnit,exact:String(v),formula:"sqrt(R^2+(XL-XC)^2)",choice:{status:idx>=0?"exact-match":"no-match",letter:idx>=0?plan.choices[idx].letter:null}};
 }});
 return {card:response.results[0],diagnostics:response.reviewDiagnostics,calls};
}
function canonical(){const a=clone(item);a.target="impedance";a.givens.forEach((g,i)=>g.name=["resistance","inductive_reactance","capacitive_reactance"][i]);a.roles.forEach((g,i)=>g.quantity=["resistance","inductive_reactance","capacitive_reactance"][i]);return a;}
async function verify(raw,inp=input){const x=await run(raw,inp);assert.equal(x.card.status,"verified");assert.equal(x.card.letter,"B");assert.equal(x.card.result.value,15);assert.equal(x.calls,1);return x;}
async function review(raw,inp=input,reason){const x=await run(raw,inp);assert.equal(x.card.status,"review");assert.equal(x.card.letter,null);assert.equal(x.calls,0);if(reason)assert.equal(x.card.reason,reason);return x;}
test("live RLC fixture: summarized stem plus aliases recovers original typed source",async()=>{const x=await verify(item);assert.equal(x.card.stem,stem);});
test("summary only",async()=>verify(canonical()));
test("verbatim original grammar",async()=>verify({...canonical(),stem}));
test("previous symbolic template",async()=>{const alt=stem.replace("has a resistance of","has R =").replace(", inductive reactance of",", XL =").replace(" and capacitive reactance of",", and XC =");await verify(canonical(),{text:input.text.replace(stem,alt)});});
test("wrong extracted resistance",async()=>{const b=clone(item);b.givens[0].value=10;await review(b,input,"independent-source-binding-failed");});
test("swapped reactances",async()=>{const b=clone(item);[b.givens[1].value,b.givens[2].value]=[8,20];await review(b,input,"independent-source-binding-failed");});
test("changed conditions remain blocked",async()=>review(item,{text:input.text.replace("Determine the magnitude","Double the resistance. Determine the magnitude")},"independent-source-binding-failed"));
test("changed printed choice",async()=>{const b=clone(item);b.choices[1].text="16 Ω";await review(b,input,"typed-choice-mismatch");});
test("duplicate canonical aliases",async()=>{const b=clone(item);b.givens[1].name="R";await review(b,input,"duplicate-givens");});
test("missing source evidence",async()=>{const b=clone(item);b.roles[0].evidence="not present";await review(b,input,"missing-source-span");});
test("unsupported target and exact raw review diagnostics",async()=>{const b=clone(item);b.target="power";const x=await review(b,input,"unsupported-or-ambiguous-method");assert.deepEqual(x.diagnostics[0].stage1,b);assert.equal(x.diagnostics[0].plannerInput.stem,stem);});
test("unresolved critical input",async()=>{const b=clone(item);b.missingCritical=["frequency"];await review(b,input,"unresolved-critical-information");});
test("ambiguous reactance is not normalized",async()=>{const b=clone(item);b.givens[1].name="reactance";await review(b,input,"unsupported-or-ambiguous-method");});
test("photo remains unverified",async()=>review({...canonical(),stem},{image:{mimeType:"image/png",data:"fake"}},"transcription-not-independently-confirmed"));
test("multiple extracted items remain unverified",async()=>review([item,{...item,id:"q2"}],input,"typed-item-count-mismatch"));
test("non-RLC paraphrase does not expand verification",async()=>{const b={...item,stem:"DC source current",target:"current",targetUnit:"A",givens:[{name:"voltage",value:120,unit:"V"},{name:"resistance",value:30,unit:"Ω"}],roles:[{quantity:"voltage",role:"source",evidence:"120 V"},{quantity:"resistance",role:"resistance",evidence:"30 Ω"}]};await review(b,{text:["A 120 V DC source supplies a 30 Ω resistor. Find the current in amperes.",...choices.map(c=>c.letter+". "+c.text)].join("\n")},"transcription-not-independently-confirmed");});
test("theory remains study-only",async()=>{const x=await run({...item,type:"theory",givens:[],target:"",targetUnit:"",roles:[]});assert.equal(x.card.status,"study");assert.equal(x.card.letter,null);assert.equal(x.calls,0);});
