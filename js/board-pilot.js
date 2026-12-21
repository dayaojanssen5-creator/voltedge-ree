(function(){
let run=null,seq=0,statusSeq=0,timer=null;
function stopTimer(){if(timer!==null)clearInterval(timer);timer=null;}
const $=id=>document.getElementById(id);
function allowed(){return ['owner','beta','regular'].includes(veAccountRole)&&!!currentAuthUser?.id;}
function add(parent,tag,txt,cls){const x=document.createElement(tag);x.textContent=txt;x.className=cls||'';parent.append(x);return x;}
function key(){return 've-board-pilot:'+run.uid+':'+run.id;}
function save(){try{localStorage.setItem(key(),JSON.stringify(run.answers));}catch{}}
function pendingKey(r){return 've-board-pending:'+r.uid+':'+r.id;}
function cachePending(r){try{localStorage.setItem(pendingKey(r),JSON.stringify(r.pending));}catch{}}
function validRun(r){return run===r&&allowed()&&currentAuthUser.id===r.uid;}
function saveStatus(r,msg){if(validRun(r)&&$('ve-board-save-status'))$('ve-board-save-status').textContent=msg;}
async function flush(r){if(!validRun(r)||r.saving||r.finishing||!Object.keys(r.pending).length||Date.now()>=r.localDeadline)return;
r.saving=true;const patch={...r.pending};saveStatus(r,'Saving answers…');
try{const {data,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'save',p_attempt:r.id,p_answers:patch});if(!validRun(r))return;if(error||!data)throw Error();if(data.status!=='active'){r.finishing=true;await finishExpired(r);return;}
for(const [id,v] of Object.entries(patch))if(r.pending[id]===v)delete r.pending[id];cachePending(r);saveStatus(r,Object.keys(r.pending).length?'Saving remaining answers…':'Answers saved on server');}catch{saveStatus(r,'Not yet saved on server · reconnect before time expires');}finally{r.saving=false;if(validRun(r)&&!r.finishing&&Object.keys(r.pending).some(k=>r.pending[k]!==patch[k]))flush(r);}
}
async function finishExpired(r){if(!validRun(r))return;r.finishing=true;stopTimer();const body=$('ve-board-body');body.textContent=r.timed?'Time expired. Loading your server-graded review…':'Original 24-hour time limit expired.';try{if(!r.timed){run=null;window.veRefreshBoardStatus?.();return;}const {data,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'review',p_attempt:r.id});if(!validRun(r))return;if(error||!data)throw Error();try{localStorage.removeItem(key());localStorage.removeItem(pendingKey(r));}catch{}run=null;review(data);}catch{if(validRun(r)){body.textContent='Time expired. Reconnect to load your final score. Only answers received before the deadline count.';const b=add(body,'button','Load final review','text-xs text-sky-300');b.type='button';b.onclick=()=>finishExpired(r);}}}
function tick(r){if(!validRun(r)){stopTimer();return;}const left=Math.max(0,Math.ceil((r.localDeadline-Date.now())/1000));const el=$('ve-board-timer');if(el)el.textContent=[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(n=>String(n).padStart(2,'0')).join(':');if(!left&&!r.finishing)finishExpired(r);}

window.veResetBoardPilot=function(){clearAnalyticsMockReview();seq++;statusSeq++;stopTimer();run=null;clearReserve();if($('ve-board-status'))$('ve-board-status').textContent='Checking availability…';if($('ve-board-reset'))$('ve-board-reset').textContent='';if($('ve-board-start')){$('ve-board-start').disabled=true;$('ve-board-start').textContent='Checking…';}if($('ve-mock-access'))$('ve-mock-access').hidden=false;const p=$('ve-board-pilot');if(p){p.hidden=true;p.open=false;}$('ve-board-body')?.replaceChildren();};
const owner=()=>veAccountRole==='owner'&&!!currentAuthUser?.id;
let reserveSeq=0,reserveRows=[],reservePage=0;
let retiredSeq=0,retiredRows=[],retiredPage=0,retiredAnswers=new Map(),retiredLoaded=false,retiredLoading=false;
function clearRetired(){retiredSeq++;retiredRows=[];retiredAnswers.clear();retiredPage=0;retiredLoaded=false;retiredLoading=false;const p=$('ve-owner-retired');if(p)p.open=false;$('ve-retired-list')?.replaceChildren();if($('ve-retired-status'))$('ve-retired-status').textContent='Load the archive to practice.';if($('ve-retired-page'))$('ve-retired-page').textContent='';if($('ve-retired-load'))$('ve-retired-load').disabled=false;}
function renderRetired(){if(!owner())return;const list=$('ve-retired-list'),term=$('ve-retired-search').value.trim().toLowerCase(),subject=$('ve-retired-subject').value;const rows=retiredRows.filter(q=>(!subject||q.subject===subject)&&(!term||[q.question,q.topic,q.question_type].join(' ').toLowerCase().includes(term)));const pages=Math.max(1,Math.ceil(rows.length/8));retiredPage=Math.min(Math.max(retiredPage,0),pages-1);list.replaceChildren();for(const q of rows.slice(retiredPage*8,(retiredPage+1)*8)){const card=add(list,'section','','bg-[#0A192F] rounded-lg border border-[#1E3A5F] p-3 space-y-2');add(card,'p',q.subject+' · '+q.topic+' · '+q.question_type,'text-xs text-sky-300');add(card,'h4',q.question,'text-sm font-semibold text-white');const chosen=retiredAnswers.get(q.id);for(const [j,o] of q.options.entries()){const b=add(card,'button',String.fromCharCode(65+j)+'. '+o,'block text-left w-full rounded-lg p-2 text-xs border '+(chosen!==undefined&&j===q.correct?'border-emerald-400 text-emerald-300':chosen===j?'border-rose-400 text-rose-300':'border-[#1E3A5F] text-slate-200'));b.type='button';b.disabled=chosen!==undefined;b.onclick=()=>{if(!owner())return;retiredAnswers.set(q.id,j);renderRetired();};}if(chosen!==undefined){add(card,'p',chosen===q.correct?'Correct':'Correct answer: '+q.options[q.correct],chosen===q.correct?'text-xs text-emerald-300':'text-xs text-amber-300');add(card,'p',q.solution,'text-xs text-slate-300 whitespace-pre-wrap');const retry=add(card,'button','Try again','text-xs text-sky-300');retry.type='button';retry.onclick=()=>{retiredAnswers.delete(q.id);renderRetired();};}}$('ve-retired-page').textContent=rows.length+' matching · Page '+(retiredPage+1)+' / '+pages;$('ve-retired-prev').disabled=retiredPage===0;$('ve-retired-next').disabled=retiredPage+1>=pages;}
async function loadRetired(){if(!owner()||retiredLoading)return;const token=++retiredSeq,uid=currentAuthUser.id;retiredLoading=true;$('ve-retired-load').disabled=true;$('ve-retired-status').textContent='Loading private archive…';try{const {data,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'retired'});if(token!==retiredSeq||!owner()||currentAuthUser.id!==uid)return;if(error||!Array.isArray(data?.questions))throw Error();retiredRows=data.questions;retiredLoaded=true;retiredPage=0;retiredAnswers.clear();$('ve-retired-status').textContent=data.total+' archived questions · No exam scores or attempt limits affected';renderRetired();}catch{if(token===retiredSeq&&owner())$('ve-retired-status').textContent='Unable to load private archive.';}finally{if(token===retiredSeq&&owner()){retiredLoading=false;$('ve-retired-load').disabled=false;}}}

function clearReserve(){clearRetired();reserveSeq++;reserveRows=[];reservePage=0;const panel=$('ve-owner-bank');if(panel){panel.hidden=true;panel.dataset.ownerAccess='false';panel.open=false;}$('ve-reserve-list')?.replaceChildren();if($('ve-reserve-status'))$('ve-reserve-status').textContent='Load your reserve bank.';}
function renderReserve(){if(!owner())return;const list=$('ve-reserve-list'),term=$('ve-reserve-search').value.trim().toLowerCase(),subject=$('ve-reserve-subject').value;const rows=reserveRows.filter(q=>(!subject||q.subject===subject)&&(!term||q.question.toLowerCase().includes(term)));const pages=Math.max(1,Math.ceil(rows.length/25));reservePage=Math.min(Math.max(reservePage,0),pages-1);list.replaceChildren();for(const q of rows.slice(reservePage*25,(reservePage+1)*25))add(list,'p',q.subject+' · '+q.question,'text-xs text-slate-300 border-t border-[#1E3A5F] py-2');$('ve-reserve-page').textContent=rows.length+' matching · Page '+(reservePage+1)+' / '+pages;$('ve-reserve-prev').disabled=reservePage===0;$('ve-reserve-next').disabled=reservePage+1>=pages;}
async function loadReserve(){if(!owner())return;const token=++reserveSeq,uid=currentAuthUser.id;reserveRows=[];$('ve-reserve-list').replaceChildren();$('ve-reserve-status').textContent='Loading protected question bank…';try{const {data,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'reserve'});if(token!==reserveSeq||!owner()||currentAuthUser.id!==uid)return;if(error||!data)throw Error();reserveRows=data.questions||[];reservePage=0;$('ve-reserve-status').textContent=data.bank_total+' total · '+data.picked+' selected in your latest exam · '+data.reserve_count+' in reserve';renderReserve();}catch{if(token===reserveSeq&&owner())$('ve-reserve-status').textContent='Unable to load reserve bank.';}}
window.veShowBoardPilot=function(){if(allowed()){$('ve-board-pilot').hidden=false;$('ve-mock-access').hidden=true;if(!$('tab-mock').classList.contains('hidden'))window.veRefreshBoardStatus?.();}const panel=$('ve-owner-bank');if(panel){if(!owner()){clearReserve();return;}panel.dataset.ownerAccess='true';panel.hidden=false;if(location.hash==='#ve-owner-retired'){panel.open=true;$('ve-owner-retired').open=true;if(!retiredLoaded&&!retiredLoading)loadRetired();}else if(location.hash==='#ve-owner-bank'){panel.open=true;loadReserve();}}};
function nextDate(data){return new Date(data.next_available_at).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})+' (Philippine time)';}
function setBoardStatus(data){const b=$('ve-board-start'),s=$('ve-board-status'),r=$('ve-board-reset');if(!b||!s||!r)return;const mode=data.status||'active';s.textContent=({available:'Available now',active:'Exam in progress',completed:'Exam completed',weekly_locked:'Next exam locked'})[mode]||'Available now';r.textContent=data.next_available_at?'Next reset: '+nextDate(data):'Resets 7 days after starting.';b.textContent=({available:'Start Exam',active:'Resume Exam',completed:'Review Exam',weekly_locked:'Not yet available'})[mode]||'Resume Exam';b.disabled=mode==='weekly_locked';}
window.veRefreshBoardStatus=async function(){if(!allowed())return;const token=++statusSeq,uid=currentAuthUser.id,b=$('ve-board-start');if(!b)return;b.disabled=true;try{const {data,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'status'});if(token!==statusSeq||!allowed()||currentAuthUser.id!==uid)return;if(error||!data)throw Error();setBoardStatus(data);}catch{if(token===statusSeq&&allowed()){$('ve-board-status').textContent='Availability unavailable';b.textContent='Start / Resume / Review';b.disabled=false;}}};
const subjectLabel={EE:'EE Professional',ESAS:'ESAS & PEC',MATH:'Mathematics'};
// Analytics history uses the existing verified, per-account read-only Mock review.
let historyReviewToken=0;
function clearAnalyticsMockReview(){
  historyReviewToken++;
  const dlg=$('ve-analytics-mock-review');
  if(dlg?.open)dlg.close();
  dlg?.replaceChildren();
}
window.veOpenAnalyticsMockReview=async function(attemptId){
  const analytics=$('tab-analytics');
  if(!allowed()||!analytics||analytics.classList.contains('hidden')||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(attemptId||'')||
    !supabaseClient?.rpc)return false;
  const uid=currentAuthUser.id, token=++historyReviewToken;
  const valid=()=>token===historyReviewToken&&allowed()&&currentAuthUser.id===uid&&!analytics.classList.contains('hidden');
  try{
    const {data,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'review',p_attempt:attemptId});
    if(!valid()||error||data?.status!=='completed'||String(data.id)!==attemptId)return false;
    const total=Number(data.total),score=Number(data.score);
    if(!Number.isInteger(total)||total<=0||!Number.isInteger(score)||score<0||score>total)return false;
    let dlg=$('ve-analytics-mock-review');
    if(!dlg){
      dlg=add(analytics,'dialog','','ve-analytics-card max-w-xl w-full max-h-[85vh] overflow-auto mx-auto my-auto');
      dlg.id='ve-analytics-mock-review';
      dlg.setAttribute('aria-labelledby','ve-analytics-mock-review-title');
      dlg.addEventListener('close',()=>{if(!dlg.open)dlg.replaceChildren();});
      new MutationObserver(()=>{if(analytics.classList.contains('hidden'))clearAnalyticsMockReview();})
        .observe(analytics,{attributes:true,attributeFilter:['class']});
    }
    dlg.replaceChildren();
    const header=add(dlg,'div','','flex items-center justify-between gap-2 pb-2');
    const title=add(header,'h3','Mock Exam review','font-heading text-lg font-bold text-white');
    title.id='ve-analytics-mock-review-title';
    const close=add(header,'button','Close','ve-analytics-action');
    close.type='button';close.onclick=()=>clearAnalyticsMockReview();
    add(dlg,'p',score+' of '+total+' correct · Read only','text-sm text-slate-200');
    const outcomes=Array.isArray(data.review)?data.review.filter(x=>Number.isInteger(x?.number)&&['correct','incorrect','blank'].includes(x.outcome)):[];
    if(outcomes.length===total&&outcomes.every(validReviewDetail)){
      const group=add(dlg,'section','','space-y-2');
      add(group,'h4','Finished questions','text-sm font-semibold text-sky-300');
      renderCompletedItems(group,outcomes,uid,valid);
    }else if(outcomes.length){
      const group=add(dlg,'section','','vea-mock-history-pages');
      add(group,'h4','Finished questions','text-sm font-semibold text-sky-300');
      add(group,'p','Recorded outcome by question. Mock question text and choices are not returned by the current review service.','vea-sub');
      const list=add(group,'ol','','space-y-1');
      const nav=add(group,'div','','vea-review-nav');
      const prev=add(nav,'button','Previous','ve-analytics-action'),position=add(nav,'span','','text-sm text-slate-300'),next=add(nav,'button','Next','ve-analytics-action');
      prev.type=next.type='button';
      const labels={correct:'Correct',incorrect:'Incorrect',blank:'Blank'},pages=Math.ceil(outcomes.length/5);
      let page=0;
      const paint=()=>{
        if(!valid())return;
        list.replaceChildren();
        for(const q of outcomes.slice(page*5,page*5+5))add(list,'li',q.number+'. '+[subjectLabel[q.subject],typeof q.topic==='string'?q.topic:'',labels[q.outcome]].filter(Boolean).join(' · '),q.outcome==='correct'?'vea-correct':q.outcome==='incorrect'?'vea-incorrect':'vea-sub');
        position.textContent='Page '+(page+1)+' / '+pages;prev.disabled=page===0;next.disabled=page===pages-1;
      };
      prev.onclick=()=>{if(page>0){page--;paint();}};
      next.onclick=()=>{if(page<pages-1){page++;paint();}};
      paint();
    }
    if(!dlg.open)dlg.showModal();
    return true;
  }catch{return false;}
};
function studyFormat(fn, value){
  try{return globalThis[fn]?.(value)??null;}
  catch{return null;}
}
function addPracticeMath(parent, text, extraClass=''){
  const value=String(text??'');
  const line=add(parent,'p',value,'ve-study-copy whitespace-pre-wrap '+extraClass);
  try{
    const math=studyFormat('veStudyMathHtml',value);
    if(math){line.classList.add('ve-study-formula');line.innerHTML=math;}
  }catch{/* Keep the safely inserted text when the optional formatter is unavailable. */}
  return line;
}
// Completed exam snapshots are read-only; older server responses retain the outcome-only view.
const MOCK_PAGE_SIZE=5;
function validReviewDetail(q){
 return typeof q.question==='string'&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(o=>typeof o==='string')&&Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<4&&(q.selectedIndex===null||Number.isInteger(q.selectedIndex)&&q.selectedIndex>=0&&q.selectedIndex<4)&&typeof q.solution==='string';
}
function renderCompletedItems(host,items,uid,isCurrent=()=>true){
 let page=0;const total=Math.ceil(items.length/MOCK_PAGE_SIZE);
 const list=add(host,'div','','space-y-3');
 const nav=add(host,'div','','flex flex-wrap items-center justify-between gap-2 py-2');nav.setAttribute('role','navigation');nav.setAttribute('aria-label','Completed exam pages');
 const prev=add(nav,'button','Previous','rounded-lg border border-slate-500 px-3 py-2 text-sm');prev.type='button';
 const indicator=add(nav,'span','','text-sm text-slate-300');
 const next=add(nav,'button','Next','rounded-lg border border-slate-500 px-3 py-2 text-sm');next.type='button';
 const paint=()=>{
  if(!allowed()||currentAuthUser.id!==uid||!isCurrent())return;
  list.replaceChildren();indicator.textContent='Page '+(page+1)+' / '+total;
  prev.disabled=page===0;next.disabled=page===total-1;
  for(const q of items.slice(page*MOCK_PAGE_SIZE,(page+1)*MOCK_PAGE_SIZE)){
   const card=add(list,'article','','rounded-lg border border-[#1E3A5F] p-3 space-y-2 min-w-0');
   add(card,'p','Question '+q.number+' · '+(subjectLabel[q.subject]||q.subject)+' · '+(q.topic||''),'text-xs text-sky-300');
   addPracticeMath(card,q.question,'text-base text-white break-words');
   for(const [i,o] of q.options.entries()){
    const label=String.fromCharCode(65+i)+'. '+o+(i===q.correctIndex?' · Correct answer':i===q.selectedIndex?' · Your answer':'');
    add(card,'p',label,'rounded-lg border p-2 text-sm break-words '+(i===q.correctIndex?'border-emerald-500 text-emerald-200':i===q.selectedIndex?'border-rose-500 text-rose-200':'border-[#1E3A5F] text-slate-300'));
   }
   add(card,'p',q.outcome==='blank'?'Not answered':q.outcome==='correct'?'Correct':'Incorrect','text-sm font-semibold text-slate-200');
   const detail=add(card,'details','','border-t border-[#1E3A5F] pt-2');add(detail,'summary','View solution','cursor-pointer text-sm font-semibold text-amber-300');
   const copy=add(detail,'div','','ve-study-card space-y-2');
   for(const line of q.solution.split(/\r?\n/).filter(Boolean))addPracticeMath(copy,line,'break-words');
  }
 };
 prev.onclick=()=>{if(page>0){page--;paint();}};
 next.onclick=()=>{if(page<total-1){page++;paint();}};
 paint();
}

function review(data){
  setBoardStatus(data);
  const body=$('ve-board-body');body.replaceChildren();
  const uid=currentAuthUser.id;
  const pct=data.total>0?Math.round(100*data.score/data.total):0;
  add(body,'h3','Completed: '+data.score+' / '+data.total+' ('+pct+'%)','text-lg font-bold text-emerald-300');
  if(data.total>0)add(body,'p',pct<50?'Rebuild the basics':pct<80?'Review more':pct<90?'Keep it up':'Maintain your progress','text-sm font-semibold text-white');
  add(body,'p','Read-only review · Next attempt: '+nextDate(data),'text-xs text-amber-300');
  const items=Array.isArray(data.review)?data.review:[];
  if(items.length&&items.every(q=>Number.isInteger(q.number)&&['correct','incorrect','blank'].includes(q.outcome))){
    const subjects=new Map(),topics=new Map();
    for(const q of items){
      const subject=subjects.get(q.subject)||{total:0,correct:0};
      subject.total++;if(q.outcome==='correct')subject.correct++;subjects.set(q.subject,subject);
      if(!q.topic||!subjectLabel[q.subject])continue;
      const key=JSON.stringify([q.subject,q.topic]);
      const topic=topics.get(key)||{subject:q.subject,topic:q.topic,total:0,missed:0,number:null};
      topic.total++;if(q.outcome!=='correct'){topic.missed++;topic.number??=q.number;}topics.set(key,topic);
    }
    const breakdown=add(body,'div','','grid grid-cols-1 sm:grid-cols-3 gap-2');
    for(const [key,name] of Object.entries(subjectLabel)){
      const s=subjects.get(key);
      const card=add(breakdown,'section','','rounded-lg border border-[#1E3A5F] p-3');
      add(card,'h4',name,'text-xs font-semibold text-slate-200');
      add(card,'p',s?Math.round(100*s.correct/s.total)+'% · '+s.correct+' / '+s.total+' correct':'No items','text-sm text-sky-300');
    }
    const priorities=[...topics.values()].filter(t=>t.missed).sort((a,b)=>b.missed-a.missed||b.missed/b.total-a.missed/a.total||a.topic.localeCompare(b.topic)).slice(0,2);
    if(priorities.length){
      add(body,'h4','Topics to review first','text-sm font-bold text-white');
      for(const t of priorities){
        const panel=add(body,'section','','border-t border-[#1E3A5F] py-2 space-y-2');
        add(panel,'p',subjectLabel[t.subject]+' · '+t.topic+' · '+t.missed+' of '+t.total+' missed','text-sm text-slate-200');
        const b=add(panel,'button','Practice this topic','text-sm font-semibold text-sky-300');
        b.type='button';
        const practice=add(panel,'div','','space-y-2');practice.setAttribute('aria-live','polite');
        b.onclick=async()=>{
          if(!allowed()||currentAuthUser.id!==uid)return;
          b.disabled=true;practice.textContent='Loading Quiz practice…';
          try{
            const {data:payload,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'practice',p_attempt:data.id,p_answers:{number:t.number}});
            if(!panel.isConnected||!allowed()||currentAuthUser.id!==uid)return;
            if(error)throw error;
            practice.replaceChildren();
            if(payload?.status!=='available'||!payload.question){
              add(practice,'p','No separate Quiz question is available for this topic yet.','text-sm text-slate-300');return;
            }
            const q=payload.question;
            add(practice,'p','Quiz practice · Does not count as an exam attempt','text-xs text-sky-300');
            addPracticeMath(practice,q.prompt,'text-sm text-white');
            const solution=add(practice,'details','','ve-study-block text-sm text-slate-200');
            add(solution,'summary','Show practice solution','cursor-pointer text-sky-300');
            const steps=add(solution,'div','','ve-study-card');
            const lines=String(q.solution??'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
            const first=lines[0]?.replace(/^Formula:\s*/i,'')||'';
            if(lines.length>1&&studyFormat('veStudyMathHtml',first)){
              const formula=add(steps,'div','','ve-study-block');
              add(formula,'h5','Formula','ve-study-label');
              addPracticeMath(formula,first);
              lines.shift();
            }
            const copy=add(steps,'div','','ve-study-block');
            add(copy,'h5','Worked solution','ve-study-label');
            for(const line of lines){
              const finance=studyFormat('veStudyFinanceStep',line);
              const sub=finance||studyFormat('veStudySubstitution',line);
              if(sub){
                const step=add(copy,'div','','ve-study-step ve-study-copy');
                add(step,'span',sub.label||'Substitute the values','ve-study-step-caption');
                if(sub.intro)add(step,'span',sub.intro,'ve-study-step-caption');
                add(step,'div','','').innerHTML=sub.expression;
                add(step,'span',finance?sub.result:sub.relation+' '+sub.result,'ve-study-step-caption');
              }else addPracticeMath(copy,line);
            }
            const answer=add(steps,'div','','ve-study-answer');
            add(answer,'h5','Answer','ve-study-label');
            add(answer,'strong',studyFormat('veStudyAnswerText',q.answer)??q.answer,'font-semibold');
          }catch{
            if(panel.isConnected&&allowed()&&currentAuthUser.id===uid)practice.textContent='Unable to load Quiz practice. Try again.';
          }finally{
            if(panel.isConnected&&allowed()&&currentAuthUser.id===uid)b.disabled=false;
          }
        };
      }
    }
    const itemList=add(body,'details','','border-t border-[#1E3A5F] py-2');
    add(itemList,'summary','Question-by-question status','cursor-pointer text-sm font-semibold text-sky-300');
    if(items.every(validReviewDetail)){
      itemList.querySelector('summary').textContent='Review questions and solutions';
      renderCompletedItems(itemList,items,uid);
    }else{
      const list=add(itemList,'ol','','space-y-1');
      const status={correct:'Correct',incorrect:'Incorrect',blank:'Blank'};
      for(const q of items)add(list,'li',q.number+'. '+(subjectLabel[q.subject]||'')+(q.topic?' · '+q.topic:'')+' · '+status[q.outcome],'text-xs text-slate-300');
    }
  }else if(items.length){
    add(body,'p','Detailed review is unavailable. Your score is saved.','text-sm text-slate-300');
  }
  window.veRefreshMockMonitor?.();
}
async function start(){if(!allowed())return;stopTimer();statusSeq++;$('ve-board-start').disabled=true;const n=++seq,uid=currentAuthUser.id,body=$('ve-board-body');body.textContent='Loading protected practice…';try{const {data,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'start_timed'});if(n!==seq||!allowed()||currentAuthUser.id!==uid)return;if(error||!data)throw Error();setBoardStatus(data);if(data.status==='completed'){run=null;review(data);return;}if(data.status==='weekly_locked'){run=null;body.replaceChildren();add(body,'p','Weekly Mock Exam limit reached.','text-sm font-bold text-amber-300');add(body,'p','Next attempt: '+nextDate(data),'text-xs text-slate-300');return;}run={...data,uid,answers:{...(data.answers||{})},pending:{},saving:false,finishing:false,localDeadline:Date.now()+Math.max(0,Date.parse(data.expires_at)-Date.parse(data.server_now))};try{const prior=JSON.parse(localStorage.getItem(key())||'{}')||{};const pending=JSON.parse(localStorage.getItem(pendingKey(run))||'{}')||{};if(!data.timed){for(const [id,v] of Object.entries(prior))if(!(id in run.answers))run.pending[id]=v;}for(const [id,v] of Object.entries(pending))if(data.questions.some(q=>String(q.id)===id)&&Number.isInteger(v)&&v>=0&&v<=3)run.pending[id]=v;Object.assign(run.answers,run.pending);}catch{}render();const active=run;timer=setInterval(()=>{tick(active);if(!active.finishing&&Date.now()-(active.lastRetry||0)>10000){active.lastRetry=Date.now();flush(active);}},1000);tick(active);flush(active);window.veRefreshMockMonitor?.();}catch{if(n===seq){body.textContent='Unable to open exam. Please try again.';window.veRefreshBoardStatus?.();}}}
let mockPage=0,mockPageKey='';
function render(){if(!run||!allowed()||run.uid!==currentAuthUser.id)return;const body=$('ve-board-body');body.replaceChildren();const r=run;if(mockPageKey!==r.id){mockPageKey=r.id;mockPage=0;}const pages=Math.max(1,Math.ceil(r.questions.length/MOCK_PAGE_SIZE));mockPage=Math.max(0,Math.min(mockPage,pages-1));const clock=add(body,'p','','text-lg font-bold font-mono text-amber-300');clock.id='ve-board-timer';add(body,'p',r.timed?'Four-hour server deadline · unanswered items score zero':'Original 24-hour deadline retained','text-xs text-slate-400');const saveInfo=add(body,'p',Object.keys(r.pending).length?'Answers pending server save':'Answers saved on server','text-xs text-slate-400');saveInfo.id='ve-board-save-status';const p=add(body,'p','','text-xs text-amber-300');const update=()=>{const count=run.questions.filter(q=>Number.isInteger(run.answers[q.id])&&run.answers[q.id]>=0&&run.answers[q.id]<=3).length;p.textContent=count+' / '+run.questions.length+' answered · Complete to evaluate';submit.disabled=count!==run.questions.length;};for(const [offset,q] of run.questions.slice(mockPage*MOCK_PAGE_SIZE,(mockPage+1)*MOCK_PAGE_SIZE).entries()){const i=mockPage*MOCK_PAGE_SIZE+offset;const section=add(body,'fieldset','','border-t border-[#1E3A5F] pt-3 space-y-2');add(section,'legend',(i+1)+'. '+q.subject+' — '+q.question,'text-base text-white font-semibold break-words');q.options.forEach((o,j)=>{const label=add(section,'label','','flex items-center gap-2 text-sm text-slate-200 rounded-lg border border-[#1E3A5F] p-2 min-w-0 break-words');const radio=document.createElement('input');radio.type='radio';radio.name='ve-board-'+q.id;radio.checked=run.answers[q.id]===j;radio.onchange=()=>{if(!validRun(r)||r.finishing||Date.now()>=r.localDeadline)return;r.answers[q.id]=j;r.pending[q.id]=j;save();cachePending(r);update();flush(r);};label.append(radio,document.createTextNode(o));});}
const nav=add(body,'div','','flex items-center justify-between gap-2');for(const [label,delta,disabled] of [['Previous',-1,mockPage===0],['Next',1,mockPage===pages-1]]){const btn=add(nav,'button',label,'rounded-lg border border-slate-500 px-3 py-2 text-sm');btn.type='button';btn.disabled=disabled;btn.onclick=()=>{if(!validRun(r)||r.finishing)return;mockPage+=delta;render();tick(r);body.scrollIntoView({block:'start',behavior:'auto'});};if(delta===-1)add(nav,'span','Page '+(mockPage+1)+' / '+pages,'text-sm text-slate-300');}
const submit=add(body,'button','Submit completed exam','bg-amber-400 rounded-lg p-2 text-xs font-bold text-slate-950 w-full');submit.type='button';submit.onclick=async()=>{if(!validRun(r)||r.finishing)return;if(Date.now()>=r.localDeadline){finishExpired(r);return;}const n=++seq,id=r.id,uid=r.uid;submit.disabled=true;r.finishing=true;try{const {data,error}=await supabaseClient.rpc('ve_board_pilot',{p_action:'submit',p_attempt:id,p_answers:run.answers});if(n!==seq||!allowed()||currentAuthUser.id!==uid)return;if(error||!data)throw Error(error?.message||'Unable to submit');stopTimer();try{localStorage.removeItem(key());localStorage.removeItem(pendingKey(r));}catch{}run=null;review(data);}catch(e){if(n===seq){r.finishing=false;p.textContent=e.message||'Could not submit. Try again.';submit.disabled=false;tick(r);}}};update();}
$('ve-board-start').onclick=start;
$('ve-reserve-load').onclick=loadReserve;
$('ve-reserve-search').oninput=()=>{reservePage=0;renderReserve();};
$('ve-reserve-subject').onchange=()=>{reservePage=0;renderReserve();};
$('ve-reserve-prev').onclick=()=>{reservePage--;renderReserve();};
$('ve-reserve-next').onclick=()=>{reservePage++;renderReserve();};
$('ve-retired-load').onclick=loadRetired;
$('ve-retired-search').oninput=()=>{retiredPage=0;renderRetired();};
$('ve-retired-subject').onchange=()=>{retiredPage=0;renderRetired();};
$('ve-retired-prev').onclick=()=>{retiredPage--;renderRetired();};
$('ve-retired-next').onclick=()=>{retiredPage++;renderRetired();};
})();