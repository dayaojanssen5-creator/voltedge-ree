// Experimental coordinator. Not wired into production. Authorization must originate
// from the server, not the request body. Adapters must be trusted server functions.
import {ownerSemanticCatalog, validateOwnerSemanticEvidence} from './equation-planner.mjs';
const unitGroups=[{"W":1,"kW":1000,"mW":0.001,"MW":1000000},{"V":1,"kV":1000,"mV":0.001},{"A":1,"mA":0.001,"kA":1000},{"ohm":1,"Ω":1,"kohm":1000,"kΩ":1000},{"Hz":1,"kHz":1000,"MHz":1000000},{"s":1,"ms":0.001,"us":0.000001,"µs":0.000001},{"Pa":1,"kPa":1000},{"m2":1,"cm2":0.0001},{"m3/s":1,"L/s":0.001}];
function choiceUnitFactor(from,to){
 if(from===to)return 1;
 const g=unitGroups.find(g=>Object.hasOwn(g,from)&&Object.hasOwn(g,to));
 return g?g[from]/g[to]:null;
}
export async function runScanV2({question,ownerAuthorized,needsImage}, {interpret,compute}={}){
 const stop=(stage,reason,extra={})=>({status:'review',stage,reason,...extra});
 if(ownerAuthorized!==true)return {status:'disabled'};
 if(needsImage!==false||typeof question!=='string')return stop('ocr','text-only-required');
 const opts=[...question.matchAll(/(?:^|\n)\s*([A-D])[.)]\s*([^\n]+)/g)];
 if(opts.map(x=>x[1]).join('')!=='ABCD')return stop('ocr','four-choices-required');
 const stem=question.slice(0,opts[0].index).trim();
 if(!stem||/\b(?:figure|diagram|shown below|shown above)\b/i.test(stem))return stop('ocr','diagram-or-empty');
 if(typeof interpret!=='function')return stop('interpret','adapter-unavailable');
 let semantic;
 try{semantic=await interpret(stem,ownerSemanticCatalog());}catch{return stop('interpret','adapter-failed');}
 let evidence;
 try{evidence=validateOwnerSemanticEvidence(semantic,stem);}catch{return stop('interpret','invalid-structure');}
 if(evidence.status!=='evidence-present'||evidence.candidate?.status!=='solved')return stop('plan',evidence.candidate?.status||evidence.status);
 const planned=evidence.candidate;
 if(typeof compute!=='function')return stop('calculate','independent-adapter-unavailable',{candidate:planned});
 let result;
 try{
  // Do not expose answer choices, planned result or model-supplied expressions.
  result=await compute({model:semantic.model,assumption:semantic.assumption,givens:semantic.givens.map(({role,value,unit})=>({role,value,unit})),target:{role:semantic.target.role,unit:semantic.target.unit}});
 }catch{return stop('calculate','adapter-failed');}
 if(result?.status!=='solved'||result.unit!==planned.unit||!Number.isFinite(result.value))return stop('calculate','invalid-independent-result');
 if(Math.abs(result.value-planned.value)>1e-8*Math.max(Math.abs(result.value),Math.abs(planned.value),Number.MIN_VALUE))return stop('verify','calculation-disagreement');
 const matches=[];
 for(const opt of opts){
  const m=opt[2].trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:[eE]([+-]?\d+))?\s*(.*)$/);
  if(!m)return stop('choices','unsupported-choice-format');
  const factor=choiceUnitFactor(m[3],planned.unit);
  if(factor===null)return stop('choices','unsupported-choice-format');
  const exponent=Number(m[2]||0), numeric=Number(m[1]+(m[2]===undefined?'':'e'+m[2]));
  const tolerance=.5*10**(exponent-(m[1].split('.')[1]||'').length);
  if(!Number.isFinite(numeric)||!Number.isFinite(tolerance)||tolerance<=0||(numeric===0&&Number(m[1])!==0))return stop('choices','unsupported-choice-format');
  const converted=numeric*factor, convertedTolerance=tolerance*factor;
  if(!Number.isFinite(converted)||!Number.isFinite(convertedTolerance)||convertedTolerance<=0||(converted===0&&numeric!==0))return stop('choices','unsupported-choice-format');
  if(Math.abs(converted-planned.value)<=convertedTolerance+1e-12*Math.abs(planned.value))matches.push(opt);
 }
 if(matches.length!==1)return stop('choices',matches.length?'ambiguous-match':'no-matching-choice');
 // Agreement alone does not establish correct interpretation or applicability.
 return {status:'candidate-agreement',stage:'choices',answer:matches[0][1]+'. '+matches[0][2].trim(),value:planned.value,unit:planned.unit,steps:planned.steps,reviewRequired:true};
}
