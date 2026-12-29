const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');let first;
for(const prefix of ['', 'experimental/']){
 const vault=vm.runInNewContext(read(prefix+'data/vault.js')+';vaultData'),t=vault.filter(x=>x.type==='THEORY');
 assert.equal(t.length,148);assert.equal(vault.filter(x=>x.type==='FORMULA').length,200);
 const count=key=>t.reduce((a,x)=>(a[x[key]]=(a[x[key]]||0)+1,a),{});
 assert.deepEqual(count('cat'),{EE:82,MATH:20,ESAS:46});
 assert.deepEqual(count('phase2TheoryReview'),{'study-reviewed':142,'code-scope-pending':6});
 assert.deepEqual(count('phase2SourceCheck'),{'main-concept-corroborated':119,'statute-or-agency-reviewed':23,'general-source-code-pending':6});
 assert.equal(new Set(t.map(x=>[x.cat,x.topic,x.title].join('|'))).size,148);
 assert.equal(new Set(t.map(x=>x.trap)).size,148);
 const source=read(prefix+'js/app.js'),start=source.indexOf('    function veCompactFormulaReference(item)'),end=source.indexOf('      const labels=',start);
 const render=vm.runInNewContext(source.slice(start,end)+'\nreturn ""; }\nveCompactFormulaReference',{URL,escapeHtml:v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))});
 for(const x of t){
  assert(x.answer.trim()&&x.note.trim()&&x.trap.trim()&&x.trap!==x.answer,x.title);
  assert(x.trap.length<=240&&x.trap.length>=20,x.title+' hint length '+x.trap.length);
  assert.equal(x.hintEditorialReviewDate,'2026-12-29');assert.match(x.hintEditorialScope,/existing source-review status unchanged/);
  assert.match(x.phase2SourceUrl,/^https?:\/\//);assert(x.phase2SourceDate);
  const h=render(x);assert.match(h,/Open source/);assert.doesNotMatch(h,/Equations cross-checked/);
  if(x.phase2TheoryReview==='code-scope-pending'){assert.match(h,/PEC-specific requirements pending official confirmation/);assert.match(h,/Code check pending/);assert.match(x.trap,/pending|PEC/);}
  else assert.match(h,/Study review/);
 }
 assert.match(source,/Exam hint:<\/span>/);
 assert.match(t.find(x=>x.title==='Kirchhoff current law').trap,/negative.*opposite/);
 assert.match(t.find(x=>x.title==='Rolle’s theorem').trap,/continuity.*differentiability.*equal endpoint/);
 assert.match(t.find(x=>x.title==='AC resonance').trap,/not resistance/);
 const serialized=JSON.stringify(t);if(first)assert.equal(serialized,first);else first=serialized;
 console.log('PASS',prefix||'stable', '148 distinct concise hints, references, six explicit code holds, three subject counts');
}
console.log('PASS: stable and experimental theory content identical.');
