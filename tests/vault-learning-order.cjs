const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'js/app.js'),'utf8');
const vaultSource=fs.readFileSync(path.join(root,'data/vault.js'),'utf8');
const get=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
const context=vm.createContext({veLabsFormulaItems:new Set(),escapeHtml:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'),veVaultStudyText:s=>s,formatSolutionText:s=>s});
vm.runInContext(vaultSource+'\nglobalThis.cards=vaultData;'+get('const VE_HANDBOOK_GROUPS','function veHandbookResetSelection')+get('function veVaultTopic(','function veVaultSearchScore(')+get('const VE_TOP_SHORTCUTS','function veHandbookShortcutLayout'),context);
const cards=context.cards, order=vm.runInContext('VE_HANDBOOK_LEARNING_ORDER',context), shortcuts=vm.runInContext('VE_TOP_SHORTCUTS',context);
const expected=[];
for(const [cat,groups] of Object.entries(order))for(const [topic,kinds] of Object.entries(groups))for(const [type,titles] of Object.entries(kinds))for(const title of titles)expected.push([cat,type,topic,title].join('|'));
const key=i=>[i.cat,i.type,context.veHandbookTopic(i),i.title].join('|');
assert.equal(cards.length,348);assert.equal(cards.filter(i=>i.type==='FORMULA').length,200);
assert.equal(cards.filter(i=>i.type==='THEORY').length,148);assert.equal(new Set(expected).size,348);
assert.equal(Object.values(order).reduce((sum,g)=>sum+Object.keys(g).length,0),35);
assert.deepEqual(Array.from(cards).reverse().sort(context.veHandbookSort).map(key),expected);
assert.deepEqual(Array.from(cards).sort(context.veHandbookSort).map(key),expected);
const seq=(cat,topic,type)=>order[cat][topic][type];
const before=(a,x,y)=>assert(a.includes(x)&&a.includes(y)&&a.indexOf(x)<a.indexOf(y),x+' must precede '+y);
before(seq('EE','Electric Circuits 1','FORMULA'),'Current divider (two parallel resistors)','Joule heating and electrolysis');
before(seq('EE','Electric Circuits 1','FORMULA'),'Thevenin and Norton source equivalence','Maximum Power Transfer Theorem (AC & DC)');
before(seq('MATH','Calculus 1 — Differential','THEORY'),'L’Hôpital’s rule','Stationary points');
before(seq('ESAS','PEC, Safety and EE Laws','THEORY'),'RA 11361 — Anti-Obstruction of Power Lines Act','Transmission lines — RA 11361 definition');
assert(source.includes('Maximum power transfer (AC) ↗'));
const labTitles=['Signal flow graph','Transfer function','Free and forced response','Differential equation','Linearity and superposition','Force analogy'];
const labs=labTitles.map(title=>({cat:'EE',type:'FORMULA',topic:'Feedback and control systems',title}));
for(const item of labs)context.veLabsFormulaItems.add(item);
const labOrder=labs.slice().sort(context.veHandbookSort).map(x=>x.title);
assert.deepEqual(labOrder,['Linearity and superposition','Differential equation','Free and forced response','Force analogy','Transfer function','Signal flow graph']);
for(const item of labs)context.veLabsFormulaItems.delete(item);
const promoted=cards.filter(i=>context.veHandbookTopShortcut(i));
assert.equal(promoted.length,36);assert.equal(Object.keys(shortcuts).length,36);
for(const i of promoted){const shortcut=context.veHandbookTopShortcut(i);assert(shortcut.note.length>20);assert(shortcut.formula.startsWith('$$'));assert.notEqual(shortcut.formula,i.formula);assert.equal((context.veHandbookTopShortcutHtml(shortcut).match(/Shortcut formula/g)||[]).length,1);}
assert.equal(context.veHandbookTopShortcut({cat:'EE',type:'THEORY',title:"Ohm's law and basic DC power"}),null);
context.veLabsFormulaItems.add(promoted[0]);assert.equal(context.veHandbookTopShortcut(promoted[0]),null);
assert(source.indexOf('return veHandbookTopShortcutHtml(topShortcut)+(conditions?')>=0);
assert(!get('function veHandbookExtras','function veVaultLibraryVisible').includes("veHandbookSection('Shortcut Formula'"));
const approx=(a,b,tol=1e-9)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' != '+b);
for(const [v,r] of [[24,6],[12,2],[120,30]]){const i=v/r;approx(v/i,r);approx(r*i,v);}
for(const [a,b] of [[6,3],[10,30],[4,4]])approx(a*b/(a+b),1/(1/a+1/b));
for(const p of [0.6,0.8,1]){const vl=400,il=12;approx(3*(vl/Math.sqrt(3))*il*p,Math.sqrt(3)*vl*il*p);const theta=Math.acos(p),w1=Math.cos(Math.PI/6-theta),w2=Math.cos(Math.PI/6+theta);approx(1/Math.sqrt(1+3*((w1-w2)/(w1+w2))**2),p);}
for(const [a,b] of [[.6,.95],[.8,1],[.5,.8]])approx(10*(Math.sqrt(1-a*a)/a-Math.sqrt(1-b*b)/b),10*(Math.tan(Math.acos(a))-Math.tan(Math.acos(b))));
for(const [l,c,r] of [[.1,.001,5],[.05,.00001,12]]){const f=1/(2*Math.PI*Math.sqrt(l*c));approx(.15915/Math.sqrt(l*c),f,0.00004);approx(Math.sqrt(l/c)/r,2*Math.PI*f*l/r);}
approx(4.44*60*.01,4.44*60*100*.01/100);
for(const p of [2,4,6,8,12]){approx(7200/p,120*60/p);approx(6000/p,120*50/p);}
for(const slip of [.02,.1,.8]){const pag=1000;approx(pag*slip+pag*(1-slip),pag);}
for(const z of [6,9,12])approx(z/3,z*z/(3*z));
for(const k of [0,3,7])approx(96000-k/7*(96000-12000),96000-k*(96000-12000)/7);
approx(27500*(1+.075/2)**12,42774.994112743065);
approx(110*475/330,158.33333333333334);
approx(Math.PI*.16**2*3.1/4*1000,62.3291982472215);
approx(820/(820-295),295/(820-295)+1);
approx(2*30*60/(30+60),2/(1/30+1/60));
for(const [s,a,w] of [[2,3,4],[3,2,1]]){const u=s+a;approx(w/(u*u+w*w),w/((s+a)**2+w*w));approx(u/(u*u+w*w),(s+a)/((s+a)**2+w*w));}
for(const x of [[2,5,7,10],[1,6,9,12],[3,4,8,13]]){const n=x.length,total=x.reduce((a,b)=>a+b,0),sq=x.reduce((a,b)=>a+b*b,0);approx((sq-total*total/n)/(n-1),x.reduce((a,b)=>a+(b-total/n)**2,0)/(n-1));}
approx(20+((120/100)-1)/.004,70);
approx(240/(40*12),20/40);
approx(1200/100,12);
approx(100*(1-5/100),95);
approx(4/(1+4),.8);
approx(30**2/(2*150),.5*150*.2**2);
approx(10*30/(30-10),1/(1/10-1/30));
approx(12*1.8*40/1000,12e-6*1.8*40*1000);
approx(2000/(50-30),100);
approx(13/2*(2*6+12*4),390);
approx(6*Math.exp(-.3*2),3.2928698165641586);
approx(Math.hypot(3,4),5);
console.log('PASS: 348 exact entries, 35 groups, 200 formulas, 148 theory; 36 conditioned shortcuts; numerical equivalence spot checks.');
