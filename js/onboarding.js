/* A versioned, account-scoped introduction. No question or study state is changed. */
(() => {
  'use strict';
  const steps = [
    ['home','Home','Your daily review dashboard. Start a practice quiz, track your daily goal and see the countdown to your target exam.'],
    ['vault','Vault','Find formulas, engineering concepts and worked examples. Use it when you need to refresh a topic.'],
    ['train','Train','Build problem-solving skills with formula recall, problem setup, spaced review, speed drills and adaptive recovery.'],
    ['quiz','Quiz','Practice EE, ESAS and Mathematics questions or take the weekly mock exam to test your knowledge.'],
    ['analytics','Analytics','Track quiz and mock exam performance separately, identify weak topics and estimate your exam readiness.']
  ];
  let context, account, dialog, index, initialFocus, saving = false;
  const key = uid => 've-intro-v1:' + uid;
  const seen = uid => { try { return localStorage.getItem(key(uid)) === 'done'; } catch { return false; } };
  function render() {
    const [tab,title,desc]=steps[index];
    dialog.querySelector('[data-intro-title]').textContent=title;
    dialog.querySelector('[data-intro-description]').textContent=desc;
    dialog.querySelector('[data-intro-count]').textContent=(index+1)+' / '+steps.length;
    for(const b of dialog.querySelectorAll('[data-intro-tab]')){
      if(b.dataset.introTab===tab)b.setAttribute('aria-current','step');
      else b.removeAttribute('aria-current');
    }
    dialog.querySelector('[data-intro-back]').disabled=index===0;
    dialog.querySelector('[data-intro-next]').textContent=index===steps.length-1?'Finish':'Next';
  }
  function reset(){
    if(dialog){dialog.close();dialog.remove();dialog=null;}
    account=null;context=null;saving=false;
  }
  function finish(){
    if(!dialog)return;
    const uid=account, ctx=context, user=ctx?.getUser();
    dialog.close();dialog.remove();dialog=null;
    if(initialFocus?.isConnected)initialFocus.focus({preventScroll:true});
    if(!uid||user?.id!==uid)return;
    try{localStorage.setItem(key(uid),'done');}catch{}
    if(user.user_metadata?.ve_intro_v1==='done'||saving)return;
    saving=true;
    Promise.resolve().then(()=>ctx.save(uid)).catch(()=>false).finally(()=>{if(context===ctx)saving=false;});
  }
  function open(){
    const user=context?.getUser();
    if(!user?.id||dialog||!document.getElementById('main-app-shell')||document.getElementById('main-app-shell').classList.contains('hidden'))return;
    account=user.id;index=0;initialFocus=document.activeElement;
    dialog=document.createElement('dialog');dialog.id='ve-intro-dialog';dialog.setAttribute('aria-labelledby','ve-intro-heading');dialog.setAttribute('aria-describedby','ve-intro-description');
    dialog.innerHTML='<div class="ve-intro-header"><h2 id="ve-intro-heading">Welcome to VoltEdge REE</h2><button type="button" data-intro-skip>Skip tour</button></div><p class="ve-intro-subtitle">Get to know your study tools.</p><div class="ve-intro-tabs" aria-label="Walkthrough steps"></div><div class="ve-intro-detail" aria-live="polite"><span data-intro-count></span><h3 data-intro-title></h3><p id="ve-intro-description" data-intro-description></p></div><div class="ve-intro-actions"><button type="button" data-intro-back>Back</button><button type="button" data-intro-next autofocus>Next</button></div>';
    const nav=document.querySelector('nav[aria-label="Study navigation"]');
    for(const [i,[tab,title]] of steps.entries()){
      const b=document.createElement('button');b.type='button';b.dataset.introTab=tab;
      const icon=nav?.querySelector('[data-tab="'+tab+'"] svg');if(icon)b.append(icon.cloneNode(true));
      const label=document.createElement('span');label.textContent=title;b.append(label);
      b.onclick=()=>{index=i;render();};dialog.querySelector('.ve-intro-tabs').append(b);
    }
    dialog.querySelector('[data-intro-back]').onclick=()=>{if(index>0){index--;render();}};
    dialog.querySelector('[data-intro-next]').onclick=()=>{if(index<steps.length-1){index++;render();}else finish();};
    dialog.querySelector('[data-intro-skip]').onclick=finish;
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish();});
    document.body.append(dialog);render();dialog.showModal();
  }
  globalThis.veIntro={
    bind(ctx){
      reset();context=ctx;
      const user=ctx.getUser();
      if(user?.id&&user.user_metadata?.ve_intro_v1==='pending'&&!seen(user.id)&&ctx.canAuto()&&!document.querySelector('dialog[open]'))open();
    },
    reset, open
  };
  document.getElementById('ve-tour-replay')?.addEventListener('click',open);
})();
