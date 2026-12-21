/* Preview: account-scoped local planning checklist, independent of quiz grading. */
(function(){
'use strict';
const root=document.getElementById('ve-study-plan');if(!root)return;
const subjects={EE:'EE Professional',ESAS:'ESAS & PEC',MATH:'Mathematics'};
const types={vault:'Vault',train:'Train',quiz:'Regular Quiz',mock:'Mock Exam'};
const modules={adaptive:'Adaptive Recovery',recall:'Formula Recall',setup:'Problem Setup',retention:'Memory Retention',speed:'Speed Training'};
const modes={THEORY:'Theory',SOLVING:'Solving',MIXED:'Mixed'};
const catalog=globalThis.veKnowledgeIndex?.planTopics||[];
const uid=()=>getActiveUser()?.id||null;
let owner=null,period='today',adding=false,kind='vault',subject='EE',deadline='today',status='';
const day=offset=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(Date.now()+offset*86400000);return ['year','month','day'].map(x=>parts.find(p=>p.type===x).value).join('-');};
const storage=()=> 've-study-plan-v1:'+owner;
function read(){try{const a=JSON.parse(localStorage.getItem(storage())||'[]');return Array.isArray(a)?a.filter(t=>t&&typeof t.id==='string'&&Object.hasOwn(types,t.kind)&&/^\d{4}-\d{2}-\d{2}$/.test(t.due)&&typeof t.done==='boolean'&&(t.kind==='mock'||Object.hasOwn(subjects,t.subject))&&(t.kind==='vault'?typeof t.group==='string'&&typeof t.title==='string'&&['FORMULA','THEORY'].includes(t.view):t.kind==='train'?Object.hasOwn(modules,t.target):t.kind==='quiz'?Object.hasOwn(modes,t.target):true)):[];}catch{return [];}}
function save(a){try{localStorage.setItem(storage(),JSON.stringify(a));status='';globalThis.veProgressSync?.changed('plan');return true;}catch{status='Could not save targets on this device.';return false;}}
const e=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!=null)x.textContent=text;return x;};
const put=(p,tag,cls,text)=>{const x=e(tag,cls,text);p.append(x);return x;};
function btn(p,label,fn,cls='vep-button'){const b=put(p,'button',cls,label);b.type='button';b.onclick=fn;return b;}
function select(p,label,items,value,fn){const l=put(p,'label','vep-field');put(l,'span','',label);const s=put(l,'select','');for(const [k,v] of Object.entries(items)){const option=put(s,'option','',v);option.value=k;}if(value in items)s.value=value;s.onchange=()=>fn(s.value);return s;}
const vaultOptions=()=>catalog.filter(row=>row.cat===subject);
function taskTitle(t){return t.kind==='vault'?t.group:t.kind==='train'?modules[t.target]:t.kind==='quiz'?modes[t.target]+' · 50 items':'Weekly Mock Exam';}
async function launch(t){
 if(uid()!==owner)return;
 if(t.kind==='vault'){
  const id=owner;status='Opening topic…';render();
  try{await globalThis.veEnsureVault();if(uid()!==id||owner!==id||document.getElementById('tab-home').classList.contains('hidden'))return;
    const item=veVaultData.find(x=>!veLabsFormulaItems.has(x)&&(t.entry?veHandbookKey(x)===t.entry:x.cat===t.subject&&x.title===t.title&&x.type===t.view));
    if(!item)throw Error('Topic unavailable');switchTab('vault');
    veRestoreVaultEntry({view:t.view==='FORMULA'?'FORMULA':'KNOWLEDGE',cat:t.subject,topic:veHandbookGroup(item),key:veHandbookKey(item)});status='';
  }catch{status='Could not open topic. Try again.';render();}
 }else if(t.kind==='train'){
  globalThis.vePendingTrainTarget={uid:owner,subject:t.subject,mode:t.target};switchTab('train');globalThis.veTrainApplyTarget?.();
 }else if(t.kind==='quiz'){
  switchTab('quiz');showToast('Study target: '+subjects[t.subject]+' · '+modes[t.target]+'. Resume any active set first.');
 }else switchTab('mock');
}
function change(id,action){if(uid()!==owner)return;let a=read();if(action==='remove')a=a.filter(x=>x.id!==id);else a=a.map(x=>x.id!==id?x:action==='done'?{...x,done:!x.done,completedOn:x.done?null:day(0)}: {...x,due:x.due<=day(0)?day(1):day(0)});save(a);render();}
function render(){
 root.replaceChildren();if(!owner)return;
 const h=put(root,'div','vep-heading');put(h,'h3','','My Study Plan');btn(h,adding?'Cancel':'+ Add target',()=>{adding=!adding;render();},'vep-add');
 const nav=put(root,'div','vep-tabs');for(const [k,label] of [['today','Today'],['week','Next 7 days']]){const b=btn(nav,label,()=>{period=k;render();});b.setAttribute('aria-pressed',String(period===k));}
 const list=read().filter(t=>t.due<=(period==='today'?day(0):day(6))&&(!t.done||(t.completedOn||t.due)>=day(0))).sort((a,b)=>Number(a.done)-Number(b.done)||a.due.localeCompare(b.due));
 const done=list.filter(t=>t.done).length,progress=put(root,'div','vep-progress');put(progress,'span','',done+' / '+list.length+' completed');const meter=put(progress,'progress','');meter.max=Math.max(1,list.length);meter.value=done;
 if(!list.length)put(root,'p','vep-note','Choose a topic or assessment you want to finish.');
 const items=put(root,'div','vep-items');
 for(const t of list){const row=put(items,'div','vep-row');const check=put(row,'input','vep-check');check.type='checkbox';check.checked=!!t.done;check.setAttribute('aria-label','Mark '+taskTitle(t)+(t.done?' incomplete':' completed'));check.onchange=()=>change(t.id,'done');const text=put(row,'div','vep-task');const title=put(text,'strong',t.done?'vep-done':'',taskTitle(t));put(text,'small','',types[t.kind]+(t.kind==='mock'?'':' · '+subjects[t.subject])+(t.kind==='vault'?' · '+(t.view==='FORMULA'?'Formulas':'Theory'):'')+' · '+(t.due<day(0)?'Overdue':t.due===day(0)?'Today':t.due===day(1)?'Tomorrow':t.due));const actions=put(row,'div','vep-actions');if(!t.done)btn(actions,'Open',()=>launch(t));if(!t.done)btn(actions,t.due<=day(0)?'Tomorrow':'Today',()=>change(t.id,'date'));const remove=btn(actions,'×',()=>change(t.id,'remove'));remove.setAttribute('aria-label','Remove '+taskTitle(t));}
 if(list.length&&done===list.length)put(root,'p','vep-success','All planned targets completed. Well done!');
 if(adding){
 const form=put(root,'div','vep-form');select(form,'Activity',types,kind,v=>{kind=v;render();});
 if(kind!=='mock')select(form,'Subject',subjects,subject,v=>{subject=v;render();});
 let targetSelect=null,options=[];
 if(kind==='vault'){options=vaultOptions();targetSelect=select(form,'Topic',Object.fromEntries(options.map((x,i)=>[i,x.group+' · '+(x.type==='FORMULA'?'Formulas':'Theory')])),0,()=>{});}
 if(kind==='train')targetSelect=select(form,'Training module',modules,'recall',()=>{});
 if(kind==='quiz')targetSelect=select(form,'Question type',modes,'MIXED',()=>{});
 select(form,'Target date',{today:'Today',tomorrow:'Tomorrow',week:'Within 7 days'},deadline,v=>{deadline=v;});
 btn(form,'Add to study plan',()=>{if(uid()!==owner)return;const a=read();if(a.length>=100){status='Remove an older target before adding more.';render();return;}const selected=options[Number(targetSelect?.value)],t={id:crypto.randomUUID(),kind,subject,target:kind==='mock'?'mock':targetSelect?.value,due:day(deadline==='today'?0:deadline==='tomorrow'?1:6),done:false};if(kind==='vault'){if(!selected)return;Object.assign(t,{group:selected.group,title:selected.title,view:selected.type,entry:selected.id});}if(save([...a,t])){adding=false;period=t.due===day(0)?'today':'week';}render();},'vep-primary');
 }
 put(root,'p','vep-note','Mark targets when finished. Independent of assessment results.');
 if(globalThis.veProgressSync)veProgressSync.panel('plan',root);else put(root,'p','vep-note','Saved on this device.');
 if(status)put(root,'p','vep-note',status);
}
function update(){const id=uid();if(owner!==id){owner=id;adding=false;period='today';status='';}if(!document.getElementById('tab-home').classList.contains('hidden')){render();globalThis.veProgressSync?.run('plan');}}
globalThis.veProgressSync?.subscribe('plan',()=>{if(owner===uid()&&!document.getElementById('tab-home').classList.contains('hidden')&&!adding)render();});
new MutationObserver(update).observe(document.getElementById('tab-home'),{attributes:true,attributeFilter:['class']});supabaseClient.auth.onAuthStateChange(()=>setTimeout(update,0));update();
})();
