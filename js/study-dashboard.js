(() => {
'use strict';
const $=id=>document.getElementById(id);
const uid=()=>getActiveUser()?.id;
const visible=id=>!!$(id)&&!$(id).classList.contains('hidden');
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
const button=(text,action)=>{const b=el('button',text,'ve-study-link');b.type='button';b.addEventListener('click',action);return b;};
const labels={EE:'EE Professional',ESAS:'ESAS',MATH:'Mathematics'};
const publicEntry=item=>!!item&&Object.hasOwn(labels,item.cat)&&!veLabsFormulaItems.has(item);
const storageKey=id=>'ve-study-library-v1:'+id;
function load(){
 const id=uid();if(!id)return {bookmarks:[],recent:[]};
 try{const data=JSON.parse(localStorage.getItem(storageKey(id))||'{}');return {bookmarks:Array.isArray(data.bookmarks)?data.bookmarks.filter(x=>typeof x==='string').slice(0,150):[],recent:Array.isArray(data.recent)?data.recent.filter(x=>typeof x==='string').slice(0,10):[]};}catch{return {bookmarks:[],recent:[]};}
}
function save(data){
 const id=uid();if(!id)return false;
 try{localStorage.setItem(storageKey(id),JSON.stringify(data));return true;}catch{return false;}
}
function openEntry(item){
 if(!uid()||!visible('tab-vault')||!publicEntry(item))return;
 const type=item.type||(isApplicableField(item.formula)?'FORMULA':'THEORY');
 veRestoreVaultEntry({view:type==='THEORY'?'KNOWLEDGE':'FORMULA',cat:item.cat,topic:veHandbookGroup(item),key:veHandbookKey(item),search:'',title:item.title});
}
function entryRow(item){
 const b=button(item.title+' ›',()=>openEntry(item));b.append(el('small',labels[item.cat]+' · '+veHandbookTopic(item)));return b;
}
function library(){
 const state=load();
 for(const [id,keys,empty] of [['ve-vault-bookmarks',state.bookmarks,'No bookmarked entries yet.'],['ve-vault-recents',state.recent,'No recently viewed entries yet.']]){
  const panel=$(id);if(!panel)continue;panel.replaceChildren();
  const matches=globalThis.veVaultReady&&uid()?keys.map(key=>veVaultData.find(item=>publicEntry(item)&&veHandbookKey(item)===key)).filter(Boolean):[];
  if(matches.length)matches.forEach(item=>panel.append(entryRow(item)));
  else panel.append(el('p',empty,'ve-home-muted'));
 }
}
globalThis.veDecorateStudyEntry=(item,card,focus)=>{
 if(!uid()||!publicEntry(item))return;
 const key=veHandbookKey(item),state=load();
 if(focus){state.recent=[key,...state.recent.filter(x=>x!==key)].slice(0,10);save(state);}
 const b=button('',()=>{
  const current=load(),exists=current.bookmarks.includes(key);
  current.bookmarks=exists?current.bookmarks.filter(x=>x!==key):[key,...current.bookmarks].slice(0,150);
  if(!save(current)){showToast('Bookmarks could not be saved on this device.');return;}
  paint();library();
 });
 function paint(){const saved=load().bookmarks.includes(key);b.textContent=saved?'★ Bookmarked':'☆ Bookmark';b.setAttribute('aria-pressed',String(saved));}
 paint();card.querySelector('h4')?.after(b);
 // A single deterministic, interactive example; existing diagrams elsewhere remain unchanged.
 if(/^ohm.s law and basic dc power$/i.test(item.title)){
  const d=el('details',null,'ve-ohm-demo');d.append(el('summary','Explore Ohm’s law'));
  const fields=el('div',null,'ve-ohm-fields');
  const field=(name,initial,min,max,step)=>{const l=el('label',name),input=el('input');input.type='number';input.value=initial;input.min=min;input.max=max;input.step=step;l.append(input);fields.append(l);return input;};
  const v=field('Voltage (V)',24,0,1000,0.1),r=field('Resistance (Ω)',6,0.1,100000,0.1),result=el('p');result.setAttribute('aria-live','polite');
  const paintDemo=()=>{const volts=v.valueAsNumber,ohms=r.valueAsNumber;result.textContent=v.validity.valid&&r.validity.valid&&Number.isFinite(volts)&&Number.isFinite(ohms)&&ohms>0?'Current = '+Number((volts/ohms).toPrecision(5))+' A · Power = '+Number((volts*volts/ohms).toPrecision(5))+' W':'Enter valid voltage and positive resistance.';};
  v.addEventListener('input',paintDemo);r.addEventListener('input',paintDemo);paintDemo();d.append(fields,result);card.append(d);
 }
};
let searchTicket=0;
$('ve-vault-global-search')?.addEventListener('submit',async event=>{
 event.preventDefault();
 const panel=$('ve-vault-search-results'),id=uid(),ticket=++searchTicket,query=$('ve-vault-global-query').value.trim();
 if(!id||!query)return;
 const active=()=>ticket===searchTicket&&uid()===id&&visible('tab-vault');
 panel.replaceChildren(el('p','Searching the Vault…','ve-home-muted'));
 try{
  await globalThis.veEnsureVault();if(!active())return;
  const results=veVaultData.filter(publicEntry).map(item=>({item,score:veVaultSearchScore(item,query)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||veHandbookSort(a.item,b.item)).slice(0,12);
  panel.replaceChildren(...(results.length?results.map(x=>entryRow(x.item)):[el('p','No matching public entries. Try a different keyword.','ve-home-muted')]));
 }catch{if(active())panel.replaceChildren(el('p','Search unavailable. Please try again.','ve-home-muted'));}
});
let vaultTicket=0,loadedUser=null,wasHome=false,homeTicket=0,homeRequest=null;
async function showLibrary(){
 const id=uid(),ticket=++vaultTicket;
 library();
 if(!id||!visible('tab-vault')||(!$('ve-vault-menu')||$('ve-vault-menu').classList.contains('hidden')))return;
 // Do not load the full reference library merely to show empty local lists.
 const data=load();if(!data.bookmarks.length&&!data.recent.length)return;
 try{await globalThis.veEnsureVault();if(uid()===id&&ticket===vaultTicket&&visible('tab-vault'))library();}catch{}
}
async function home(){
 const panel=$('ve-home-priorities'),id=uid(),ticket=++homeTicket;
 homeRequest?.abort();if(!panel)return;
 panel.replaceChildren(el('p',id?'Loading recommendations…':'Complete a quiz to get personalized recommendations.','ve-home-muted'));
 if(!id||!visible('tab-home'))return;
 homeRequest=new AbortController();const signal=homeRequest.signal;
 const active=()=>ticket===homeTicket&&id===uid()&&visible('tab-home')&&!signal.aborted;
 try{
  const session=(await supabaseClient.auth.getSession())?.data?.session;
  if(!active()||session?.user?.id!==id)return;
  const res=await fetch('/api/analytics?mode=quiz',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store',signal});
  if(!res.ok)throw Error('unavailable');const data=await res.json();if(!active()||data.mode!=='quiz')return;
  const rows=(Array.isArray(data.priorities)?data.priorities:[]).filter(r=>r&&Object.hasOwn(labels,r.subject)&&['solving','theory'].includes(r.kind)&&typeof r.topic==='string'&&r.topic.trim()&&Number.isFinite(r.wrong)&&r.wrong>0).sort((a,b)=>b.wrong-a.wrong||(a.correct/Math.max(1,a.answered))-(b.correct/Math.max(1,b.answered)));
  const unique=new Map();for(const r of rows){const key=r.subject+'|'+r.topic;if(!unique.has(key))unique.set(key,r);}
  const top=[...unique.values()].slice(0,3);panel.replaceChildren();
  if(!top.length)panel.append(el('p',data.finishedCount?'No review priorities from completed results.':'Complete a quiz to get personalized recommendations.','ve-home-muted'));
  for(const r of top){const b=button(r.topic+' ›',async()=>{b.disabled=true;try{if(typeof globalThis.veOpenAnalyticsVault!=='function')throw Error();await globalThis.veOpenAnalyticsVault(r.topic,r.subject,r.kind,'home');}catch{showToast('Vault link unavailable. Please try again.');}finally{b.disabled=false;}});b.append(el('small',labels[r.subject]+' · '+r.kind));panel.append(b);}
 }catch{if(active())panel.replaceChildren(el('p','Recommendations unavailable right now.','ve-home-muted'),button('Try again',home));}
}
function update(){
 const id=uid(),nowHome=visible('tab-home');
 if(id!==loadedUser){loadedUser=id;searchTicket++;vaultTicket++;$('ve-vault-search-results')?.replaceChildren();if($('ve-vault-global-query'))$('ve-vault-global-query').value='';library();if(nowHome)home();}
 else if(nowHome&&!wasHome)home();
 if(!nowHome&&wasHome){homeTicket++;homeRequest?.abort();}
 wasHome=nowHome;
 if(visible('tab-vault'))showLibrary();
}
for(const target of [$('tab-home'),$('tab-vault'),$('ve-vault-menu'),$('main-app-shell')].filter(Boolean))new MutationObserver(update).observe(target,{attributes:true,attributeFilter:['class','hidden']});
supabaseClient.auth.onAuthStateChange(()=>setTimeout(update,0));
update();
})();
