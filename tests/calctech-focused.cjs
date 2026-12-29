const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const read=p=>fs.readFileSync(p,'utf8');
for(const prefix of ['', 'experimental/']){
 const app=read(prefix+'js/app.js'),vault=vm.runInNewContext(read(prefix+'data/vault.js')+';vaultData');
 const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
 const ctx=vm.createContext({veLabsFormulaItems:new Set(),escapeHtml:esc,formatCalculatorText:esc,formatSolutionText:esc,veVaultStudyText:esc,veHandbookVisual:()=>'<p>Illustration</p>',veFormulaConditionText:(i,n)=>n,isApplicableField:s=>!!s});
 const slice=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b));
 const code=slice('    function veHandbookSection','    const VE_HANDBOOK_SHORTCUTS')+slice('    const VE_HANDBOOK_SHORTCUTS','    function veHandbookFormulaText')+slice('    function veHandbookFormulaText','    function veHandbookShortcutLayout')+slice('    function veHandbookShortcutLayout','    function veHandbookSolution')+slice('    const VE_CALTECH_SHORTCUT_EXAMPLES','    function veProjectileCalculatorTechnique')+slice('    function veHandbookExtras','    function veVaultLibraryVisible');
 vm.runInContext(code,ctx);
 const adv=vm.runInContext('VE_CALTECH_ADVANCED',ctx),tops=vm.runInContext('VE_TOP_SHORTCUTS',ctx);
 assert.equal(Object.keys(adv).length,35);assert.equal(Object.keys(tops).length,38);
 const formula=vault.filter(x=>x.type==='FORMULA');
 let technique=0,shortcut=0,solve=0;for(const item of formula){
  const h=ctx.veHandbookExtras(item);assert.doesNotMatch(h,/class="ve-handbook-section[^"]*" open/);
  assert.ok((h.match(/Calculator Technique · Canon/g)||[]).length<=1);assert.doesNotMatch(h,/SOLVE Calculator Shortcut/);
  if(adv[item.title]){technique++;assert.ok(h.includes('Calculator Technique · Canon'));for(const part of ['Why use it','Problem','Calculator input','Expected answer','Check','Reveal practice answer','physical keypress confirmation pending'])assert.ok(h.includes(part),item.title+' '+part);}
  if(h.includes('Shortcut formula'))shortcut++;
  if(item.solveGuide){solve++;assert.match(h,/Calculator Technique · Canon/);assert.match(h,/Canon F-789SGA · SOLVE/);}
  if(item.phase1StudyReview==='official-code-hold')assert.doesNotMatch(h,/Calculator Technique · Canon|SOLVE Calculator Shortcut|Shortcut formula/);
 }
 assert.equal(technique,35);assert.equal(shortcut,38);assert.equal(solve,4);
 assert.equal(ctx.veCalTechTechnique(formula.find(x=>x.title==="Ohm's law and basic DC power")),'');
 assert.equal(ctx.veCalTechTechnique({type:'FORMULA',title:'Unsigned binary positional value',phase1StudyReview:'official-code-hold'}),'');
 console.log(prefix||'stable',formula.length+' formula topics:',technique+' dedicated techniques, '+shortcut+' valid shortcut formulas, '+solve+' SOLVE tutorials; collapsed by default.');
}
