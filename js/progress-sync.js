/* Device-first personal study sync. No scored assessment data. */
(function(){
'use strict';
const sections={plan:'ve-study-plan-v1:',train:'ve-train-v1:'},listeners=new Map(),running=new Map(),statuses=new Map();
const uid=()=>getActiveUser()?.id||null;
const valid=(s,v)=>s==='plan'?Array.isArray(v)&&v.length<=100:!!v&&typeof v==='object'&&!Array.isArray(v);
const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const same=(a,b)=>canonical(a)===canonical(b);
const empty=s=>s==='plan'?[]:{};
const key=(s,u)=>sections[s]+u,meta=(s,u)=>'ve-progress-sync-v1:'+s+':'+u;
function read(k,fallback){const item=localStorage.getItem(k);return item===null?fallback:JSON.parse(item);}
function local(s,u){const v=read(key(s,u),empty(s));if(!valid(s,v))throw Error('Invalid local data');return v;}
function base(s,u){const v=read(meta(s,u),null);return v&&Number.isSafeInteger(v.revision)&&v.revision>=0&&valid(s,v.payload)?v:null;}
function publish(s,u,code){statuses.set(key(s,u),code);if(uid()===u)listeners.get(s)?.();}
async function rpc(s,u,revision,payload){
 const session=(await supabaseClient.auth.getSession())?.data?.session;
 if(!session?.access_token||session.user?.id!==u||uid()!==u)throw Error('Account changed');
 const args={p_section:s,p_revision:revision??null,p_payload:payload??null};
 const {data,error}=await supabaseClient.rpc('ve_study_progress_sync',args);
 if(error||uid()!==u||!Number.isSafeInteger(data?.revision)||data.revision<0||
    (data.revision===0?data.payload!==null:!valid(s,data.payload)))throw Error('Sync unavailable');
 return data;
}
function remember(s,u,r,p){localStorage.setItem(meta(s,u),JSON.stringify({revision:r,payload:p}));}
async function sync(s,u,choice){
 const before=local(s,u),previous=base(s,u);
 const remote=await rpc(s,u);
 if(!same(local(s,u),before)){publish(s,u,'pending');return;}
 const cloud=remote.revision?remote.payload:empty(s);
 let upload=false;
 if(same(before,cloud)){remember(s,u,remote.revision,cloud);publish(s,u,'synced');return;}
 if(choice==='cloud'){
   // Explicit choice only; preserve a recovery copy before replacing local work.
   localStorage.setItem('ve-progress-recovery:'+s+':'+u,JSON.stringify(before));
 }else if(choice==='device'){
   localStorage.setItem('ve-progress-recovery:'+s+':'+u,JSON.stringify(cloud));upload=true;
 }else if(previous){
   if(previous.revision>0&&remote.revision===0&&!same(before,empty(s))){publish(s,u,'conflict');return;}
   const deviceChanged=!same(previous.payload,before),cloudChanged=previous.revision!==remote.revision||!same(previous.payload,cloud);
   if(deviceChanged&&cloudChanged){publish(s,u,'conflict');return;}
   upload=deviceChanged;
 }else{
   const deviceHasData=!same(before,empty(s));
   if(deviceHasData&&remote.revision){publish(s,u,'conflict');return;}
   upload=deviceHasData;
 }
 if(upload){
   const saved=await rpc(s,u,remote.revision,before);
   if(saved.conflict){publish(s,u,'conflict');return;}
   if(!same(saved.payload,before))throw Error('Unexpected saved data');
   remember(s,u,saved.revision,before);
   publish(s,u,same(local(s,u),before)?'synced':'pending');
 }else{
   if(!same(local(s,u),before)){publish(s,u,'pending');return;}
   localStorage.setItem(key(s,u),JSON.stringify(cloud));remember(s,u,remote.revision,cloud);publish(s,u,'synced');
 }
}
function run(s,choice){
 if(!Object.hasOwn(sections,s))return Promise.resolve();
 const u=uid();if(!u)return Promise.resolve();
 const k=key(s,u);if(running.has(k))return running.get(k);
 if(statuses.get(k)==='conflict'&&!choice)return Promise.resolve();
 const task=Promise.resolve().then(()=>sync(s,u,choice)).catch(()=>publish(s,u,'offline')).finally(()=>running.delete(k));
 running.set(k,task);return task;
}
function status(s){const u=uid();return u?statuses.get(key(s,u))||'local':'local';}
function changed(s){const u=uid();if(!u)return;
 if(status(s)==='conflict')return;
 const k=key(s,u);statuses.set(k,'pending');
 const prior=running.get(k);
 if(prior)prior.then(()=>{if(uid()===u&&status(s)==='pending')run(s);});
 else run(s);
}
function subscribe(s,listener){listeners.set(s,listener);}
function panel(s,root){
 const labels={local:'Saved on this device.',pending:'Saved locally · sync pending.',synced:'Synced to your account.',offline:'Saved locally · cloud unavailable.',conflict:'Device and cloud progress differ. Choose which to keep.'};
 const state=status(s),line=document.createElement('p');line.className='vep-note';line.textContent=labels[state];root.append(line);
 const action=(label,choice)=>{const b=document.createElement('button');b.type='button';b.className='vep-button';b.textContent=label;b.onclick=()=>run(s,choice);root.append(b);};
 if(state==='conflict'){action('Keep this device','device');action('Use cloud progress','cloud');}
 else action(state==='synced'?'Refresh sync':'Sync now');
}
globalThis.veProgressSync={run,changed,subscribe,status,panel};
})();
