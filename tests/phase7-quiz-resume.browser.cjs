const {chromium}=require('playwright');const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),pending=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://fixture.test/**',async r=>{
   const url=new URL(r.request().url());
   if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*href="https?:[^"]*"[^>]*>/gi,'')});
   if(url.pathname==='/api/quiz'){pending.push({route:r,body:r.request().postDataJSON()});return;}
   const p=path.join(root,url.pathname);if(fs.existsSync(p)&&fs.statSync(p).isFile())return r.fulfill({path:p});return r.fulfill({status:404,body:''});
  });
  await page.route('https://**/*',r=>r.abort());await page.goto('http://fixture.test/');
  await page.addStyleTag({content:'.hidden{display:none!important}[hidden]{display:none!important}#main-app-shell{width:100%}body{margin:0}'});
  await page.evaluate(()=>{window.currentAuthUser={id:'qa'};window.getActiveUser=()=>({id:currentAuthUser.id});window.veHasUnfinishedCloudQuiz=()=>false;window.supabaseClient={auth:{getSession:async()=>({data:{session:{user:currentAuthUser,access_token:'fixture'}}})}};window.selectedGateSubject=null;window.selectedQuizMode='MIXED';window.veSyncQuizModes=()=>{};window.syncGatePickerUI=()=>{};window.showToast=()=>{};window.typesetMath=()=>{};window.veSaveVaultRecord=async()=>{};window.veReadHistory=()=>[];window.syncRatingDisplay=()=>{};document.querySelector('#ve-session-loading').style.display='none';document.querySelector('#main-app-shell').classList.remove('hidden');document.querySelector('#tab-quiz').classList.remove('hidden');});
  await page.addScriptTag({path:path.join(root,'js/secure-quiz.js')});
  const gate=page.locator('#exercise-level-gate'),restore=page.locator('#ve-quiz-restore'),retry=page.locator('#ve-quiz-restore-retry'),list=page.locator('#exercise-questions-list'),start=page.locator('#open-selected-exercise-btn');
  const waitPending=async()=>{for(let i=0;i<100&&!pending.length;i++)await new Promise(r=>setTimeout(r,20));assert(pending.length,'resume request missing');return pending.shift();};
  const active={attempt:'qa-attempt',subject:'MATH',type:'MIXED',page:1,pages:10,completed:false,answered:1,expiresInMs:60000,items:[{position:1,topic:'Algebra',kind:'THEORY',difficulty:'easy',prompt:'Synthetic question',choices:['0','1','2','3'],selected:1,correctIndex:1,explanation:{solution:'One.'}}]};
  const enter=()=>page.evaluate(()=>{window.qaResume=veSecureQuiz.enter();});
  await enter();let q=await waitPending();assert.equal(q.body.action,'resume');
  assert(await restore.isVisible());assert(!(await gate.isVisible()));assert(await start.isDisabled());
  await page.evaluate(()=>{veSecureQuiz.start('EE','MIXED');});assert.equal(pending.length,0,'cannot start before resume');
  await q.route.fulfill({json:active});await page.evaluate(()=>window.qaResume);assert(await list.isVisible());assert(!(await gate.isVisible()));assert(!(await restore.isVisible()));assert.match(await list.innerText(),/Synthetic question/);assert(await page.evaluate(()=>veSecureQuiz.locked()));
  // Reset simulates account change and must never reveal a stale deck.
  await page.evaluate(()=>{veSecureQuiz.reset();currentAuthUser={id:'qa2'};});await enter();q=await waitPending();assert(await restore.isVisible());assert(!(await list.isVisible()));assert(!(await gate.isVisible()));
  await q.route.fulfill({status:503,json:{error:'Temporary outage'}});await page.evaluate(()=>window.qaResume);assert(await retry.isVisible());assert(!(await gate.isVisible()));assert(await start.isDisabled());
  await retry.click();q=await waitPending();assert.equal(q.body.action,'resume');assert(!(await gate.isVisible()));await q.route.fulfill({json:{attempt:null,items:[]}});await gate.waitFor({state:'visible',timeout:5000});assert(!(await restore.isVisible()));assert(!(await list.isVisible()));assert(!(await page.evaluate(()=>veSecureQuiz.locked())));
  assert.deepEqual(errors,[]);
  console.log('PASS: initial restore masks picker, active server deck displays locked, account switch hides stale deck, failure is retry-only, confirmed empty state opens setup.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
