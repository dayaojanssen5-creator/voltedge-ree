/* Isolated design preview. Synthetic fixtures only. */
(function(){
 let quiz=null,serial=0,mock=null;
 const subjects=['EE','ESAS','MATH'];
 function item(s,i,theory){
  let n=i+2, prompt,answer,wrong,solution;
  if(theory){let row={EE:['What is the SI unit of electrical resistance?','ohm',['volt','ampere','watt'],'Resistance is measured in ohms.'],ESAS:['What is the SI unit of force?','newton',['joule','pascal','watt'],'Force is measured in newtons.'],MATH:['What is the derivative of a constant?','0',['1','The constant','Undefined'],'A constant has zero derivative.']}[s];[prompt,answer,wrong,solution]=row;}
  else if(s==='EE'){prompt='Find the current through 3 Ω with '+3*n+' V applied.';answer=n+' A';wrong=[(n+1)+' A',(n+2)+' A',(n+3)+' A'];solution='I = V/R = '+3*n+'/3 = '+answer;}
  else if(s==='ESAS'){prompt='A 2 kg mass accelerates at '+n+' m/s². Find the net force.';answer=2*n+' N';wrong=[(2*n+1)+' N',(2*n+2)+' N',(2*n+3)+' N'];solution='F = ma = 2 × '+n+' = '+answer;}
  else {prompt='Solve 2x + 3 = '+(2*n+3)+'.';answer=String(n);wrong=[String(n+1),String(n+2),String(n+3)];solution='x = '+answer;}
  let correctIndex=i%4,choices=wrong.slice();choices.splice(correctIndex,0,answer);
  return {position:i+1,subject:s,topic:'Demo practice',kind:theory?'THEORY':'FORMULA',difficulty:'easy',prompt,choices,correctIndex,explanation:{solution},selected:null};
 }
 const answered=()=>quiz?quiz.items.filter(x=>x.selected!==null).length:0;
 async function quizRequest(b){
  if(b.action==='stats')return {topics:[],todayAnswered:answered(),active:quiz&&answered()<50?{id:quiz.id,subject:quiz.subject,type:quiz.type,answered:answered(),total:50}:null};
  if(b.action==='coach')return {questions:[]};
  if(b.action==='start'){if(!subjects.includes(b.subject)||!['MIXED','SOLVING','THEORY'].includes(b.type))throw Error('Select a subject and type.');if(quiz&&answered()<50)throw Error('Finish the demo quiz first.');quiz={id:'demo-'+(++serial),subject:b.subject,type:b.type,items:Array.from({length:50},(_,i)=>item(b.subject,i,b.type==='THEORY'||(b.type==='MIXED'&&i%10>=7)))};}
  if(!quiz)return {attempt:null,page:1,items:[]};
  if(b.action==='answer'){const x=quiz.items[b.position-1];if(b.attempt!==quiz.id||!x||!Number.isInteger(b.choice)||b.choice<0||b.choice>3)throw Error('Invalid answer.');if(x.selected!==null&&x.selected!==b.choice)throw Error('Answer locked.');x.selected=b.choice;}
  const page=b.page||1,completed=answered()===50;
  return {attempt:quiz.id,subject:quiz.subject,type:quiz.type,completed,answered:answered(),total:50,page,pages:10,items:quiz.items.slice((page-1)*5,page*5).map(x=>{const {correctIndex,explanation,...safe}=x;return x.selected===null?safe:{...safe,correctIndex,explanation};}),...(completed?{score:quiz.items.filter(x=>x.selected===x.correctIndex).length}:{})};
 }
 async function mockRequest(b){
  if(b.p_action==='status')return {status:mock?'active':'available'};
  if(b.p_action==='start_timed'){if(!mock){let now=Date.now();mock={id:'demo-mock',started_at:new Date(now).toISOString(),expires_at:new Date(now+14400000).toISOString(),next_available_at:new Date(now+604800000).toISOString(),timed:true,answers:{},questions:Array.from({length:100},(_,i)=>{const q=item(subjects[i%3],i,i%4===0);return {id:i+1,subject:q.subject,question:q.prompt,options:q.choices,correct:q.correctIndex,solution:q.explanation.solution};})};}return {...mock,status:'active',server_now:new Date().toISOString(),questions:mock.questions.map(({correct,solution,...q})=>q)};}
  if(!mock||b.p_attempt!==mock.id)throw Error('No demo exam.');
  if(b.p_action==='save'){Object.assign(mock.answers,b.p_answers);return {status:'active',answers:mock.answers};}
  if(b.p_action==='submit'){if(Object.keys(b.p_answers||{}).length!==100)throw Error('Answer all demo questions.');mock.answers=b.p_answers;mock.completed=true;}
  if(mock.completed)return {status:'completed',id:mock.id,total:100,score:mock.questions.filter(q=>mock.answers[q.id]===q.correct).length,review:mock.questions.map(q=>({...q,chosen:mock.answers[q.id]})),next_available_at:mock.next_available_at};
  throw Error('Demo action unavailable.');
 }
 globalThis.veDesignDemo={quizRequest,mockRequest};
})();