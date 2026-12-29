const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
let guides=0,entries=0,forms=0;
const disallowed=/\bcasio\b|fx[- ]?(?:570|991)/i;
for(const prefix of ['', 'experimental/']){
 const html=read(prefix+'index.html'),app=read(prefix+'js/app.js'),vault=read(prefix+'data/vault.js'),loader=read(prefix+'js/portal-loader.js');
 for(const source of [html,app,vault])assert.doesNotMatch(source,disallowed);
 const opt=html.match(/<select id="calculator-model"[^>]*>(.*?)<\/select>/s)[1];
 assert.deepEqual([...opt.matchAll(/<option value="([^"]+)"/g)].map(x=>x[1]),['auto','Canon F-789SGA']);
 const ctx=vm.createContext({});
 vm.runInContext(app.slice(app.indexOf('    const CALCULATOR_MODELS'),app.indexOf('    async function saveCalculatorPreference'))+'\nthis.norm=normalizeCalculatorModel;',ctx);
 for(const x of ['Casio fx-570MS','Casio fx-991EX','fx-570MS-2','',undefined,null,42,'__proto__'])assert.equal(ctx.norm(x),'auto');
 assert.equal(ctx.norm('auto'),'auto');assert.equal(ctx.norm('Canon F-789SGA'),'Canon F-789SGA');
 assert.match(html,/portal-loader\.js\?v=vault-example-cleanup-1/);assert.match(loader,/app\.js\?v=vault-example-cleanup-1/);assert.match(loader,/vault\.js\?v=vault-example-cleanup-1/);
 const mapLine=app.split('\n').find(l=>l.includes('const VE_FORMULA_CALCULATOR_GUIDES ='));
 const map=vm.runInNewContext(mapLine+'\nArray.from(VE_FORMULA_CALCULATOR_GUIDES.entries())');
 for(const [name,guide] of map){assert.ok(name&&guide.canon&&guide.approach);assert.deepEqual(Object.keys(guide).sort(),['approach','canon']);guides++;}
 let bank;vm.runInNewContext(vault,{veAcceptVaultData:v=>bank=v});assert.ok(Array.isArray(bank));entries+=bank.length;
 for(const item of bank){if(item.type==='FORMULA')forms++;if(item.solveGuide){assert.ok(item.solveGuide.canonReference);assert.ok(item.solveGuide.expression&&item.solveGuide.result);}}
 const solveStart=app.indexOf('    const VE_CALTECH_SHORTCUT_EXAMPLES ='),solveEnd=app.indexOf('    function veProjectileCalculatorTechnique()',solveStart);
 const render=vm.runInNewContext(app.slice(app.indexOf('    function veHandbookSection'),app.indexOf('    const VE_HANDBOOK_SHORTCUTS'))+app.slice(solveStart,solveEnd)+'\nveHandbookSolveCompact',{escapeHtml:String,formatCalculatorText:String});
 const sample=bank.find(i=>i.solveGuide);assert.ok(sample);const out=render(sample.solveGuide,sample.title);assert.match(out,/Canon F-789SGA/);assert.doesNotMatch(out,disallowed);assert.ok(out.includes(sample.solveGuide.result));assert.ok(out.includes(sample.solveGuide.canonReference));
}
const api=read('api/solve.js');assert.doesNotMatch(api,disallowed);assert.match(api,/new Set\(\["auto","Canon F-789SGA"\]\)\.has\(requestedCalculator\)/);assert.match(api,/In auto mode give model-neutral mathematical input/);
console.log('PASS: both calculator selectors and legacy preferences, '+guides+' guide records, '+entries+' Vault entries ('+forms+' formulas), Canon SOLVE rendering, cache versions, model-neutral backend.');
