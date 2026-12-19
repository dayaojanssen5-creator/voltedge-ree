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
(async()=>{
 const {veV3Registry}=await import('../api/_knowledge/v3-ocr-symbols.mjs');
 const registry=veV3Registry();
 for(const [key,token] of Object.entries(registry.tex)){
  const formula=(registry.scripts[key]?'x':'')+token;
  const html=adaptor.outerHTML(doc.convert(formula,{display:false}));
  if(/merror|data-mjx-error|mathcolor="red"/i.test(html))throw Error(key+' '+formula);
 }
 console.log('MathJax tokens rendered:',Object.keys(registry.tex).length)
})().catch(e=>{console.error(e);process.exitCode=1})
