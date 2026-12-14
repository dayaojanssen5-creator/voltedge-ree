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
 if(item.id==="ambiguous"){
  const [r]=await solveItems(normalized.items,{sourceConfirmed:true,calculate:async plan=>{
   assert.equal(plan.method,"three_phase_conditional");assert.equal(plan.choices.length,0);
   assert.equal(plan.givens.voltage.value,400);
   return {conditional:true,branches:expected.branches.map((value,i)=>({assumption:["both-line","both-phase"][i],value,unit:"kW"}))};
  }});
  assert.equal(r.status,"review");assert.equal(r.letter,null);assert.equal(r.pickedChoice,null);assert.equal(r.pythonVerified,false);
  assert.deepEqual(r.study_note_order,["both-line","both-phase"]);assert.deepEqual(r.conditional_branches.map(b=>b.value),expected.branches);
 }else if(item.id==="theory"){
  const [r]=await solveItems(normalized.items,{sourceConfirmed:true,calculate:async()=>assert.fail("unexpected Python call")});
  assert.equal(r.status,expected.status);assert.equal(r.letter,null);assert.equal(r.pythonVerified,false);
 }else if(item.id==="rlc"){
  const [r]=await solveItems(normalized.items,{sourceConfirmed:true,calculate:async plan=>{assert.equal(plan.method,method);return {value:15,exact:"15",formula:"sqrt(R^2+(XL-XC)^2)",unit:"Ω",choice:{status:"exact-match",letter:"B"}};}});
  assert.equal(r.status,expected.status);assert.equal(r.letter,expected.letter);
 }else if(item.id==="near"){
  assert.equal(gate(item).route,"review"); // reconciliation-only fixture
 }else{
  const [r]=await solveItems(normalized.items,{sourceConfirmed:true,calculate:async plan=>{
   assert.equal(plan.method,"ohms_law_current");return {value:4,exact:"4",formula:"V/R",unit:"A",choice:{status:"no-match",letter:null}};
  }});
  assert.equal(r.status,"no-match");assert.equal(r.letter,null);assert.equal(r.source_binding.bound_inputs.voltage.raw_value,120);assert.equal(r.source_binding.bound_inputs.resistance.raw_value,30);assert.equal(r.source_binding.solver_method,"forward_sympy");
 }
});
