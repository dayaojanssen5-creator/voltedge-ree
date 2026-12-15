// Offline QA only. Do not import this from the Vercel handler.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {interpretStructuredScan,calculateStructuredScan,matchStructuredChoice} from '../api/_knowledge/structured-scan.mjs';
const worker=fileURLToPath(new URL('./scan_structured_worker.py',import.meta.url));
export function runPythonCalculation(input){
 const payload={model:input.model,target:input.target,given:input.given};
 const res=spawnSync(process.env.PYTHON_BIN||'python3',[worker],{input:JSON.stringify(payload),encoding:'utf8',timeout:3000,maxBuffer:16384,shell:false});
 if(res.error||res.status!==0)return {status:'worker-unavailable'};
 try{const o=JSON.parse(res.stdout);return o?.status==='solved'&&Number.isFinite(o.value)?o:{status:o?.status||'invalid-worker-output'};}catch{return {status:'invalid-worker-output'};}
}
export function solvePythonOffline(problem){
 const q=String(problem.question||''),first=q.search(/(?:^|\n)\s*A[.)]\s+/);if(first<0)return {status:'invalid-question'};
 const input=interpretStructuredScan(q.slice(0,first));if(!input)return {status:'unresolved'};
 const js=calculateStructuredScan(input),py=runPythonCalculation(input);
 if(py.status!=='solved'||!js)return {status:'review',reason:py.status};
 if(Math.abs(js.value-py.value)>1e-9*Math.max(1,Math.abs(js.value),Math.abs(py.value)))return {status:'review',reason:'calculation-disagreement'};
 const result=matchStructuredChoice(problem,input,{value:py.value,formula:js.formula});
 if(!result||result.reviewRequired)return {status:'review',reason:'choice-mismatch',result};
 return {status:'solved',result:{...result,calculationEngine:'python-offline',pythonVerified:true},input};
}
