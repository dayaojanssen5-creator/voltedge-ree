(async function(){
  window.__veV3InitialOptIn=new URLSearchParams(window.location.search).get('scan')==='v3';
  try{
    const views=await Promise.all(['/views/quiz.html?v=owner-mock-1','/views/mock-exam.html?v=owner-mock-1'].map(async url=>{const r=await fetch(url);if(!r.ok)throw Error('View unavailable');return r.text();}));
    for(let i=0;i<views.length;i++){const t=document.createElement('template');t.innerHTML=views[i].trim();const expected=i?'tab-mock':'tab-quiz';if(t.content.firstElementChild?.id!==expected)throw Error('Invalid view');document.getElementById(i?'ve-mock-mount':'ve-quiz-mount').replaceWith(t.content);}
    const loadScript=src=>new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src=src;tag.onload=resolve;tag.onerror=reject;document.body.append(tag);});
    await Promise.all(['/data/formula-guides/ee.js','/data/formula-guides/esas.js','/data/formula-guides/math.js','/js/formula-guide-renderer.js'].map(src=>loadScript(src+'?v=persistent-timer-1')));
    for(const src of ['/data/vault.js?v=source-review-1','/js/app.js?v=scan-v3-engineering-symbols-3','/js/owner-users.js','/js/board-pilot.js?v=owner-mock-1','/js/mock-monitor.js?v=owner-mock-1'])await new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src=src;tag.onload=resolve;tag.onerror=reject;document.body.append(tag);});
    setInterval(()=>{const u=getActiveUser();if(u&&veExpireDeck(u)){persistUserProfile(u).catch(()=>{});renderExerciseQuestions(u);}},30000);
  }catch(e){console.error(e);const msg=document.getElementById('ve-session-message');if(msg)msg.textContent='Could not load VoltEdge. Check your connection and reload.';document.querySelector('.ve-session-spinner')?.setAttribute('hidden','');const actions=document.getElementById('ve-session-actions');if(actions){actions.hidden=false;actions.querySelectorAll('button')[1]?.remove();}}
})();