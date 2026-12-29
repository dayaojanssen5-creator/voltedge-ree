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
      loadScript('/experimental/data/vault.js?v=knowledge-hints-1'),
      ...['ee','esas','math'].map(cat=>loadScript('/experimental/data/formula-guides/'+cat+'.js?v=persistent-timer-1')),
      loadScript('/experimental/js/formula-guide-renderer.js?v=knowledge-hints-1'),loadScript('/experimental/js/volt-train-bank.js?v=qa7-2'),loadScript('/experimental/js/vault-practice.js?v=knowledge-hints-1')
    ]).then(()=>{globalThis.veVaultReady=true;}).catch(error=>{vaultPromise=null;throw error;});
    return vaultPromise;
  };
  try{
    await Promise.all([
      loadScript('/experimental/js/scan-access.js?v=retired-1'),
      loadScript('/experimental/js/study-solution.js?v=study-format-1').catch(()=>{}),
      // These modules only register functions and static metadata at load time.
      // They can download together, but app.js must execute after all required modules.
      loadScript('/experimental/js/secure-quiz.js?v=mobile-picker-1'),
      loadScript('/experimental/js/knowledge-index.js?v=2')
    ]);
    await loadScript('/experimental/js/app.js?v=knowledge-hints-1');
    await loadScript('/experimental/js/progress-sync.js?v=phase5-sync-1').catch(()=>{});
    loadScript('/experimental/js/vault-illustrations.js?v=knowledge-hints-1').catch(error=>console.warn('Interactive diagrams unavailable:',error.message)).then(()=>loadScript('/experimental/js/study-dashboard.js?v=3')).catch(error=>console.warn('Study dashboard unavailable:',error.message));
    loadScript('/experimental/js/analytics-vault.js?v=phase5-3').catch(error=>console.warn('Vault links unavailable:',error.message));
    loadScript('/experimental/js/study-plan.js?v=phase5-sync-1').catch(error=>{const panel=document.getElementById('ve-study-plan');if(panel)panel.textContent='Study Plan unavailable. Reload to retry.';});
    // Load training only when opened.
    const train=document.getElementById('tab-train');
    if(train){
      let busy=false,loaded=false;
      const ensure=async()=>{if(busy||loaded||train.classList.contains('hidden'))return;busy=true;
        try{await loadScript('/experimental/js/volt-train-bank.js?v=qa7-2');await loadScript('/experimental/js/volt-train.js?v=knowledge-hints-1');loaded=true;observer.disconnect();}
        catch{const panel=document.getElementById('ve-train-root');panel.textContent='Training could not load. Leave and reopen Train to retry.';}
        finally{busy=false;}
      };
      const observer=new MutationObserver(ensure);observer.observe(train,{attributes:true,attributeFilter:['class']});ensure();
    }
    // Analytics assets are needed only after the Analytics tab is opened.
    const analytics=document.getElementById('tab-analytics');
    if(analytics){
      const panel=document.getElementById('ve-analytics-panel');
      let loadingAnalytics=false,analyticsLoaded=false;
      function showAnalyticsStatus(message,retry){
        if(!panel)return;
        const status=document.createElement('p');status.className='vea-sub vea-load';status.setAttribute('role','status');status.textContent=message;
        panel.replaceChildren(status);
        if(retry){
          const button=document.createElement('button');button.type='button';button.className='vea-action';button.textContent='Try again';
          button.addEventListener('click',retry);panel.append(button);
        }
      }
      const ensureAnalytics=()=>{
        if(analyticsLoaded||loadingAnalytics||analytics.classList.contains('hidden'))return;
        loadingAnalytics=true;
        showAnalyticsStatus('Loading assessment analytics…');
        // Optional Vault links must not block the verified assessment dashboard.
        loadScript('/experimental/js/analytics-vault.js?v=phase5-3').catch(error=>console.warn('Vault links unavailable:',error.message));
        loadScript('/experimental/js/analytics-panel.js?v=qa7-2')
          .then(()=>{
            if(!analytics.classList.contains('vea-enhanced')){
              showAnalyticsStatus('Analytics could not initialize. Reload to retry.',()=>location.reload());
              return;
            }
            analyticsLoaded=true;observer.disconnect();
          })
          .catch(error=>{
            console.warn('Analytics module unavailable:',error.message);
            showAnalyticsStatus('Analytics could not load. Check your connection and try again.',ensureAnalytics);
          })
          .finally(()=>{loadingAnalytics=false;});
      };
      const observer=new MutationObserver(ensureAnalytics);
      observer.observe(analytics,{attributes:true,attributeFilter:['class']});
      ensureAnalytics();
    }

    // Optional modules cannot prevent sign-in or Home from rendering.
    for(const [src,ready] of [
      ['/experimental/js/owner-users.js',()=>{}],
      ['/experimental/js/board-pilot.js?v=phase5-1',()=>globalThis.veShowBoardPilot?.()],
      ['/experimental/js/mock-monitor.js?v=owner-mock-1',()=>globalThis.veRefreshMockMonitor?.()]
    ])loadScript(src).then(ready).catch(error=>console.warn('Optional section unavailable:',error.message));
    setInterval(()=>{const u=getActiveUser();if(u&&veExpireDeck(u)){persistUserProfile(u).catch(()=>{});updateExerciseProgressUI(u);if(!document.getElementById('tab-quiz')?.classList.contains('hidden'))renderExerciseQuestions(u);}},30000);
  }catch(error){
    console.error(error);const msg=document.getElementById('ve-session-message');if(msg)msg.textContent='Could not load VoltEdge. Check your connection and reload.';
    document.querySelector('.ve-session-spinner')?.setAttribute('hidden','');
    const actions=document.getElementById('ve-session-actions');if(actions){actions.hidden=false;actions.querySelectorAll('button')[1]?.remove();}
  }
})();
