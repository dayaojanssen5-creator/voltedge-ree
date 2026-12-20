(function(){
'use strict';
const root=document.getElementById('ve-train-root'),shell=document.getElementById('tab-train');if(!root||!shell)return;
const bank=globalThis.veTrainBank;
const modes={adaptive:['Adaptive Recovery','Practice new variants for review priorities from completed assessments.','◎'],recall:['Formula Recall','Retrieve the right equation without notes.','ƒ'],setup:['Problem Setup','Choose the first step before calculating.','☷'],retention:['Memory Retention','Revisit formulas on a spaced schedule.','↻'],speed:['Speed Training','Measure speed and accuracy in a five-question drill.','ϟ']};
const subjects={EE:'EE Professional',ESAS:'ESAS & PEC',MATH:'Mathematics'};
let owner=null,screen='menu',mode='recall',subject='EE',source='quiz',ticket=0,priorities=[],loading=false,error='',session=null,wasVisible=false;
const uid=()=>getActiveUser()?.id||null;
const element=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
const add=(parent,tag,cls,txt)=>{const e=element(tag,cls,txt);parent.append(e);return e;};
function button(parent,label,action,cls='vet-btn'){const b=add(parent,'button',cls,label);b.type='button';b.onclick=action;return b;}
const key=()=> 've-train-v1:'+owner;
function read(){try{return JSON.parse(localStorage.getItem(key())||'{}')||{};}catch{return {};}}
function write(data){try{localStorage.setItem(key(),JSON.stringify(data));return true;}catch{return false;}}
function state(){return read().cards||{};}
function due(m){return !state()[m.id]||state()[m.id].due<=Date.now();}
function selectGroup(parent,items,selected,handler){const grid=add(parent,'div','vet-segment');for(const [k,label] of Object.entries(items)){const b=button(grid,label,()=>handler(k));b.setAttribute('aria-pressed',String(k===selected));}}
function back(){ticket++;loading=false;session=null;screen='menu';render();}
async function fetchPriorities(){
 const id=owner,run=++ticket;loading=true;error='';priorities=[];render();
 try{const auth=(await supabaseClient.auth.getSession())?.data?.session;if(!auth?.access_token||auth.user?.id!==id)throw Error();
 const r=await fetch('/api/analytics?mode='+source,{headers:{Authorization:'Bearer '+auth.access_token},cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();const d=await r.json();
 if(d.mode!==source)throw Error();if(run!==ticket||uid()!==id)return;
 priorities=(d.priorities||[]).filter(x=>x&&subjects[x.subject]&&typeof x.topic==='string'&&x.wrong>0);
 }catch{if(run===ticket)error='Review priorities could not load. Try again.';}
 finally{if(run===ticket){loading=false;render();}}
}
function open(k){mode=k;screen='setup';session=null;error='';render();if(k==='adaptive')fetchPriorities();}
function pool(){let a=bank.methods.filter(m=>m.subject===subject);if(mode==='adaptive')a=a.filter(m=>priorities.some(r=>bank.match(m,r)));if(mode==='retention')a=a.filter(due);return a;}
function start(){
 const available=pool();if(!available.length)return;
 const kind=mode==='recall'||mode==='retention'?'recall':mode==='setup'?'setup':'calc';
 const count=mode==='retention'?Math.min(5,available.length):5;
 const variant=Math.floor(Math.random()*9);
 const questions=Array.from({length:count},(_,i)=>bank.make(available[i%available.length],kind,variant+i));
 session={questions,index:0,correct:0,answer:null,start:Date.now(),questionStart:Date.now(),seconds:0,saved:true};screen='session';render();
}
function record(q,correct){const s=read(),cards=s.cards||{},prior=cards[q.id],level=correct?Math.min(4,(prior?.level||0)+1):0;
 const days=[0,1,3,7,14][level];cards[q.id]={level,due:Date.now()+(correct?days*86400000:600000),last:Date.now()};s.cards=cards;return write(s);}
function answer(choice){if(!session||session.answer!==null||uid()!==owner)return;const q=session.questions[session.index],correct=choice===q.answer;
 session.answer=choice;session.correct+=Number(correct);session.seconds+=(Date.now()-session.questionStart)/1000;
 session.saved=record(q,correct)&&session.saved;render();}
function advance(){if(!session||session.answer===null)return;if(session.index+1>=session.questions.length){screen='done';const s=read();s.completed=(s.completed||0)+1;const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila'}).format(Date.now());s.today=s.day===day?(s.today||0)+1:1;s.day=day;session.saved=write(s)&&session.saved;}else{session.index++;session.answer=null;session.questionStart=Date.now();}render();}
function render(){
 root.replaceChildren();if(!owner)return;
 if(screen==='menu'){
 const top=add(root,'div','vet-overview');const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila'}).format(Date.now()),data=read();
 for(const [value,label] of [[data.completed||0,'Sessions completed'],[bank.methods.filter(due).length,'Formulas due'],[data.day===today?data.today||0:0,'Trained today']]){
 const stat=add(top,'div','vet-stat');add(stat,'strong','',String(value));add(stat,'small','',label);}
 const paths={adaptive:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',recall:'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',setup:'M4 6l2 2 3-4M11 6h9M4 12l2 2 3-4M11 12h9M4 18l2 2 3-4M11 18h9',retention:'M20 7a9 9 0 1 0 1 9M20 3v5h-5',speed:'M9 2h6M12 2v3M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 10v5l3 2'};
 const grid=add(root,'div','vet-grid');for(const [k,[name,desc]] of Object.entries(modes)){const b=button(grid,'',()=>open(k),'vet-tile');b.dataset.module=k;const icon=add(b,'span','vet-icon');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[k]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.7');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');svg.append(path);icon.append(svg);const body=add(b,'span','vet-copy');add(body,'strong','',name);add(body,'small','',desc);add(b,'span','vet-arrow','›');}
 add(root,'p','vet-note','Starter library: 12 calculation methods across EE, ESAS and Mathematics. Progress is stored on this device for your signed-in account.');return;}
 button(root,'‹ All training',back,'vet-back');
 const card=add(root,'section','vet-card');add(card,'h3','',modes[mode][0]);add(card,'p','vet-note',modes[mode][1]);
 if(screen==='setup'){
 if(mode==='adaptive'){selectGroup(card,{quiz:'Regular Quiz',mock:'Mock Exam'},source,k=>{source=k;fetchPriorities();});
 if(loading){add(card,'p','','Loading review priorities…');return;}if(error){add(card,'p','vet-note',error);button(card,'Retry',fetchPriorities);return;}
 const rows=priorities.filter(r=>r.subject===subject),covered=rows.filter(r=>bank.methods.some(m=>bank.match(m,r)));
 if(rows.length){add(card,'p','vet-note',covered.length+' of '+rows.length+' priorities supported by the starter library. Unsupported topics remain available in Vault.');}
 }
 add(card,'h4','','Choose subject');selectGroup(card,subjects,subject,k=>{subject=k;render();});
 const p=pool();
 if(mode==='retention')add(card,'p','vet-note',p.length+' formulas ready to review. Correct answers return in 1, 3, 7 and 14 days; missed cards retry after 10 minutes.');
 if(mode==='adaptive'&&!p.length)add(card,'p','vet-note',priorities.length?'No matching drills for this subject yet. Select another subject or study in Vault.':'No review priorities yet. Complete an assessment first.');
 if(p.length){const list=add(card,'div','vet-topics');for(const topic of new Set(p.map(x=>x.topic)))add(list,'span','',topic);}
 const startBtn=button(card,mode==='retention'?'Review due formulas':'Start 5-question drill',start,'vet-primary');startBtn.disabled=!p.length;return;
 }
 if(screen==='done'){add(card,'strong','vet-score',session.correct+' / '+session.questions.length);add(card,'p','','Accuracy: '+Math.round(session.correct/session.questions.length*100)+'%');
 if(mode==='speed')add(card,'p','','Average response time: '+(session.seconds/session.questions.length).toFixed(1)+' s');
 add(card,'p','vet-note',session.saved?'Your training progress is saved on this device.':'Device storage unavailable; this session may not be saved.');
 button(card,'Back to Train',back,'vet-primary');button(card,'New drill',()=>open(mode));return;}
 const q=session.questions[session.index];add(card,'p','vet-note',q.topic+' · '+(session.index+1)+' of '+session.questions.length);
 const progress=add(card,'progress','vet-progress');progress.max=session.questions.length;progress.value=session.index+Number(session.answer!==null);
 add(card,'h4','vet-question',q.prompt);
 const choices=add(card,'div','vet-choices');
 q.choices.forEach((c,i)=>{const b=button(choices,String.fromCharCode(65+i)+'. '+c,()=>answer(c));b.disabled=session.answer!==null;if(session.answer!==null){if(c===q.answer)b.classList.add('vet-correct');else if(c===session.answer)b.classList.add('vet-wrong');}});
 if(session.answer!==null){const feedback=add(card,'div','vet-feedback');feedback.setAttribute('role','status');add(feedback,'strong','',session.answer===q.answer?'Correct':'Keep practicing');add(feedback,'p','',q.explanation);button(card,session.index+1===session.questions.length?'Finish drill':'Next question',advance,'vet-primary');}
}
function update(){let id=uid(),vis=!shell.classList.contains('hidden');if(id!==owner){owner=id;screen='menu';session=null;ticket++;loading=false;root.replaceChildren();if(vis)render();}else if(vis&&!wasVisible)render();wasVisible=vis;}
globalThis.veTrainApplyTarget=()=>{const task=globalThis.vePendingTrainTarget;if(!task)return;delete globalThis.vePendingTrainTarget;if(task.uid!==uid()||!modes[task.mode]||!subjects[task.subject])return;if(screen==='session'){showToast('Finish or leave your current drill before starting a new target.');return;}subject=task.subject;open(task.mode);};
new MutationObserver(update).observe(shell,{attributes:true,attributeFilter:['class']});supabaseClient.auth.onAuthStateChange(()=>setTimeout(update,0));update();globalThis.veTrainApplyTarget();
})();
