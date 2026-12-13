import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {planOwnerEquations} from '../api/_knowledge/equation-planner.mjs';
const cases=JSON.parse(readFileSync(new URL('./owner-symbolic-parity.json',import.meta.url),'utf8'));
const script="import json,sys; from tools.owner_symbolic import solve; print(json.dumps([solve(m,a,g,t) for m,a,g,t,e in json.load(sys.stdin)]))";
test('Python and JavaScript independently match expected values',()=>{
 const run=spawnSync(process.env.PYTHON||'python',['-c',script],{input:JSON.stringify(cases),encoding:'utf8',cwd:new URL('../',import.meta.url),timeout:60000});
 assert.ifError(run.error);assert.equal(run.status,0,run.stderr);
 const py=JSON.parse(run.stdout);
 cases.forEach(([model,assumption,given,target,expected],i)=>{
 const js=planOwnerEquations({model,assumption,given,target});
 assert.equal(js.status,'solved');assert.equal(py[i].status,'solved');
 for(const actual of [js.value,py[i].value])assert.ok(Math.abs(actual-expected)<=1e-9*Math.max(Math.abs(expected),1e-9),model+' '+target);
 });
});
