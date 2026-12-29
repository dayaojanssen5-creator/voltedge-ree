const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const read=p=>fs.readFileSync(p,'utf8');
function expression(s){
 return s.replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/').replace(/π/g,'Math.PI').replace(/√\(/g,'Math.sqrt(').replace(/ln\(/g,'Math.log(').replace(/e\^/g,'Math.E^').replace(/²/g,'**2').replace(/\^/g,'**');
}
const expected=[[3],[2],[5520],[0.755928946],[70.710678,63.661977],[7.5],[50.329],[.0020898068],[.5],[2.664],[1200],[.8,19.2],[4],[73000],[1126.82503],[150],[.015707963],[4],[40],[1/6],[4],[50],[.5],[8],[98],[.9],[1],[15],[1.2],[50],[120],[5.43656],[5],[156.96],[5,.4],[.03261978],[2.772588722],[6.931471806]];
const extraExpected=[[8],[4],[3],[8],[4]];
for(const prefix of ['', 'experimental/']){
 let app=read(prefix+'js/app.js');let ctx=vm.createContext({escapeHtml:s=>String(s).replace(/</g,'&lt;'),formatCalculatorText:String,formatSolutionText:String});
 const data=vm.runInNewContext(read(prefix+'data/vault.js')+'\n;vaultData');
 const {shortcuts,extra,solves,render,tech}=vm.runInContext(app.slice(app.indexOf('    function veHandbookSection'),app.indexOf('    const VE_HANDBOOK_SHORTCUTS'))+app.slice(app.indexOf('    const VE_CALTECH_SHORTCUT_EXAMPLES ='),app.indexOf('    function veProjectileCalculatorTechnique()'))+'\n;({shortcuts:VE_CALTECH_SHORTCUT_EXAMPLES,extra:VE_CALTECH_EXTRA_EXAMPLES,solves:VE_CALTECH_SOLVE_EXAMPLES,render:veCalTechExample,tech:veCalTechTechnique})',ctx);
 function verify(values,expected){assert.equal(Object.keys(values).length,expected.length);Object.entries(values).forEach(([title,r],i)=>{assert.ok(data.some(d=>d.title===title));const results=r.input.split(';').map(x=>vm.runInNewContext(expression(x.trim())));assert.equal(results.length,expected[i].length,title);results.forEach((v,j)=>assert.ok(Math.abs(v-expected[i][j])<=Math.max(1e-7,Math.abs(v)*0.00004),title+' calculated '+v+' expected '+expected[i][j]));for(const part of ['Problem','Calculator input','Expected answer','Check','Try it','Reveal practice answer'])assert.ok(render(r).includes(part),title+part);});}
 verify(shortcuts,expected);verify(extra,extraExpected);
 for(const item of data.filter(x=>x.solveGuide)){assert.ok(solves[item.title]);const h=ctx.veHandbookSolveCompact(item.solveGuide,item.title);for(const p of ['Problem','Idea','COMP','SHIFT','SOLVE','Continue [=]','Expected answer','Check','Avoid these mistakes','Try it','physical keypresses not tested'])assert.ok(h.includes(p),item.title+' '+p);}
 const roots=[50.32921210448704,200,30,12];data.filter(x=>x.solveGuide).forEach((item,i)=>assert.ok(Math.abs(vm.runInNewContext(expression(item.solveGuide.expression),{X:roots[i]}))<1e-8));
 if(prefix){let a=app.indexOf('const VE_TOP_SHORTCUTS'),b=app.indexOf('function veHandbookTopShortcut',a);let tops=vm.runInNewContext(app.slice(a,b)+';VE_TOP_SHORTCUTS');assert.equal(Object.keys(tops).length,38);for(const k of Object.keys(tops))assert.ok(shortcuts[k.slice(k.indexOf('|')+1)],k);assert.ok(app.includes("if(item.phase1StudyReview==='official-code-hold')")); assert.ok(app.includes('veHandbookTopShortcutHtml(topShortcut,item)'));}
 console.log('PASS '+(prefix||'stable')+': 38 shortcut numerical checks, five additional examples, four SOLVE residuals and format, source topic mapping.');
}
