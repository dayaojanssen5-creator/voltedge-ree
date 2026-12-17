(function(){
  let generation=0,busy=false,state=null,stats=null,statsAt=0,statsTask=null,statsRevision=0,expanded=new Set(),pickerOpen=false,lastSubject=null,lastType='MIXED';
  const $=id=>document.getElementById(id);
  const uid=()=>currentAuthUser?.id;
  const ownerMatches=u=>!!u&&uid()===u;
  const use=u=>!!u&&!veHasUnfinishedCloudQuiz(u.dailyItems,u.dailyAnswers);
  function add(parent,tag,value,cls){const el=document.createElement(tag);el.className=cls||'';if(value!=null)el.textContent=value;parent.append(el);return el;}
  function button(parent,label,fn,disabled=false){const b=add(parent,'button',label,'rounded-lg border border-[#1E3A5F] bg-[#0A192F] px-3 py-2 text-sm font-semibold text-slate-200');b.type='button';b.disabled=disabled;b.onclick=fn;return b;}
  function status(message){const el=$('ve-quiz-eval-note');if(el)el.textContent=message;}
  async function request(body,u=uid()){
    if(globalThis.veDesignDemo)return globalThis.veDesignDemo.quizRequest(body);
    const {data:{session}}=await supabaseClient.auth.getSession();
    if(!session?.access_token||session.user.id!==u)throw Error('Sign in again.');
    const res=await fetch('/api/quiz',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(18000)});
    const data=await res.json().catch(()=>({}));
    if(!res.ok)throw Error(data.error||'Quiz unavailable. Retry.');
    return data;
  }
  function set(id,text){const e=$(id);if(e)e.textContent=text;}
  function bar(id,percent){const e=$(id);if(e)e.style.width=Math.max(0,Math.min(100,percent))+'%';}
  function paintStats(){
    if(!stats||stats.uid!==uid())return;
    const today=Math.max(0,Number(stats.data.todayAnswered)||0),a=stats.data.active;
    set('ve-home-goal-count',Math.min(today,10)+' / 10');bar('ve-home-goal-bar',today*10);
    if(use(getActiveUser())){const n=Number(a?.answered)||0;set('home-exercise-progress',n+' / 50');set('ve-home-review-pct',Math.round(n*2)+'%');bar('ve-home-review-bar',n*2);set('ve-review-subject',a?a.subject+' · '+a.type:'Choose your subject and question type');set('home-exercise-cta',a?'Continue Quiz →':'Start Quiz →');}
  }
  function mistakeRecords(deck,now=new Date().toISOString()){
    if(!deck?.attempt||!['EE','ESAS','MATH'].includes(deck.subject))return [];
    return (deck.items||[]).filter(x=>Number.isInteger(x.selected)&&Number.isInteger(x.correctIndex)&&x.selected!==x.correctIndex&&Array.isArray(x.choices)&&typeof x.choices[x.selected]==='string'&&typeof x.choices[x.correctIndex]==='string').map(x=>{
      const id='secure-quiz:'+deck.attempt+':'+x.position;
      return {id,itemId:id,subject:deck.subject,topic:x.topic,question:x.prompt,chosenText:x.choices[x.selected],correctAnswer:x.choices[x.correctIndex],solution:x.explanation?.solution||'',pickedCorrect:false,source:'server-graded-quiz',at:now};
    });
  }
  function archiveMistakes(deck,u){
    if(!ownerMatches(u)||getActiveUser()?.id!==u)return;
    const seen=new Set(veReadHistory(getActiveUser(),'mistake').map(x=>x.id));
    for(const r of mistakeRecords(deck)){
      if(seen.has(r.id))continue;
      seen.add(r.id);
      // Save only post-answer snapshots; notebook writes are separate from authoritative scoring.
      veSaveVaultRecord('mistake',r).catch(()=>{});
    }
  }
  function paintProgress(){
    if(!use(getActiveUser()))return;
    if(state?.attempt&&!state.completed){
      const n=Math.max(0,Math.min(50,Number(state.answered)||0));
      set('exercise-reviewed-count',n+' / 50 Answered');bar('exercise-progress-bar',2*n);
      set('home-exercise-progress',n+' / 50');set('ve-home-review-pct',2*n+'%');bar('ve-home-review-bar',2*n);
      set('ve-review-subject',state.subject+' · '+state.type);set('home-exercise-cta','Continue Quiz →');
    }else if(stats?.uid===uid()){paintStats();return;}
    else{
      set('home-exercise-progress','— / 50');set('ve-home-review-pct','—');bar('ve-home-review-bar',0);
      set('ve-review-subject','Choose your subject and question type');set('home-exercise-cta','Open Quiz →');
      set('ve-home-goal-count','— / 10');bar('ve-home-goal-bar',0);
    }
    if(!stats||stats.uid!==uid()){set('ve-home-goal-count','— / 10');bar('ve-home-goal-bar',0);}
  }
  function render(){
    if(!use(getActiveUser()))return;
    const gate=$('exercise-level-gate'),head=$('exercise-deck-header-card'),list=$('exercise-questions-list');if(!gate||!head||!list)return;
    const visible=state?.attempt&&!pickerOpen;
    gate.classList.toggle('hidden',!!visible);head.classList.toggle('hidden',!visible);list.classList.toggle('hidden',!visible);
    const startBtn=$('open-selected-exercise-btn');
    if(!visible){list.replaceChildren();if(startBtn)startBtn.disabled=busy||!selectedGateSubject;return;}
    const headerButtons=head.querySelectorAll('button');
    for(const b of headerButtons){b.disabled=busy||!state.completed;if(b.hasAttribute('data-subj'))b.hidden=true;}
    const sg=$('exercise-subject-group');if(sg?.parentElement)sg.parentElement.hidden=true;
    set('exercise-level-label',state.subject+' · '+state.type+' · 50 ITEMS');
    set('exercise-reviewed-count',state.answered+' / 50 Answered');bar('exercise-progress-bar',state.answered*2);
    status(state.completed?'Completed — '+state.score+' / 50. Review your results or choose a new set.':'Subject and type locked until all 50 questions are answered.');
    list.replaceChildren();
    for(const q of state.items||[]){
      const card=add(list,'article',null,'bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3');
      add(card,'p','Question '+q.position+' · '+q.topic+' · '+q.kind+' · '+q.difficulty,'text-sm text-amber-300 font-semibold');
      add(card,'p',q.prompt,'text-base text-white leading-relaxed whitespace-pre-wrap break-words');
      const choices=add(card,'div',null,'grid gap-2');choices.id='exercise-choices-'+q.position;
      const answered=Number.isInteger(q.selected);
      for(const [i,value] of q.choices.entries()){
        const b=button(choices,String.fromCharCode(65+i)+'. '+value,()=>answer(q.position,i),answered||busy||state.completed);
        b.className='text-left w-full rounded-lg border px-3 py-3 text-sm leading-relaxed break-words '+(answered&&i===q.correctIndex?'border-emerald-500 text-emerald-200 bg-emerald-500/10':answered&&i===q.selected?'border-rose-500 text-rose-200 bg-rose-500/10':'border-[#1E3A5F] text-slate-200 bg-[#0A192F]');
      }
      if(answered){
        add(card,'p',q.selected===q.correctIndex?'Correct':'Incorrect · Correct answer: '+String.fromCharCode(65+q.correctIndex),'text-sm font-semibold '+(q.selected===q.correctIndex?'text-emerald-300':'text-rose-300'));
        const d=add(card,'details',null,'border-t border-[#1E3A5F] pt-2');d.open=expanded.has(q.position);
        add(d,'summary','View answer and solution','cursor-pointer text-sm font-semibold text-amber-300');
        const ex=q.explanation||{};
        if(ex.formula)add(d,'p','Formula: '+ex.formula,'text-sm text-amber-200 mt-2 whitespace-pre-wrap break-words');
        add(d,'p',ex.solution||'','text-sm text-slate-200 leading-relaxed whitespace-pre-wrap break-words mt-2');
        add(d,'p','Final answer: '+q.choices[q.correctIndex],'text-sm text-emerald-300 font-semibold mt-2');
        if(ex.commonTrap)add(d,'p','Common mistake: '+ex.commonTrap,'text-sm text-amber-200 mt-2');
        if(ex.calTech?.input)add(d,'p','Calculator input: '+ex.calTech.input+' · '+(ex.calTech.mode||'')+(ex.calTech.verification?' · '+ex.calTech.verification:''),'text-sm text-slate-300 mt-2');
        d.ontoggle=()=>{if(d.open){expanded.add(q.position);typesetMath(d);}else expanded.delete(q.position);};
      }
    }
    const nav=add(list,'div',null,'flex items-center justify-between gap-2');
    button(nav,'Previous',()=>go(state.page-1),busy||state.page<=1);
    add(nav,'span','Page '+state.page+' / '+state.pages,'text-sm text-slate-300');
    button(nav,'Next',()=>go(state.page+1),busy||state.page>=state.pages);
    if(state.completed)button(list,'Choose another set',picker,busy);
    typesetMath(list);
  }
  async function run(body){
    if(busy||!uid())return null;
    const u=uid(),g=generation;let failure=null;busy=true;render();
    try{
      const data=await request(body,u);
      if(g!==generation||!ownerMatches(u))return null;
      if(body.action==='start'&&data.attempt!==state?.attempt)expanded.clear();
      state=data;pickerOpen=false;
      archiveMistakes(state,u);
      if(data.subject){lastSubject=data.subject;lastType=data.type;selectedGateSubject=data.subject;selectedQuizMode=data.type;}
      if(body.action==='answer')expanded.add(body.position);
      if(state.attempt){const n=state.answered||0;set('home-exercise-progress',n+' / 50');set('ve-home-review-pct',Math.round(n*2)+'%');bar('ve-home-review-bar',n*2);}
      if(body.action==='answer'||body.action==='start'){statsAt=0;statsRevision++;if(state?.completed)refreshStats(true);}
      return data;
    }catch(e){if(g===generation&&ownerMatches(u)){failure=e.message||'Could not load Quiz.';showToast(failure);}return null;}
    finally{if(g===generation){busy=false;render();if(failure)status(failure);}}
  }
  function picker(){
    if(busy||locked()){showToast('Finish the current set before choosing another.');return;}
    pickerOpen=true;selectedGateSubject=lastSubject;selectedQuizMode=lastType;veSyncQuizModes();syncGatePickerUI(selectedGateSubject);render();status('Select a subject and quiz type.');
  }
  function locked(){return !!(state?.attempt&&!state.completed);}
  async function enter(){if(!use(getActiveUser()))return;pickerOpen=false;await run({action:'resume',page:state?.page||1});}
  async function start(subject,type){if(locked()){showToast('Finish the current set first.');return;}lastSubject=subject;lastType=type;await run({action:'start',subject,type,page:1});}
  async function newSet(){if(locked())return showToast('Finish the current set first.');if(!lastSubject)return picker();return start(lastSubject,lastType);}
  async function go(page){if(!state?.attempt||page<1||page>10)return;await run({action:'page',attempt:state.attempt,page});$('exercise-deck-header-card')?.scrollIntoView({block:'start',behavior:'auto'});}
  async function answer(position,choice){if(!locked())return;await run({action:'answer',attempt:state.attempt,page:state.page,position,choice});}
  async function refreshStats(force=false){
    if(!uid())return;
    const u=uid(),g=generation;
    if(statsTask){if(!force)return statsTask;return statsTask.then(()=>{if(g===generation&&ownerMatches(u))return refreshStats(true);});}
    if(!force&&stats?.uid===u&&Date.now()-statsAt<30000){paintStats();return;}
    const revision=statsRevision;
    statsTask=request({action:'stats'},u).then(data=>{if(g!==generation||!ownerMatches(u)||revision!==statsRevision)return;stats={uid:u,data};statsAt=Date.now();set('ve-secure-stats-status',globalThis.veDesignDemo?'Demo results only · not recorded or server-graded.':'Based on completed server-graded quizzes. Legacy results are retained separately.');paintStats();syncRatingDisplay(getActiveUser());}).catch(()=>{if(g===generation&&ownerMatches(u))set('ve-secure-stats-status','Verified Quiz statistics unavailable. Legacy estimates are not certified.');}).finally(()=>{if(g===generation)statsTask=null;});
    return statsTask;
  }
  function subjectStats(u){
    if(!stats||stats.uid!==u)return null;
    const totals={EE:{attempts:0,correct:0},ESAS:{attempts:0,correct:0},MATH:{attempts:0,correct:0}};
    for(const t of stats.data.topics||[]){if(totals[t.subject]){totals[t.subject].attempts+=Number(t.attempts);totals[t.subject].correct+=Number(t.correct);}}
    return totals;
  }
  function breakdown(u){
    if(!stats||stats.uid!==u)return null;
    const empty=()=>({attempts:0,correct:0}),bySubjMode=Object.fromEntries(['EE','ESAS','MATH'].map(s=>[s,{FORMULA:empty(),THEORY:empty()}])),byTopic={},totalSolving=empty(),totalTheory=empty();
    for(const t of stats.data.topics||[]){if(!bySubjMode[t.subject]||!['FORMULA','THEORY'].includes(t.kind))continue;const k=t.subject+'|'+t.topic;if(!byTopic[k])byTopic[k]={topic:t.topic,subject:t.subject,FORMULA:empty(),THEORY:empty()};for(const p of [bySubjMode[t.subject][t.kind],byTopic[k][t.kind],t.kind==='FORMULA'?totalSolving:totalTheory]){p.attempts+=Number(t.attempts);p.correct+=Number(t.correct);}}
    return {bySubjMode,byTopic,totalSolving,totalTheory};
  }
  async function coachPool(subject,topic){const u=uid();const data=await request({action:'coach',subject,topic},u);if(!ownerMatches(u))return [];return data.questions||[];}
  function reset(){generation++;statsRevision++;busy=false;state=null;stats=null;statsAt=0;statsTask=null;pickerOpen=false;lastSubject=null;lastType='MIXED';expanded.clear();const list=$('exercise-questions-list');if(list)list.replaceChildren();}
  globalThis.veSecureQuiz={use,locked,render,enter,start,newSet,picker,refreshStats,subjectStats,breakdown,coachPool,reset,paintProgress};
})();
