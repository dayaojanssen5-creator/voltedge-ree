(() => {
  'use strict';
  const subjects = new Set(['EE', 'ESAS', 'MATH']);
  const normal = value => String(value ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  const canonicalAliases = {
    EE: {
      'ac machines': ['induction motors', 'synchronous machines'],
      'ac machine': ['induction motors', 'synchronous machines'],
      'induction machines': ['induction motors'],
      'induction motor': ['induction motors'],
      'synchronous generators': ['synchronous machines'],
      'circuit analysis': ['circuits'],
      'dc circuits': ['electric circuits 1'],
      'ac circuits': ['electric circuits 2'],
      'ac circuit analysis': ['electric circuits 2'],
      'three phase circuits': ['electric circuits 3'],
      '3 phase circuits': ['electric circuits 3'],
      'power system analysis': ['power systems'],
      'transient circuits': ['transient continuity'],
      'engineering research methods': ['research methods'],
      'transformer': ['transformers']
    },
    ESAS: {
      'thermal engineering': ['thermodynamics'],
      'fluid mechanics': ['fluids'],
      'engineering economy': ['engineering economics', 'economics'],
      'mechanics of materials': ['fundamentals of deformable bodies']
    },
    MATH: {
      'integral calculus': ['calculus 2 integral', 'definite integral'],
      'calculus 2': ['calculus 2 integral', 'definite integral'],
      'differential calculus': ['calculus 1 differential'],
      'calculus 1': ['calculus 1 differential'],
      'complex algebra': ['algebra and complex numbers'],
      'analytic geometry': ['analytic geometry']
    }
  };
  const theoryOnly = { 'EE|transient circuits': true };
  let request = 0, returnState = null;
  const byId = id => document.getElementById(id);
  const onAnalytics = () => !byId('tab-analytics')?.classList.contains('hidden') && !!byId('tab-analytics');
  const onOrigin = origin => origin === 'home' || origin === 'train' ? !!byId('tab-'+origin) && !byId('tab-'+origin).classList.contains('hidden') : onAnalytics();
  const onVault = () => !byId('tab-vault')?.classList.contains('hidden') && !!byId('tab-vault');
  const userId = () => typeof getActiveUser === 'function' ? getActiveUser()?.id : undefined;
  function resolve(topic, subject, kind) {
    if (!subjects.has(subject) || !['solving','theory'].includes(kind) || !globalThis.veVaultReady) return null;
    const name = normal(topic);
    if (!name || name.length > 180) return null;
    const type = kind === 'theory' ? 'THEORY' : 'FORMULA';
    const allowed = veVaultData.filter(item => item.cat === subject && !veLabsFormulaItems.has(item) &&
      (item.type || (isApplicableField(item.formula) ? 'FORMULA' : 'THEORY')) === type);
    const same = (label, item) => normal(item.title) === label || normal(veVaultTopic(item)) === label || normal(veHandbookTopic(item)) === label;
    const shared=globalThis.veKnowledgeIndex?.resolve(subject,type,[topic,...(Object.hasOwn(canonicalAliases[subject],name)&&(!theoryOnly[subject+'|'+name]||kind==='theory')?canonicalAliases[subject][name]:[])]);
    if(shared){const exact=allowed.find(item=>veHandbookKey(item)===shared.row.id);if(exact)return exact;}
    const directTitle = allowed.find(item => normal(item.title) === name);
    if (directTitle) return directTitle;
    const matches = [name, ...((!theoryOnly[subject+'|'+name] || kind === 'theory') &&
      Object.hasOwn(canonicalAliases[subject],name) ? canonicalAliases[subject][name] : [])];
    for (const candidate of matches) {
      const section = allowed.filter(item => same(candidate,item));
      if (section.length) return section.sort(veHandbookSort)[0];
    }
    return null;
  }
  const noMatch = () => showToast('No direct Vault entry for this topic and question type yet.');
  function backButton() {
    const host = byId('ve-vault-back');
    if (!host) return null;
    let b = byId('ve-vault-analytics-back');
    if (b) return b;
    b = document.createElement('button');
    b.type = 'button';
    b.id = 've-vault-analytics-back';
    b.className = 've-vault-related-back';
    b.textContent = '← Back to Analytics';
    b.addEventListener('click', () => {
      const state = returnState;
      if (!state || state.uid !== userId()) return;
      clear();
      switchTab(state.origin);
      requestAnimationFrame(() => {
        if (!onOrigin(state.origin) || state.uid !== userId()) return;
        if (state.source?.isConnected) state.source.focus({preventScroll:true});
        window.scrollTo({top:state.scroll,behavior:'instant'});
      });
    });
    host.prepend(b);
    return b;
  }
  function clear() {
    returnState=null;
    const b=byId('ve-vault-analytics-back');
    if(b)b.hidden=true;
  }
  const vault = byId('tab-vault');
  if (vault && typeof MutationObserver === 'function') new MutationObserver(() => {
    if (!onVault() || returnState?.uid !== userId()) clear();
  }).observe(vault,{attributes:true,attributeFilter:['class']});
  globalThis.veHasAnalyticsVault = (topic, subject, kind) =>
    globalThis.veVaultReady ? !!resolve(topic,subject,kind) : null;
  globalThis.veOpenAnalyticsVault = async (topic,subject,kind,origin='analytics') => {
    const uid=userId();
    if(!['home','analytics','train'].includes(origin)||!uid || !onOrigin(origin) || typeof globalThis.veEnsureVault !== 'function') return false;
    const ticket=++request;
    const source=document.activeElement, scroll=window.scrollY||0;
    try {await globalThis.veEnsureVault();}
    catch {if(ticket===request&&uid===userId()&&onOrigin(origin))showToast('Vault could not load. Please try again.');return false;}
    if(ticket!==request||uid!==userId()||!onOrigin(origin))return false;
    const entry=resolve(topic,subject,kind);
    if(!entry){noMatch();return false;}
    returnState={uid,source,scroll,origin};
    switchTab('vault');
    if(!onVault()){clear();return false;}
    veRestoreVaultEntry({
      view:kind==='theory'?'KNOWLEDGE':'FORMULA',cat:entry.cat,
      topic:veHandbookGroup(entry),key:veHandbookKey(entry),search:'',title:entry.title
    });
    const b=backButton();
    if(b){b.textContent='← Back to '+(origin==='home'?'Home':origin==='train'?'Train':'Analytics');b.hidden=false;}
    return true;
  };
})();
