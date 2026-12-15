import {extract,warmCooldowns} from "./providers.mjs";
import {solveItems} from "./pipeline.mjs";
import {createPythonClient} from "./python-client.mjs";

// Typed input is the source of truth; a restored stem may only clear verification
// for the existing independently checked direct RLC method, not other methods.
function typedSource(text){
 if(typeof text!=="string")return null;
 const lines=text.trim().split(/\r?\n/),tail=lines.slice(-4),stem=lines.slice(0,-4).join("\n");
 if(!stem.trim()||/^\s*[A-D][.)]\s/m.test(stem))return null;
 const choices=tail.map((line,i)=>{const letter="ABCD"[i];return line.startsWith(letter+". ")&&line.slice(3).trim()?{letter,text:line.slice(3)}:null;});
 return choices.length===4&&choices.every(Boolean)?{stem,choices}:null;
}
const key=s=>s.trim().toLowerCase().replace(/[\s-]+/g,"_");
const rlcTargets=new Set(["impedance","impedance_magnitude","magnitude_of_impedance","magnitude_of_the_impedance","magnitude_of_its_impedance","total_impedance","series_rlc_impedance","z"]);
const rlcAliases=new Map([["r","resistance"],["resistor_resistance","resistance"],["resistance","resistance"],["xl","inductive_reactance"],["x_l","inductive_reactance"],["inductive_reactance","inductive_reactance"],["xc","capacitive_reactance"],["x_c","capacitive_reactance"],["capacitive_reactance","capacitive_reactance"]]);
const isRlc=item=>item.type==="numeric"&&/\bseries\s+RLC\b/i.test(item.stem)&&rlcTargets.has(key(item.target));
function normalizeRlc(item){
 if(!isRlc(item))return item;
 const canonical=s=>rlcAliases.get(key(s))??s;
 return {...item,target:"impedance",givens:item.givens.map(g=>({...g,name:canonical(g.name)})),roles:item.roles.map(r=>({...r,quantity:canonical(r.quantity)}))};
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
 const e=await extract(input,{freeKeys:keys,fetcher:guardedFetch,timeoutMs:10000,totalTimeoutMs:30000,textOrder:["groq","gemini","openrouter"],cooldowns:warmCooldowns});
 // Until independent OCR comparison is integrated, photo results must not be certified.
 // Bind typed source locally; never trust a client-supplied confirmation flag.
 const source=!input.image?typedSource(input.text):null;
 const evaluated=await Promise.all(e.items.map(async raw=>{
   const exactChoices=source&&e.items.length===1&&raw.choices.length===4&&raw.choices.every((c,i)=>c.letter===source.choices[i].letter&&c.text===source.choices[i].text);
   const item=source&&e.items.length===1?{...raw,stem:source.stem,choices:source.choices}:raw;
   const planned=exactChoices?normalizeRlc(item):item;
   const exactOriginal=!input.image&&e.items.length===1&&typeof input.text==="string"&&input.text.trim()===([raw.stem,...raw.choices.map(c=>c.letter+". "+c.text)].join("\n")).trim();
   const sourceConfirmed=Boolean(exactOriginal||(exactChoices&&isRlc(planned)));
   const [r]=source&&!exactChoices?[{id:raw.id,status:"review",reason:e.items.length!==1?"typed-item-count-mismatch":"typed-choice-mismatch",letter:null,pythonVerified:false}]:await solveItems([planned],{calculate,sourceConfirmed});
   return {card:renderItem(planned,r),diagnostic:["review","ambiguous-choices"].includes(r.status)?{id:raw.id,stage1:raw,plannerInput:planned,sourceConfirmed,reason:r.reason??r.status}:null};
 }));
 return {scanVersion:"clean",results:evaluated.map(x=>x.card),reviewDiagnostics:evaluated.flatMap(x=>x.diagnostic?[x.diagnostic]:[]),rejected:e.rejected,attempts:e.attempts,error:e.error||null};
}
