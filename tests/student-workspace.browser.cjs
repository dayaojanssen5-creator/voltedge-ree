const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const requests=[];
 const id='12345678-1234-1234-1234-123456789abc';
 const attempts=[{id,correct:40,total:50,subject:'EE',type:'MIXED',date:'2026-12-20T00:00:00Z'},{id:'12345678-1234-1234-1234-123456789abd',correct:35,total:50,subject:'EE',type:'MIXED',date:'2026-12-19T00:00:00Z'}];
 const groups=[{topic:"Ohm's law and basic DC power",subject:'EE',kind:'solving',wrong:3,correct:7,answered:10},{topic:'Limits',subject:'MATH',kind:'theory',wrong:0,correct:1,answered:1}];
 let completed=true;
 await page.route('http://fixture.test/**',r=>{
  const url=new URL(r.request().url());let file=url.pathname;
  if(file==='/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*href="https?:[^"]*"[^>]*>/gi,'')});
  if(file==='/api/analytics')return r.fulfill({json:{mode:url.searchParams.get('mode'),attempts,groups,priorities:groups,finishedCount:2,estimatedPercent:80,latest:attempts[0]}});
  if(file==='/api/quiz'){const body=r.request().postDataJSON();requests.push(body);return r.fulfill({json:{attempt:body.attempt,page:body.page,completed,items:Array.from({length:5},(_,i)=>({position:(body.page-1)*5+i+1,prompt:'Test question '+(i+1),choices:['1','2','3','4'],selected:0,correctIndex:1,explanation:{solution:'Calculated result is 2'}}))}});}
  const local=path.join(root,file);if(fs.existsSync(local)&&fs.statSync(local).isFile())return r.fulfill({path:local});
  return r.fulfill({status:404,body:''});
 });
 await page.route('https://**/*',r=>r.abort());
 await page.goto('http://fixture.test/');
 await page.addStyleTag({content:'.hidden{display:none!important}[hidden]{display:none!important}body{margin:0;background:#0a192f;color:white}#main-app-shell{width:100%}'});
 await page.evaluate(()=>{
  window.user={id:'user-one'};
  window.getActiveUser=()=>window.user;
  window.authListeners=[];
  window.supabaseClient={auth:{getSession:async()=>({data:{session:{access_token:'mock-token',user:window.user}}}),onAuthStateChange:fn=>window.authListeners.push(fn)}};
  window.veVaultReady=true;window.veEnsureVault=async()=>{};
  window.veVaultData=[{cat:'EE',type:'FORMULA',title:"Ohm's law and basic DC power",formula:'V=IR'},{cat:'EE',type:'FORMULA',title:'Hidden lab'}];
  window.veLabsFormulaItems=new Set([veVaultData[1]]);window.isApplicableField=Boolean;
  window.veHandbookKey=x=>x.title;window.veHandbookTopic=()=> 'Electric Circuits 1';window.veVaultTopic=veHandbookTopic;window.veHandbookGroup=veHandbookTopic;window.veHandbookSort=(a,b)=>a.title.localeCompare(b.title);window.veVaultSearchScore=(x,q)=>x.title.toLowerCase().includes(q.toLowerCase())?1:0;
  window.showToast=message=>window.lastToast=message;
  window.typesetMath=()=>{};
  window.switchTab=name=>{for(const id of ['home','guide','quiz','mock','vault','analytics'])document.getElementById('tab-'+id).classList.toggle('hidden',id!==name);if(name==='vault'){document.getElementById('ve-vault-menu').classList.remove('hidden');document.getElementById('ve-vault-back').classList.add('hidden');}};
  window.veRestoreVaultEntry=snapshot=>{window.entry=snapshot;document.getElementById('ve-vault-menu').classList.add('hidden');document.getElementById('ve-vault-back').classList.remove('hidden');};
  document.getElementById('main-app-shell').classList.remove('hidden');window.switchTab('home');
 });
 for(const file of ['compact-layout.js','analytics-vault.js','vault-illustrations.js','study-dashboard.js','analytics-panel.js'])await page.addScriptTag({path:path.join(root,'js',file)});
 await page.locator('#ve-home-priorities button').waitFor();
 assert.equal(await page.locator('#tab-home .ve-workspace').isVisible(),false);
 assert.equal(await page.locator('#tab-home .ve-journey').isVisible(),false);
 assert.equal(await page.locator('#tab-home .ve-home-score').first().isVisible(),false);
 await page.locator('#ve-home-priorities button').click();
 assert.equal(await page.evaluate(()=>window.entry.key),"Ohm's law and basic DC power");
 await page.locator('#ve-vault-analytics-back').click();
 assert.equal(await page.locator('#tab-home').isVisible(),true);
 await page.evaluate(()=>switchTab('vault'));
 await page.locator('#ve-vault-global-query').fill('ohm');
 await page.locator('#ve-vault-global-search button').click();
 await page.locator('#ve-vault-search-results button').waitFor();
 assert.equal(await page.locator('#ve-vault-search-results button').count(),1);
 await page.locator('#ve-vault-search-results button').click();
 await page.evaluate(()=>{const card=document.createElement('div');card.id='test-card';card.innerHTML='<h4>Ohm</h4>';document.getElementById('ve-vault-back').append(card);veDecorateStudyEntry(veVaultData[0],card,true);});
 await page.locator('#test-card .ve-entry-bookmark').click();
 assert.equal(await page.locator('#test-card .ve-entry-bookmark').getAttribute('aria-pressed'),'true');
 await page.locator('#test-card summary').click();
 assert.match(await page.locator('#test-card .ve-illustration-results').innerText(),/4 A · Power = 96 W/);
 await page.locator('#test-card input').nth(0).fill('12');
 assert.match(await page.locator('#test-card .ve-illustration-results').innerText(),/2 A · Power = 24 W/);
 await page.evaluate(()=>switchTab('vault'));
 await page.locator('.ve-vault-personal-panel summary').click();
 await page.locator('#ve-vault-bookmarks button').waitFor();
 assert.equal(await page.locator('#ve-vault-recents button').count(),1);
 await page.evaluate(()=>{window.user={id:'user-two'};authListeners.forEach(fn=>fn('SIGNED_IN',{user:window.user}));});
 await page.waitForTimeout(100);
 assert.equal(await page.locator('#ve-vault-bookmarks button').count(),0);
 await page.evaluate(()=>switchTab('analytics'));
 await page.getByText('Progress check').waitFor();
 assert.match(await page.locator('.vea-encouragement').innerText(),/10 percentage points/);
 assert.equal(await page.locator('.vea-priority-button .vea-priority-wrong').first().innerText(),'3 wrong ›');
 assert.equal(await page.locator('.vea-history').evaluate(x=>x.open),false);
 assert((await page.getByText('Needs more evidence',{exact:true}).count())>=2);
 await page.locator('.vea-history summary').click();
 await page.getByRole('button',{name:'View quiz result'}).first().click();
 await page.getByRole('button',{name:'View finished questions'}).click();
 await page.locator('.vea-readonly-question').first().waitFor();
 assert.equal(await page.locator('.vea-readonly-question').count(),5);
 assert.equal(await page.locator('.vea-readonly-question button,.vea-readonly-question input').count(),0);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByText('Finished questions · Page 2 of 10').waitFor();
 completed=false;
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByText('Finished questions could not be loaded.').waitFor();
 assert(requests.every(x=>x.action==='page'));
 await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.evaluate(()=>switchTab('home'));
 for(const width of [320,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});await page.waitForFunction(w=>Boolean(document.querySelector('#tab-home .ve-home-columns'))===(w>=900),width);
  assert.equal(await page.locator('#tab-home').evaluate(x=>x.scrollWidth<=x.clientWidth+2),true,'overflow at '+width);
  const geometry=await page.locator('#tab-home').evaluate(el=>{
   const names=['ve-countdown','ve-review','ve-goal','ve-recommended','ve-ready','ve-weekly','ve-announcements'];
   const cards=names.map(name=>{const node=el.querySelector('.'+name),rect=node.getBoundingClientRect();return {name,x:rect.x,y:rect.y,w:rect.width,h:rect.height};});
   return {cards,unexpected:[...el.children].filter(x=>getComputedStyle(x).display!=='none'&&!names.some(n=>x.classList.contains(n))&&!x.classList.contains('ve-home-columns')).length};
  });
  assert.equal(geometry.unexpected,0);
  const cards=geometry.cards;
  assert(cards.every(c=>c.w>0&&c.h>0),'missing visible Home card at '+width);
  const near=(a,b)=>Math.abs(a-b)<=2;
  if(width>=900){
    assert(cards[0].y+cards[0].h<cards[1].y,'countdown first');
    assert(near(cards[1].y,cards[2].y)&&cards[1].w>cards[2].w,'review and plan');
    assert(cards[3].y>=cards[1].y+cards[1].h,'recommendations follow review in left column');
    assert(cards[4].y>=cards[2].y+cards[2].h,'readiness follows plan in right column');
    assert(cards[5].y>=cards[3].y+cards[3].h&&cards[6].y>=cards[4].y+cards[4].h,'independent bottom cards');
    const shared=await page.locator('.ve-countdown').evaluate(el=>({clock:el.querySelector('.ve-home-clock').getBoundingClientRect().width,streak:el.querySelector('#ve-home-streak-card').getBoundingClientRect().width}));
    assert(shared.clock>shared.streak*2,'countdown dominates streak');
  }
  else for(let i=1;i<7;i++){assert(near(cards[i].x,cards[i-1].x));assert(cards[i].y>cards[i-1].y+cards[i-1].h);}

 }
 assert.deepEqual(errors,[]);
 console.log('PASS: Home routing, hidden duplicates, Vault search/privacy, bookmark and recents isolation, Ohm example, Analytics priority/encouragement, read-only pagination and incomplete-attempt rejection, 5 responsive viewport widths. Mock data; not authenticated live.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
