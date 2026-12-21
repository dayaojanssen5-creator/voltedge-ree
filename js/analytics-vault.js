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
      'transformer': ['transformers'],
      'electronics': ['electronics and industrial electronics'],
      'instrumentation': ['electric instruments'],
      'electrical measurements': ['electric instruments'],
      'power system faults': ['symmetrical three-phase fault current'],
      'power system protection': ['differential protection','distance relay'],
      'protection': ['differential protection','distance relay'],
      'distribution systems': ['power systems and distribution'],
      'magnetic circuits': ["Magnetic Circuit Ohm's Law & Reluctance","Magnetic material and energy"],
      'electromagnetic induction': ['Faraday induction and motional EMF','Lenz law and magnetic polarity'],
      'transmission lines': ['power systems and distribution'],
      'power transmission': ['power systems and distribution'],
      'magnetism': ['electromagnetics'],
      'power generation': ['power plant and substation engineering'],
      'ac networks': ['electric circuits 2'],
      'control systems': ['feedback control systems'],
      'capacitors': ['Capacitor combinations and pressure']
    },
    ESAS: {
      'thermal engineering': ['thermodynamics'],
      'fluid mechanics': ['fluids'],
      'engineering economy': ['engineering economics', 'economics'],
      'strength of materials': ['Strength of Materials: Axial Stress, Strain & Hooke\'s Law'],
      'mechanics of materials': ['fundamentals of deformable bodies'],
      'computer fundamentals': ['computer fundamentals and programming'],
      'project management': ['technopreneurship and project management'],
      'electronics and communications': ['electronic communication and electronics'],
      'environmental engineering': ['chemistry and environmental science']
    },
    MATH: {
      'integral calculus': ['calculus 2 integral', 'definite integral'],
      'calculus 2': ['calculus 2 integral', 'definite integral'],
      'differential calculus': ['calculus 1 differential'],
      'calculus 1': ['calculus 1 differential'],
      'complex algebra': ['algebra and complex numbers'],
      'analytic geometry': ['analytic geometry'],
      'vector analysis': ['gradient and directional derivative','divergence and curl of a vector field'],
      'numerical integration': ['composite trapezoidal quadrature','composite simpson one-third quadrature'],
      'laplace transforms': ['transforms'],
      'sequences and series': ['Series']
    }
  };
  const theoryOnly = { 'EE|transient circuits': true };
  const kindAliases = {
    'EE|transient circuits|solving':['RC & RL First-Order Transient Response'],
    'EE|power system protection|solving':['Current transformer ratio (ideal)'],
    'ESAS|digital logic|solving':['Unsigned binary positional value']
  };
  // The existing canonical op-amp formula covers EE and ESAS. No generic cross-subject fallback.
  const sharedReference = {'EE|operational amplifiers|solving':{cat:'ESAS',title:'Operational Amplifier Gain (Inverting & Non-Inverting)'}};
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
    const cross = sharedReference[subject+'|'+name+'|'+kind];
    if(cross){
      const row=veVaultData.find(item=>item.cat===cross.cat && !veLabsFormulaItems.has(item) && item.type===type && normal(item.title)===normal(cross.title));
      if(row)return row;
    }
    const allowed = veVaultData.filter(item => item.cat === subject && !veLabsFormulaItems.has(item) &&
      (item.type || (isApplicableField(item.formula) ? 'FORMULA' : 'THEORY')) === type);
    const same = (label, item) => normal(item.title) === label || normal(veVaultTopic(item)) === label || normal(veHandbookTopic(item)) === label;
    const aliases=[...(kindAliases[subject+'|'+name+'|'+kind]||[]),...(Object.hasOwn(canonicalAliases[subject],name)&&(!theoryOnly[subject+'|'+name]||kind==='theory')?canonicalAliases[subject][name]:[])];
    const specific=kindAliases[subject+'|'+name+'|'+kind]||[];
    for(const label of specific){const item=allowed.find(x=>normal(x.title)===normal(label));if(item)return item;}
    const shared=globalThis.veKnowledgeIndex?.resolve(subject,type,[topic,...aliases]);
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
    if(entry.cat!==subject)showToast('Shared ESAS formula: also applies to EE operational amplifiers.');
    const b=backButton();
    if(b){b.textContent='← Back to '+(origin==='home'?'Home':origin==='train'?'Train':'Analytics');b.hidden=false;}
    return true;
  };
})();
