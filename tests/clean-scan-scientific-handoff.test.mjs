import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {solveItems} from "../api/_scan/pipeline.mjs";
import {extractionPrompt} from "../api/_scan/contract.mjs";
import {normalizeBatch} from "../api/_scan/providers.mjs";
const create=(literal,value=0.000003)=>({
 id:"1",stem:"A "+literal+" V DC source supplies a 1 Ω resistor. Find the current in amperes.",
 type:"numeric",target:"current",targetUnit:"A",choices:[{letter:"A",text:"3 µA"},{letter:"B",text:"3 mA"}],
 givens:[{name:"voltage",value,unit:"V"},{name:"resistance",value:1,unit:"Ω"}],
 roles:[{quantity:"voltage",role:"voltage",evidence:literal+" V DC source"},{quantity:"resistance",role:"resistance",evidence:"1 Ω resistor"}],missingCritical:[]
});
function python(plan){
 const cmd="import importlib.util,json,sys; s=importlib.util.spec_from_file_location('endpoint','api/python-clean.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); print(json.dumps(m.calculate_batch({'plans':[{'id':'1','plan':json.load(sys.stdin)}]})))";
 const proc=spawnSync("python",["-c",cmd],{input:JSON.stringify(plan),encoding:"utf8",timeout:10000});
 assert.equal(proc.status,0,proc.stderr||String(proc.error));
 const row=JSON.parse(proc.stdout).results[0];
 assert.ok(row.result,JSON.stringify(row));
 return row.result;
}
test("scientific notation travels from provider-shaped extraction to actual Python endpoint calculation",async()=>{
 for(const literal of ["3e-6","3E−6","3×10⁻⁶","3 x 10^-6","3*10^−6"]){
  const {items}=normalizeBatch({items:[create(literal)]});
  assert.equal(items.length,1);
  const [r]=await solveItems(items,{sourceConfirmed:true,calculate:async p=>python(p)});
  assert.equal(r.status,"verified",literal+" "+JSON.stringify(r));
  assert.equal(r.letter,"A");
  assert.equal(r.result.value,0.000003);
 }
});
test("changed exponent, malformed value and unconfirmed source cannot reach Python",async()=>{
 for(const [item,confirmed] of [[create("3×10⁻⁶",0.003),true],[create("3×10^",3),true],[create("3E-6",0.000003),false]]){
  let calls=0;const [r]=await solveItems([item],{sourceConfirmed:confirmed,calculate:async()=>{calls++;throw Error("unexpected")}});
  assert.equal(calls,0);assert.equal(r.status,"review");
 }
});
test("scientific notation prompt is conditional and preserves schema",()=>{
 assert.ok(extractionPrompt({text:"3×10⁻⁶ F"}).includes("JSON number"));
 assert.ok(extractionPrompt({text:"3E−6 F"}).includes("JSON number"));
 assert.ok(!extractionPrompt({text:"12 V"}).includes("JSON number"));
});
