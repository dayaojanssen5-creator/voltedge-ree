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
  let context, account, dialog, index, initialFocus, nav, target, originTab, saving = false;
  const highlight = "data-ve-intro-highlight";
  const key = uid => 've-intro-v1:' + uid;
  const seen = uid => { try { return localStorage.getItem(key(uid)) === 'done'; } catch { return false; } };
  function position(){
    if(!dialog||!target)return;
    const rect=target.getBoundingClientRect(), width=window.innerWidth, height=window.innerHeight;
    const panelWidth=Math.min(400,width-24), left=Math.max(12,Math.min(width-panelWidth-12,rect.left+rect.width/2-panelWidth/2));
    const below=height-rect.bottom-24, above=rect.top-24;
    const available=Math.max(below,above);
    const maxHeight=available>=180?available:height-24;
    dialog.style.setProperty('--ve-intro-left',left+'px');
    dialog.style.setProperty('--ve-intro-height',maxHeight+'px');
    const panelHeight=Math.min(dialog.scrollHeight+2,maxHeight);
    const top=available<180?Math.max(12,(height-panelHeight)/2):below>=180?rect.bottom+12:Math.max(12,rect.top-panelHeight-12);
    dialog.style.setProperty('--ve-intro-top',top+'px');
  }
  function close(){
    if(target)target.removeAttribute(highlight);
    target=null;nav=null;
    window.removeEventListener('resize',position);
    window.removeEventListener('scroll',position);
    if(dialog){dialog.close();dialog.remove();dialog=null;}
  }
  function render() {
    const [tab,title,desc]=steps[index];
    // Guide the actual page, not a simulated tab. This never starts an assessment.
    const reached=context.getTab?.()===tab||context.navigate?.(tab)!==false;
    dialog.querySelector('[data-intro-title]').textContent=title;
    dialog.querySelector('[data-intro-description]').textContent=desc+(reached?'':' This page could not open. You can retry after the tour.');
    dialog.querySelector('[data-intro-count]').textContent=(index+1)+' / '+steps.length;
    if(target)target.removeAttribute(highlight);
    target=nav.querySelector('[data-tab="'+tab+'"]');
    if(target)target.setAttribute(highlight,'');
    dialog.querySelector('[data-intro-back]').disabled=index===0;
    dialog.querySelector('[data-intro-next]').textContent=index===steps.length-1?'Finish':'Next';
    if(dialog.open)position();
  }
  function reset(){
    close();
    account=null;context=null;originTab=null;saving=false;
  }
  function finish(){
    if(!dialog)return;
    const uid=account, ctx=context, user=ctx?.getUser();
    close();
    if(!uid||user?.id!==uid)return;
    // Return to Home for first-time users, or the page from which the tour was replayed.
    if(originTab&&ctx.getTab?.()!==originTab)ctx.navigate?.(originTab);
    originTab=null;
    if(initialFocus?.isConnected)initialFocus.focus({preventScroll:true});
    try{localStorage.setItem(key(uid),'done');}catch{}
    if(user.user_metadata?.ve_intro_v1==='done'||saving)return;
    saving=true;
    Promise.resolve().then(()=>ctx.save(uid)).catch(()=>false).finally(()=>{if(context===ctx)saving=false;});
  }
  function open(){
    const user=context?.getUser();
    if(!user?.id||dialog||!document.getElementById('main-app-shell')||document.getElementById('main-app-shell').classList.contains('hidden'))return;
    nav=document.querySelector('nav[aria-label="Study navigation"]');
    if(!nav)return;
    account=user.id;index=0;initialFocus=document.activeElement;originTab=context.getTab?.()||"home";
    if(nav.getBoundingClientRect().bottom<0||nav.getBoundingClientRect().top>window.innerHeight)nav.scrollIntoView({block:'start',behavior:'instant'});
    dialog=document.createElement('dialog');dialog.id='ve-intro-dialog';dialog.setAttribute('aria-labelledby','ve-intro-heading');dialog.setAttribute('aria-describedby','ve-intro-description');
    dialog.innerHTML='<div class="ve-intro-header"><h2 id="ve-intro-heading">Quick start guide</h2><button type="button" data-intro-skip>Skip tour</button></div><div class="ve-intro-detail" aria-live="polite"><span data-intro-count></span><h3 data-intro-title></h3><p id="ve-intro-description" data-intro-description></p></div><div class="ve-intro-actions"><button type="button" data-intro-back>Back</button><button type="button" data-intro-next autofocus>Next</button></div>';
    dialog.querySelector('[data-intro-back]').onclick=()=>{if(index>0){index--;render();}};
    dialog.querySelector('[data-intro-next]').onclick=()=>{if(index<steps.length-1){index++;render();}else finish();};
    dialog.querySelector('[data-intro-skip]').onclick=finish;
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish();});
    document.body.append(dialog);render();dialog.showModal();position();
    window.addEventListener("resize",position);window.addEventListener("scroll",position,{passive:true});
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
