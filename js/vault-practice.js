(function(){
 let generation=0;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 globalThis.veResetVaultPractice=()=>{generation++;document.querySelectorAll('[data-ve-practice-panel]').forEach(p=>{p.hidden=true;p.replaceChildren();});};
 globalThis.veVaultPracticeHtml=item=>{
 if(!veCanUsePractice()||item.type!=='FORMULA'||!['EE','ESAS','MATH'].includes(item.cat)||!item.topic)return '';
 return '<div data-ve-practice-root data-subject="'+esc(item.cat)+'" data-topic="'+esc(item.topic)+'" data-title="'+esc(item.title)+'" class="mt-3 space-y-2"><div class="flex flex-wrap gap-2"><button type="button" data-ve-practice-action="start" class="rounded-lg bg-sky-700 px-3 py-2 text-sm font-bold text-white">Practice Sample</button><button type="button" data-ve-practice-action="sample" class="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200">Worked example</button></div><div data-ve-practice-panel hidden class="rounded-xl border border-slate-700 p-3 space-y-3"></div></div>';
 };
 async function request(body,expectedUid){
 const {data}=await supabaseClient.auth.getSession();
 const token=data?.session?.access_token;if(!token||!expectedUid||data.session.user?.id!==expectedUid||currentAuthUser?.id!==expectedUid)throw Error('Sign in again');
 const r=await fetch('/api/vault-practice',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const v=await r.json();if(!r.ok)throw Error(v?.error||'Practice unavailable');return v;
 }
 function add(p,tag,t,cls){const e=document.createElement(tag);e.textContent=t??'';if(cls)e.className=cls;p.append(e);return e;}
 function btn(p,t,fn){const b=add(p,'button',t,'rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-100');b.type='button';b.onclick=fn;return b;}
 async function open(trigger,action){
 const root=trigger.closest('[data-ve-practice-root]'),p=root?.querySelector('[data-ve-practice-panel]');if(!p||!veCanUsePractice())return;
 document.querySelectorAll('[data-ve-practice-panel]').forEach(other=>{if(other!==p){other.hidden=true;other.replaceChildren();}});
 const g=++generation,uid=currentAuthUser?.id;const alive=()=>g===generation&&p.isConnected&&uid===currentAuthUser?.id&&veCanUsePractice();
 const args={subject:root.dataset.subject,topic:root.dataset.topic,title:root.dataset.title};
 function header(){p.replaceChildren();btn(p,'‹ Back to topic',()=>{generation++;p.hidden=true;p.replaceChildren();if(trigger?.isConnected)trigger.focus({preventScroll:true});});}
 function error(e){if(!alive())return;header();add(p,'p',e.message,'text-sm text-amber-300');btn(p,'Retry',()=>open(trigger,action));}
 function render(v){
 if(!alive())return;header();
 if(action==='sample'){if(!v){add(p,'p','Worked example is awaiting approval.','text-sm text-slate-300');return;}add(p,'p',v.question,'text-sm text-slate-100 whitespace-pre-wrap');const d=add(p,'details','');add(d,'summary','Show worked solution','text-sm font-bold text-emerald-300 cursor-pointer');add(d,'p',v.solution,'text-sm text-slate-200 whitespace-pre-wrap');return;}
 if(!v?.attempt){add(p,'p',v?.reason||'No active practice.','text-sm text-slate-300');return;}
 add(p,'p',v.question,'text-sm font-semibold text-slate-100 whitespace-pre-wrap');const locked=Number.isInteger(v.selected);
 v.choices.forEach((choice,i)=>{const b=btn(p,String.fromCharCode(65+i)+'. '+choice,async()=>{p.querySelectorAll('button').forEach(x=>x.disabled=true);try{render(await request({action:'answer',attempt:v.attempt,choice:i},uid));}catch(e){error(e);}});b.classList.add('block','w-full','text-left');b.disabled=locked;if(locked&&i===v.correctIndex)b.classList.add('border-emerald-500');if(locked&&i===v.selected&&i!==v.correctIndex)b.classList.add('border-red-500');});
 if(locked){add(p,'p',v.selected===v.correctIndex?'Correct':'Review the correct answer','text-sm font-bold text-emerald-300');const x=v.explanation;add(p,'p',typeof x==='string'?x:[x?.solution,x?.formula,x?.steps,x?.calTech].filter(Boolean).map(y=>typeof y==='string'?y:JSON.stringify(y)).join('\n\n'),'text-sm text-slate-200 whitespace-pre-wrap');btn(p,'Next practice',()=>open(trigger,'start'));}
 }
 p.hidden=false;header();add(p,'p','Loading practice…','text-sm text-slate-300');
 try{render(await request({action,...args},uid));}catch(e){error(e);}
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ve-practice-action]');if(b)open(b,b.dataset.vePracticeAction);});
})();