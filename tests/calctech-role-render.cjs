const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const base=path.resolve(__dirname,'..');
const records=[];
for(const prefix of ['', 'experimental/']){
 const read=p=>fs.readFileSync(path.join(base,prefix+p),'utf8');
 const source=read('js/app.js');
 const slice=(a,b)=>{let i=source.indexOf(a),j=source.indexOf(b,i+1);assert(i>=0&&j>i,a);return source.slice(i,j);};
 const vault=vm.runInNewContext(read('data/vault.js')+';vaultData');
 const ctx=vm.createContext({veLabsFormulaItems:new Set(),document:{addEventListener(){}},currentAuthUser:{id:'synthetic-ui-only'},veAccountRole:'owner',veHandbookKey:i=>[i.cat,i.type,i.topic,i.title].join('|')});
 let code=slice('    function escapeHtml(s)','    function getScannedImageHashes()')+slice('    function veFormulaConditionText(','    function buildFormulaExtrasHtml(')+slice('    function isApplicableField(','    function cleanTheoryTextNode(')+slice('    function veVaultStudyText(','    function renderWorkedSolutions(')+source.match(/    function veCanUsePractice\(\)\{[^\n]+\}/)[0]+'\n'+source.match(/    function veCanUseEngineering\(\)\{[^\n]+\}/)[0]+'\n'+slice('    function veHandbookSection','    const VE_HANDBOOK_SHORTCUTS')+slice('    const VE_HANDBOOK_SHORTCUTS','    function veHandbookFormulaText')+slice('    function veHandbookFormulaText','    function veHandbookShortcutLayout')+slice('    function veHandbookShortcutLayout','    function veHandbookSolution')+slice('    const VE_CALTECH_SHORTCUT_EXAMPLES','    function veProjectileCalculatorTechnique')+slice('    function veHandbookExtras','    function veVaultLibraryVisible');
 vm.runInContext(code,ctx);
 vm.runInContext(read('js/formula-guide-renderer.js'),ctx);
 for(let c of ['ee','esas','math'])vm.runInContext(read('data/formula-guides/'+c+'.js'),ctx);
 vm.runInContext(read('js/vault-practice.js'),ctx);
 for(let role of ['owner','beta','regular']){
  ctx.veAccountRole=role;
  let counts={role,bundle:prefix||'stable',topics:0,techniques:0,shortcuts:0,solve:0,practice:0,holds:0,empty:0,examples:0};
  for(let item of vault.filter(i=>i.type==='FORMULA')){
   let h=ctx.veHandbookExtras(item);counts.topics++;
   assert(h.trim(),item.title);assert.doesNotMatch(h,/\bNaN\b|\bcasio\b/i,item.title);
   assert.doesNotMatch(h,/class="ve-handbook-section[^"]*" open/);
   if(h.includes('Calculator Technique · Canon'))counts.techniques++;
   if(h.includes('Shortcut formula'))counts.shortcuts++;
   if(h.includes('Canon F-789SGA · SOLVE'))counts.solve++;
   assert.doesNotMatch(h,/SOLVE Calculator Shortcut/);assert.ok((h.match(/Calculator Technique · Canon/g)||[]).length<=1);
   assert.doesNotMatch(h,/Calculation example \/ note/);
   if(h.includes('ve-handbook-example'))counts.examples++;
   if(h.includes('data-ve-practice-root')){
    assert(!h.includes('ve-handbook-example'),item.title+' duplicate calculation example alongside worked example');
    counts.practice++;
    assert(h.indexOf('data-ve-practice-action="sample"')<h.indexOf('data-ve-practice-action="'+(prefix&&h.includes('data-ve-practice-action="train"')?'train':'start')+'"'),item.title+' worked example before practice');
    assert(h.indexOf('data-ve-practice-root')<h.indexOf('Common Mistakes'),item.title+' practice before supporting mistakes');
   }
   if(item.phase1StudyReview!=='official-code-hold'){
    const essentials=h.indexOf('When to use &amp; variables');
    assert(essentials>=0,item.title+' essentials');
    for(const heading of ['Calculator Technique · Canon','SOLVE Calculator Shortcut']){
      if(h.includes(heading))assert(essentials<h.indexOf(heading),item.title+' essentials before calculator');
    }
    const support=h.indexOf('ve-handbook-support');
    if(support>=0)assert(h.indexOf('Common Mistakes')<support,item.title+' supporting tips last');
    if(item.title==='Series RLC Resonance & Quality Factor'&&prefix){
      const start=h.indexOf('ve-handbook-essentials'),end=h.indexOf('Calculator Technique · Canon');
      assert(h.slice(start,end).includes('ve-variable-list'));
      assert(!h.slice(start,end).includes('L H, C F, R Ω; fr locates'), 'redundant abbreviated RLC variable list');
    }
   }
   if(h.includes('Official PEC verification pending'))counts.holds++;
   if(role==='regular')assert(!h.includes('data-ve-practice-root')&&!h.includes('ve-advanced-diagram'),item.title);
   if(item.phase1StudyReview==='official-code-hold')assert(!h.includes('data-ve-practice-root')&&!h.includes('Calculator Technique · Canon'));
   records.push({bundle:prefix||'stable',role,title:item.title,html:h});
  }
  assert.deepEqual([counts.topics,counts.techniques,counts.shortcuts,counts.solve],[200,39,38,4]);
  assert.equal(counts.holds,10);
  if(role==='regular')assert(counts.examples>0,'regular accounts retain useful examples');else assert.equal(counts.examples,0,'no redundant example sections for practice-enabled accounts');assert.equal(counts.practice,role==='regular'?0:190);for(const item of vault.filter(i=>i.phase1StudyReview==='official-code-hold'))assert.equal(ctx.veVaultPracticeHtml(item),'');
  console.log(counts);
 }
}
assert.equal(records.length,1200); console.log('PASS: 1,200 role-specific formula card render cases.');
