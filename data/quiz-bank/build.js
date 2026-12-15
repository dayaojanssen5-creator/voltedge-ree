'use strict';
globalThis.veBuildQuizBank=function builder(subject){
 const rows=[],ids=new Set(),prompts=new Set();
 const fmt=(n,u)=>`${Number(n.toPrecision(6)).toString().replace(/e([+-]?\d+)$/,' × 10^$1')}${u?' '+u:''}`;
 function put(q){if(ids.has(q.id)||prompts.has(q.question))throw Error("duplicate "+q.id);ids.add(q.id);prompts.add(q.question);rows.push(q);}
 function family(topic,name,level,fn,count=15){for(let i=1;i<=count;i++){const [question,value,wrong,unit,solution,check]=fn(i);if(!Number.isFinite(value)||!Number.isFinite(check)||Math.abs(value-check)>1e-8*Math.max(Math.abs(value),1e-9))throw Error("arithmetic "+subject+"/"+name+"/"+i+" "+value+" vs "+check);
 const answer=fmt(value,unit),seen=new Set([answer]),distractors=[];for(const x of [...wrong,value===0?1:value*1.5,value===0?-1:value*.75,value===0?2:value*2.5]){if(!Number.isFinite(x))continue;const s=fmt(x,unit);if(!seen.has(s)){seen.add(s);distractors.push(s);}if(distractors.length===3)break;}if(distractors.length!==3)throw Error("options "+name);
 put({id:"ve-expanded-"+subject.toLowerCase()+"-"+name+"-"+i,subject,topic,variantFamily:name,masteryDifficulty:level,difficulty:["easy","application","intermediate","advanced","board-ready"][level],itemType:"FORMULA",quizType:"SOLVING",question:question+" Choose the closest value.",answer,distractors,solution:solution+" Answer: "+answer+".",origin:"original-parameterized",audit:"arithmetic-consistency-checked"});}}
 function theory(topic,name,level,question,answer,distractors,solution){if(distractors.length!==3||new Set([answer,...distractors]).size!==4)throw Error("theory "+name);put({id:"ve-expanded-"+subject.toLowerCase()+"-theory-"+name,subject,topic,variantFamily:"theory-"+name,masteryDifficulty:level,difficulty:["easy","application","intermediate","advanced","board-ready"][level],itemType:"THEORY",quizType:"THEORY",question,answer,distractors,solution,origin:"original-authored",audit:"editorial-review-pending"});}
 return {rows,family,theory};
};
