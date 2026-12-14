import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {solveItems} from "../api/_scan/pipeline.mjs";
const cases=JSON.parse(readFileSync(new URL("./golden_cases.json",import.meta.url)));
const base=cases.find(x=>x.id==="rlc");
const result={value:15,exact:"15",unit:"Ω",formula:"sqrt(R^2+(XL-XC)^2)",choice:{status:"exact-match",letter:"B"}};
test("additional series resistance cannot be silently omitted",async()=>{
 const item={...base,stem:base.stem.replace("Determine","An additional 3 Ω resistor is connected in series. Determine")};
 let calls=0;const [r]=await solveItems([item],{sourceConfirmed:true,calculate:async()=>{calls++;return result;}});
 assert.equal(calls,0);assert.equal(r.status,"review");assert.equal(r.letter,null);
});
test("RLC with changed operating frequency cannot reuse original reactances",async()=>{
 const item={...base,stem:base.stem.replace("Determine","These reactances are at 50 Hz. The frequency is changed to 100 Hz. Determine")};
 let calls=0;const [r]=await solveItems([item],{sourceConfirmed:true,calculate:async()=>{calls++;return result;}});
 assert.equal(calls,0);assert.equal(r.status,"review");assert.equal(r.letter,null);
});
test("missing physical input remains review",async()=>{
 const item={...base,givens:base.givens.slice(0,2),missingCritical:["capacitive reactance"]};
 const [r]=await solveItems([item],{sourceConfirmed:true,calculate:async()=>assert.fail("missing given reached Python")});
 assert.equal(r.status,"review");assert.equal(r.letter,null);
});
