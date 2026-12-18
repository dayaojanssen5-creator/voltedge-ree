// Build-only V3 accuracy QA. Never publish an application or accept public requests.
// Existing preview-scoped free confirmations are required for shared reader keys.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const allowed=process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='scan-v3';
if(!allowed){console.error('STAGE2_BLOCKED: preview scan-v3 build required; no external calls made.');process.exit(1);}
const minimal={PATH:process.env.PATH||'/usr/bin:/bin',HOME:process.env.HOME||'/tmp',LANG:'C.UTF-8',PYTHONUTF8:'1'};
const keys={
 V3_GROQ_FREE_API_KEY:process.env.V3_GROQ_FREE_API_KEY||(process.env.VE_OWNER_GROQ_FREE_CONFIRMED==='true'?process.env.GROQ_API_KEY:''),
 V3_GEMINI_FREE_API_KEY:process.env.V3_GEMINI_FREE_API_KEY||(process.env.VE_OWNER_GEMINI_FREE_CONFIRMED==='true'?process.env.GEMINI_API_KEY:''),
 OPENROUTER_API_KEY:process.env.OPENROUTER_API_KEY||''
};
console.log('STAGE2_PREVIEW_READER_AVAILABILITY '+JSON.stringify(Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,Boolean(v?.trim())]))));
if(!Object.values(keys).some(v=>v?.trim())){console.error('STAGE2_BLOCKED: no eligible free readers in this preview build');process.exit(1);}
let tmp;let exitCode=1;
try{
 tmp=mkdtempSync(join(tmpdir(),'ve-stage2-'));
 const venv=join(tmp,'venv');
 let r=spawnSync('python3',['-m','venv',venv],{env:minimal,stdio:'inherit',timeout:120000});
 if(r.status!==0)throw Error('Python build environment setup failed');
 const bin=join(venv,'bin');
 r=spawnSync(join(bin,'python'),['-m','pip','install','--disable-pip-version-check','--no-input','--no-cache-dir','sympy==1.14.0'],{env:{...minimal,PATH:bin+':'+minimal.PATH},stdio:'inherit',timeout:180000});
 if(r.status!==0)throw Error('Python dependency installation failed');
 console.log('STAGE2_BUILD_QA_START: synthetic questions only; mock auth; no production DB access');
 r=spawnSync(process.execPath,['tests/v3-stage2-live.mjs',...(process.argv.includes('--diagnostic')?['--diagnostic']:[])],{env:{...minimal,PATH:bin+':'+minimal.PATH,...Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,v||'']))},stdio:'inherit',timeout:1800000});
 exitCode=r.status??1;
 console.log('STAGE2_BENCHMARK_EXIT '+exitCode);
}catch(e){console.error('STAGE2_BUILD_QA_BLOCKED: '+(e?.message||'unknown build error'));}
finally{if(tmp)rmSync(tmp,{recursive:true,force:true});}
// Deliberately stop before publishing either the website or a test route.
console.log('STAGE2_NO_ARTIFACT: build intentionally stops before deployment publication; inspect benchmark summary above.');
process.exit(1);
