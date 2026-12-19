const fs=require('fs');
const {mathjax}=require('mathjax-full/js/mathjax.js');
const {TeX}=require('mathjax-full/js/input/tex.js');
const {SVG}=require('mathjax-full/js/output/svg.js');
const {liteAdaptor}=require('mathjax-full/js/adaptors/liteAdaptor.js');
const {RegisterHTMLHandler}=require('mathjax-full/js/handlers/html.js');
const {AllPackages}=require('mathjax-full/js/input/tex/AllPackages.js');
const adaptor=liteAdaptor();RegisterHTMLHandler(adaptor);
const tex=new TeX({packages:AllPackages,formatError:(_jax,e)=>{throw e}});
const svg=new SVG({fontCache:'none'});
const doc=mathjax.document('',{InputJax:tex,OutputJax:svg});
const root=process.argv[2],forms=new Set();
for(const f of fs.readdirSync(root).filter(x=>x.endsWith('.staged.jsonl'))){
 for(const line of fs.readFileSync(root+'/'+f,'utf8').split('\n').filter(Boolean)){
 JSON.parse(line,(_,v)=>{if(typeof v==='string')for(const m of v.matchAll(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g))forms.add(m[0]);return v;});
 }}
let errors=0;
for(const t of forms){
 try{const svg=adaptor.outerHTML(doc.convert(t.slice(2,-2),{display:t[1]==='['}));if(/merror|data-mjx-error/.test(svg))errors++}catch{errors++}
}
console.log({distinct:forms.size,errors});
process.exitCode=errors?1:0;
