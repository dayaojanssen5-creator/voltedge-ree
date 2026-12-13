import test from 'node:test';
import assert from 'node:assert/strict';
import {planOwnerEquations} from '../api/_knowledge/equation-planner.mjs';
const cases=[["dc","single-ohmic-resistor",{"p":225,"r":9},"i",5],["dc","single-ohmic-resistor",{"v":48,"p":192},"r",12],["induction","steady-motoring",{"ns":1200,"nr":1140,"pc":350},"pm",6650],["induction","steady-motoring",{"ns":1800,"pc":600,"pm":29400},"nr",1764],["threePhase","balanced-rms-lagging-load",{"p":12000,"q":9000,"v":500},"i",17.32050807568877],["threePhase","balanced-rms-lagging-load",{"s":25000,"p":20000},"q",15000]];
for(const [model,assumption,given,target,expected] of cases)test(model+' '+target,()=>{const o=planOwnerEquations({model,assumption,given,target});assert.equal(o.status,'solved');assert.ok(Math.abs(o.value-expected)<1e-7*Math.max(1,Math.abs(expected)));});
