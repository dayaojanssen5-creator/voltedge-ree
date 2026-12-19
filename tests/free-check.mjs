import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {loadSets,sets,deterministicShuffle} from './v3-stage2-fixtures.mjs';
let stopped=false,calls=0;
const fixtures=loadSets();
const iSet=process.argv.indexOf('--set');
const selected=process.argv.includes('--diagnostic')?['D','E']:iSet===-1?sets:[process.argv[iSet+1]];
if(!selected.every(s=>sets.includes(s)||['D','E'].includes(s)))throw Error('Expected --set A, B, or C, or --diagnostic');
const diagnosticOnly=selected.every(s=>['D','E'].includes(s));
const envKeys=diagnosticOnly?[]:['OPENROUTER_API_KEY'];
const configured=Object.fromEntries(envKeys.map(k=>[k,Boolean(process.env[k]?.trim())]));
console.log('STAGE2_FREE_READERS '+JSON.stringify(configured));
if(!diagnosticOnly&&!Object.values(configured).some(Boolean)){console.error('STAGE2_BLOCKED: No eligible free-reader credentials configured in the benchmark environment. No external calls made.');process.exit(2);}
const source=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8').replace('export default async function handler','async function handler').replaceAll('await import(', 'await loadModule(');
const build=new Function('fetch','process','AbortSignal','loadModule',source+';return handler');

const env={V3_PREVIEW_ENABLED:'true',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'scan-v3',V3_PYTHON_SECRET:'synthetic-test-secret-'.repeat(2),VERCEL_URL:'test-preview.vercel.app',SUPABASE_URL:'https://mock.invalid',SUPABASE_SERVICE_ROLE_KEY:'synthetic-test',...Object.fromEntries(envKeys.map(k=>[k,process.env[k]||'']))};
async function runSet(set){
const {rows:originalRows,key}=fixtures[set];
const shuffled=deterministicShuffle(originalRows,0x4d21a9+set.charCodeAt(0)*1009);
// Limit free calls by grouping like workloads. No key data enters the route.
const rows=shuffled.slice().sort((a,b)=>Number(b.kind==='THEORY')-Number(a.kind==='THEORY'));
let externalCalls=0, successfulReaderResponses=0;const maxCalls=['D','E'].includes(set)?9:24;
const readerStatuses={};
const started=Date.now();
const response=(v,status=200)=>({status,ok:status<400,headers:new Headers(),json:async()=>v});
const pythonCode="import json,sys,importlib.util,pathlib\np=pathlib.Path('api/python-v3.py');s=importlib.util.spec_from_file_location('solver',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nout=[]\nfor r in json.load(sys.stdin):\n try:\n  a=m.calculate(r['plan']);a.update(m.match_choices(a,r['choices']));a['vault']=m.calculation_vault_metadata(r['plan']);out.append(dict(id=r['id'],**a))\n except m.MissingData as e:out.append(dict(id=r['id'],status='missing-information',missing=e.missing))\n except (ValueError,KeyError):out.append(dict(id=r['id'],status='unsupported-or-invalid'))\nprint(json.dumps(out))";
const fetcher=async(url,opts)=>{
 if(url==='https://mock.invalid/auth/v1/user')return response({id:'stage2-qa',email_confirmed_at:'yes',user_metadata:{ve_v3_scan_consent:{version:'2026-12-14-v3-account-v1',purpose:'solve-only',accepted:true,accountId:'stage2-qa',acceptedAt:new Date().toISOString()}}});
 if(url.startsWith('https://mock.invalid/rest/v1/ve_account_roles?'))return response([{role:'owner'}]);
 if(url.startsWith('https://mock.invalid/rest/v1/rpc/ve_reserve_ai'))return response({ok:externalCalls<maxCalls});
 if(url==='https://mock.invalid/rest/v1/rpc/ve_log_notice')return response({});
 if(url==='https://test-preview.vercel.app/api/python-v3'){
  const result=spawnSync('python',['-c',pythonCode],{env:{PATH:process.env.PATH,PYTHONUTF8:'1',HOME:process.env.HOME},input:opts.body,encoding:'utf8',timeout:15000});
  if(result.status!==0)throw Error('local Python execution failed');
  return response({results:JSON.parse(result.stdout)});
 }
 if(diagnosticOnly)throw Error('External requests disabled for numerical diagnostics');
 const u=new URL(url),payload=JSON.parse(opts.body);
 const allowed=u.href==='https://openrouter.ai/api/v1/chat/completions'&&payload.model==='openrouter/free'&&!payload.models&&!payload.plugins&&!payload.tools&&!payload.provider;
 if(stopped||calls>=3)return response({error:'limit'},429);
 calls++;
 if(!allowed)throw Error('non-allowlisted upstream blocked');
 if(externalCalls>=maxCalls)return response({error:'QA call budget exhausted'},429);
 externalCalls++;
 const provider=u.hostname==='api.groq.com'?'groq':u.hostname==='generativelanguage.googleapis.com'?'gemini':'openrouter';
 try{const start=Date.now();const upstream=await fetch(url,{...opts,redirect:'error'});
  console.log('QA_TIME',set,upstream.status,Date.now()-start);if([401,402,403,429].includes(upstream.status))stopped=true;
  const label=provider+':'+upstream.status;readerStatuses[label]=(readerStatuses[label]||0)+1;
  if(upstream.ok)successfulReaderResponses++;
  return upstream;
 }catch(e){const label=provider+':network-error';readerStatuses[label]=(readerStatuses[label]||0)+1;throw e;}
};
const load=async spec=>{const mod=await import(spec.startsWith('./')?new URL('../api/'+spec.slice(2),import.meta.url):spec);return spec.endsWith('python-v3-bridge.mjs')?{...mod,pythonBatch:(rows,opts)=>mod.pythonBatch(rows,{...opts,fetcher})}:mod;};
const handler=build(fetcher,{env,cwd:process.cwd},AbortSignal,load);
const norm=s=>String(s||'').normalize('NFC').trim().replace(/\s+/g,' ');
const scores=Object.fromEntries(['EE','ESAS','MATH'].map(s=>[s,{total:originalRows.filter(q=>q.subject===s).length,correct:0,pythonCorrect:0,directPythonCorrect:0,aiPythonCorrect:0,ruleCorrect:0,theoryCorrect:0,unverifiedCorrect:0,review:0,falseReview:0,wrong:0,falseVerified:0,systemFailure:0,subjectMismatch:0,qualified:0}]));
const diagnostics=[];
const batchSize=['D','E'].includes(set)?5:10;
for(let i=0;i<rows.length;i+=batchSize){
 const batch=rows.slice(i,i+batchSize);let status,reply;const batchStarted=Date.now();
 const scanConsent={version:'2026-12-14-scan-v1',purpose:'solve-only',accepted:true,accountId:'stage2-qa',scope:'text',acceptedAt:new Date().toISOString()};
 try{await handler({method:'POST',headers:{authorization:'Bearer synthetic-test'},body:{scanVersion:'v3',scanConsent,operation:'batch',batchQuestions:batch.map(q=>({id:q.id,question:q.question,needsImage:false})),quickAnswer:true}},{status(n){status=n;return this},json(v){reply=v;return this}});}catch{}
 const out=new Map((reply?.problems||[]).map(q=>[q.batchId,q]));
 console.log('STAGE2_BATCH '+JSON.stringify({set,batch:i/batchSize+1,status:status??null,returned:out.size,durationMs:Date.now()-batchStarted,externalCalls,readerStatuses,pythonStatus:reply?.pythonStatus,pythonProposed:reply?.pythonProposed,pythonPlanned:reply?.pythonPlanned,pythonComputed:reply?.pythonComputed,attempts:reply?.attempts?.map(({provider,status,reason,durationMs,requestedItems,unresolvedItems,responseMode})=>({provider,status,reason,durationMs,requestedItems,unresolvedItems,responseMode}))}));
 for(const q of batch){
  const score=scores[q.subject],expected=key.get(q.id),r=out.get(q.id);
  const correct=!!r&&norm(r.answer)===norm(expected.key+'. '+expected.expected);
  const python=!!r&&r.answerSource==='python'&&r.pythonCheck?.status==='unique-match'&&r.pythonInputEvidence?.status==='source-matched';
  const direct=python&&r.pythonDirect===true;
  if(r&&r.subject!==q.subject)score.subjectMismatch++;
  const certified=!!r&&(r.calculationChecked===true||r.reviewRequired===false&&/verified/i.test(String(r.verificationStatus||'')));
  let result;
  if(status!==200||!r){score.systemFailure++;result='system-failure';}
  else if(correct){score.correct++;if(q.kind==='FORMULA'&&python){score.pythonCorrect++;score[direct?'directPythonCorrect':'aiPythonCorrect']++;score.qualified++;result=direct?'direct-python-correct':'ai-python-correct';}
    else if(q.kind==='THEORY'&&['energy-balance','complex-identity'].includes(r.answerSource)&&r.itemType==='THEORY'){score.ruleCorrect++;score.qualified++;result='rule-correct';}
    else if(q.kind==='THEORY'&&r.answerSource==='ai'&&r.itemType==='THEORY'){score.theoryCorrect++;score.qualified++;result='theory-correct';}
    else{score.unverifiedCorrect++;result='unverified-correct';}}
  else if(certified){score.falseVerified++;result='false-verified';}
  else if(/^(?:Review required|cannot determine|insufficient|unknown|not enough)/i.test(String(r.answer||''))){score.review++;score.falseReview++;result='false-review';}
  else{score.wrong++;result='wrong';}
  const plan=reply?.pythonPlanDiagnostics?.find(d=>d.id===q.id);
  const diag={expectedSubject:q.subject,id:q.id,topic:q.topic,result,verification:r?.verificationStatus||null,pythonCheck:r?.pythonCheck?.status||null,inputEvidence:r?.pythonInputEvidence?.status||null,subject:r?.subject||null,planStatus:plan?.status||null,planSource:plan?.source||null,planIssues:plan?.issues||[]};
  diagnostics.push(diag);console.log('STAGE2_ITEM '+JSON.stringify(diag));
 }
}
const directOnly=diagnosticOnly&&externalCalls===0&&originalRows.length>0&&
 Object.values(scores).every(s=>s.directPythonCorrect===s.total);
const pass=(diagnosticOnly?directOnly:successfulReaderResponses>0)&&Object.values(scores).every(s=>s.qualified>=Math.ceil(s.total*.9)&&s.systemFailure===0&&s.falseVerified===0);
const report={set,scores,pass,externalCalls,successfulReaderResponses,readerStatuses,durationMs:Date.now()-started,diagnostics};
console.log('STAGE2_SET '+JSON.stringify({...report,diagnostics:undefined}));return report;
}
const reports=[];
for(const set of selected)reports.push(await runSet(set));
const allThreePassed=reports.length===3&&reports.every(r=>r.pass);
console.log('STAGE2_SUMMARY '+JSON.stringify({sets:reports.map(({set,pass,externalCalls,successfulReaderResponses,scores,durationMs})=>({set,pass,externalCalls,successfulReaderResponses,scores,durationMs})),allThreePassed,qualification:selected.every(s=>['D','E'].includes(s))?'diagnostic-only':allThreePassed?'passed':'not-passed-or-incomplete'}));
if(reports.some(r=>!r.pass))process.exitCode=1;
