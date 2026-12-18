import {readFileSync} from 'node:fs';
export const sets=['A','B','C'];
const allSets=[...sets,'D','E'];
export const subjects=['EE','ESAS','MATH'];
const norm=s=>s.normalize('NFC').trim().replace(/\s+/g,' ');
export function loadSets(){
 const seen=new Set(),fixtures={};
 for(const set of allSets){
  const total=['D','E'].includes(set)?15:60,perSubject=total/3,formula=['D','E'].includes(set)?5:15,theory=perSubject-formula;
  const rows=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-'+set+'-questions.json',import.meta.url),'utf8'));
  const keys=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-'+set+'-key.json',import.meta.url),'utf8'));
  const key=new Map(keys.map(q=>[q.id,q]));
  const ids=new Set(rows.map(q=>q.id));
  if(rows.length!==total||keys.length!==total||ids.size!==total||key.size!==total)throw Error(set+' fixture count/IDs');
  for(const subject of subjects){
   const group=rows.filter(q=>q.subject===subject);
   if(group.length!==perSubject||group.filter(q=>q.kind==='FORMULA').length!==formula||group.filter(q=>q.kind==='THEORY').length!==theory)throw Error(set+' '+subject+' subject/kind count');
  }
  for(const row of rows){
   const gold=key.get(row.id),lines=row.question.split('\n'),choices=lines.slice(-4),stem=norm(lines.slice(0,-4).join('\n'));
   if(!row.id.match(new RegExp('^S2'+set+'-\\d{2}$'))||!row.topic||!gold||!['A','B','C','D'].includes(gold.key))throw Error(row.id+' missing/malformed metadata or key');
   if(!choices.every((q,i)=>q.startsWith('ABCD'[i]+'. '))||new Set(choices.map(q=>norm(q.slice(3)))).size!==4)throw Error(row.id+' malformed/duplicate options');
   if(norm(choices['ABCD'.indexOf(gold.key)].slice(3))!==norm(gold.expected))throw Error(row.id+' key mismatch');
   if(set!=='A'&&row.kind==='FORMULA'&&!['number','string'].includes(typeof gold.referenceValue))throw Error(row.id+' reference calculation missing');
   if(seen.has(stem))throw Error(row.id+' duplicate stem');
   seen.add(stem);
  }
  fixtures[set]={rows,key};
 }
 return fixtures;
}
export function deterministicShuffle(rows,seed){
 const out=[...rows];let state=seed>>>0;
 for(let i=out.length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=state%(i+1);[out[i],out[j]]=[out[j],out[i]];}
 return out;
}
if(process.argv.includes('--validate-fixtures')){
 const fixtures=loadSets();
 console.log('STAGE2_FIXTURES '+JSON.stringify(Object.fromEntries(sets.map(s=>[s,{questions:fixtures[s].rows.length,formula:45,theory:15}])))+' formal benchmark=180 unique stems; separate numerical diagnostics=30; keys and choices consistent');
}
