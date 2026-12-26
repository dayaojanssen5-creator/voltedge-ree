(() => {
'use strict';
const root=document.getElementById('ve-analytics-panel');
const shell=document.getElementById('tab-analytics');
if(!root||!shell)return;
const names={quiz:'Regular Quiz',mock:'Mock Exam'},subjects={EE:'EE Professional',ESAS:'ESAS',MATH:'Mathematics'};
const kinds={solving:'Solving',theory:'Theory'};
let priorityRequest=0;
let mode='quiz',epoch=0,request=null,identity=null,result=null,message='Loading completed results…',failed=false;
const prefs={quiz:{kind:'solving',expanded:new Set(),subject:'all',history:false,historyCount:10,period:'all'},mock:{kind:'solving',expanded:new Set(),subject:'all',history:false,historyCount:10,period:'all'}};
const node=(tag,cls,value)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(value!=null)el.textContent=value;return el;};
function button(label,onClick,cls){const b=node('button',cls,label);b.type='button';b.addEventListener('click',onClick);return b;}
const number=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:0;
const accuracy=(correct,answered)=>answered>0?Math.min(100,correct/answered*100):null;
const pct=n=>typeof n==='number'&&Number.isFinite(n)?Math.round(n*100)/100+'%':'—';
const modes=Object.keys(kinds);
const stamp=(date,style)=>!date||!Number.isFinite(new Date(date).valueOf())?'':new Intl.DateTimeFormat('en-PH',{dateStyle:style,timeZone:'Asia/Manila'}).format(new Date(date));
function elapsed(seconds){
 if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<=0)return '';
 if(seconds<60)return Math.round(seconds)+' sec';
 const m=Math.floor(seconds/60);return m>=60?Math.floor(m/60)+' h '+(m%60)+' min':m+' min';
}
function rating(value){return value==null?'No attempts yet':value<50?'Needs Improvement':value<70?'Review More':value<90?'Keep It Up':'Maintain Excellence';}
function rollup(rows){
 let correct=0,answered=0,blank=0;
 for(const row of rows){correct+=number(row.correct);answered+=number(row.answered);blank+=number(row.blank);}
 return {correct,answered,blank};
}
function card(title,cls){
 const box=node('section','vea-box'+(cls?' '+cls:''));
 if(title)box.append(node('h3','vea-title',title));
 return box;
}
function dial(values,mainValue,extra){
 const dial=node('div','vea-dial'+(extra?' '+extra:''));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
 for(const [i,item] of values.entries()){
  const arc=(color,value)=>{
   const circle=document.createElementNS(svg.namespaceURI,'circle');
   for(const [k,v] of Object.entries({cx:50,cy:50,r:i?33:44,fill:'none',stroke:color,'stroke-width':i?6:7,pathLength:100,'stroke-dasharray':Math.max(0,Math.min(100,value))+' 100'}))circle.setAttribute(k,v);
   svg.append(circle);
  };
  arc('#294563',100);if(item[0]!=null)arc(item[1],item[0]);
 }
 dial.append(svg,node('strong','',mainValue));return dial;
}
const mint='#45dfba',blue='#79b5ff';
function segment(parent,heading,options,selected,onSelect){
 const g=node('div','vea-segment');g.setAttribute('role','group');g.setAttribute('aria-label',heading);
 for(const [key,label] of Object.entries(options)){
  const b=button(label,()=>onSelect(key));b.setAttribute('aria-pressed',String(key===selected));b.dataset.segment=key;g.append(b);
 }
 parent.append(g);return g;
}
function scoreCard(data){
 const box=card('', 'vea-rating');
 const latest=data.latest;
 const latestScore=latest?accuracy(number(latest.correct),number(latest.total)):null;
 const value=mode==='quiz'?(typeof data.estimatedPercent==='number'?data.estimatedPercent:null):latestScore;
 const top=node('div','vea-hero'),labels=node('div');
 const title=mode==='quiz'?'Regular Quiz Practice Estimate':'Mock Exam Score';
 labels.append(node('h3','vea-title',title),node('p','vea-rating-text',value==null&&latest&&mode==='quiz'?'Complete all three subjects':rating(value)));
 const note=mode==='quiz'?'Based on completed Regular Quizzes. Not an official REE rating.':latest?(latest.correct+' of '+latest.total+' correct'+(stamp(latest.date,'medium')?' · '+stamp(latest.date,'medium'):'')):names[mode]+' results appear after a completed attempt.';
 labels.append(node('p','vea-sub',note));
 if(mode==='mock'&&elapsed(latest?.durationSeconds))labels.append(node('p','vea-sub',elapsed(latest.durationSeconds)));
 top.append(dial([[value,mint]],pct(value),'vea-hero-dial'),labels);box.append(top);
 const stats=node('div','vea-stat-strip');
 for(const [label,val] of [['Latest',pct(latestScore)],['Average',pct(data.averagePercent)],['Highest',pct(data.highestPercent)],['Completed',number(data.finishedCount)]]){
  const cell=node('div');cell.append(node('small','vea-sub',label),node('strong','',val));stats.append(cell);
 }
 box.append(stats);return box;
}
function strengths(rows){
 const box=card('Overall Strengths');const pair=node('div','vea-strength-pair');
 for(const kind of modes){
  const r=rollup(rows.filter(x=>x.kind===kind)),value=accuracy(r.correct,r.answered),item=node('div');
  item.append(dial([[value,kind==='theory'?blue:mint]],pct(value)),node('h4','',kinds[kind]),node('small','vea-sub',r.answered?r.correct+' / '+r.answered+' correct':'No graded answers'));
  if(r.answered>0&&r.answered<3)item.append(node('small','vea-sub vea-block','Needs more evidence'));
  if(r.blank)item.append(node('small','vea-sub vea-block',r.blank+' blank'));
  pair.append(item);
 }
 box.append(pair);return box;
}
function subjectCard(rows){
 const box=card('Subject Performance'),grid=node('div','vea-subject-grid');
 for(const [key,label] of Object.entries(subjects)){
  const sub=rows.filter(r=>r.subject===key),all=rollup(sub),kindTotals=modes.map(kind=>rollup(sub.filter(x=>x.kind===kind))),values=kindTotals.map(r=>accuracy(r.correct,r.answered));
  const item=node('div');
  const ring=dial([[values[0],mint],[values[1],blue]],pct(accuracy(all.correct,all.answered)));ring.setAttribute('role','img');
  ring.setAttribute('aria-label',label+': Solving '+pct(values[0])+', Theory '+pct(values[1]));
  item.append(ring,node('h4','',label));
  if(all.answered>0&&all.answered<3)item.append(node('small','vea-sub vea-block','Needs more evidence'));
  else for(const [i,r] of kindTotals.entries())if(r.answered>0&&r.answered<3)item.append(node('small','vea-sub vea-block',kinds[modes[i]]+': Needs more evidence'));
  grid.append(item);
 }
 const legend=node('div','vea-legend');legend.append(node('span','solving','Solving · outer'),node('span','theory','Theory · inner'));
 box.append(grid,legend);return box;
}
function chart(data){
 const box=card('Score Trend'),recent=data.attempts.slice(0,4).reverse();if(!recent.length){box.append(node('p','vea-sub','No completed attempts yet.'));return box;}
 const list=node('ol','vea-bars');
 for(const item of recent){const value=accuracy(number(item.correct),number(item.total));const slot=node('li');slot.append(node('strong','',pct(value)));const bar=node('div');bar.style.setProperty('--ve-score',Math.max(0,value??0)+'%');bar.setAttribute('aria-hidden','true');slot.append(bar,node('small','vea-sub',stamp(item.date,'short')));list.append(slot);}
 box.append(list);
 if(elapsed(data.studySeconds))box.append(node('p','vea-sub','Recorded study time · '+elapsed(data.studySeconds)));
 return box;
}
function replaceKeepingFocus(old,obj,selector){
 old.replaceWith(obj);if(selector)obj.querySelector(selector)?.focus();
}
function topicStrengths(rows){
 const box=card('Topic Strengths','vea-topics-card');
 const select=node('select');select.setAttribute('aria-label','Filter topics by subject');
 for(const [key,name] of Object.entries({all:'All subjects',...subjects})){const o=node('option','',name);o.value=key;select.append(o);}
 select.value=prefs[mode].subject;
 select.addEventListener('change',()=>{prefs[mode].subject=select.value;replaceKeepingFocus(box,topicStrengths(rows),'select');});
 box.append(select,node('p','vea-sub','Highest accuracy first'));
 const counts=new Map();
 for(const r of rows){
  if((select.value!=='all'&&r.subject!==select.value)||typeof r.topic!=='string'||!r.topic)continue;
  const key=JSON.stringify([r.subject,r.topic]);if(!counts.has(key))counts.set(key,[]);counts.get(key).push(r);
 }
 const topics=[...counts.values()].map(rs=>({...rollup(rs),name:rs[0].topic,subject:rs[0].subject,rows:rs})).filter(r=>r.answered+r.blank>0).sort((a,b)=>(accuracy(b.correct,b.answered)??-1)-(accuracy(a.correct,a.answered)??-1)||a.name.localeCompare(b.name));
 for(const topic of topics){
  const open=node('details','vea-topic'),summary=node('summary'),value=accuracy(topic.correct,topic.answered);
  summary.append(node('span','',topic.name),node('strong','',pct(value)));open.append(summary);
  const meter=node('progress');meter.max=100;meter.value=value??0;meter.setAttribute('aria-label',topic.name+' accuracy');open.append(meter);
  const details=modes.map(kind=>{const r=rollup(topic.rows.filter(x=>x.kind===kind));return kinds[kind]+' '+(r.answered?r.correct+' / '+r.answered:'—')+(r.blank?' · '+r.blank+' blank':'');});
  open.append(node('p','vea-sub',(subjects[topic.subject]??'')+' · '+details.join(' · ')));box.append(open);
 }
 if(!topics.length)box.append(node('p','vea-sub','No results for these topics yet.'));
 return box;
}
function openVault(topic,subject,kind,buttonEl,status){
 if(typeof window.veOpenAnalyticsVault!=='function'){status.textContent='Vault is unavailable right now.';return;}
 const owner=identity,originMode=mode,ticket=String(++priorityRequest),active=()=>identity===owner&&mode===originMode&&isVisible()&&buttonEl.isConnected&&status.dataset.ticket===ticket;
 status.dataset.ticket=ticket;
 buttonEl.disabled=true;status.textContent='';
 Promise.resolve().then(()=>window.veOpenAnalyticsVault(topic,subject,kind)).then(found=>{
  if(found!==false||!active())return;
  status.textContent='No direct Vault entry yet for '+topic+'.';
  const bank=globalThis.veTrainBank;
  if(bank&&[...bank.methods,...bank.concepts].some(m=>bank.match(m,{topic,subject,kind,source:originMode}))){
   status.append(node('span','',' Related drills are available in Train. '));
   status.append(button('Open related drills',()=>{
    if(!active())return;
    globalThis.vePendingTrainTarget={uid:owner,subject,kind,topic,mode:'adaptive',source:originMode};
    switchTab('train');globalThis.veTrainApplyTarget?.();
   },'vea-action'));
  }else status.append(node('span','',' Review the completed questions in History.'));
 }).catch(()=>{if(active())status.textContent='Could not open Vault. Try again.';}).finally(()=>{buttonEl.disabled=false;});
}
function priorities(rows){
 const box=card('Review Priorities','vea-priority-card'),pref=prefs[mode],grid=node('div','vea-priority-grid'),status=node('p','vea-sub');
 status.setAttribute('role','status');status.classList.add('vea-vault-status');
 box.append(grid,status);
 const useRows=rows.filter(r=>r&&modes.includes(r.kind)&&typeof r.topic==='string'&&r.topic.trim()&&number(r.wrong)>0);
 if(!useRows.length){grid.append(node('p','vea-sub',result?.attempts.length?'No topics to review based on completed results.':'Complete an attempt to see topics to review.'));return box;}
 const filter=segment(box,'Review priority question type',kinds,pref.kind,key=>{
  pref.kind=key;grid.dataset.kind=key;
  for(const b of filter.children)b.setAttribute('aria-pressed',String(b.dataset.segment===key));
 });
 filter.classList.add('vea-mobile-filter');box.insertBefore(filter,grid);grid.dataset.kind=pref.kind;
 for(const kind of modes){
  const pane=node('section','vea-priority-'+kind),selected=useRows.filter(r=>r.kind===kind).sort((a,b)=>number(b.wrong)-number(a.wrong)||(accuracy(number(a.correct),number(a.answered))??100)-(accuracy(number(b.correct),number(b.answered))??100)||a.topic.localeCompare(b.topic));pane.append(node('h4','',kinds[kind]));
  const ul=node('ul'),showAll=pref.expanded.has(kind);
  for(const r of showAll?selected:selected.slice(0,5)){
   const li=node('li'),b=button(null,()=>openVault(r.topic,r.subject,r.kind,b,status),'vea-priority-button');
   const label=node('span','vea-priority-topic',r.topic);label.append(node('span','vea-priority-subject',subjects[r.subject]||r.subject));
   const count=number(r.wrong);b.append(label,node('small','vea-priority-wrong',count+' wrong ›'));li.append(b);ul.append(li);
  }
  if(!selected.length)pane.append(node('p','vea-sub','No topics to review.'));
  else pane.append(ul);
  if(selected.length>5){const b=button(showAll?'Show first five':'View all ('+selected.length+')',()=>{if(showAll)pref.expanded.delete(kind);else pref.expanded.add(kind);replaceKeepingFocus(box,priorities(rows),'[data-see="'+kind+'"]');},'vea-action');b.dataset.see=kind;b.setAttribute('aria-expanded',String(showAll));pane.append(b);}
  grid.append(pane);
 }
 return box;
}
function historyCard(data){
 const pref=prefs[mode],d=node('details','vea-box vea-history');d.open=pref.history;d.addEventListener('toggle',()=>{if(d.isConnected)pref.history=d.open;});
 d.append(node('summary','vea-title',names[mode]+' History'));
 if(!data.attempts.length){d.append(node('p','vea-sub','No completed attempts yet.'));return d;}
 const filter=node('select');filter.setAttribute('aria-label','Filter history by date');
 for(const [key,label] of [['all','All dates'],['7','Last 7 days'],['30','Last 30 days']]){const opt=node('option','',label);opt.value=key;filter.append(opt);}
 filter.value=pref.period;
 filter.addEventListener('change',()=>{pref.period=filter.value;pref.historyCount=10;replaceKeepingFocus(d,historyCard(data),'select');});
 d.append(filter);
 const rows=pref.period==='all'?data.attempts:data.attempts.filter(item=>new Date(item.date).getTime()>=Date.now()-Number(pref.period)*86400000);
 const list=node('ol','vea-history-list');
 for(const item of rows.slice(0,pref.historyCount)){
  const info=node('div');info.append(node('strong','',stamp(item.date,'medium')||'Completed attempt'));
  const detail=[subjects[item.subject],({THEORY:'Theory',SOLVING:'Solving',MIXED:'Mixed'})[item.type],elapsed(item.durationSeconds)].filter(Boolean).join(' · ');
  if(detail)info.append(node('small','vea-sub',detail));
  const score=node('div');score.append(node('strong','',pct(accuracy(number(item.correct),number(item.total)))),node('small','vea-sub',number(item.correct)+' / '+number(item.total)+' correct'));
  const view=button(mode==='mock'?'View exam result':'View quiz result',()=>showResult(item,detail),'vea-action vea-history-view');
  const li=node('li');li.append(info,score,view);list.append(li);
 }
 d.append(list);
 if(!rows.length)d.append(node('p','vea-sub','No completed attempts in this date range.'));
 if(pref.historyCount<rows.length)d.append(button('Show more results',()=>{pref.historyCount+=10;replaceKeepingFocus(d,historyCard(data),'summary');},'vea-action'));
 if(number(data.finishedCount)>data.attempts.length)d.append(node('p','vea-sub','Showing recent completed attempts.'));
 return d;
}
function showResult(item,detail){
 const dialog=node('dialog','vea-result-dialog'),head=node('div','vea-result-head');
 const title=node('h3','vea-title',names[mode]+' result');title.id='vea-result-title';dialog.setAttribute('aria-labelledby',title.id);
 head.append(title,button('Close',()=>dialog.close()));
 dialog.append(head,node('p','vea-sub',stamp(item.date,'medium')||'Completed attempt'),node('p','vea-result-score',pct(accuracy(number(item.correct),number(item.total)))),node('p','vea-sub',number(item.correct)+' / '+number(item.total)+' correct'));
 if(detail)dialog.append(node('p','vea-sub',detail));
 if(mode==='quiz'&&typeof item.id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)){
  const host=node('div','vea-finished-questions');
  dialog.append(button('View finished questions',()=>openQuizReview(dialog,item,host,1),'vea-action'),host);
 }
 if(mode==='mock'&&typeof item.id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)&&typeof window.veOpenAnalyticsMockReview==='function'){
  dialog.append(button('View finished question status',()=>{
   dialog.close();Promise.resolve(window.veOpenAnalyticsMockReview(item.id)).then(ok=>{if(!ok&&isVisible()&&typeof showToast==='function')showToast('Could not open that Mock Exam review. Please try again.');}).catch(()=>{});
  },'vea-action'));
 }
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});root.append(dialog);dialog.showModal();
}
function encouragement(data){
 const box=card('Progress check','vea-encouragement'),a=data.attempts[0],b=a&&data.attempts.slice(1).find(x=>mode==='mock'||(x.subject===a.subject&&x.type===a.type));
 const current=a?accuracy(number(a.correct),number(a.total)):null;
 const previous=b?accuracy(number(b.correct),number(b.total)):null;
 const comparable=a&&b&&(mode==='mock'||(a.subject===b.subject&&a.type===b.type));
 const delta=comparable&&current!==null&&previous!==null?Math.round((current-previous)*10)/10:null;
 const message=delta>0?'Your latest comparable result is up '+delta+' percentage points. Keep building on it.':current===100?'Excellent work — you answered every question correctly in your latest completed set.':a?'Every completed attempt helps you identify what to study next.':'Start with one completed attempt. Progress comes through consistent practice.';
 box.append(node('p','vea-sub',message));
 const completed=number(data.finishedCount)||data.attempts.length;
 if(completed){const milestones=node('div','vea-milestones');milestones.append(node('span','','✓ '+completed+' completed '+(completed===1?'attempt':'attempts')));
  if(current===100)milestones.append(node('span','','✓ Perfect latest set'));
  else if(current!==null&&current>=90)milestones.append(node('span','','✓ 90%+ on the latest set'));
  if(mode==='quiz'&&new Set(data.attempts.filter(x=>Object.hasOwn(subjects,x.subject)).map(x=>x.subject)).size===3)milestones.append(node('span','','✓ All three subjects practiced'));
  box.append(milestones);
 }return box;
}
async function openQuizReview(dialog,item,host,page){
 const ticket=String(Date.now())+Math.random();host.dataset.ticket=ticket;
 const active=()=>dialog.isConnected&&dialog.open&&isVisible()&&mode==='quiz'&&host.dataset.ticket===ticket;
 host.replaceChildren(node('p','vea-sub','Loading finished questions…'));
 try{
  const auth=getAuth(),session=(await auth.getSession())?.data?.session;
  if(!session?.access_token||session.user.id!==identity||!active())return;
  const res=await fetch('/api/experimental?operation=quiz',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action:'page',attempt:item.id,page}),signal:AbortSignal.timeout(18000)});
  if(!res.ok)throw Error('review unavailable');
  const deck=await res.json();
  if(!active()||(await auth.getSession())?.data?.session?.user?.id!==session.user.id||!active())return;
  if(deck.completed!==true||deck.attempt!==item.id||deck.page!==page||!Array.isArray(deck.items)||deck.items.length!==5||deck.items.some(q=>!Array.isArray(q.choices)||q.choices.length!==4||!q.choices.every(c=>typeof c==='string')||typeof q.prompt!=='string'||!Number.isInteger(q.correctIndex)||q.correctIndex<0||q.correctIndex>3||!Number.isInteger(q.selected)||q.selected<0||q.selected>3))throw Error('invalid completed page');
  host.replaceChildren(node('h4','','Finished questions · Page '+page+' of 10'));
  for(const q of deck.items){
   const section=node('section','vea-readonly-question');section.append(node('h4','',q.position+'. '+q.prompt));
   q.choices.forEach((c,i)=>section.append(node('p',i===q.correctIndex?'vea-correct':i===q.selected?'vea-incorrect':'vea-sub',String.fromCharCode(65+i)+'. '+c+(i===q.correctIndex?' · Correct answer':'')+(i===q.selected?' · Your answer':''))));
   if(typeof q.explanation?.solution==='string')section.append(node('p','vea-sub',q.explanation.solution));
   host.append(section);
  }
  const nav=node('div','vea-review-nav'),prev=button('Previous',()=>openQuizReview(dialog,item,host,page-1)),next=button('Next',()=>openQuizReview(dialog,item,host,page+1));prev.disabled=page===1;next.disabled=page===10;nav.append(prev,next);host.append(nav);
  if(typeof typesetMath==='function')typesetMath(host);
 }catch{if(active())host.replaceChildren(node('p','vea-sub','Finished questions could not be loaded.'),button('Try again',()=>openQuizReview(dialog,item,host,page)));}
}
function normalized(data){
 const validRows=rows=>Array.isArray(rows)?rows.filter(r=>r&&typeof r==='object'):[];
 const attempts=validRows(data.attempts);
 return {...data,attempts,latest:data.latest&&typeof data.latest==='object'?data.latest:attempts[0]??null,groups:validRows(data.groups),priorities:validRows(data.priorities)};
}
function render(){
 const tabFocus=root===document.activeElement?.parentElement?.parentElement&&document.activeElement?.dataset.segment===mode;
 root.replaceChildren();
 segment(root,'Analytics view',names,mode,key=>{if(key===mode)return;mode=key;prefs[key].history=false;refresh();root.querySelector('[data-segment="'+key+'"]')?.focus();});
 if(!result){
  const msg=node('p','vea-sub vea-load',message);msg.setAttribute('role','status');root.append(msg);
  if(failed)root.append(button('Try again',()=>refresh(),'vea-action'));
  return;
 }
 const rows=mode==='mock'&&Array.isArray(result.latestGroups)?result.latestGroups:result.groups;
 const top=node('div','vea-summary-layout'),lower=node('div','vea-grid');
 const score=scoreCard(result),priority=priorities(result.priorities),strength=strengths(rows);strength.classList.add('vea-summary-strength');
 top.append(score,priority,strength);lower.append(subjectCard(rows),chart(result));
 root.append(top,encouragement(result),lower,historyCard(result));
}
const getAuth=()=>typeof supabaseClient!=='undefined'?supabaseClient?.auth:null;
async function refresh(){
 const key=mode,ticket=++epoch;
 request?.abort();request=new AbortController();const signal=request.signal;
 result=null;failed=false;message='Loading completed results…';render();
 const auth=getAuth();
 try{
  if(!auth)throw Error('auth unavailable');
  const {data:sessionData}=await auth.getSession(),session=sessionData?.session;
  if(ticket!==epoch)return;
  if(!session?.access_token||!session?.user?.id){message='Sign in to see your results.';render();return;}
  const uid=session.user.id;if(identity&&uid!==identity)resetPrefs();identity=uid;
  const res=await fetch('/api/experimental?operation=analytics&mode='+key,{method:'GET',headers:{Authorization:'Bearer '+session.access_token},cache:'no-store',credentials:'same-origin',signal});
  if(!res.ok)throw Error('not available');
  const data=await res.json();
  const latestSession=(await auth.getSession())?.data?.session;
  if(ticket!==epoch||identity!==uid||mode!==key||latestSession?.user?.id!==uid)return;
  if(!data||data.mode!==key)throw Error('unexpected results');
  result=normalized(data);render();
 }catch(e){if(ticket!==epoch||signal.aborted)return;message='Results are unavailable right now.';failed=true;render();}
}
function resetPrefs(){for(const p of Object.values(prefs)){p.kind='solving';p.expanded.clear();p.subject='all';p.history=false;p.historyCount=10;p.period='all';}}
const isVisible=()=>!shell.classList.contains('hidden');
let wasVisible=false;
function checkVisible(){const visible=isVisible();if(visible&&!wasVisible)refresh();if(!visible&&wasVisible){epoch++;request?.abort();result=null;for(const p of Object.values(prefs))p.history=false;render();}wasVisible=visible;}
new MutationObserver(checkVisible).observe(shell,{attributes:true,attributeFilter:['class']});
getAuth()?.onAuthStateChange?.((event,session)=>{
 const next=session?.user?.id??null;
 if(identity!==next||event==='SIGNED_OUT'){
  epoch++;request?.abort();identity=next;result=null;mode='quiz';resetPrefs();message='Sign in to see your results.';failed=false;render();
  if(next&&isVisible())setTimeout(()=>refresh(),0);
 }
});
render();checkVisible();shell.classList.add('vea-enhanced');
})();
