// Owner preview data loader. No AI, no external services.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
export const BATCH_FILES=Object.freeze([
  'foundation-batch-01.json','machines-systems-esas-batch-02.json','mathematics-batch-03.json',
  'esas-batch-04.json','ee-lines-circuits-batch-05.json','ee-machines-fields-batch-06.json',
  'legacy-review-01.json','legacy-review-02.json','legacy-review-03.json','legacy-review-04.json'
]);
export const KEY=(cat,title)=>JSON.stringify([cat,title]);
export async function loadPracticeBank({root=join(process.cwd(),'data','vault-practice-drafts'),reader=readFile}={}){
  const batches=await Promise.all(BATCH_FILES.map(f=>reader(join(root,f),'utf8').then(JSON.parse)));
  const guideDoc=JSON.parse(await reader(join(root,'calculator-guides.json'),'utf8'));
  const groups=new Map(),byId=new Map();
  for(const batch of batches)for(const entry of batch.entries){
    const k=KEY(entry.cat,entry.title),list=groups.get(k)||[];
    for(const q of entry.questions){
      if(!/^F\d+-[1-5]$/.test(q.id)||byId.has(q.id)||!q.question||!q.formula||!q.howToUseFormula||!q.howToApproach||!q.solutionSteps?.length||!q.finalAnswer||
         !Array.isArray(q.choices)||q.choices.length!==4||q.choices.map(c=>c.key).join('')!=='ABCD'||new Set(q.choices.map(c=>c.text)).size!==4||
         q.choices.find(c=>c.key===q.correctChoice)?.text!==q.finalAnswer||
         !String(q.status).startsWith('internally-recalculated-and-choice-reviewed'))throw Error('Invalid practice record: '+q.id);
      const record={...q,cat:entry.cat,title:entry.title,calculatorGuide:guideDoc.guides[q.id]||null};
      byId.set(q.id,record);list.push(record);
    }
    groups.set(k,list);
  }
  if(byId.size!==890||groups.size!==200||[...groups.values()].filter(q=>q.length===3).length!==55||[...groups.values()].filter(q=>q.length===5).length!==145)throw Error('Practice coverage mismatch');
  for(const list of groups.values())list.sort((a,b)=>Number(a.id.split('-')[1])-Number(b.id.split('-')[1]));
  return {groups,byId};
}
export function questionForStudent(q){return {id:q.id,question:q.question,choices:q.choices.map(c=>({key:c.key,text:c.text}))};}
export function answerForStudent(q,choice){if(!['A','B','C','D'].includes(choice))throw Error('Invalid choice');return {
  id:q.id,selectedChoice:choice,correct:choice===q.correctChoice,correctChoice:q.correctChoice,
  howToApproach:q.howToApproach,formula:q.formula,howToUseFormula:q.howToUseFormula,
  solutionSteps:q.solutionSteps,finalAnswer:q.finalAnswer,answerExplanation:q.answerExplanation||'',
  commonMistake:q.commonMistake||'',calculatorGuide:q.calculatorGuide||null,
  reviewStatus:'Internal review only; owner testing preview'
};}
