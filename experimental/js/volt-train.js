(function(){
'use strict';
const root=document.getElementById('ve-train-root'),shell=document.getElementById('tab-train');if(!root||!shell)return;
const bank=globalThis.veTrainBank;
const modes={adaptive:['Adaptive Recovery','Practice missed skills from Quiz, Mock Exam or Train.','◎'],recall:['Formula Recall','Retrieve the right equation without notes.','ƒ'],setup:['Problem Setup','Choose the first step before calculating.','☷'],retention:['Memory Retention','Revisit formulas on a spaced schedule.','↻'],speed:['Speed Training','Measure speed and accuracy in a drill of up to five questions.','ϟ']};
const subjects={EE:'EE Professional',ESAS:'ESAS & PEC',MATH:'Mathematics'};
let owner=null,screen='menu',mode='recall',subject='EE',source='quiz',topic='all',length=5,retentionQueue='due',ticket=0,priorities=[],loading=false,error='',session=null,wasVisible=false,panel=null,focusPriority=null,focusEntry=null,pendingTopic=null,targetNotice='',vaultOrigin=null;
const uid=()=>getActiveUser()?.id||null;
const element=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
const add=(parent,tag,cls,txt)=>{const e=element(tag,cls,txt);parent.append(e);return e;};
function button(parent,label,action,cls='vet-btn'){const b=add(parent,'button',cls,label);b.type='button';b.onclick=action;return b;}
const key=()=> 've-train-v1:'+owner;
const validObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const safeCount=x=>Number.isSafeInteger(x)&&x>0?x:0;
const skills=['recall','setup','calc','concept'];
const skillLabel=k=>({recall:'Formula Recall',setup:'Problem Setup',calc:'Solving',concept:'Theory'}[k]||'Solving');
const allMethods=[...bank.methods,...bank.concepts];
function read(){
 let parsed;try{parsed=JSON.parse(localStorage.getItem(key())||'{}');}catch{}
 const data=validObj(parsed)?parsed:{},cards={},missedSkills={};
 for(const m of bank.methods){const c=data.cards?.[m.id];if(bank.cardStatus(c)!=='new')cards[m.id]=c;}
 for(const m of allMethods){const previous=data.missedSkills?.[m.id];const found={};
  if(validObj(data.missedSkills)){for(const k of skills){const count=safeCount(previous?.[k]);if(count&&(m.kind==='theory'?k==='concept':k!=='concept'))found[k]=count;}}
  else {const count=safeCount(data.missed?.[m.id]);if(count)found[m.kind==='theory'?'concept':'calc']=count;}
  if(Object.keys(found).length)missedSkills[m.id]=found;
 }
 const modules={};for(const k of Object.keys(modes)){modules[k]=safeCount(data.modules?.[k]);}
 return {...data,cards,missedSkills,modules,completed:safeCount(data.completed),today:safeCount(data.today)};
}
function write(data){try{localStorage.setItem(key(),JSON.stringify(data));globalThis.veProgressSync?.changed('train');return true;}catch{return false;}}
function state(){return read().cards||{};}
function status(m,cards=state()){return bank.cardStatus(cards[m.id]);}
function now(){return performance.now();}
function visible(){return !document.hidden&&!shell.classList.contains('hidden');}
function pause(){if(session?.clock!==null&&session?.clock!==undefined){session.elapsed+=now()-session.clock;session.clock=null;}}
function resume(){if(screen==='session'&&session&&session.answer===null&&session.clock===null&&visible())session.clock=now();}
function elapsed(){return session.elapsed+(session.clock===null?0:now()-session.clock);}
let timer=null;
function syncClock(){if(visible())resume();else pause();const t=root.querySelector('.vet-timer');if(t&&session)t.textContent=(elapsed()/1000).toFixed(1)+' s';}
document.addEventListener('visibilitychange',syncClock);
function choicesSelect(parent,items,value,handler){const el=add(parent,'select','vet-select');for(const [k,label] of items){const o=add(el,'option','',label);o.value=k;}el.setAttribute('aria-label','Choose topic');el.value=value;el.onchange=()=>handler(el.value);return el;}
function vaultReference(q){const method=allMethods.find(m=>m.id===q.id);return {method,ref:method&&bank.reference(method)};}
function vaultLabel(q){const {ref}=vaultReference(q);return !ref?'Browse Vault':ref.level==='entry'?'Open Vault':ref.level==='topic'?'Related Vault topic':'Related formula';}
async function openVault(q){const id=owner,current=session;const {method,ref}=vaultReference(q);
 if(!ref){if(uid()===id&&session===current&&!shell.classList.contains('hidden')){switchTab('vault');showToast('No matching Vault reference yet. Browse the study library.');}return;}
 const ok=await globalThis.veOpenAnalyticsVault?.(ref.row.title,method.subject,ref.row.type==='THEORY'?'theory':'solving','train');
 if(ok&&ref.level!=='entry')showToast('Related Vault reference — not an exact match.');
}


function selectGroup(parent,items,selected,handler,extraClass=''){const grid=add(parent,'div','vet-segment'+(extraClass?' '+extraClass:''));for(const [k,label] of Object.entries(items)){const b=button(grid,label,()=>handler(k));b.setAttribute('aria-pressed',String(k===selected));}}
function back(){pendingTopic=null;targetNotice='';pause();ticket++;loading=false;session=null;focusPriority=null;focusEntry=null;screen='menu';if(panel==='missed')fetchPriorities();else render();}
async function fetchPriorities(){
 const id=owner,run=++ticket;loading=true;error='';priorities=[];render();
 try{
 if(source==='train'){const grouped=new Map();for(const [id,record] of Object.entries(read().missedSkills)){const m=allMethods.find(x=>x.id===id);if(!m)continue;const kind=m.kind||'solving',k=JSON.stringify([m.subject,m.topic,kind]);const r=grouped.get(k)||{subject:m.subject,topic:m.topic,kind,wrong:0,methodIds:[],skillItems:[]};for(const [skill,wrong] of Object.entries(record)){r.wrong+=wrong;r.skillItems.push({id,skill,wrong});}r.methodIds.push(m.id);grouped.set(k,r);}priorities=[...grouped.values()].sort((a,b)=>b.wrong-a.wrong);return;}
 const auth=(await supabaseClient.auth.getSession())?.data?.session;if(!auth?.access_token||auth.user?.id!==id)throw Error();
 const r=await fetch('/api/experimental?operation=analytics&mode='+source,{headers:{Authorization:'Bearer '+auth.access_token},cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();const d=await r.json();
 if(d.mode!==source)throw Error();if(run!==ticket||uid()!==id)return;
 priorities=(Array.isArray(d.priorities)?d.priorities:[]).filter(x=>x&&subjects[x.subject]&&typeof x.topic==='string'&&['theory','solving'].includes(x.kind)&&safeCount(x.wrong)>0).map(x=>({...x,source}));
 if(pendingTopic){const target=pendingTopic;pendingTopic=null;if(target.subject===subject&&target.source===source){focusPriority=priorities.find(r=>r.subject===target.subject&&r.topic===target.topic&&(!target.kind||r.kind===target.kind))||null;targetNotice=focusPriority?'':'This topic is not an active review priority. Choose another topic to improve.';}}
 }catch{if(run===ticket)error='Review priorities could not load. Try again.';}
 finally{if(run===ticket){loading=false;render();}}
}
function open(k){vaultOrigin=null;pause();targetNotice='';mode=k;focusPriority=null;focusEntry=null;topic='all';length=5;const cards=state();retentionQueue=bank.methods.some(m=>m.subject===subject&&status(m,cards)==='due')?'due':'new';screen='setup';session=null;error='';render();if(k==='adaptive')fetchPriorities();}
const matches=(m,r)=>bank.match(m,r)&&(!r.methodIds||r.methodIds.includes(m.id));
function togglePanel(k){ticket++;loading=false;error='';panel=panel===k?null:k;if(panel==='missed'){fetchPriorities();}else render();}
function openScheduled(sub,t,queue){subject=sub;open('retention');retentionQueue=queue;topic=t;render();}
function openPriority(r){vaultOrigin=null;subject=r.subject;mode='adaptive';focusPriority=r;topic='all';length=5;session=null;screen='setup';render();}
function pool(ignoreTopic=false){let a=(mode==='adaptive'?[...bank.methods,...bank.concepts]:bank.methods).filter(m=>m.subject===subject);
 if(mode==='adaptive'){
 const selected=focusPriority?[focusPriority]:priorities;
 a=a.filter(m=>selected.some(r=>matches(m,r)));
 if(source==='train')a=a.flatMap(m=>selected.flatMap(r=>matches(m,r)?(r.skillItems||[]).filter(x=>x.id===m.id).map(x=>({...m,drillKind:x.skill,priorityWrong:x.wrong})):[]));
 }
 if(mode==='retention'){const cards=state();a=a.filter(m=>status(m,cards)===retentionQueue);}
 if(focusEntry){const ids=new Set(bank.methodsForEntry(focusEntry).map(x=>x.id));a=a.filter(m=>ids.has(m.id));}
 return ignoreTopic||topic==='all'?a:a.filter(m=>m.topic===topic);}
const drillIdentity=(id,skill)=>id+':'+skill;
const defaultKind=()=>mode==='recall'||mode==='retention'?'recall':mode==='setup'?'setup':'calc';
const methodSkill=m=>m.kind==='theory'?'concept':m.drillKind||defaultKind();
const isRecall=q=>q?.drillKind==='recall';
function start(retryIds=null){
 if(!['setup','done'].includes(screen)||uid()!==owner)return;
 let available=pool();if(retryIds)available=available.filter(m=>retryIds.includes(drillIdentity(m.id,methodSkill(m))));if(!available.length)return;
 const count=Math.min(mode==='speed'?5:length,available.length);
 const previous=session?.questions||[],variant=Math.floor(Math.random()*9);
 available=bank.shuffle(available);
 if(mode==='adaptive'){const rank=m=>m.priorityWrong??Math.max(0,...priorities.filter(r=>matches(m,r)).map(x=>x.wrong));available.sort((a,b)=>rank(b)-rank(a));}
 const questions=available.slice(0,count).map((m,i)=>{let v=(variant+i)%9;const skill=methodSkill(m),old=previous.find(q=>q.id===m.id&&q.drillKind===skill);if(old?.variant===v)v=(v+1)%9;let q=bank.make(m,skill,v);
 // Prefer a genuinely different prompt when a method has an alternate scenario.
 if(old&&q.prompt===old.prompt&&skill!=='recall'){for(let step=1;step<9;step++){const next=(v+step)%9;const candidate=bank.make(m,skill,next);if(candidate.prompt!==old.prompt){q=candidate;v=next;break;}}}
 return {...q,kind:m.kind||'solving',variant:v};});
 session={questions,index:0,correct:0,answer:null,revealed:!isRecall(questions[0]),clock:null,elapsed:0,responses:[],saved:true};screen='session';resume();render();
}
function record(q,correct){if(q.kind==='theory')return true;const s=read(),cards=s.cards||{};cards[q.id]=bank.schedule(cards[q.id],correct);s.cards=cards;return write(s);}
function recordMiss(q,correct){const s=read(),record=s.missedSkills[q.id]||{},skill=q.drillKind;if(!skills.includes(skill))return false;
 if(correct){if(!record[skill])return true;delete record[skill];}else record[skill]=Math.min(Number.MAX_SAFE_INTEGER,safeCount(record[skill])+1);
 if(Object.keys(record).length)s.missedSkills[q.id]=record;else delete s.missedSkills[q.id];return write(s);}
function answer(choice,expected,index){if(screen!=='session'||!session||session!==expected||session.index!==index||session.answer!==null||!session.revealed||uid()!==owner)return;const q=session.questions[session.index];if(!q.choices.includes(choice))return;const correct=choice===q.answer;
 pause();session.answer=choice;session.correct+=Number(correct);session.responses.push({q,correct,seconds:session.elapsed/1000});
 if(isRecall(q))session.saved=record(q,correct)&&session.saved;session.saved=recordMiss(q,correct)&&session.saved;render();}
function advance(expected,index){if(screen!=='session'||!session||session!==expected||session.index!==index||session.answer===null||uid()!==owner)return;if(session.index+1>=session.questions.length){screen='done';const s=read();s.completed=(s.completed||0)+1;const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila'}).format(Date.now());s.today=s.day===day?(s.today||0)+1:1;s.day=day;s.modules=s.modules||{};s.modules[mode]=(s.modules[mode]||0)+1;session.saved=write(s)&&session.saved;}else{session.index++;session.answer=null;session.revealed=!isRecall(session.questions[session.index]);session.elapsed=0;resume();}render();}
function returnToVault(){if(!vaultOrigin||vaultOrigin.uid!==uid())return;pause();if(!globalThis.veReturnToVaultTrainOrigin?.(vaultOrigin))resume();}
function vaultReturnButton(parent,cls='vet-back'){if(vaultOrigin?.uid===uid()){const b=button(parent,'← Back to Vault topic',returnToVault,cls);b.setAttribute('aria-label','Back to Vault topic: '+vaultOrigin.title);}}
function render(){
 clearInterval(timer);timer=null;root.replaceChildren();if(!owner)return;
 if(screen!=='done')vaultReturnButton(root);
 if(screen==='menu'){
 const top=add(root,'div','vet-overview');const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila'}).format(Date.now()),data=read();
 const cards=data.cards||{};
 for(const [value,label,k] of [[data.completed||0,'Sessions completed',null],[bank.methods.filter(m=>status(m,cards)==='new').length,'Not yet in review','new'],[bank.methods.filter(m=>status(m,cards)==='due').length,'Due for review','due']]){
 const stat=k?button(top,'',()=>togglePanel(k),'vet-stat vet-stat-action'):add(top,'div','vet-stat');add(stat,'strong','',String(value));add(stat,'small','',label);if(k){stat.setAttribute('aria-expanded',String(panel===k));add(stat,'span','vet-stat-indicator',panel===k?'⌃':'⌄');}}
 const missedBtn=button(root,'Topics to improve '+(panel==='missed'?'⌃':'⌄'),()=>togglePanel('missed'),'vet-missed-toggle');missedBtn.setAttribute('aria-expanded',String(panel==='missed'));
 if(panel){const section=add(root,'section','vet-breakdown');add(section,'h3','',panel==='due'?'Due for review':panel==='new'?'Not yet in review':'Topics to improve');
 if(panel==='due'||panel==='new'){
 const selected=bank.methods.filter(m=>status(m,cards)===panel);
 if(!selected.length)add(section,'p','vet-note',panel==='due'?'No scheduled formulas due now.':'All methods have entered your recall schedule.');
 for(const [sub,label] of Object.entries(subjects)){const ms=selected.filter(m=>m.subject===sub);if(!ms.length)continue;add(section,'h4','',label+' · '+ms.length);for(const t of bank.orderedTopics(sub,ms)){const count=ms.filter(m=>m.topic===t).length;button(section,t+' · '+count+' '+(count===1?'formula':'formulas')+' ›',()=>openScheduled(sub,t,panel),'vet-topic-link');}}
 }else{
 selectGroup(section,{quiz:'Quiz',mock:'Mock Exam',train:'Train'},source,k=>{source=k;fetchPriorities();});
 if(loading)add(section,'p','vet-note','Loading topics to improve…');
 else if(error){add(section,'p','vet-note',error);button(section,'Retry',fetchPriorities);}
 else if(!priorities.length)add(section,'p','vet-note',source==='train'?'No outstanding Train misses on this device.':'Complete an assessment to identify topics to improve.');
 else for(const [sub,label] of Object.entries(subjects)){const rows=priorities.filter(r=>r.subject===sub);if(!rows.length)continue;add(section,'h4','',label);
 for(const kind of ['theory','solving']){const group=rows.filter(r=>r.kind===kind);if(!group.length)continue;add(section,'h5','vet-kind-heading',kind==='theory'?'Theory':'Solving');
 for(const r of group){const supported=[...bank.methods,...bank.concepts].some(m=>matches(m,r));const row=add(section,'div','vet-missed-row');const detail=add(row,'div','');add(detail,'strong','',r.topic);if(r.skillItems?.length)add(detail,'small','vet-note',[...new Set(r.skillItems.map(x=>skillLabel(x.skill)))].join(' · '));const actions=add(row,'div','vet-missed-actions');if(supported)button(actions,'Practice ›',()=>openPriority(r));button(actions,'Review in Vault ›',async()=>{const id=owner;const ok=await globalThis.veOpenAnalyticsVault?.(r.topic,r.subject,r.kind,'train');if(!ok&&uid()===id&&!shell.classList.contains('hidden'))switchTab('vault');});}}}

 }}
 const paths={adaptive:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',recall:'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',setup:'M4 6l2 2 3-4M11 6h9M4 12l2 2 3-4M11 12h9M4 18l2 2 3-4M11 18h9',retention:'M20 7a9 9 0 1 0 1 9M20 3v5h-5',speed:'M9 2h6M12 2v3M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 10v5l3 2'};
 const grid=add(root,'div','vet-grid');for(const [k,[name,desc]] of Object.entries(modes)){const b=button(grid,'',()=>open(k),'vet-tile');b.dataset.module=k;const icon=add(b,'span','vet-icon');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[k]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.7');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');svg.append(path);icon.append(svg);const body=add(b,'span','vet-copy');add(body,'strong','',name);add(body,'small','',desc);if(data.modules?.[k])add(body,'small','',data.modules[k]+' sessions completed');add(b,'span','vet-arrow','›');}
 add(root,'p','vet-note',bank.methods.length+' calculation methods · '+bank.concepts.length+' concept checks · '+(data.day===today?data.today||0:0)+' sessions today.');if(globalThis.veProgressSync)veProgressSync.panel('train',root);else add(root,'p','vet-note','Progress is stored on this device for your account.');return;}
 button(root,'‹ All training',back,'vet-back');
 const card=add(root,'section','vet-card');add(card,'h3','',modes[mode][0]);add(card,'p','vet-note',modes[mode][1]);
 if(screen==='setup'){
 if(mode==='adaptive'){selectGroup(card,{quiz:'Regular Quiz',mock:'Mock Exam',train:'Train'},source,k=>{source=k;pendingTopic=null;targetNotice='';topic='all';focusPriority=null;fetchPriorities();});
 if(loading){add(card,'p','','Loading review priorities…');return;}if(error){add(card,'p','vet-note',error);button(card,'Retry',fetchPriorities);return;}
 const rows=priorities.filter(r=>r.subject===subject),covered=rows.filter(r=>[...bank.methods,...bank.concepts].some(m=>matches(m,r)));
 if(targetNotice)add(card,'p','vet-note',targetNotice);
 if(focusPriority){add(card,'p','vet-note','Reviewing: '+focusPriority.topic+' · '+(focusPriority.kind==='theory'?'Theory':'Solving'));button(card,'Show all topics to improve',()=>{focusPriority=null;render();});}
 if(rows.length){add(card,'p','vet-note',covered.length+' of '+rows.length+' priorities have matching drills. Other topics still need Vault review.');}
 }
 add(card,'h4','','Choose subject');selectGroup(card,subjects,subject,k=>{subject=k;topic='all';focusPriority=null;targetNotice='';pendingTopic=null;focusEntry=null;render();},'vet-subject-segment');
 if(mode==='retention'){const cards=state(),all=bank.methods.filter(m=>m.subject===subject);selectGroup(card,{due:'Due ('+all.filter(m=>status(m,cards)==='due').length+')',new:'Not yet scheduled ('+all.filter(m=>status(m,cards)==='new').length+')'},retentionQueue,k=>{retentionQueue=k;topic='all';render();});
 add(card,'p','vet-note','Start with Formula Recall. Correct reviews return in 1, 3, 7 and 14 days; missed cards wait 10 minutes.');
 }
 const all=pool(true);const topics=bank.orderedTopics(subject,all);if(topic!=='all'&&!topics.includes(topic))topic='all';
 if(topics.length){add(card,'h4','','Choose topic');choicesSelect(card,[['all','All available topics'],...topics.map(x=>[x,x])],topic,k=>{topic=k;render();});}
 if(focusEntry){const ref=globalThis.veKnowledgeIndex?.byId(focusEntry);if(ref)add(card,'p','vet-note','Formula: '+ref.title);button(card,'Show all formulas in subject',()=>{focusEntry=null;render();});}
 const p=topic==='all'?all:all.filter(m=>m.topic===topic);
 if(mode==='adaptive'&&!p.length)add(card,'p','vet-note',priorities.length?'No matching drills for this selection. Select another subject or review in Vault.':'No review priorities yet. Complete an assessment first.');
 if(mode==='retention'&&!p.length)add(card,'p','vet-note',retentionQueue==='due'?'No scheduled reviews due now. Introduce unscheduled methods or come back later.':'All formulas in this selection have been introduced.');
 if(mode!=='speed'&&p.length){add(card,'h4','','Session length');selectGroup(card,{'5':'Up to 5','10':'Up to 10','15':'Up to 15'},String(length),k=>{length=Number(k);render();});}
 if(p.length)add(card,'p','vet-note',p.length+' available · '+Math.min(mode==='speed'?5:length,p.length)+' in this session');
 const startBtn=button(card,mode==='retention'?'Start review':'Start drill',()=>start(),'vet-primary');startBtn.disabled=!p.length;return;
 }
 if(screen==='done'){add(card,'strong','vet-score',session.correct+' / '+session.questions.length);add(card,'p','','Accuracy: '+Math.round(session.correct/session.questions.length*100)+'%');
 const hits=session.responses.filter(r=>r.correct),missed=session.responses.filter(r=>!r.correct);
 if(mode==='speed'){add(card,'p','','Average active response time: '+(session.responses.reduce((a,r)=>a+r.seconds,0)/session.questions.length).toFixed(1)+' s');add(card,'p','',hits.length?'Correct-answer average: '+(hits.reduce((a,r)=>a+r.seconds,0)/hits.length).toFixed(1)+' s':'No correct answers yet. Focus on accuracy first.');}
 add(card,'p','vet-note',session.correct===session.questions.length?'Excellent work. Keep building consistency.':'Every mistake gives you a specific topic to work on.');
 if(missed.length){add(card,'h4','','Review next');for(const r of missed){const row=add(card,'div','vet-result-row');add(row,'span','',r.q.topic+' · '+skillLabel(r.q.drillKind));button(row,vaultLabel(r.q),()=>openVault(r.q));}if(mode!=='retention')button(card,'Retry missed methods',()=>start(missed.map(r=>drillIdentity(r.q.id,r.q.drillKind))));}
 add(card,'p','vet-note',session.saved?'Your training progress is saved locally; check sync status in Train.':'Device storage unavailable; this session may not be saved.');
 vaultReturnButton(card,'vet-primary');button(card,'Back to Train',back,vaultOrigin?'vet-btn':'vet-primary');button(card,'New drill',()=>open(mode));return;}
 const current=session,index=session.index,q=session.questions[index];add(card,'p','vet-note',q.topic+' · '+skillLabel(q.drillKind)+' · '+(index+1)+' of '+session.questions.length);
 const progress=add(card,'progress','vet-progress');progress.setAttribute('aria-label','Drill progress');progress.max=session.questions.length;progress.value=session.index+Number(session.answer!==null);
 if(mode==='speed'){add(card,'p','vet-timer',(elapsed()/1000).toFixed(1)+' s');if(session.answer===null)timer=setInterval(syncClock,200);}
 add(card,'h4','vet-question',q.prompt);
 if(!session.revealed){add(card,'p','vet-note','Recall the equation before viewing the options.');button(card,'Show choices',()=>{if(screen==='session'&&session===current&&session.index===index&&uid()===owner){session.revealed=true;render();}},'vet-primary');return;}
 const choices=add(card,'div','vet-choices');
 q.choices.forEach((c,i)=>{const b=button(choices,String.fromCharCode(65+i)+'. '+c,()=>answer(c,current,index));b.disabled=session.answer!==null;if(session.answer!==null){if(c===q.answer)b.classList.add('vet-correct');else if(c===session.answer)b.classList.add('vet-wrong');}});
 if(session.answer!==null){const feedback=add(card,'div','vet-feedback');feedback.setAttribute('role','status');add(feedback,'strong','',session.answer===q.answer?'Correct':'Keep practicing');add(feedback,'p','',q.explanation);if(isRecall(q)){const c=state()[q.id];if(c)add(feedback,'p','vet-note','Next review: '+new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'}).format(c.due));}button(card,session.index+1===session.questions.length?'Finish drill':'Next question',()=>advance(current,index),'vet-primary');}
}
function update(){let id=uid(),vis=!shell.classList.contains('hidden');if(!vis)pause();else resume();if(id!==owner){if(vis&&id)globalThis.veProgressSync?.run('train');pendingTopic=null;targetNotice='';vaultOrigin=null;owner=id;screen='menu';session=null;panel=null;focusPriority=null;focusEntry=null;source='quiz';subject='EE';topic='all';priorities=[];error='';clearInterval(timer);timer=null;ticket++;loading=false;root.replaceChildren();if(vis)render();}else if(vis&&!wasVisible){if(screen==='menu'&&panel==='missed')fetchPriorities();else render();}if(!vis){clearInterval(timer);timer=null;}if(vis&&!wasVisible)globalThis.veProgressSync?.run('train');wasVisible=vis;}
globalThis.veTrainApplyTarget=()=>{const task=globalThis.vePendingTrainTarget;if(!task)return;delete globalThis.vePendingTrainTarget;if(task.uid!==uid()||!modes[task.mode]||!subjects[task.subject])return;if(screen==='session'){showToast('Finish or leave your current drill before starting a new target.');return;}subject=task.subject;if(task.mode==='adaptive'){source=task.source==='mock'?'mock':'quiz';pendingTopic=typeof task.topic==='string'?{subject:task.subject,topic:task.topic,source,kind:['theory','solving'].includes(task.kind)?task.kind:null}:null;}else pendingTopic=null;open(task.mode);if(task.entry&&bank.methodsForEntry(task.entry).some(x=>x.subject===subject)){focusEntry=task.entry;vaultOrigin=task.origin?.uid===uid()&&task.origin.key===task.entry?task.origin:null;render();}};
globalThis.veProgressSync?.subscribe('train',()=>{if(owner===uid()&&visible()&&screen==='menu'){if(panel==='missed'&&source==='train')fetchPriorities();else render();}});
new MutationObserver(update).observe(shell,{attributes:true,attributeFilter:['class']});supabaseClient.auth.onAuthStateChange(()=>setTimeout(update,0));update();globalThis.veTrainApplyTarget();
})();
