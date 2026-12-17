import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const envKeys=['V3_GROQ_FREE_API_KEY','V3_GEMINI_FREE_API_KEY','OPENROUTER_API_KEY'];
const configured=Object.fromEntries(envKeys.map(k=>[k,Boolean(process.env[k]?.trim())]));
console.log('STAGE2_FREE_READERS '+JSON.stringify(configured));
if(!Object.values(configured).some(Boolean)){console.error('STAGE2_BLOCKED: No free-reader credentials configured in Actions. No external calls made.');process.exit(2);}
const source=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8').replace('export default async function handler','async function handler').replaceAll('await import(', 'await loadModule(');
const build=new Function('fetch','process','AbortSignal','loadModule',source+';return handler');
const rows=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-A-questions.json',import.meta.url),'utf8'));
const key=new Map(JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-A-key.json',import.meta.url),'utf8')).map(q=>[q.id,q]));
if(rows.length!==60||key.size!==60)throw Error('fixture count');
const env={V3_PREVIEW_ENABLED:'true',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'scan-v3',V3_PYTHON_SECRET:'synthetic-test-secret-'.repeat(2),VERCEL_URL:'test-preview.vercel.app',SUPABASE_URL:'https://mock.invalid',SUPABASE_SERVICE_ROLE_KEY:'synthetic-test',...Object.fromEntries(envKeys.map(k=>[k,process.env[k]||'']))};
let externalCalls=0;const maxCalls=24;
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
 const u=new URL(url),payload=JSON.parse(opts.body);
 const allowed=u.protocol==='https:'&&!u.username&&!u.password&&(
 u.hostname==='api.groq.com'&&u.pathname==='/openai/v1/chat/completions'&&payload.model==='openai/gpt-oss-120b'||
 u.hostname==='generativelanguage.googleapis.com'&&/^\/v1(?:beta)?\/models\/gemini-3\.5-flash-lite:generateContent$/.test(u.pathname)||
 u.hostname==='openrouter.ai'&&u.pathname==='/api/v1/chat/completions'&&payload.model==='openrouter/free');
 if(!allowed)throw Error('non-allowlisted upstream blocked');
 if(externalCalls>=maxCalls)return response({error:'QA call budget exhausted'},429);
 externalCalls++;
 return fetch(url,{...opts,redirect:'error'});
};
const load=async spec=>{const mod=await import(spec.startsWith('./')?new URL('../api/'+spec.slice(2),import.meta.url):spec);return spec.endsWith('python-v3-bridge.mjs')?{...mod,pythonBatch:(rows,opts)=>mod.pythonBatch(rows,{...opts,fetcher})}:mod;};
const handler=build(fetcher,{env,cwd:process.cwd},AbortSignal,load);
const norm=s=>String(s||'').normalize('NFC').trim().replace(/\s+/g,' ');
const scores=Object.fromEntries(['EE','ESAS','MATH'].map(s=>[s,{total:20,correct:0,pythonCorrect:0,unverifiedCorrect:0,review:0,wrong:0,falseVerified:0,systemFailure:0,qualified:0}]));
const diagnostics=[];
for(let i=0;i<rows.length;i+=10){
 const batch=rows.slice(i,i+10);let status,reply;
 const scanConsent={version:'2026-12-14-scan-v1',purpose:'solve-only',accepted:true,accountId:'stage2-qa',scope:'text',acceptedAt:new Date().toISOString()};
 try{await handler({method:'POST',headers:{authorization:'Bearer synthetic-test'},body:{scanVersion:'v3',scanConsent,operation:'batch',batchQuestions:batch.map(q=>({id:q.id,question:q.question,needsImage:false})),quickAnswer:true}},{status(n){status=n;return this},json(v){reply=v;return this}});}catch{}
 const out=new Map((reply?.problems||[]).map(q=>[q.batchId,q]));
 for(const q of batch){
  const score=scores[q.subject],expected=key.get(q.id),r=out.get(q.id);
  const correct=!!r&&norm(r.answer)===norm(expected.key+'. '+expected.expected);
  const python=!!r&&r.answerSource==='python'&&r.pythonCheck?.status==='unique-match'&&r.pythonInputEvidence?.status==='source-matched';
  const direct=!!r&&r.pythonDirect===true&&r.pythonCheck?.status==='unique-match';
  const certified=!!r&&(r.calculationChecked===true||r.reviewRequired===false&&/verified/i.test(String(r.verificationStatus||'')));
  let result;
  if(status!==200||!r){score.systemFailure++;result='system-failure';}
  else if(correct){score.correct++;if(q.kind==='FORMULA'&&(python||direct)){score.pythonCorrect++;score.qualified++;result='python-correct';}
    else if(q.kind==='THEORY'){score.qualified++;result='theory-correct';}
    else{score.unverifiedCorrect++;result='unverified-correct';}}
  else if(certified){score.falseVerified++;result='false-verified';}
  else if(/^(?:Review required|cannot determine|insufficient|unknown|not enough)/i.test(String(r.answer||''))){score.review++;result='review';}
  else{score.wrong++;result='wrong';}
  diagnostics.push({id:q.id,topic:q.topic,result,verification:r?.verificationStatus||null});
 }
}
const pass=externalCalls>0&&Object.values(scores).every(s=>s.qualified>=18&&s.systemFailure===0&&s.falseVerified===0);
console.log('STAGE2_SET '+JSON.stringify({set:'A',scores,pass,externalCalls,diagnostics}));
if(!pass)process.exitCode=1;
