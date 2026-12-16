(async function(){
  const loaded=new Map();
  // Dynamic classic scripts with async=false download concurrently and execute in insertion order.
  function loadScript(src){
    if(loaded.has(src))return loaded.get(src);
    const promise=new Promise((resolve,reject)=>{
      const tag=document.createElement('script');tag.async=false;tag.src=src;
      tag.onload=resolve;tag.onerror=()=>{tag.remove();reject(Error('Could not load '+src));};
      document.body.append(tag);
    });
    loaded.set(src,promise);promise.catch(()=>{if(loaded.get(src)===promise)loaded.delete(src);});
    return promise;
  }
  let detailPromise=null,detailReady=false;
  const detailSources=[
    '/data/formula-guides/ee.js?v=persistent-timer-1',
    '/data/formula-guides/esas.js?v=persistent-timer-1',
    '/data/formula-guides/math.js?v=persistent-timer-1',
    '/data/formula-symbols.js?v=glossary-1',
    '/data/vault-equation-labels.js?v=1'
  ];
  window.veVaultDetailReady=()=>detailReady;
  window.veEnsureVaultDetailAssets=()=>{
    if(!detailPromise)detailPromise=Promise.all(detailSources.map(loadScript)).then(()=>{detailReady=true;}).catch(err=>{detailPromise=null;throw err;});
    return detailPromise;
  };
  try{
    const views=await Promise.all(['/views/quiz.html?v=owner-mock-1','/views/mock-exam.html?v=quiz-reopen-1'].map(async url=>{const r=await fetch(url);if(!r.ok)throw Error('View unavailable');return r.text();}));
    for(let i=0;i<views.length;i++){const t=document.createElement('template');t.innerHTML=views[i].trim();const expected=i?'tab-mock':'tab-quiz';if(t.content.firstElementChild?.id!==expected)throw Error('Invalid view');document.getElementById(i?'ve-mock-mount':'ve-quiz-mount').replaceWith(t.content);}
    // App initialization depends on these scripts; preserve execution order.
    const core=['/js/formula-guide-renderer.js?v=persistent-timer-1','/data/vault.js?v=reader-5','/data/vault-practice-index.js?v=1','/js/scan-access.js?v=owner-scan-lock-1','/js/vault-practice-preview.js?v=performance-2','/js/app.js?v=performance-2','/js/owner-users.js','/js/board-pilot.js?v=quiz-reopen-1','/js/mock-monitor.js?v=owner-mock-1'];
    // Downloads may overlap; app still starts only after all required definitions are available.
    for(const src of core)await loadScript(src);
    setInterval(()=>{const u=getActiveUser();if(u&&veExpireDeck(u)){persistUserProfile(u).catch(()=>{});renderExerciseQuestions(u);}},30000);
  }catch(e){console.error(e);const msg=document.getElementById('ve-session-message');if(msg)msg.textContent='Could not load VoltEdge. Check your connection and reload.';document.querySelector('.ve-session-spinner')?.setAttribute('hidden','');const actions=document.getElementById('ve-session-actions');if(actions){actions.hidden=false;actions.querySelectorAll('button')[1]?.remove();}}
})();