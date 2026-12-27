(function(){
  let generation=0,busy=false,state=null,stats=null,statsAt=0,statsTask=null,statsRevision=0,expanded=new Set(),pickerOpen=false,lastSubject=null,lastType=null;
  let expiryTimer=null,resumeChecked=false,resumeLoading=false,resumeFailure='';
  const expiryMessage='This quiz expired 24 hours after it started. You can start a new set.';
  function stopExpiryTimer(){if(expiryTimer!==null){clearTimeout(expiryTimer);expiryTimer=null;}}
  function showExpired(){
    stopExpiryTimer();
    state=null;expanded.clear();pickerOpen=true;selectedGateSubject=null;selectedQuizMode=null;veSyncQuizModes();syncGatePickerUI(null);resumeChecked=true;resumeLoading=false;resumeFailure='';
    stats=null;statsAt=0;statsRevision++;
    paintProgress();render();status(expiryMessage);
  }
  function scheduleExpiry(deck,u,g){
    stopExpiryTimer();
    if(!deck?.attempt||deck.completed||!Number.isFinite(deck.expiresInMs))return;
    const id=deck.attempt;let handle;
    const queue=ms=>{handle=setTimeout(unlock,ms);expiryTimer=handle;};
    const unlock=()=>{
      if(expiryTimer!==handle)return;
      expiryTimer=null;
      if(g!==generation||!ownerMatches(u)||state?.attempt!==id||state.completed)return;
      if(busy){queue(250);return;}
      showExpired();
    };
    queue(Math.max(0,Math.min(86400000,deck.expiresInMs)));
  }
  const $=id=>document.getElementById(id);
  const uid=()=>currentAuthUser?.id;
  const ownerMatches=u=>!!u&&uid()===u;
  const use=u=>!!u&&!veHasUnfinishedCloudQuiz(u.dailyItems,u.dailyAnswers);
  function add(parent,tag,value,cls){const el=document.createElement(tag);el.className=cls||'';if(value!=null)el.textContent=value;parent.append(el);return el;}
  // Display legacy carets as real superscripts; never parse question data as HTML.
  // Protect existing TeX and leave unrecognized syntax and calculator inputs unchanged.
  function showMath(element, value){
    const source=String(value??'');if(!source.includes('^'))return element;
    const inline=/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g;
    let changed=false;
    const nodes=[];
    for(const [i,part] of source.split(inline).entries()){
      if(i%2){nodes.push(part);continue;}
      const start=/[\p{L}\p{N})\]}]\^/gu;
      let at=0,m;
      while((m=start.exec(part))){
        const from=start.lastIndex;
        let end=from, exponent;
        if(part[from]==='('){
          let depth=1;
          for(end=from+1;end<part.length&&depth;end++){
            if(part[end]==='(')depth++;
            if(part[end]===')')depth--;
            if(part[end]==='\n')break;
          }
          if(depth===0)exponent=part.slice(from+1,end-1);
        }else{
          exponent=part.slice(from).match(/^[+−-]?(?:\d+(?:\.\d+)?|\p{L}(?!\p{L}))/u)?.[0];
          end=from+(exponent?.length||0);
        }
        if(!exponent||!/[\p{L}\p{N}]/u.test(exponent)||!/^[\p{L}\p{N} .+−\-×*\/÷()]+$/u.test(exponent))continue;
        const base=add(document.createDocumentFragment(),'span',m[0].slice(0,-1),'ve-quiz-power');
        add(base,'sup',exponent);
        nodes.push(part.slice(at,m.index),base);at=end;start.lastIndex=end;changed=true;
      }
      nodes.push(part.slice(at));
    }
    if(changed)element.replaceChildren(...nodes);
    return element;
  }
  function addMath(parent,tag,value,cls){return showMath(add(parent,tag,value,cls),value);}
  // Study math is display-only. The API remains the sole source of grading choices.
  const mathElements=new Set('math mrow mi mn mo mtext mfrac msup msub msubsup msqrt mroot munder mover munderover mspace mtable mtr mtd'.split(' '));
  const mathAttributes=new Set('xmlns display mathvariant stretchy fence separator accent accentunder aria-label role class'.split(' '));
  function checkedMathFragment(markup){
    if(typeof markup!=='string'||!/^\s*<math(?=\s|>)/i.test(markup))return null;
    const template=document.createElement('template');template.innerHTML=markup;
    const nodes=template.content.querySelectorAll('*'),root=template.content.firstElementChild;
    if(!root||root.localName!=='math'||template.content.children.length!==1)return null;
    for(const node of nodes){
      if(node.namespaceURI!=='http://www.w3.org/1998/Math/MathML'||!mathElements.has(node.localName)||
         [...node.attributes].some(a=>!mathAttributes.has(a.name)))return null;
    }
    return root;
  }
  function studyMathFragment(value){
    try{return checkedMathFragment(globalThis.veStudyMathHtml?.(value));}
    catch{return null;}
  }
  function studyFinanceStep(line){
    try{
      const formatted=globalThis.veStudyFinanceStep?.(line),expression=checkedMathFragment(formatted?.expression);
      return expression&&typeof formatted.result==='string'?{expression,result:formatted.result,intro:formatted.intro}:null;
    }catch{return null;}
  }
  function studySubstitution(line){
    try{
      const formatted=globalThis.veStudySubstitution?.(line),expression=checkedMathFragment(formatted?.expression);
      return expression&&typeof formatted.label==='string'&&['=','≈'].includes(formatted.relation)&&typeof formatted.result==='string'
        ? {expression,label:formatted.label,result:formatted.relation+' '+formatted.result}:null;
    }catch{return null;}
  }
  function studyAnswerDisplay(value){
    try{const formatted=globalThis.veStudyAnswerText?.(value);return typeof formatted==='string'&&formatted?formatted:value;}
    catch{return value;}
  }
  function studyEquation(el,value){
    const text=String(value??'');
    const fragment=studyMathFragment(text);
    if(fragment){el.replaceChildren(fragment);return el;}
    // Explanations often put a quantity and unit after an equals sign.
    // Render the recognized calculation but keep everything after it as text.
    const split=text.search(/\s*[=≈]\s*/u);
    if(split>0){
      const part=studyMathFragment(text.slice(0,split));
      if(part){el.replaceChildren(part,text.slice(split));return el;}
    }
    el.textContent=text;
    return showMath(el,text);
  }
  function studySolution(parent,ex,answerText){
    const panel=add(parent,'div',null,'space-y-3 mt-2 min-w-0 text-left');
    const formula=typeof ex.formula==='string'?ex.formula.trim():'';
    if(formula){
      const block=add(panel,'div',null,'ve-study-block min-w-0 text-left');
      add(block,'p','Formula','ve-study-label text-xs font-semibold');
      studyEquation(add(block,'div',null,'ve-study-formula min-w-0 text-left rounded-lg whitespace-pre-wrap break-words'),formula);
    }
    const normalize=s=>String(s??'').trim().replace(/\s+/g,' ').replace(/[.。]$/u,'');
    const key=normalize(answerText);
    const lines=(typeof ex.solution==='string'?ex.solution:'').split(/\r?\n/).map(x=>x.trim()).filter(x=>{
      if(!x)return false;
      if(formula&&normalize(x.replace(/^(?:formula\s*:\s*|use\s+)/i,''))===normalize(formula))return false;
      const final=x.match(/^(?:final answer\s*:|therefore\s*[:,]?)\s*(.+)$/i);
      return !(final&&key&&normalize(final[1])===key);
    });
    if(lines.length||ex.commonTrap||ex.calTech?.input){
      const steps=add(panel,'div',null,'ve-study-block min-w-0 text-left bg-[#0A192F] rounded-lg p-3 space-y-2');
      if(lines.length)add(steps,'p','Solution','ve-study-label text-xs font-semibold');
      for(const line of lines){
        const row=add(steps,'p',null,'ve-study-copy text-sm text-slate-200 leading-relaxed whitespace-pre-wrap break-words');
        const finance=studyFinanceStep(line),substitution=finance?null:studySubstitution(line);
        const labeled=line.match(/^(Substitute|Substitution)\s*:\s*(.+)$/i);
        if(finance||substitution){
          const step=finance||substitution;
          row.classList.add('ve-study-step');
          add(row,'span',(step.label||'Substitute')+':','font-semibold');
          if(typeof step.intro==='string')add(row,'span',step.intro,'ve-study-step-caption');
          row.append(step.expression);
          add(row,'span',step.result,'ve-study-copy');
        }else if(labeled){
          add(row,'span',labeled[1]+': ','font-semibold');
          studyEquation(add(row,'span'),labeled[2]);
        }else if(/^[\d(−-]|^[A-Za-z][\w₀-₉]*\s*[=≈]/u.test(line)){
          studyEquation(row,line);
        }else{
          row.textContent=line;showMath(row,line);
        }
      }
      if(ex.commonTrap)addMath(steps,'p','Common mistake: '+ex.commonTrap,'ve-study-copy text-sm text-amber-200');
      if(ex.calTech?.input)add(steps,'p','Calculator input: '+ex.calTech.input+(ex.calTech.mode?' · '+ex.calTech.mode:'')+(ex.calTech.verification?' · '+ex.calTech.verification:''),'ve-study-copy text-sm text-slate-300 break-words');
    }
    if(typeof answerText==='string'){
      const bottom=add(panel,'div',null,'ve-study-answer min-w-0 text-left rounded-lg p-3 text-emerald-300 bg-emerald-500/10 font-semibold');
      add(bottom,'p','Final answer','ve-study-label text-xs font-semibold');
      add(bottom,'strong',studyAnswerDisplay(answerText),'whitespace-pre-wrap break-words');
    }
  }
  function button(parent,label,fn,disabled=false){const b=add(parent,'button',label,'rounded-lg border border-[#1E3A5F] bg-[#0A192F] px-3 py-2 text-sm font-semibold text-slate-200');b.type='button';b.disabled=disabled;b.onclick=fn;return b;}
  function status(message){const el=$('ve-quiz-eval-note');if(el)el.textContent=message;}
  async function request(body,u=uid()){
    const {data:{session}}=await supabaseClient.auth.getSession();
    if(!session?.access_token||session.user.id!==u)throw Error('Sign in again.');
    const res=await fetch('/api/experimental?operation=quiz',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(18000)});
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
    set('ve-home-goal-note',today>=10?'Daily goal complete. Nice work!':today>0?(10-today)+' more to reach today’s goal.':'Answer 10 quiz questions today.');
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
      set('ve-home-goal-count','— / 10');bar('ve-home-goal-bar',0);set('ve-home-goal-note','Progress appears when your quiz statistics sync.');
    }
    if(!stats||stats.uid!==uid()){set('ve-home-goal-count','— / 10');bar('ve-home-goal-bar',0);set('ve-home-goal-note','Progress appears when your quiz statistics sync.');}
  }
  function render(){
    if(!use(getActiveUser()))return;
    const gate=$('exercise-level-gate'),head=$('exercise-deck-header-card'),list=$('exercise-questions-list');if(!gate||!head||!list)return;
    const restore=$('ve-quiz-restore'),restoreMessage=$('ve-quiz-restore-message'),retry=$('ve-quiz-restore-retry');
    // Do not show an actionable picker until the server confirms that no quiz is active.
    // Keep an existing deck visible while a background resume is being checked.
    const awaitingResume=!state?.attempt&&(!resumeChecked||resumeLoading||!!resumeFailure);
    if(restore)restore.classList.toggle('hidden',!awaitingResume);
    if(restoreMessage)restoreMessage.textContent=resumeFailure?'Could not restore your Quiz. Retry before starting a new set.':'Restoring your Quiz…';
    if(retry){retry.classList.toggle('hidden',!resumeFailure);retry.disabled=busy;}
    if(awaitingResume){
      gate.classList.add('hidden');head.classList.add('hidden');list.classList.add('hidden');list.replaceChildren();
      const startBtn=$('open-selected-exercise-btn');if(startBtn)startBtn.disabled=true;
      status(resumeFailure?'Could not restore Quiz. Retry to check your saved progress.':'Checking your saved Quiz…');
      return;
    }
    const visible=state?.attempt&&!pickerOpen;
    gate.classList.toggle('hidden',!!visible);head.classList.toggle('hidden',!visible);list.classList.toggle('hidden',!visible);
    const startBtn=$('open-selected-exercise-btn');
    if(!visible){list.replaceChildren();if(startBtn)startBtn.disabled=busy||!selectedGateSubject||!selectedQuizMode;status(state?.completed?'Choose another set or review your completed quiz.':'Choose a subject and question type.');return;}
    const headerButtons=head.querySelectorAll('button');
    for(const b of headerButtons){b.disabled=busy||!state.completed;if(b.hasAttribute('data-subj'))b.hidden=true;}
    const sg=$('exercise-subject-group');if(sg?.parentElement)sg.parentElement.hidden=true;
    set('exercise-level-label',state.subject+' · '+state.type+' · 50 ITEMS');
    set('exercise-reviewed-count',state.answered+' / 50 Answered');bar('exercise-progress-bar',state.answered*2);
    status(state.completed?'Completed — '+state.score+' / 50. Review your results or choose a new set.':'Subject and type locked until you finish the set or 24 hours pass.');
    list.replaceChildren();
    const pageItems=state.items||[];
    add(list,'p','Questions '+((state.page-1)*5+1)+'–'+((state.page-1)*5+pageItems.length)+' · '+pageItems.filter(q=>Number.isInteger(q.selected)).length+' of '+pageItems.length+' answered on this page','ve-quiz-page-status');
    for(const q of pageItems){
      const card=add(list,'article',null,'bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3');
      add(card,'p','Question '+q.position+' · '+q.topic+' · '+q.kind+' · '+q.difficulty,'text-sm text-amber-300 font-semibold');
      addMath(card,'p',q.prompt,'text-base text-white leading-relaxed whitespace-pre-wrap break-words');
      const choices=add(card,'div',null,'grid gap-2');choices.id='exercise-choices-'+q.position;
      const answered=Number.isInteger(q.selected);
      for(const [i,value] of q.choices.entries()){
        const b=button(choices,String.fromCharCode(65+i)+'. '+value,e=>answer(q.position,i,e.currentTarget),answered||busy||state.completed);
        showMath(b,String.fromCharCode(65+i)+'. '+value);
        b.className='text-left w-full rounded-lg border px-3 py-3 text-sm leading-relaxed break-words '+(answered&&i===q.correctIndex?'border-emerald-500 text-emerald-200 bg-emerald-500/10':answered&&i===q.selected?'border-rose-500 text-rose-200 bg-rose-500/10':'border-[#1E3A5F] text-slate-200 bg-[#0A192F]');
      }
      if(answered){
        add(card,'p',q.selected===q.correctIndex?'Correct':'Incorrect · Correct answer: '+String.fromCharCode(65+q.correctIndex),'text-sm font-semibold '+(q.selected===q.correctIndex?'text-emerald-300':'text-rose-300'));
        const d=add(card,'details',null,'border-t border-[#1E3A5F] pt-2');d.open=expanded.has(q.position);
        add(d,'summary','View answer and solution','cursor-pointer text-sm font-semibold text-amber-300');
        studySolution(d,q.explanation||{},q.choices[q.correctIndex]);
        d.ontoggle=()=>{if(d.open){expanded.add(q.position);typesetMath(d);}else expanded.delete(q.position);};
      }
    }
    const nav=add(list,'div',null,'ve-quiz-pager');nav.setAttribute('role','navigation');nav.setAttribute('aria-label','Quiz pages');
    button(nav,'Previous',e=>go(state.page-1,e.currentTarget),busy||state.page<=1);
    const pageChoice=add(nav,'select',null,'ve-quiz-page-select');pageChoice.setAttribute('aria-label','Jump to quiz page');pageChoice.disabled=busy;for(let i=1;i<=state.pages;i++){const o=add(pageChoice,'option','Page '+i+' / '+state.pages);o.value=String(i);}pageChoice.value=String(state.page);pageChoice.onchange=()=>go(Number(pageChoice.value));
    button(nav,'Next',e=>go(state.page+1,e.currentTarget),busy||state.page>=state.pages);
    if(state.completed)button(list,'Choose another set',picker,busy);
    typesetMath(list);
  }
  function showPendingAnswer(selected){
    const list=$('exercise-questions-list');
    if(!list||!selected||!list.contains(selected))return false;
    selected.classList.remove('border-[#1E3A5F]','bg-[#0A192F]');
    selected.classList.add('border-sky-400','bg-sky-500/10');
    for(const b of list.querySelectorAll('button,select'))b.disabled=true;
    const saving=add(selected.parentElement,'p','Saving your answer…','text-sm text-sky-200');
    saving.setAttribute('role','status');
    status('Saving your answer…');
    return true;
  }
  function showPendingPage(selected,page){
    const list=$('exercise-questions-list');
    if(!list||!selected||!list.contains(selected))return null;
    const originalLabel=selected.textContent;
    const controls=[...list.querySelectorAll('button,select')].map(b=>[b,b.disabled]);
    const keepFocus=document.activeElement===selected;
    selected.textContent='Loading…';
    selected.setAttribute('aria-busy','true');
    for(const [button] of controls)button.disabled=true;
    status('Loading page '+page+'…');
    return ()=>{
      if(!list.contains(selected))return false;
      for(const [button,wasDisabled] of controls)button.disabled=wasDisabled;
      selected.textContent=originalLabel;
      selected.removeAttribute('aria-busy');
      if(keepFocus&&document.activeElement===document.body&&selected.getClientRects().length)selected.focus({preventScroll:true});
      return true;
    };
  }
  async function run(body,pendingButton=null){
    if(busy||!uid())return null;
    const u=uid(),g=generation;let failure=null,pageLoaded=false,expired=false;busy=true;
    if(body.action==='resume'){resumeLoading=true;resumeFailure='';}
    const restorePage=body.action==='page'?showPendingPage(pendingButton,body.page):null;
    if(!restorePage&&(body.action!=='answer'||!showPendingAnswer(pendingButton)))render();
    try{
      const data=await request(body,u);
      if(g!==generation||!ownerMatches(u))return null;
      if(data.expired===true){expired=true;showExpired();failure=expiryMessage;return null;}
      if(body.action==='resume'){resumeChecked=true;resumeFailure='';}
      if(data.attempt!==state?.attempt)expanded.clear();
      state=data;pickerOpen=false;scheduleExpiry(state,u,g);
      archiveMistakes(state,u);
      if(data.subject){lastSubject=data.subject;lastType=data.type;selectedGateSubject=data.subject;selectedQuizMode=data.type;}
      if(body.action==='answer')expanded.add(body.position);
      if(state.attempt){const n=state.answered||0;set('home-exercise-progress',n+' / 50');set('ve-home-review-pct',Math.round(n*2)+'%');bar('ve-home-review-bar',n*2);}
      if(body.action==='answer'||body.action==='start'){statsAt=0;statsRevision++;if(state?.completed)refreshStats(true);}
      pageLoaded=body.action==='page';
      return data;
    }catch(e){if(g===generation&&ownerMatches(u)){failure=e.message||'Could not load Quiz.';if(body.action==='resume'&&!state?.attempt)resumeFailure=failure;showToast(failure);}return null;}
    finally{if(g===generation){busy=false;if(body.action==='resume')resumeLoading=false;if(!restorePage||pageLoaded||expired||!restorePage())render();if(failure)status(failure);}}
  }
  function picker(){
    if(!resumeChecked||resumeLoading||resumeFailure){showToast('Check your saved Quiz first.');return;}if(busy||locked()){showToast('Finish the current set before choosing another.');return;}
    pickerOpen=true;selectedGateSubject=null;selectedQuizMode=null;veSyncQuizModes();syncGatePickerUI(selectedGateSubject);render();status('Select a subject and quiz type.');
  }
  function locked(){return !!(state?.attempt&&!state.completed);}
  async function enter(){if(!use(getActiveUser()))return;pickerOpen=false;await run({action:'resume',page:state?.page||1});}
  async function start(subject,type){if(!['EE','ESAS','MATH'].includes(subject)||!['THEORY','SOLVING','MIXED'].includes(type)){showToast('Choose a subject and question type.');return;}if(!resumeChecked||resumeLoading||resumeFailure){showToast('Check your saved Quiz first.');return;}if(locked()){showToast('Finish the current set first.');return;}lastSubject=subject;lastType=type;await run({action:'start',subject,type,page:1});}
  async function newSet(){if(locked())return showToast('Finish the current set first.');if(!lastSubject||!lastType)return picker();return start(lastSubject,lastType);}
  async function go(page,selected){
    if(busy||!state?.attempt||page<1||page>state.pages||page===state.page)return;
    const u=uid(),g=generation;
    const pageData=await run({action:'page',attempt:state.attempt,page},selected);
    const head=$('exercise-deck-header-card');
    if(!pageData||g!==generation||!ownerMatches(u)||!head?.getClientRects().length)return;
    const target=$('exercise-level-label')||head;
    target.tabIndex=-1;target.focus({preventScroll:true});
    const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    head.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
  }
  async function answer(position,choice,selected){if(!locked())return;await run({action:'answer',attempt:state.attempt,page:state.page,position,choice},selected);}
  async function refreshStats(force=false){
    if(!uid())return;
    const u=uid(),g=generation;
    if(statsTask){if(!force)return statsTask;return statsTask.then(()=>{if(g===generation&&ownerMatches(u))return refreshStats(true);});}
    if(!force&&stats?.uid===u&&Date.now()-statsAt<30000){paintStats();return;}
    const revision=statsRevision;
    statsTask=request({action:'stats'},u).then(data=>{if(g!==generation||!ownerMatches(u)||revision!==statsRevision)return;stats={uid:u,data};statsAt=Date.now();set('ve-secure-stats-status','Based on completed server-graded quizzes. Legacy results are retained separately.');paintStats();syncRatingDisplay(getActiveUser());}).catch(()=>{if(g===generation&&ownerMatches(u))set('ve-secure-stats-status','Verified Quiz statistics unavailable. Legacy estimates are not certified.');}).finally(()=>{if(g===generation)statsTask=null;});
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

  function reset(){stopExpiryTimer();generation++;statsRevision++;busy=false;resumeChecked=false;resumeLoading=false;resumeFailure='';state=null;stats=null;statsAt=0;statsTask=null;pickerOpen=false;lastSubject=null;lastType=null;expanded.clear();const list=$('exercise-questions-list');if(list)list.replaceChildren();}
  globalThis.veSecureQuiz={use,locked,render,enter,start,newSet,picker,refreshStats,subjectStats,breakdown,reset,paintProgress};
})();
