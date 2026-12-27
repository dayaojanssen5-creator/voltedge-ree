const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const stable=read('index.html'),exp=read('experimental/index.html'),app=read('js/app.js'),expApp=read('experimental/js/app.js');
assert.doesNotMatch(stable,/data-tab="guide"/);
assert.match(stable,/onclick="veOpenVolTrain\(\)" data-tab="train" hidden style="display:none"/);
assert.match(exp,/data-tab="train"[^>]*>.*<span>VolTrain<\/span>/);
assert.match(exp,/<h2 id="ve-train-title">VolTrain<\/h2>/);
assert.match(expApp,/location\.hash==='#train'\?'train':'home'/);
const mock=()=>({hidden:true,style:{display:'none'},classList:{toggle(k,v){this[k]=v;}}});
const nav=mock(),link=mock(),routes=[],toasts=[];
const ctx={veAccountRole:'regular',currentAuthUser:null,document:{getElementById:()=>link,querySelector:()=>nav},location:{assign:u=>routes.push(u)},showToast:t=>toasts.push(t)};
vm.createContext(ctx);vm.runInContext(app.slice(app.indexOf('    function veCanOpenVolTrain('),app.indexOf('    let veLabsFormulaGeneration=')),ctx);
for(const role of ['owner','beta','regular','admin',null]){
 ctx.veAccountRole=role;ctx.currentAuthUser={id:'fixture'};
 ctx.veUpdateExperimentalEntry('fixture');
 const allowed=['owner','beta'].includes(role);assert.equal(nav.hidden,!allowed);assert.equal(nav.style.display,allowed?'':'none');assert.equal(link.hidden,!allowed);
 const before=routes.length;ctx.veOpenVolTrain();assert.equal(routes.length,before+(allowed?1:0));
 if(allowed)assert.equal(routes.at(-1),'/experimental/#train');
 ctx.veUpdateExperimentalEntry('other');assert.equal(nav.hidden,true);assert.equal(link.hidden,true);
}
ctx.currentAuthUser=null;ctx.veAccountRole='owner';ctx.veUpdateExperimentalEntry(null);assert.equal(nav.hidden,true);const before=routes.length;ctx.veOpenVolTrain();assert.equal(routes.length,before);
for(const file of ['js/scan-access.js','experimental/js/scan-access.js']){const s=vm.createContext({});vm.runInContext(read(file)+'\nthis.allowed=veRoleCanScan;',s);for(const role of ['owner','beta','regular',null])assert.equal(s.allowed(role,'fixture'),false);}
console.log('PASS: Scan removed from both native navigation paths, VolTrain same-origin role gate, owner/beta entry, regular/anonymous denial, direct route, sign-out reset, brand.');