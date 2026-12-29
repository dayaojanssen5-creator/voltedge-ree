(async function(){
  const scripts=new Map();
  function loadScript(src){
    if(scripts.has(src))return scripts.get(src);
    const task=new Promise((resolve,reject)=>{
      const tag=document.createElement('script');tag.src=src;
      tag.onload=()=>resolve();
      tag.onerror=()=>{tag.remove();reject(new Error('Could not load '+src));};
      document.body.append(tag);
    }).catch(err=>{scripts.delete(src);throw err;});
    scripts.set(src,task);return task;
  }
  let vaultPromise;
  globalThis.veVaultReady=false;
  globalThis.veEnsureVault=()=>{
    if(vaultPromise)return vaultPromise;
    vaultPromise=Promise.all([
      loadScript('/data/vault.js?v=vault-example-cleanup-1'),
      ...['ee','esas','math'].map(cat=>loadScript('/data/formula-guides/'+cat+'.js?v=persistent-timer-1')),
      loadScript('/js/formula-guide-renderer.js?v=vault-example-cleanup-1'),loadScript('/js/vault-practice.js?v=vault-example-cleanup-1')
    ]).then(()=>{globalThis.veVaultReady=true;}).catch(error=>{vaultPromise=null;throw error;});
    return vaultPromise;
  };
  try{
    await Promise.all([
      loadScript('/js/scan-access.js?v=scan-retired-1'),
      loadScript('/js/study-solution.js?v=study-format-1').catch(()=>{})
    ]);
    await loadScript('/js/secure-quiz.js?v=mobile-picker-1');
    await loadScript('/js/app.js?v=vault-example-cleanup-1');
    // Analytics assets are needed only after the Analytics tab is opened.
    const analytics=document.getElementById('tab-analytics');
    if(analytics){
      let loadingAnalytics=false,analyticsLoaded=false;
      const ensureAnalytics=()=>{
        if(analyticsLoaded||loadingAnalytics||analytics.classList.contains('hidden'))return;
        loadingAnalytics=true;
        Promise.all([loadScript('/js/analytics-panel.js?v=mobile-title-1'),loadScript('/js/analytics-vault.js?v=1')])
          .then(()=>{analyticsLoaded=true;observer.disconnect();})
          .catch(error=>console.warn('Analytics module unavailable:',error.message))
          .finally(()=>{loadingAnalytics=false;});
      };
      const observer=new MutationObserver(ensureAnalytics);
      observer.observe(analytics,{attributes:true,attributeFilter:['class']});
      ensureAnalytics();
    }

    // Optional modules cannot prevent sign-in or Home from rendering.
    for(const [src,ready] of [
      ['/js/owner-users.js',()=>{}],
      ['/js/board-pilot.js?v=analytics-review-1',()=>globalThis.veShowBoardPilot?.()],
      ['/js/mock-monitor.js?v=owner-mock-1',()=>globalThis.veRefreshMockMonitor?.()]
    ])loadScript(src).then(ready).catch(error=>console.warn('Optional section unavailable:',error.message));
    setInterval(()=>{const u=getActiveUser();if(u&&veExpireDeck(u)){persistUserProfile(u).catch(()=>{});updateExerciseProgressUI(u);if(!document.getElementById('tab-quiz')?.classList.contains('hidden'))renderExerciseQuestions(u);}},30000);
  }catch(error){
    console.error(error);const msg=document.getElementById('ve-session-message');if(msg)msg.textContent='Could not load VoltEdge. Check your connection and reload.';
    document.querySelector('.ve-session-spinner')?.setAttribute('hidden','');
    const actions=document.getElementById('ve-session-actions');if(actions){actions.hidden=false;actions.querySelectorAll('button')[1]?.remove();}
  }
})();
