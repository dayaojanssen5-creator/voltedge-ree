const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.resolve(__dirname,'../js/analytics-panel.js'),'utf8');
const part=src.slice(src.indexOf('function encouragement(data)'),src.indexOf('function normalized(data)'));
function element(tag,cls,value){return {tag,cls,value,dataset:{},children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(){}}}
const calls=[];let completed=true,account='a',visible=true,mode='quiz',stale=false;
const context={
 Math,Date,AbortSignal,subjects:{EE:'EE',ESAS:'ESAS',MATH:'MATH'},node:element,card:(title,cls)=>element('card',cls,title),
 number:n=>Number.isFinite(n)?n:0,accuracy:(c,n)=>n?c/n*100:null,
 button:(label,click)=>({...element('button','',label),click}),
 getAuth:()=>({getSession:async()=>({data:{session:{access_token:'fixture',user:{id:account}}}})}),
 isVisible:()=>visible,mode,identity:'a',
 fetch:async(url,req)=>{const body=JSON.parse(req.body);calls.push(body);return {ok:true,json:async()=>({completed,attempt:stale?'wrong':body.attempt,page:body.page,items:Array.from({length:5},(_,i)=>({position:i+1,prompt:'Question',choices:['A','B','C','D'],selected:0,correctIndex:1,explanation:{solution:'Explanation'}}))})}}
};
vm.createContext(context);vm.runInContext(part+'\nthis.open=openQuizReview;this.encourage=encouragement;',context);
(async()=>{
 const item={id:'attempt1'},dialog={isConnected:true,open:true},host=element('div');
 await context.open(dialog,item,host,1);
 assert.equal(host.children.filter(x=>x.cls==='vea-readonly-question').length,5);
 assert.equal(host.children[1].children.some(x=>x.tag==='button'),false);
 assert.equal(host.children.at(-1).children[0].disabled,true);
 await context.open(dialog,item,host,10);
 assert.equal(host.children.at(-1).children[1].disabled,true);
 completed=false;await context.open(dialog,item,host,2);
 assert.match(host.children[0].value,/could not be loaded/);
 completed=true;stale=true;await context.open(dialog,item,host,2);
 assert.match(host.children[0].value,/could not be loaded/);
 stale=false;account='other';const count=calls.length;await context.open(dialog,item,host,2);assert.equal(calls.length,count);
 assert(calls.every(x=>x.action==='page'));
 const a={correct:40,total:50,subject:'EE',type:'MIXED'},b={correct:35,total:50,subject:'EE',type:'MIXED'};
 assert.match(context.encourage({attempts:[a,b]}).children[0].value,/10 percentage points/);
 assert.doesNotMatch(context.encourage({attempts:[a,{...b,subject:'MATH'}]}).children[0].value,/percentage points/);
 console.log('PASS: read-only review 5 questions, page bounds, reject unfinished/mismatched attempt, block other-account request, no answer mutation, comparable-score encouragement.');
})().catch(e=>{console.error(e);process.exitCode=1});
