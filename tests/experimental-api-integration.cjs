const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../api/experimental.js'),'utf8').replace('export default async function handler','async function handler')+'\nglobalThis.route=handler';
const uid='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',attempt='01234567-89ab-cdef-0123-456789abcdef';
const response=(status,body)=>({ok:status>=200&&status<300,status,json:async()=>body});
async function run({role='owner',method='POST',operation='quiz',query={},body={action:'resume',p_user:other},auth='Bearer fixture',identity={},identityStatus=200,roleStatus=200,rpcStatus=200,rpcBody,release='true'}={}){
 const requests=[],headers={};let status,result;
 const sandbox={AbortSignal,process:{env:{SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture-server',VE_SECURE_QUIZ_RELEASE:release}},
 fetch:async(url,opt)=>{requests.push({url,opt});assert(url.startsWith('https://fixture.invalid/'));
  if(url.endsWith('/auth/v1/user')){assert.equal(opt.headers.Authorization,'Bearer fixture');return response(identityStatus,{id:uid,email_confirmed_at:'2025-12-27T00:00:00Z',...identity});}
  if(url.includes('/ve_account_roles?')){assert(url.endsWith(uid));assert.equal(opt.headers.Authorization,'Bearer fixture-server');return response(roleStatus,role===null?[]:[{role}]);}
  assert(url.includes('/rpc/'));assert.equal(opt.headers.Authorization,'Bearer fixture-server');assert.equal(JSON.parse(opt.body).p_user,uid,'Identity from verified token only');
  return response(rpcStatus,rpcBody??(operation==='analytics'?{mode:query.mode,finishedCount:1,attempts:[],groups:[],latestGroups:[],priorities:[],secret:'must not forward'}:{attempt}));
 }};
 vm.createContext(sandbox);vm.runInContext(code,sandbox);
 const request=Object.freeze({method,headers:Object.freeze({authorization:auth}),body,query:Object.freeze({operation,...query})});
 await sandbox.route(request,{setHeader(k,v){headers[k]=v},status(s){status=s;return this},json(o){result=o;return this}});
 assert.equal(headers['Cache-Control'],'no-store, private');
 return {status,result,requests};
}
(async()=>{
 let n=0;
 const expect=async(opts,status,calls,rpc)=>{const r=await run(opts);assert.equal(r.status,status,JSON.stringify(opts));assert.equal(r.requests.length,calls,JSON.stringify(opts));if(rpc)assert(r.requests.at(-1).url.endsWith('/'+rpc));n++;return r;};
 for(const role of ['owner','beta']){
  await expect({role},200,3,'ve_secure_regular_quiz');
  await expect({role,body:{action:'start',subject:'EE',type:'MIXED',p_user:other}},200,3,'ve_secure_regular_quiz');
  await expect({role,body:{action:'answer',attempt,position:1,choice:3}},200,3,'ve_secure_regular_quiz');
  await expect({role,operation:'vault-practice',body:{action:'sample',subject:'EE',title:'Ohm’s Law'}},200,3,'ve_protected_vault_sample_phase2');
  await expect({role,operation:'vault-practice',body:{action:'answer',attempt,choice:1}},200,3,'ve_vault_practice_run');
  for(const mode of ['quiz','mock']){const a=await expect({role,operation:'analytics',method:'GET',query:{mode}},200,3,'ve_analytics_summary');assert.equal(a.result.mode,mode);assert(!('secret' in a.result));}
 }
 for(const operation of ['analytics','quiz','vault-practice'])await expect({role:'regular',operation},403,2);
 await expect({role:null},403,2);
 await expect({auth:''},401,0);
 await expect({auth:'Bearer '+ 'x'.repeat(8192)},401,0);
 await expect({identityStatus:401},401,1);
 await expect({identityStatus:503},503,1);
 await expect({identity:{email_confirmed_at:'not-a-date'}},403,1);
 await expect({identity:{is_anonymous:true}},403,1);
 await expect({identity:{banned_until:'2099-01-01'}},403,1);
 await expect({roleStatus:503},503,2);
 await expect({operation:'toString'},404,0);
 await expect({method:'GET'},405,2);
 await expect({body:{action:'coach'}},410,2);
 await expect({body:{action:'answer',attempt,position:1,choice:4}},400,2);
 await expect({role:'beta',release:'false'},503,2);
 await expect({role:'owner',release:'false'},200,3,'ve_secure_regular_quiz');
 await expect({role:'beta',release:'false',method:'GET',operation:'analytics',query:{mode:'quiz'}},503,2);
 await expect({role:'beta',release:'false',method:'GET',operation:'analytics',query:{mode:'mock'}},200,3,'ve_analytics_summary');
 await expect({rpcStatus:403,rpcBody:{code:'42501'}},403,3);
 await expect({rpcStatus:409,rpcBody:{code:'23514',message:'Answer locked'}},409,3);
 await expect({operation:'analytics',method:'GET',query:{mode:'quiz',user:other}},400,2);
 console.log(n+' integrated role/operation cases passed; 3 backend calls for successful requests, versus 4–5 before.');
})().catch(e=>{console.error(e);process.exitCode=1});
