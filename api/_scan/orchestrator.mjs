import {extract,warmCooldowns} from "./providers.mjs";
import {solveItems} from "./pipeline.mjs";
import {recoverDirectEvidence} from "./evidence.mjs";
import {createPythonClient} from "./python-client.mjs";

// Typed input is the source of truth. Missing echoed choices are not OCR errors.
// Conflicting echoed choices and non-RLC paraphrases still require review.
function typedSource(text){
 if(typeof text!=="string")return null;
 const lines=text.trim().split(/\r?\n/),tail=lines.slice(-4),stem=lines.slice(0,-4).join("\n");
 if(!stem.trim()||/^\s*[A-D][.)]\s/m.test(stem))return null;
 const choices=tail.map((line,i)=>{const letter="ABCD"[i];return line.startsWith(letter+". ")&&line.slice(3).trim()?{letter,text:line.slice(3)}:null;});
 return choices.length===4&&choices.every(Boolean)?{stem,choices}:null;
}
export const MAX_SCAN_ITEMS=10;
// Typed questions can only be certified when each original block is uniquely bound.
function numberedSources(text){
 if(typeof text!=="string")return {count:0,sources:null};
 const rows=text.trim().split(/\r?\n/);
 const starts=rows.flatMap((line,i)=>/^\s*\d+[.)]\s+\S/.test(line)?[i]:[]);
 const count=Math.max(starts.length,rows.filter(line=>/^\s*A[.)]\s+\S/.test(line)).length);
 if(starts.length<2||starts[0]!==0)return {count,sources:null};
 const sources=starts.map((start,i)=>{
  const block=rows.slice(start,starts[i+1]??rows.length).join("\n").trim();
  const parsed=typedSource(block);
  const number=rows[start].match(/^\s*(\d+)[.)]\s+/)?.[1];
  return parsed&&number?{...parsed,number}:null;
 });
 if(sources.some(x=>!x)||new Set(sources.map(x=>x.number)).size!==sources.length)return {count,sources:null};
 return {count,sources};
}
const stemBody=s=>s.trim().replace(/^\d+[.)]\s+/,"");
function batchMatch(raw,source){
 const printed=raw.stem.trim().match(/^(\d+)[.)]\s+/)?.[1];
 return (!printed||printed===source.number)&&stemBody(raw.stem)===stemBody(source.stem);
}
function limitResult(attempts=[]){return {scanVersion:"clean",results:[],reviewDiagnostics:[],rejected:[],attempts,error:"scan-question-limit-exceeded",maxQuestions:MAX_SCAN_ITEMS};}
const key=s=>s.trim().replace(/([a-z0-9])([A-Z])/g,"$1_$2").toLowerCase().replace(/[\s-]+/g,"_");
const rlcTargets=new Set(["impedance","impedance_magnitude","magnitude_of_impedance","magnitude_of_the_impedance","magnitude_of_its_impedance","total_impedance","series_rlc_impedance","z"]);
const rlcAliases=new Map([["r","resistance"],["resistor_resistance","resistance"],["resistance","resistance"],["xl","inductive_reactance"],["x_l","inductive_reactance"],["inductive_reactance","inductive_reactance"],["xc","capacitive_reactance"],["x_c","capacitive_reactance"],["capacitive_reactance","capacitive_reactance"]]);
const isRlc=item=>item.type==="numeric"&&/\bseries\s+RLC\b/i.test(item.stem)&&rlcTargets.has(key(item.target));
function normalizeRlc(item){
 if(!isRlc(item))return item;
 const canonical=s=>rlcAliases.get(key(s))??s;
 return {...item,target:"impedance",givens:item.givens.map(g=>({...g,name:canonical(g.name)})),roles:item.roles.map(r=>({...r,quantity:canonical(r.quantity)}))};
}

// Normalize only known aliases with explicit supporting source context.
function normalizeTyped(item){
 let out=normalizeRlc(item);
 if(out.type==="numeric"&&/\bbalanced three[- ]phase\b/i.test(out.stem)&&/\btotal real power\b/i.test(out.stem)&&["real_power","total_real_power"].includes(key(out.target))){
   out={...out,target:"real_power",givens:out.givens.map(g=>g.name==="power_factor"&&g.unit===""?{...g,unit:"1"}:g)};
 }
 return out;
}
export function renderItem(item,r){
 const selected=r.status==="verified"?r.letter:null;
 const badges={verified:"Verified (Python)",review:"Review","near-match":"Near Match (Check Rounding)","no-match":"No Choice Match","ambiguous-choices":"Review",study:item.type==="theory"?"Theory Guide":"Formula Hint"};
 return {id:item.id,stem:item.stem,choices:item.choices,...r,pickedChoice:selected,letter:selected,badge:badges[r.status]||"Review",headline:r.reviewPrompt||(r.result?String(r.result.value)+" "+r.result.unit:r.reason||"Review question"),studyNote:r.conditionalBranches?.map(b=>({assumption:b.assumption,value:b.value,unit:b.unit}))||[]};
}
export function freeKeys(env){
 return Object.fromEntries(["gemini","openrouter","groq"].flatMap(p=>{const n=p.toUpperCase();const key=env["CLEAN_"+n+"_FREE_API_KEY"]||env[n+"_API_KEY"];return env["CLEAN_"+n+"_FREE_CONFIRMED"]==="true"&&key?[[p,key]]:[];}));
}
export async function orchestrate(input,{env=process.env,reserve,fetcher=fetch,calculate=createPythonClient({env,fetcher})}={}){
 if(!calculate||env.CLEAN_SCAN_ENABLED!=="true"||env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!=="scan-clean-rebuild")return {error:"clean-preview-disabled"};
 // Existing project credentials may be reused only with explicit Clean Scan free-tier confirmation.
 const keys=freeKeys(env);
 if(!Object.keys(keys).length)return {error:"no-confirmed-free-provider"};
 if(typeof reserve!=="function")return {error:"quota-unavailable"};
 // Each attempted provider request, including fallback, requires a reservation.
 const guardedFetch=async(url,opt)=>{opt.signal.throwIfAborted();const allowed=await reserve(opt.signal);opt.signal.throwIfAborted();if(allowed!==true)return {status:403,json:async()=>({error:{code:"quota-denied"}})};return fetcher(url,opt);};
 const typed=!input.image?numberedSources(input.text):{count:0,sources:null};
 if(typed.count>MAX_SCAN_ITEMS)return limitResult();
 const e=await extract(input,{freeKeys:keys,fetcher:guardedFetch,timeoutMs:10000,totalTimeoutMs:30000,textOrder:["groq","gemini","openrouter"],cooldowns:warmCooldowns});
 // Until independent OCR comparison is integrated, photo results must not be certified.
 // Bind typed source locally; never trust a client-supplied confirmation flag.
 if(e.items.length+(e.rejected?.length||0)>MAX_SCAN_ITEMS)return limitResult(e.attempts);
 if(typed.sources&&e.items.length&&!e.error){
  const sources=typed.sources;
  const matches=sources.map(source=>e.items.filter(raw=>batchMatch(raw,source)));
  const evaluated=await Promise.all(sources.map(async (source,i)=>{
   const candidates=matches[i];
   const raw=candidates.length===1?candidates[0]:null;
   const unique=raw&&matches.filter(list=>list.includes(raw)).length===1;
   const compatible=unique&&(raw.choices.length===0||(raw.choices.length===4&&raw.choices.every((c,j)=>c.letter===source.choices[j].letter&&c.text===source.choices[j].text)));
   const base={...(raw||{type:"numeric",givens:[],target:"",targetUnit:"",roles:[],missingCritical:[]}),id:source.number,stem:source.stem,choices:source.choices};
   const planned=compatible?recoverDirectEvidence(normalizeTyped(base)):base;
   const [r]=compatible?await solveItems([planned],{calculate,sourceConfirmed:true}):[{id:source.number,status:"review",reason:!unique?"typed-batch-source-mismatch":"typed-choice-mismatch",letter:null,pythonVerified:false}];
   return {card:renderItem(planned,r),diagnostic:["review","ambiguous-choices"].includes(r.status)?{id:source.number,stage1:raw,plannerInput:planned,sourceConfirmed:Boolean(compatible),reason:r.reason??r.status}:null};
  }));
  const unmatched=e.items.filter(raw=>!matches.some(list=>list.length===1&&list[0]===raw&&matches.filter(other=>other.includes(raw)).length===1));
  return {scanVersion:"clean",results:evaluated.map(x=>x.card),reviewDiagnostics:evaluated.flatMap(x=>x.diagnostic?[x.diagnostic]:[]),rejected:[...e.rejected,...unmatched.map(raw=>({id:raw.id,reason:"unbound-provider-item"}))],attempts:e.attempts,error:null};
 }
 const source=!input.image?typedSource(input.text):null;
 const evaluated=await Promise.all(e.items.map(async raw=>{
   const single=Boolean(source&&e.items.length===1);
   const exactChoices=single&&raw.choices.length===4&&raw.choices.every((c,i)=>c.letter===source.choices[i].letter&&c.text===source.choices[i].text);
   const exactStem=single&&raw.stem===source.stem;
   const missingOnly=exactStem&&raw.choices.length===0;
   const choicesCompatible=exactChoices||missingOnly;
   const item=single?{...raw,stem:source.stem,choices:source.choices}:raw;
   const normalized=choicesCompatible?normalizeTyped(item):item;
   // Preserve the previous narrow RLC paraphrase path, but only repair evidence
   // when the AI also echoes the exact typed stem and bindings independently match.
   const planned=exactStem&&choicesCompatible?recoverDirectEvidence(normalized):normalized;
   const exactOriginal=!input.image&&e.items.length===1&&typeof input.text==="string"&&input.text.trim()===([raw.stem,...raw.choices.map(c=>c.letter+". "+c.text)].join("\n")).trim();
   const sourceConfirmed=Boolean(exactOriginal||(exactStem&&choicesCompatible)||(exactChoices&&isRlc(planned)));
   const [r]=source&&!choicesCompatible?[{id:raw.id,status:"review",reason:e.items.length!==1?"typed-item-count-mismatch":"typed-choice-mismatch",letter:null,pythonVerified:false}]:await solveItems([planned],{calculate,sourceConfirmed});
   return {card:renderItem(planned,r),diagnostic:["review","ambiguous-choices"].includes(r.status)?{id:raw.id,stage1:raw,plannerInput:planned,sourceConfirmed,reason:r.reason??r.status}:null};
 }));
 return {scanVersion:"clean",results:evaluated.map(x=>x.card),reviewDiagnostics:evaluated.flatMap(x=>x.diagnostic?[x.diagnostic]:[]),rejected:e.rejected,attempts:e.attempts,error:e.error||null};
}
