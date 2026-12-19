import {veV3SymbolRisks,veV3Registry} from '../api/_knowledge/v3-ocr-symbols.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2],output=process.argv[3];
if(!dir||!output)throw Error('Specify staged JSONL directory and report path');
const groups={},flags=[],tex=veV3Registry().tex;
for(const group of ['vault','guides','samples','quiz','mock','regular','reserve','candidates']){
 const stats=groups[group]={records:0,strings:0,flagged:0,mathSpans:0};
 const lines=readFileSync(join(dir,group+'.staged.jsonl'),'utf8').split(/\r?\n/).filter(Boolean);
 for(const line of lines){
  const row=++stats.records;
  function visit(v,path){
   if(typeof v==='string'){
    stats.strings++;
    const risks=new Set(veV3SymbolRisks(v));
    const rest=v.replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g,(s,a,b)=>{
     stats.mathSpans++;
     for(const c of a??b)if(c.charCodeAt(0)>127&&Object.hasOwn(tex,c))risks.add('unicode-in-math:'+c);
     return '';
    });
    if(/\\[()[\]]/.test(rest))risks.add('unmatched-math-delimiter');
    if(risks.size){stats.flagged++;flags.push({group,row,path,risks:[...risks]})}
   }else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))if(!/^(id|source_id|created_at|updated_at|key|answer_key)$/.test(k))visit(x,path?path+'.'+k:k);
  }
  visit(JSON.parse(line),'');
 }
}
writeFileSync(output,JSON.stringify({groups,flags},null,2));
console.log(groups,flags.length)
