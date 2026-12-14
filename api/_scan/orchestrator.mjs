import {extract} from "./providers.mjs";
import {solveItems} from "./pipeline.mjs";
import {createPythonClient} from "./python-client.mjs";
export function renderItem(item,r){
 const selected=r.status==="verified"?r.letter:null;
 const badges={verified:"Verified (Python)",review:"Review","near-match":"Near Match (Check Rounding)","no-match":"No Choice Match","ambiguous-choices":"Review",study:item.type==="theory"?"Theory Guide":"Formula Hint"};
 return {id:item.id,stem:item.stem,choices:item.choices,...r,pickedChoice:selected,letter:selected,badge:badges[r.status]||"Review",headline:r.reviewPrompt||(r.result?String(r.result.value)+" "+r.result.unit:r.reason||"Review question"),studyNote:r.conditionalBranches?.map(b=>({assumption:b.assumption,value:b.value,unit:b.unit}))||[]};
}
export function freeKeys(env){
 return Object.fromEntries(["gemini","groq","openrouter"].flatMap(p=>{const n=p.toUpperCase();return env["CLEAN_"+n+"_FREE_CONFIRMED"]==="true"&&env["CLEAN_"+n+"_FREE_API_KEY"]?[[p,env["CLEAN_"+n+"_FREE_API_KEY"]]]:[];}));
}
export async function orchestrate(input,{env=process.env,reserve,fetcher=fetch,calculate=createPythonClient({env,fetcher})}={}){
 if(!calculate||env.CLEAN_SCAN_ENABLED!=="true"||env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!=="scan-clean-rebuild")return {error:"clean-preview-disabled"};
 // Initial live smoke test: use the existing key only with the hard-coded zero-price router.
 const keys=env.CLEAN_OPENROUTER_FREE_CONFIRMED==="true"&&env.OPENROUTER_API_KEY?{openrouter:env.OPENROUTER_API_KEY}:{};
 if(!Object.keys(keys).length)return {error:"no-confirmed-free-provider"};
 if(typeof reserve!=="function")return {error:"quota-unavailable"};
 // Each attempted provider request, including fallback, requires a reservation.
 const guardedFetch=async(url,opt)=>{if(await reserve()!==true)return {status:403,json:async()=>({error:{code:"quota-denied"}})};return fetcher(url,opt);};
 const e=await extract(input,{freeKeys:keys,fetcher:guardedFetch,timeoutMs:10000});
 // Until independent OCR comparison is integrated, photo results must not be certified.
 // Exact original text comparison only; no client-supplied confirmation flag.
 const results=await Promise.all(e.items.map(async item=>{
 const sourceConfirmed=!input.image&&typeof input.text==="string"&&input.text.trim()===([item.stem,...item.choices.map(c=>c.letter+". "+c.text)].join("\n")).trim();
 const [r]=await solveItems([item],{calculate,sourceConfirmed});return renderItem(item,r);
 }));
 return {scanVersion:"clean",results,rejected:e.rejected,attempts:e.attempts,error:e.error||null};
}
