import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {normalizeBatch} from "../api/_scan/providers.mjs";
import {gate} from "../api/_scan/contract.mjs";
import {solveItems} from "../api/_scan/pipeline.mjs";
const cases=JSON.parse(readFileSync(new URL("./golden_cases.json",import.meta.url)));
for(const fixture of cases)test("golden "+fixture.id,async()=>{
 const {expected,method,...item}=fixture;
 const normalized=normalizeBatch({items:[item]});
 assert.equal(normalized.items.length,1);
 if(item.id==="ambiguous"||item.id==="theory"){
  const [r]=await solveItems(normalized.items,{sourceConfirmed:true,calculate:async()=>assert.fail("unexpected Python call")});
  assert.equal(r.status,expected.status);assert.equal(r.letter,null);assert.equal(r.pythonVerified,false);
 }else if(item.id==="rlc"){
  const [r]=await solveItems(normalized.items,{sourceConfirmed:true,calculate:async plan=>{assert.equal(plan.method,method);return {value:15,exact:"15",formula:"sqrt(R^2+(XL-XC)^2)",unit:"Ω",choice:{status:"exact-match",letter:"B"}};}});
  assert.equal(r.status,expected.status);assert.equal(r.letter,expected.letter);
 }else if(item.id==="near"){
  assert.equal(gate(item).route,"review"); // reconciliation-only fixture
 }else{
  assert.equal(gate(item).route,"plan"); // kernel test; source binding still pending
 }
});
