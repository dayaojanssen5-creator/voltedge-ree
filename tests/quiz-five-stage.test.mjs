import fs from 'node:fs';
import assert from 'node:assert/strict';
const app=fs.readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const raw=fs.readFileSync(new URL('../data/quiz-stage-bank.js',import.meta.url),'utf8');
const bank=new Function(raw+';return globalThis.VE_QUIZ_STAGE_BANK;')();
const a=app.indexOf('    function veQuizMode('),b=app.indexOf('    function veSyncQuizModes('),c=app.indexOf('    function classifyExerciseItem('),d=app.indexOf('    function buildChoicesForItem(');
const api=new Function(app.slice(a,b)+app.slice(c,d)+';return {veMasteryStates,veMasteryTopic,vePrepareNextStageItem,buildBalancedRandomQuiz,veChooseStageQuestion,veStage,veUniqueQuizItems};')();
function run(api,bank,assert){
 const results=[];
 for(const [subject,items] of Object.entries(bank)){
  assert(api.veUniqueQuizItems(items).length===items.length,subject+' all unique and complete');
  for(const mode of ['SOLVING','THEORY','MIXED'])for(const pattern of ['correct','wrong','alternating']){
   const user={dailyAnswers:{},dailyItems:[]};
   const alloc=api.buildBalancedRandomQuiz(items,50,user,mode);
   assert(alloc.items.length===50,'slot allocation');
   user.dailyItems=alloc.items.map((q,i)=>({...q,masteryVersion:2,stageReady:false,exerciseQuizMode:mode,id:q.id+'__1700000000000_'+i}));
   const counts={SOLVING:0,THEORY:0};let n=0;
   while(n<50){api.vePrepareNextStageItem(user,items);
    const q=user.dailyItems.find(x=>!user.dailyAnswers[x.id]);assert(!!q,'missing next question');
    assert(q.stageReady===true,'ready');
    const st=api.veMasteryStates(user).get(api.veMasteryTopic(q))?.stage||1;
    assert(q.masteryStage<=st,'no premature advancement');
    const id=q.id;api.vePrepareNextStageItem(user,items);assert(user.dailyItems.find(x=>!user.dailyAnswers[x.id]).id===id,'resume preserves current question');
    counts[q.quizType]++;n++;user.dailyAnswers[id]={...q,pickedCorrect:pattern==='correct'||(pattern==='alternating'&&n%2===1),answeredAt:new Date(1700000000000+n*1000).toISOString()};
   }
   assert(user.dailyItems.length===50,'complete 50');
   assert(new Set(user.dailyItems.map(q=>q.question)).size===50,'unique questions');
   assert(counts.SOLVING===(mode==='SOLVING'?50:mode==='MIXED'?35:0),'solving quota');
   assert(counts.THEORY===(mode==='THEORY'?50:mode==='MIXED'?15:0),'theory quota');
   results.push({subject,mode,pattern,answered:n,...counts});
  }
  // Select a genuine five-stage family, not the first arbitrary solved question.
  const families=[...new Set(items.filter(q=>q.quizType==='SOLVING').map(q=>q.methodFamily).filter(Boolean))];
  const family=families.map(f=>items.filter(q=>q.quizType==='SOLVING'&&q.methodFamily===f)).find(rows=>[1,2,3,4,5].every(stage=>rows.some(q=>q.masteryStage===stage))&&rows.filter(q=>q.masteryStage===5).length>=2);
  assert(!!family,'five-stage family available');
  const u={dailyAnswers:{},dailyItems:[]},key=api.veMasteryTopic(family[0]);let n=0;
  const record=(q,ok)=>{n++;u.dailyAnswers['test'+n]={...q,masteryVersion:2,pickedCorrect:ok,answeredAt:new Date(1700000000000+n*1000).toISOString()};};
  for(let stage=1;stage<=5;stage++){const q=api.veChooseStageQuestion(family,u,'SOLVING');assert(q?.masteryStage===stage,'foundation-to-challenge');record(q,true);}
  assert(api.veMasteryStates(u).get(key).mastered===true,'mastery');
  record(family.find(q=>q.masteryStage===5),false);assert(api.veMasteryStates(u).get(key).stage===5,'first wrong stays');
  record(family.filter(q=>q.masteryStage===5)[1],false);assert(api.veMasteryStates(u).get(key).stage===4,'second wrong steps back');
 }
 return results;
}
let checks=0;const result=run(api,bank,(v,m)=>{assert.ok(v,m);checks++;});
console.log(JSON.stringify({checks,sessions:result.length,answered:result.reduce((a,x)=>a+x.answered,0)}));
