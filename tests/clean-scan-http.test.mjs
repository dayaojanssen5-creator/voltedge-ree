import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {readFileSync} from "node:fs";
import {createPythonClient} from "../api/_scan/python-client.mjs";
import {solveItems} from "../api/_scan/pipeline.mjs";
import {renderItem} from "../api/_scan/orchestrator.mjs";
const cases=JSON.parse(readFileSync(new URL("./golden_cases.json",import.meta.url)));
test("actual signed HTTP round trip to Python handler",{timeout:15000},async()=>{
 const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"scan-clean-rebuild",CLEAN_SCAN_ENABLED:"true",CLEAN_SCAN_SECRET:"offline-test-only-secret-".repeat(2),VERCEL_URL:"offline.vercel.app"};
 const py=spawn("python",["-u","-c",`import importlib.util
from http.server import ThreadingHTTPServer
spec=importlib.util.spec_from_file_location("endpoint","api/python-clean.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
server=ThreadingHTTPServer(("127.0.0.1",0),m.handler)
print(server.server_port,flush=True)
server.serve_forever()
`],{env:{...process.env,...env},stdio:["ignore","pipe","pipe"]});
 try{
  const port=await new Promise((resolve,reject)=>{let buf="";py.stdout.on("data",d=>{buf+=d;if(buf.includes("\n"))resolve(Number(buf.split("\n")[0]));});py.once("error",reject);py.once("exit",code=>reject(Error("python exit "+code)));});
  assert.ok(port>0);
  const local="http://127.0.0.1:"+port+"/api/python-clean";
  const denied=await fetch(local,{method:"POST",body:"{}"});
  assert.equal(denied.status,403);
  // Only transport destination changes in this harness; signed body and headers are real.
  const calculate=createPythonClient({env,fetcher:(url,opt)=>fetch(local,opt)});
  const items=cases.filter(c=>c.id!=="near").map(({expected,method,...c})=>c);
  const rows=await solveItems(items,{sourceConfirmed:true,calculate});
  const out=rows.map((r,i)=>renderItem(items[i],r));
  const by=Object.fromEntries(out.map(r=>[r.id,r]));
  assert.equal(by.rlc.status,"verified");assert.equal(by.rlc.result.value,15);assert.equal(by.rlc.pickedChoice,"B");assert.equal(by.rlc.source_binding.bound_inputs.resistance.raw_value,9);
  assert.equal(by.ambiguous.status,"review");assert.equal(by.ambiguous.pickedChoice,null);assert.ok(Math.abs(by.ambiguous.conditionalBranches[0].value-13.85640646)<1e-7);assert.equal(by.ambiguous.conditionalBranches[1].value,24);
  assert.equal(by.missing.status,"no-match");assert.equal(by.missing.result.value,4);assert.equal(by.missing.pickedChoice,null);
  assert.equal(by.theory.status,"study");assert.equal(by.theory.pythonVerified,false);
  const near=await calculate({method:"ohms_law_current",target:"current",targetUnit:"A",givens:{voltage:{value:89.1,unit:"V"},resistance:{value:1,unit:"Ω"}},choices:[{letter:"C",text:"90 A"}]});
  assert.equal(near.choice.status,"near-match");assert.equal(near.choice.letter,null);
  const failed=await solveItems([items[0]],{sourceConfirmed:true,calculate:async()=>{throw Error("timeout");}});
  assert.equal(failed[0].status,"review");
 }finally{py.kill();if(py.exitCode===null)await once(py,"exit");}
});
