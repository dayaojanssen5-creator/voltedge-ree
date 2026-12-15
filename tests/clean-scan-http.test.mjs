import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {readFileSync} from "node:fs";
import {createPythonClient} from "../api/_scan/python-client.mjs";
import {solveItems} from "../api/_scan/pipeline.mjs";
import {renderItem,orchestrate} from "../api/_scan/orchestrator.mjs";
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

  // Replay the live provider defects through the actual orchestrator AND signed Python endpoint.
  const typedEnv={...env,CLEAN_GROQ_FREE_CONFIRMED:"true",GROQ_API_KEY:"offline-fixture"};
  const rawFor=c=>({id:c.id,stem:c.stem,choices:c.choices,type:c.type,givens:c.givens,target:c.target,targetUnit:c.targetUnit,roles:c.roles,missingCritical:c.missingCritical});
  const sourceText=c=>[c.stem,...c.choices.map(x=>x.letter+". "+x.text)].join("\n");
  const replay=async(c,raw)=>{let calls=0;const r=await orchestrate({text:sourceText(c)},{env:typedEnv,reserve:async()=>true,fetcher:async()=>({status:200,json:async()=>({choices:[{message:{content:JSON.stringify({items:[raw]})}}]})}),calculate:async plan=>{calls++;return calculate(plan)}});return {row:r.results[0],calls,diagnostics:r.reviewDiagnostics}};
  const a=cases.find(c=>c.id==="ambiguous");
  const ambiguous=await replay(a,{...rawFor(a),choices:[],target:"total_real_power",givens:a.givens.map(g=>g.name==="power_factor"?{...g,unit:""}:g),missingCritical:[]});
  assert.equal(ambiguous.row.status,"review");assert.equal(ambiguous.row.pickedChoice,null);assert.equal(ambiguous.calls,1);assert.ok(Math.abs(ambiguous.row.conditionalBranches[0].value-13.85640646)<1e-7);assert.equal(ambiguous.row.conditionalBranches[1].value,24);
  const direct={...cases.find(c=>c.id==="rlc"),stem:"1. A series RLC circuit has a resistance of 9 Ω, inductive reactance of 20 Ω and capacitive reactance of 8 Ω. Determine the magnitude of its impedance."};
  const rlc=await replay(direct,{...rawFor(direct),roles:[{quantity:"impedance",role:"target",evidence:"Determine the magnitude of its impedance."}]});
  assert.equal(rlc.row.status,"verified");assert.equal(rlc.row.result.value,15);assert.equal(rlc.row.letter,"B");assert.equal(rlc.calls,1);
  const missing=cases.find(c=>c.id==="missing");
  const m=await replay(missing,{...rawFor(missing),choices:[]});assert.equal(m.row.status,"no-match");assert.equal(m.row.result.value,4);assert.equal(m.row.letter,null);assert.equal(m.calls,1);
  const nearCase={...missing,stem:"A 89.1 V DC source supplies a 1 Ω resistor. Find the current in amperes.",givens:[{name:"voltage",value:89.1,unit:"V"},{name:"resistance",value:1,unit:"Ω"}],choices:["70 A","80 A","90 A","100 A"].map((text,i)=>({letter:"ABCD"[i],text})),roles:[{quantity:"voltage",role:"source",evidence:"A 89.1 V DC source supplies..."},{quantity:"resistance",role:"resistor",evidence:"supplies a 1 Ω resistor"}]};
  const n=await replay(nearCase,{...rawFor(nearCase),choices:[]});assert.equal(n.row.status,"near-match");assert.equal(n.row.result.value,89.1);assert.equal(n.row.letter,null);assert.equal(n.calls,1);
  const theory=cases.find(c=>c.id==="theory");const th=await replay(theory,{...rawFor(theory),choices:[]});assert.equal(th.row.status,"study");assert.equal(th.row.badge,"Theory Guide");assert.equal(th.row.letter,null);assert.equal(th.calls,0);
  // Do not trade false reviews for wrong answers: same numbers in different roles,
  // hallucinated values, extra operating conditions, conflicting options and
  // unresolved ambiguity must remain blocked before Python.
  const swapped={...rawFor(direct),roles:[],givens:direct.givens.map(g=>g.name==="inductive_reactance"?{...g,value:8}:g.name==="capacitive_reactance"?{...g,value:20}:g)};
  const bad=await replay(direct,swapped);assert.equal(bad.row.status,"review");assert.equal(bad.calls,0);
  const fabricated=await replay(missing,{...rawFor(missing),choices:[],givens:missing.givens.map(g=>g.name==="voltage"?{...g,value:5}:g)});assert.equal(fabricated.row.status,"review");assert.equal(fabricated.calls,0);
  const complex={...direct,stem:direct.stem.replace("Determine the magnitude","Double the resistance. Determine the magnitude")};
  const changed=await replay(complex,{...rawFor(complex),roles:[]});assert.equal(changed.row.status,"review");assert.equal(changed.calls,0);
  const conflicting=await replay(missing,{...rawFor(missing),choices:missing.choices.map(c=>c.letter==="B"?{...c,text:"4 A"}:c)});assert.equal(conflicting.row.reason,"typed-choice-mismatch");assert.equal(conflicting.calls,0);
  const unresolved=await replay(direct,{...rawFor(direct),roles:[],missingCritical:["frequency"]});assert.equal(unresolved.row.status,"review");assert.equal(unresolved.calls,0);
  const failed=await solveItems([items[0]],{sourceConfirmed:true,calculate:async()=>{throw Error("timeout");}});
  assert.equal(failed[0].status,"review");
 }finally{py.kill();if(py.exitCode===null)await once(py,"exit");}
});
