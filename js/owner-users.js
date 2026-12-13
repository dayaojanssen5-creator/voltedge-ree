(function(){
'use strict';
let generation=0,offset=0;
const $=id=>document.getElementById(id);
const date=v=>v?new Intl.DateTimeFormat('en-PH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Manila'}).format(new Date(v)):'Never';
function node(tag,cls,value){const e=document.createElement(tag);e.className=cls;e.textContent=value;return e;}
window.veResetUserDirectory=function(){generation++;offset=0;const p=$('ve-user-directory');if(p)p.open=false;for(const id of ['ve-users-summary','ve-users-list','ve-users-status'])$(id)?.replaceChildren();if($('ve-users-search'))$('ve-users-search').value='';if($('ve-users-role'))$('ve-users-role').value='all';};
window.veLoadUserDirectory=async function(reset=true){if(veAccountRole!=='owner'||!currentAuthUser?.id)return;if(reset)offset=0;const uid=currentAuthUser.id,request=++generation;const status=$('ve-users-status'),list=$('ve-users-list');status.textContent='Loading accounts…';list.replaceChildren();$('ve-users-prev').disabled=true;$('ve-users-next').disabled=true;
try{const {data,error}=await supabaseClient.rpc('ve_owner_users',{p_search:$('ve-users-search').value.trim(),p_offset:offset,p_role:$('ve-users-role').value});if(request!==generation||currentAuthUser?.id!==uid||veAccountRole!=='owner')return;if(error||!data)throw Error('Account list unavailable');$('ve-users-summary').textContent='Total: '+data.total+' · New today: '+data.new_today+' · Beta: '+data.beta+' · Signed in today: '+data.signed_in_today+' · AI users today: '+data.ai_active_today;status.textContent=data.matching?'Showing '+(offset+1)+'–'+Math.min(offset+25,data.matching)+' of '+data.matching:'No matching accounts.';
for(const u of data.users){const card=node('div','border-t border-[#1E3A5F] py-2 space-y-1','');card.append(node('p','text-xs font-bold text-white break-all',u.name||'Unnamed account'),node('p','text-xs text-slate-300 break-all',u.email||'No email'),node('p','text-xs text-amber-300',u.role+' · '+(u.verified?'Verified':'Unverified')+(u.suspended?' · Suspended':'')+(u.beta_status?' · Beta request: '+u.beta_status:'')),node('p','text-[11px] text-slate-400','Registered: '+date(u.created_at)),node('p','text-[11px] text-slate-400','Last sign-in: '+date(u.last_sign_in_at)),node('p','text-xs text-slate-300','Recorded today: '+u.scans+' scans · '+u.attempts+' AI attempts'));if(u.role!=='owner'&&u.verified&&u.email){const b=node('button','text-xs text-sky-300 underline py-1',u.role==='beta'?'Revoke beta':'Grant beta');b.type='button';b.onclick=async()=>{if(request!==generation||currentAuthUser?.id!==uid||veAccountRole!=='owner')return;if(!confirm(b.textContent+' for '+u.email+'?'))return;b.disabled=true;try{const {error}=await supabaseClient.rpc('ve_manage_beta',{target_email:u.email,enable_beta:u.role!=='beta'});if(error)throw error;if(request===generation&&currentAuthUser?.id===uid){veLoadUserDirectory(false);veLoadBetaRequests();}}catch{if(request===generation&&currentAuthUser?.id===uid){status.textContent='Role update failed.';b.disabled=false;}}};card.append(b);}list.append(card);}
$('ve-users-prev').disabled=offset===0;$('ve-users-next').disabled=offset+25>=data.matching;
}catch{if(request===generation&&currentAuthUser?.id===uid){status.textContent='Unable to load accounts. Refresh to retry.';$('ve-users-summary').textContent='';}}};
$('ve-users-form').addEventListener('submit',e=>{e.preventDefault();veLoadUserDirectory();});$('ve-users-prev').onclick=()=>{offset=Math.max(0,offset-25);veLoadUserDirectory(false);};$('ve-users-next').onclick=()=>{offset+=25;veLoadUserDirectory(false);};$('ve-user-directory').addEventListener('toggle',()=>{if($('ve-user-directory').open)veLoadUserDirectory();});
})();
/* Phase 11 Owner preview: one original synthetic fixture only. */
(function(){
'use strict';
const host=document.getElementById('ve-owner-center');
if(!host||document.getElementById('ve-owner-hybrid-preview'))return;
const section=document.createElement('details');section.id='ve-owner-hybrid-preview';section.className='border border-amber-400/40 rounded-lg p-3 space-y-2';
const heading=document.createElement('summary');heading.className='text-amber-300 font-bold text-sm cursor-pointer';heading.textContent='Experimental Scan · Phase 11';
const info=document.createElement('p');info.className='text-xs text-slate-300';info.textContent='Owner preview only. Tests one original synthetic RLC image using Gemini and Python. Existing Scan stays unchanged. No uploads, no automatic retries.';
const status=document.createElement('p');status.className='text-xs text-slate-300';status.setAttribute('role','status');status.textContent='Check availability before starting.';
const check=document.createElement('button');check.type='button';check.className='text-xs text-sky-300 underline p-2';check.textContent='Check availability';
const run=document.createElement('button');run.type='button';run.className='rounded-lg bg-amber-400 text-slate-950 font-bold text-xs p-2 disabled:opacity-50';run.textContent='Run one synthetic test';run.disabled=true;
section.append(heading,info,status,check,run);host.append(section);
let busy=false,readyUser=null;
async function call(live){
 if(busy||veAccountRole!=='owner'||!currentAuthUser?.id)return;
 const uid=currentAuthUser.id;
 if(live&&readyUser!==uid)return;
 if(live&&!confirm('Send one original synthetic image to the separately confirmed free-tier AI provider? Existing quotas apply.'))return;
 busy=true;check.disabled=true;run.disabled=true;readyUser=null;status.textContent=live?'Running one synthetic test…':'Checking server authorization…';
 try{
  const {data,error}=await supabaseClient.auth.getSession();
  if(error||!data?.session?.access_token)throw Error('Sign in again.');
  const opts={method:live?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+data.session.access_token},signal:AbortSignal.timeout(45000)};
  if(live){opts.headers['Content-Type']='application/json';opts.body=JSON.stringify({action:'synthetic-smoke'});}
  const response=await fetch('/api/owner-hybrid',opts);
  const r=await response.json();
  if(currentAuthUser?.id!==uid||veAccountRole!=='owner')return;
  status.textContent=String(r.status||'Test unavailable')+(r.fixture_verified===true&&Number.isFinite(r.current_a)?' · Python: '+r.current_a+' A':'');
  if(!live&&response.ok&&r.enabled===true)readyUser=uid;
 }catch{if(currentAuthUser?.id===uid&&veAccountRole==='owner')status.textContent='Preview unavailable or request timed out. No automatic retry.';}
 finally{busy=false;check.disabled=false;run.disabled=readyUser!==currentAuthUser?.id||veAccountRole!=='owner';}
}
check.onclick=()=>call(false);run.onclick=()=>call(true);
section.addEventListener('toggle',()=>{if(!section.open){readyUser=null;run.disabled=true;}});
const priorReset=window.veResetUserDirectory;
window.veResetUserDirectory=function(...args){readyUser=null;run.disabled=true;section.open=false;status.textContent='Check availability before starting.';return priorReset?.apply(this,args);};
})();
