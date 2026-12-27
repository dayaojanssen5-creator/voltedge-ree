const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
for(const pre of ['', 'experimental/']){
 const app=read(pre+'js/app.js'),html=read(pre+'index.html');
 const modes=['THEORY','SOLVING','MIXED'].map(quizMode=>({dataset:{quizMode},attrs:{},setAttribute(k,v){this.attrs[k]=v;}}));
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{attrs:{},setAttribute(k,v){this.attrs[k]=v;}});return nodes.get(id);};
 const ctx={document:{querySelectorAll:()=>modes,getElementById:get},normalizeSubject:x=>['EE','ESAS','MATH'].includes(x)?x:null,getActiveUser:()=>({}),veHasUnfinishedCloudQuiz:()=>false,showToast:()=>{}};
 vm.createContext(ctx);
 const selection=app.slice(app.indexOf('    let activeExerciseSubject ='),app.indexOf('    let exerciseDeckOpened ='));
 const picker=app.slice(app.indexOf('    function syncGatePickerUI('),app.indexOf('    function previewGateSubject('));
 vm.runInContext(selection+picker,ctx);
 const run=code=>vm.runInContext(code,ctx),btn=get('open-selected-exercise-btn');
 run('veSyncQuizModes();syncGatePickerUI(null)');
 assert.equal(modes.filter(x=>x.attrs['aria-pressed']==='true').length,0);
 assert.equal(btn.disabled,true);assert.equal(get('ve-regular-mode-note').textContent,'Choose Theory, Solving, or Mixed.');
 run("syncGatePickerUI('MATH')");assert.equal(btn.disabled,true);assert.equal(btn.textContent,'Select a question type to start');
 for(const m of modes){run("vePickQuizMode('"+m.dataset.quizMode+"')");assert.equal(btn.disabled,false);assert.equal(modes.filter(x=>x.attrs['aria-pressed']==='true').length,1);assert.equal(m.attrs['aria-pressed'],'true');}
 run("selectedQuizMode=null;veSyncQuizModes();syncGatePickerUI(null);vePickQuizMode('SOLVING')");assert.equal(btn.disabled,true);
 run("syncGatePickerUI('EE')");assert.equal(btn.disabled,false);assert.match(btn.textContent,/EE Prof.*Solving/);
 assert.equal((html.match(/data-quiz-mode="[^"]+" aria-pressed="false"/g)||[]).length,3);
 assert.match(read(pre+'js/secure-quiz.js'),/startBtn.disabled=busy\|\|!selectedGateSubject\|\|!selectedQuizMode/);
 assert.match(read(pre+'js/analytics-panel.js'),/Regular Quiz Practice Estimate.*Mock Exam Score/);
 console.log('PASS '+(pre||'stable')+': fresh choices unselected, both selection orders, all three modes, HTML aria state, terminology.');
}
const css=read('experimental/css/volt-responsive.css'),train=read('experimental/js/volt-train.js');
assert.match(train,/selectGroup\(card,subjects,subject,[^\n]+vet-subject-segment/);
assert.match(css,/vet-subject-segment .vet-btn\{[^}]*overflow-wrap:normal;word-break:normal/);
assert.match(css,/@media\(max-width:380px\)\{#tab-train .vet-subject-segment\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
console.log('PASS: dedicated Train subject layout and narrow-screen fallback.');