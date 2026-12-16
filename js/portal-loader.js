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
  // Owner practice UI and catalogue are not needed on Home or by regular accounts.
  let practicePromise=null,practiceGeneration=0;
  const ensurePractice=()=>{
    if(!practicePromise)practicePromise=loadScript('/data/vault-practice-index.js?v=1')
      .then(()=>loadScript('/js/vault-practice-preview.js?v=performance-2'))
      .catch(err=>{practicePromise=null;throw err;});
    return practicePromise;
  };
  const activeVault=()=>{const root=document.getElementById('tab-vault');return root&&!root.classList.contains('hidden')?root:null;};
  const stillOwner=uid=>!!uid&&currentAuthUser?.id===uid&&veCanUsePrivateFormulas();
  window.veClosePracticePreview=()=>{practiceGeneration++;};
  window.veRenderSmartGuideLibrary=function lazyGuides(reset=false){
    const root=document.getElementById('ve-smart-guide-library'),uid=currentAuthUser?.id;
    if(!root||!stillOwner(uid)||activeVault()?.dataset.vaultView!=='GUIDES')return;
    const generation=practiceGeneration;
    const current=()=>generation===practiceGeneration&&stillOwner(uid)&&activeVault()?.dataset.vaultView==='GUIDES'&&root.isConnected&&!root.classList.contains('hidden');
    const status=document.createElement('p');status.setAttribute('role','status');status.className='text-sm text-slate-300';status.textContent='Loading Smart Guides…';root.replaceChildren(status);
    ensurePractice().then(()=>{
      if(current()&&window.veRenderSmartGuideLibrary!==lazyGuides)window.veRenderSmartGuideLibrary(reset);
    }).catch(()=>{
      if(!current())return;
      status.textContent='Could not load Smart Guides. ';
      const retry=document.createElement('button');retry.type='button';retry.className='underline text-amber-300';retry.textContent='Retry';retry.onclick=()=>window.veRenderSmartGuideLibrary(reset);status.append(retry);
    });
  };
  window.veOpenVaultPracticePreview=function lazyPractice(cat,title,trigger=document.activeElement){
    const uid=currentAuthUser?.id,view=activeVault()?.dataset.vaultView;
    if(!stillOwner(uid)||!view||!['EE','ESAS','MATH'].includes(cat))return;
    const generation=++practiceGeneration;
    const current=()=>generation===practiceGeneration&&stillOwner(uid)&&activeVault()?.dataset.vaultView===view&&(!trigger||trigger.isConnected);
    trigger?.setAttribute('aria-busy','true');
    return ensurePractice().then(()=>{
      if(current()&&window.veOpenVaultPracticePreview!==lazyPractice)return window.veOpenVaultPracticePreview(cat,title,trigger);
    }).catch(()=>{if(current())showToast('Could not load practice. Please try again.');})
      .finally(()=>trigger?.removeAttribute('aria-busy'));
  };
  try{
    // Quiz markup remains eager until its synchronous initialization is decoupled.
    const readView=async(url,id)=>{const response=await fetch(url);if(!response.ok)throw Error('View unavailable');const t=document.createElement('template');t.innerHTML=(await response.text()).trim();if(t.content.firstElementChild?.id!==id)throw Error('Invalid view');return t.content.firstElementChild;};
    const quiz=await readView('/views/quiz.html?v=owner-mock-1','tab-quiz');
    document.getElementById('ve-quiz-mount').replaceWith(quiz);
    // Keep a lightweight route target; board-pilot itself requires the full view.
    const mockStub=document.createElement('section');mockStub.id='tab-mock';mockStub.className='hidden space-y-3.5';
    const mockStatus=document.createElement('div');mockStatus.id='ve-board-pilot';mockStatus.setAttribute('role','status');mockStatus.className='text-sm text-slate-300 p-3';
    mockStub.append(mockStatus);document.getElementById('ve-mock-mount').replaceWith(mockStub);
    let mockPromise=null;
    const mockVisible=()=>!document.getElementById('tab-mock')?.classList.contains('hidden');
    const mockAllowed=()=>!!currentAuthUser?.id&&['owner','beta','regular'].includes(veAccountRole);
    const lazyMock=()=>{
      if(!mockAllowed()||!mockVisible())return;
      if(mockPromise)return mockPromise;
      mockStatus.textContent='Loading Mock Exam…';
      mockPromise=(async()=>{
        const view=await readView('/views/mock-exam.html?v=quiz-reopen-1','tab-mock');
        view.classList.toggle('hidden',!mockVisible());mockStub.replaceWith(view);
        try{
          await loadScript('/js/board-pilot.js?v=quiz-reopen-1');
          if(window.veShowBoardPilot===lazyMock)throw Error('Mock Exam initialization unavailable');
        }catch(error){mockStub.classList.toggle('hidden',view.classList.contains('hidden'));view.replaceWith(mockStub);throw error;}
        // Use the current authenticated account, not the account that requested the asset.
        if(mockAllowed())window.veShowBoardPilot();else window.veResetBoardPilot?.();
      })().catch(()=>{
        mockPromise=null;mockStatus.textContent='Could not load Mock Exam. ';
        const retry=document.createElement('button');retry.type='button';retry.className='underline text-amber-300';retry.textContent='Retry';retry.onclick=lazyMock;mockStatus.append(retry);
      });
      return mockPromise;
    };
    window.veShowBoardPilot=lazyMock;window.veResetBoardPilot=()=>{};
    // App initialization depends on these scripts; preserve execution order.
    const core=['/js/formula-guide-renderer.js?v=persistent-timer-1','/data/vault.js?v=reader-5','/js/scan-access.js?v=owner-scan-lock-1','/js/app.js?v=performance-2','/js/owner-users.js','/js/mock-monitor.js?v=owner-mock-1'];
    // Downloads may overlap; app still starts only after all required definitions are available.
    for(const src of core)await loadScript(src);
    setInterval(()=>{const u=getActiveUser();if(u&&veExpireDeck(u)){persistUserProfile(u).catch(()=>{});renderExerciseQuestions(u);}},30000);
  }catch(e){console.error(e);const msg=document.getElementById('ve-session-message');if(msg)msg.textContent='Could not load VoltEdge. Check your connection and reload.';document.querySelector('.ve-session-spinner')?.setAttribute('hidden','');const actions=document.getElementById('ve-session-actions');if(actions){actions.hidden=false;actions.querySelectorAll('button')[1]?.remove();}}
})();