import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {veV3Registry} from '../api/_knowledge/v3-ocr-symbols.mjs';
const [dir,out]=process.argv.slice(2);
if(!dir||!out||resolve(dir)===resolve(out))throw Error('Specify distinct input and new output directories');
mkdirSync(out);
const changes=['SOURCE | ROW | FIELD | BEFORE | AFTER'];
for(const group of ['vault','guides','samples','quiz','mock','regular','reserve','candidates']){
 const file=group+'.staged.jsonl';
 const rows=readFileSync(join(dir,file),'utf8').split('\n').map((line,i)=>{
 if(!line.trim())return line;
 const before=changes.length;
 function visit(v,path){
 if(typeof v==='string')return v.replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g,s=>{
 const next=s.replaceAll('−',veV3Registry().tex['−']);
 if(s!==next)changes.push([group,i+1,path,s,next].join(' | '));
 return next;
 });
 if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))if(!/^(id|source_id|created_at|updated_at|key|answer_key)$/.test(k))v[k]=visit(x,path?path+'.'+k:k);
 return v;
 }
 const obj=visit(JSON.parse(line),'');
 return changes.length===before?line:JSON.stringify(obj);
 });
 writeFileSync(join(out,file),rows.join('\n'));
}
writeFileSync(join(out,'BEFORE-AFTER.txt'),changes.join('\n')+'\n');
