import test from 'node:test';
import assert from 'node:assert/strict';

const VE_STAGE_NAMES=['Foundation','Reinforcement','Transition','Application','Challenge'];
function veGuidedBank(){
 const tracks=[],fmt=x=>Number(x.toFixed(6)).toString();
 function add(id,subject,topic,title,gen){
  const t={id,subject,topic,title,items:[]};
  for(let s=1;s<=5;s++)for(let n=1;n<=8;n++){
   const [question,a,check,wrong,unit,solution]=gen(s,n);
   if(!Number.isFinite(a)||!Number.isFinite(check)||Math.abs(a-check)>1e-8*Math.max(1,Math.abs(a)))throw Error('Answer mismatch '+id+'/'+s+'/'+n);
   const label=x=>fmt(x)+(unit?' '+unit:''),answer=label(a);
   const distractors=[...new Set(wrong.filter(Number.isFinite).map(label))].filter(x=>x!==answer).slice(0,3);
   if(distractors.length!==3)throw Error('Choice collision '+id+'/'+s+'/'+n);
   t.items.push({id:'guided-'+id+'-'+s+'-'+n,subject,topic,quizType:'SOLVING',itemType:'FORMULA',difficulty:s<=2?'easy':s<=4?'medium':'hard',learningStage:s,methodFamily:id,question:question+(Number.isInteger(a)?'':' Round to six decimal places if needed.'),answer,distractors,solution:solution+' Answer: '+answer+'.'});
  }tracks.push(t);
 }
 add('dc','EE','Electric Circuits 1','DC circuits and power',(s,n)=>{
  const r=n+4,i=n+3,v=r*i,p=v*i;
  if(s<=2){const R=r+10*(s-1),I=i+2*(s-1),V=R*I;return ['A '+V+' V ideal source supplies a '+R+' Ω resistor. Find current.',I,V/R,[I*2,I/2,V*R],'A','I=V/R.'];}
  if(s===3)return ['A resistor draws '+i+' A and dissipates '+p+' W. Find resistance.',r,p/i**2,[r*2,r/2,p/i],'Ω','P=I²R; R=P/I².'];
  if(s===4)return ['A '+v+' V ideal source feeds two '+r+' Ω resistors in parallel. Find source current.',2*i,v/(r/2),[i,i/2,4*i],'A','Req=R/2; I=V/Req.'];
  const V=5*r*i;return ['An ideal '+V+' V source feeds a '+2*r+' Ω series resistor followed by two '+r+' Ω parallel resistors. Find power in ONE parallel resistor.',p,(V*(r/2)/(2*r+r/2))**2/r,[2*p,4*p,10*p],'W','Rtotal=2.5R; source current='+2*i+' A; branch current='+i+' A; P=Ibranch²R.'];
 });
 add('transformer','EE','Electrical Machines 1','Ideal transformers',(s,n)=>{
  const a=n+3,N=100*a,V=12*a,I=n+2;
  if(s<=2){const ratio=a+10*(s-1),v=12+2*n+s,p=v*ratio;return ['An ideal transformer has '+100*ratio+' primary and 100 secondary turns. Primary voltage is '+p+' V RMS. Find secondary voltage.',v,p/ratio,[v/2,2*v,p*ratio],'V','Vs=Vp(Ns/Np).'];}
  if(s===3)return ['An ideal transformer steps '+V+' V RMS down to 12 V RMS. Primary has '+N+' turns. Find secondary turns.',100,N*12/V,[50,200,N*a],'turns','Ns=Np(Vs/Vp).'];
  if(s===4)return ['An ideal transformer has a '+a+':1 primary-to-secondary turns ratio. Secondary current is '+I+' A RMS. Find primary current.',I/a,12*I/V,[I,I*a,2*I/a],'A','Ideal VA balance: Ip=Is/a.'];
  const R=2*n+4;return ['An ideal transformer with '+a+':1 turns ratio receives '+24*a+' V RMS. Its secondary feeds two '+R+' Ω resistors in parallel through a '+R+' Ω series line resistance. Find total power delivered to the two parallel resistors.',576/(4.5*R),(24/(1.5*R))**2*R/2,[576/R,576/(1.5*R),576/(9*R)],'W','Vs=24 V; load=R/2; total=1.5R; Pload=I²R/2.'];
 });
 add('algebra','MATH','Algebra and Complex Numbers','Linear equations and systems',(s,n)=>{
  const a=n+3,x=n+4,b=n+2;
  if(s<=2){const k=a+10*(s-1),c=k*x+b;return ['Solve '+k+'x + '+b+' = '+c+' for x.',x,(c-b)/k,[x+1,x-1,x+b],'','Subtract '+b+' and divide by '+k+'.'];}
  if(s===3){const c=a*x+b;return ['The equation kx + '+b+' = '+c+' has solution x='+x+'. Find k.',a,(c-b)/x,[a+1,a-1,a+b],'','k=(c−b)/x.'];}
  if(s===4){const y=n+1,A=2*x+y,B=x-y;return ['Solve 2x+y='+A+' and x−y='+B+'. Find x.',x,(A+B)/3,[y,x+y,x+1],'','Add equations: 3x=A+B.'];}
  const y=n+2,z=n+6,A=x+y+z,B=2*x+y-z,C=x-y+2*z;return ['Solve x+y+z='+A+', 2x+y−z='+B+', x−y+2z='+C+'. Find x+y.',x+y,A-(A+C-2*(B-A))/7,[x+z,y+z,A],'','Add first and third: 2x+3z=A+C. Subtract first from second: x−2z=B−A. Eliminate x, then x+y=A−z.'];
 });
 add('probability','MATH','Probability, Statistics and Data Analysis','Probability and reliability',(s,n)=>{
  if(s<=2){const k=n+1,N=24+10*(s-1);return ['A box contains '+k+' red and '+(N-k)+' blue balls. One is drawn uniformly. Find probability of red.',k/N,k/(k+N-k),[1-k/N,k/(2*N),(k+1)/N],'','P=favorable/total.'];}
  if(s===3){const k=n+1;return ['A box contains 20 balls. One random draw has probability '+fmt(k/20)+' of red. Find the number of red balls.',k,20*(k/20),[k+1,k-1,20-k],'balls','Red count=probability×20.'];}
  const p=(n+1)/20,q=(n+2)/25;
  if(s===4)return ['Two independent components have failure probabilities '+fmt(p)+' and '+fmt(q)+'. Find probability BOTH fail.',p*q,(p*100)*(q*100)/10000,[p+q,p*(1-q),(1-p)*(1-q),1-p*q],'','Independence gives P(both fail)=pq.'];
  return ['Two independent parallel components have failure probabilities '+fmt(p)+' and '+fmt(q)+'. The block is in series with an independent component of reliability 0.9. Find system reliability.',.9*(1-p*q),.9*((1-p)*(1-q)+(1-p)*q+p*(1-q)),[1-p*q,1-p*q*.9,.9*(1-p)*(1-q)],'','Parallel block survives unless both fail. Multiply its reliability by 0.9.'];
 });
 add('economy','ESAS','Engineering Economics','Engineering economics',(s,n)=>{
  if(s<=2){const y=5+s,c=10000+1000*n,S=1000;return ['Equipment costs PHP '+c+', salvage PHP '+S+', life '+y+' years. Find annual straight-line depreciation.',(c-S)/y,c/y-S/y,[c/y,S/y,(c+S)/y],'PHP/year','Depreciation=(cost−salvage)/life.'];}
  if(s===3){const d=1000+100*n,y=5+n,S=2000;return ['Annual straight-line depreciation is PHP '+d+' over '+y+' years, with salvage PHP '+S+'. Find original cost.',d*y+S,S+Array(y).fill(d).reduce((a,b)=>a+b,0),[d*y,d*y-S,d+S],'PHP','Cost=depreciation×life+salvage.'];}
  if(s===4){const c=12000+1000*n,S=2000;return ['An asset costs PHP '+c+', salvage PHP '+S+', life 5 years. Using straight-line depreciation, find book value after 2 full years.',c-2*(c-S)/5,S+3*(c-S)/5,[c-(c-S)/5,2*(c-S)/5,S],'PHP','BV=cost−2×annual depreciation.'];}
  const P=10000+n*1000,F=P*1.21,S=2000+n*100;return ['A project costs PHP '+P+' now, returns PHP '+S+' at year 1 end and PHP '+fmt(F)+' at year 2 end. At annual discount rate 10%, find net present worth.',S/1.1,-P+S/1.1+F/1.21,[S,S/1.1+F/1.21,S/1.21],'PHP','NPV=−P+S/1.1+F/1.21.'];
 });
 add('mechanics','ESAS','Engineering Mechanics','Force, work and energy',(s,n)=>{
  const m=n+3,a=n+4,F=m*a;
  if(s<=2){const M=m+10*(s-1);return ['A '+M+' kg body accelerates at '+a+' m/s². Find net force.',M*a,Array(a).fill(M).reduce((x,y)=>x+y,0),[M*a*2,M*a/2,M+a,M*a*3],'N','F=ma.'];}
  if(s===3)return ['A net force of '+F+' N accelerates a body at '+a+' m/s². Find its mass.',m,F/a,[2*m,m/2,F*a],'kg','m=F/a.'];
  if(s===4){const d=n+4;return ['A '+m+' kg cart starts from rest. Horizontal force '+F+' N acts over '+d+' m against constant friction '+m+' N. Find final kinetic energy.',(F-m)*d,F*d-m*d,[F*d,m*d,(F+m)*d],'J','Net work=(force−friction)×distance.'];}
  const h=n+3,d=n+2,E=2*m+10*m*h-m*d;return ['A '+m+' kg block enters a frictionless descent at 2 m/s and drops vertically '+h+' m. It then crosses '+d+' m horizontally against constant friction '+m+' N. Use g=10 m/s². Find final kinetic energy.',E,m*(2+10*h-d),[E+m*d,E-2*m,E-10*m*h],'J','Final KE=initial KE+gravitational work−friction work.'];
 });
 return tracks;
}
function veGuidedState(records,track){
 const state={next:1,wrong:0,done:false,used:new Set()};
 const ordered=(records||[]).filter(r=>r&&r.guidedVersion===1&&r.methodFamily===track&&Number.isFinite(Date.parse(r.answeredAt))&&typeof r.pickedCorrect==='boolean').sort((a,b)=>Date.parse(a.answeredAt)-Date.parse(b.answeredAt)||String(a.guidedAttemptId).localeCompare(String(b.guidedAttemptId)));
 for(const r of ordered){if(state.done||r.learningStage!==state.next||!r.originalItemId||state.used.has(r.originalItemId))continue;state.used.add(r.originalItemId);if(r.pickedCorrect){state.wrong=0;if(state.next===5)state.done=true;else state.next++;}else if(++state.wrong>=2){state.next=Math.max(1,state.next-1);state.wrong=0;}}
 return state;
}
function veGuidedNext(track,records){const state=veGuidedState(records,track.id);return {state,item:state.done?null:track.items.find(q=>q.learningStage===state.next&&!state.used.has(q.id))||null};}

for(const t of veGuidedBank())test(t.id+' staged progression',()=>{const h=[];const add=(q,ok)=>h.push({guidedVersion:1,methodFamily:t.id,learningStage:q.learningStage,originalItemId:q.id,pickedCorrect:ok,answeredAt:new Date(1700000000000+h.length*1000).toISOString(),guidedAttemptId:String(h.length)});for(let s=1;s<=5;s++){const q=veGuidedNext(t,h).item;assert.equal(q.learningStage,s);add(q,true);}assert.equal(veGuidedNext(t,h).state.done,true);h.length=0;add(veGuidedNext(t,h).item,true);const q=veGuidedNext(t,h).item;add(q,false);const next=veGuidedNext(t,h).item;assert.notEqual(next.id,q.id);assert.equal(next.learningStage,2);add(next,false);assert.equal(veGuidedNext(t,h).item.learningStage,1);});
