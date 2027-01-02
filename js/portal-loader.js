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
      loadScript('/data/vault.js?v=public-vault-20261230'),
      ...['ee','esas','math'].map(cat=>loadScript('/data/formula-guides/'+cat+'.js?v=persistent-timer-1')),
      loadScript('/js/formula-guide-renderer.js?v=persistent-timer-1'),loadScript('/js/vault-practice.js?v=volt-train-20270102')
    ]).then(()=>{globalThis.veVaultReady=true;}).catch(error=>{vaultPromise=null;throw error;});
    return vaultPromise;
  };
  try{
    await Promise.all([
      loadScript('/js/scan-access.js?v=retired-scan-20261230'),
      loadScript('/js/study-solution.js?v=study-format-1').catch(()=>{})
    ]);
    await loadScript('/js/secure-quiz.js?v=stats-coalesce-20261230');
    await loadScript('/js/login-streak.js?v=1');
    await loadScript('/js/app.js?v=streak-logout-20270102');
    // Load training only when opened.
    const train=document.getElementById('tab-train');
    if(train){
      let busy=false,loaded=false;
      const ensure=async()=>{if(busy||loaded||train.classList.contains('hidden'))return;busy=true;
        try{await loadScript('/js/volt-train-bank.js?v=3');await loadScript('/js/volt-train.js?v=20270102-neutral-chevron');loaded=true;observer.disconnect();}
        catch{const panel=document.getElementById('ve-train-root');panel.textContent='Training could not load. Leave and reopen Train to retry.';}
        finally{busy=false;}
      };
      const observer=new MutationObserver(ensure);observer.observe(train,{attributes:true,attributeFilter:['class']});ensure();
    }
    // Analytics assets are needed only after the Analytics tab is opened.
    const analytics=document.getElementById('tab-analytics');
    if(analytics){
      let loadingAnalytics=false,analyticsLoaded=false;
      const ensureAnalytics=()=>{
        if(analyticsLoaded||loadingAnalytics||analytics.classList.contains('hidden'))return;
        loadingAnalytics=true;
        Promise.all([loadScript('/js/analytics-panel.js?v=site-palette-1'),loadScript('/js/analytics-vault.js?v=1')])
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
      ['/js/owner-users.js?v=compact-20270102',()=>{}],
      ['/js/board-pilot.js?v=mock-status-coalesce-1',()=>globalThis.veShowBoardPilot?.()],
      ['/js/mock-monitor.js?v=owner-mock-1',()=>globalThis.veRefreshMockMonitor?.()]
    ])loadScript(src).then(ready).catch(error=>console.warn('Optional section unavailable:',error.message));
    setInterval(()=>{const u=getActiveUser();if(u&&veExpireDeck(u)){persistUserProfile(u).catch(()=>{});updateExerciseProgressUI(u);if(!document.getElementById('tab-quiz')?.classList.contains('hidden'))renderExerciseQuestions(u);}},30000);
  }catch(error){
    console.error(error);const msg=document.getElementById('ve-session-message');if(msg)msg.textContent='Could not load VoltEdge. Check your connection and reload.';
    document.querySelector('.ve-session-spinner')?.setAttribute('hidden','');
    const actions=document.getElementById('ve-session-actions');if(actions){actions.hidden=false;actions.querySelectorAll('button')[1]?.remove();}
  }
})();
