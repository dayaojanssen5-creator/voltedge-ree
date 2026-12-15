import {batchSchema,groqPayload,extractionPrompt,canFallback} from "./contract.mjs";
const schema={type:"json_schema",json_schema:{name:"scan_items",strict:true,schema:batchSchema}};
export function requestFor(provider,{text="",image=null},key){
 if(!key)throw new Error("missing-free-key");
 if(provider==="groq"&&!image)return {url:"https://api.groq.com/openai/v1/chat/completions",headers:{Authorization:"Bearer "+key},body:groqPayload(text)};
 if(provider==="gemini")return {url:"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",headers:{"x-goog-api-key":key},body:{systemInstruction:{parts:[{text:extractionPrompt({text,image})}]},contents:[{role:"user",parts:[{text},...(image?[{inlineData:{mimeType:image.mimeType,data:image.data}}]:[])]}],generationConfig:{responseMimeType:"application/json",responseJsonSchema:batchSchema}}};
 if(provider==="openrouter")return {url:"https://openrouter.ai/api/v1/chat/completions",headers:{Authorization:"Bearer "+key},body:{model:"openrouter/free",provider:{require_parameters:true},messages:[{role:"system",content:extractionPrompt({text,image})},{role:"user",content:image?[{type:"text",text},{type:"image_url",image_url:{url:"data:"+image.mimeType+";base64,"+image.data}}]:text}],response_format:schema}};
 throw new Error("unsupported-provider-input");
}
// Report only provider-supplied nonnegative integer token counts. Missing is not zero.
const tokenCount=n=>Number.isSafeInteger(n)&&n>=0?n:null;
export function reportedUsage(provider,data){
 const u=provider==="gemini"?data?.usageMetadata:data?.usage;
 if(!u||typeof u!=="object")return null;
 const result=provider==="gemini"?{
  inputTokens:tokenCount(u.promptTokenCount),outputTokens:tokenCount(u.candidatesTokenCount),reasoningTokens:tokenCount(u.thoughtsTokenCount),totalTokens:tokenCount(u.totalTokenCount)
 }:{inputTokens:tokenCount(u.prompt_tokens),outputTokens:tokenCount(u.completion_tokens),reasoningTokens:tokenCount(u.completion_tokens_details?.reasoning_tokens),totalTokens:tokenCount(u.total_tokens)};
 return Object.values(result).some(v=>v!==null)?result:null;
}
const clean=v=>typeof v==="string"&&/^[a-zA-Z0-9_.\-\[\]]{1,100}$/.test(v)?v:null;
function matches(s,v){
 if(s.type==="object")return !!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).every(k=>Object.hasOwn(s.properties,k))&&s.required.every(k=>Object.hasOwn(v,k)&&matches(s.properties[k],v[k]));
 if(s.type==="array")return Array.isArray(v)&&v.every(x=>matches(s.items,x));
 if(s.type==="string")return typeof v==="string"&&(!s.enum||s.enum.includes(v));
 if(s.type==="number")return Number.isFinite(v);
 return false;
}
export function normalizeBatch(raw){
 if(!raw||Object.keys(raw).length!==1||!Array.isArray(raw.items)||raw.items.length===0||raw.items.length>20)throw new Error("invalid-envelope");
 const counts=new Map();for(const row of raw.items)counts.set(row?.id,(counts.get(row?.id)||0)+1);
 const items=[],rejected=[];
 for(const row of raw.items){
 if(!matches(batchSchema.properties.items.items,row)||!row.id.trim()||!row.stem.trim()||counts.get(row.id)!==1){rejected.push({id:clean(row?.id),reason:"invalid-or-duplicate-item"});continue;}
 items.push(row);
 }
 return {items,rejected};
}
// Warm-instance cache only; no cross-instance persistence is claimed.
export function createCooldowns(){
 const entries=new Map();
 return {
  check(provider,now=Date.now()){const e=entries.get(provider);if(!e)return null;if(e.until<=now){entries.delete(provider);return null;}return e;},
  trip(provider,attempt,now=Date.now()){
   const status=attempt.status;
   const duration=status===402?Infinity:status===429?15000:status==="timeout"||status==="network-error"||status==="invalid-provider-output"||status===408||(status>=500&&status<=599)?15000:0;
   if(!duration)return;
   const header=Number.isFinite(attempt.retryAfter)&&attempt.retryAfter>=0?attempt.retryAfter*1000:0;
   const until=Math.max(entries.get(provider)?.until||0,now+Math.max(duration,header));
   entries.set(provider,{until,reason:status===402?"payment-lock":String(status)});
  }
 };
}
export const warmCooldowns=createCooldowns();
export async function extract(input,{freeKeys={},only=null,fetcher=fetch,timeoutMs=12000,totalTimeoutMs=30000,textOrder=["gemini","openrouter","groq"],cooldowns=null,now=Date.now,clock=()=>performance.now()}={}){
 const order=only?[only]:input.image?["gemini","openrouter"]:textOrder;
 const attempts=[],deadline=clock()+totalTimeoutMs;
 let lastError="extraction-unavailable",lastRejected=[];
 for(const provider of order){
 if(!freeKeys[provider])continue;
 const held=cooldowns?.check(provider,now());if(held){attempts.push({provider,status:"cooldown",errorCode:held.reason,retryAfter:Number.isFinite(held.until)?Math.ceil((held.until-now())/1000):null,durationMs:0});continue;}
 const remainingMs=Math.floor(deadline-clock());
 if(remainingMs<=0){attempts.push({provider,status:"budget-exhausted",diagnosticCode:"extraction-budget-exhausted",durationMs:0});break;}
 const req=requestFor(provider,input,freeKeys[provider]);
 const started=Date.now(),attemptTimeoutMs=Math.min(timeoutMs,remainingMs);
 let status,data,retryAfter=null,httpStatus=null,failurePhase=null,diagnosticCode=null;
 const signal=AbortSignal.timeout(attemptTimeoutMs);
 const timedOut=e=>signal.aborted||e?.name==="TimeoutError"||e?.name==="AbortError";
 try{
 const r=await fetcher(req.url,{method:"POST",headers:{"Content-Type":"application/json",...req.headers},body:JSON.stringify(req.body),signal});
 status=httpStatus=r.status;
 const h=r.headers?.get?.('retry-after');if(typeof h==='string'&&h.length<=80){if(/^\d{1,10}$/.test(h))retryAfter=Number(h);else if(Number.isFinite(Date.parse(h)))retryAfter=Math.max(0,Math.ceil((Date.parse(h)-Date.now())/1000));}
 try{data=await r.json();if(status===200)signal.throwIfAborted();}catch(e){data=null;failurePhase="body";diagnosticCode=timedOut(e)?"body-timeout":e?.name==="SyntaxError"?"malformed-response-json":"body-read-failed";if(status===200&&diagnosticCode!=="malformed-response-json")status=diagnosticCode==="body-timeout"?"timeout":"network-error";}
 }catch(e){status=timedOut(e)?"timeout":"network-error";failurePhase="headers";diagnosticCode=status==="timeout"?"headers-timeout":"headers-read-failed";}
 const error=data?.error;
 const attempt={provider,providerLabel:provider==='groq'?'Groq':provider,status,httpStatus,retryAfter,errorCode:clean(typeof error?.code==="number"?String(error.code):error?.code)||clean(error?.status),errorParam:clean(error?.param),durationMs:Date.now()-started,attemptTimeoutMs,failurePhase,diagnosticCode,usage:reportedUsage(provider,data)};
 attempts.push(attempt);
 lastError="extraction-unavailable";lastRejected=[];
 if(status===200){
   let invalidCode=diagnosticCode,raw,parsed,normalized;
   if(!invalidCode){
     try{raw=provider==="gemini"?data?.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||"").join(""):data?.choices?.[0]?.message?.content;}catch{invalidCode="invalid-provider-envelope";}
     if(!invalidCode&&(typeof raw!=="string"||!raw.trim()))invalidCode="missing-model-content";
     if(!invalidCode){try{parsed=JSON.parse(raw)}catch{invalidCode="malformed-content-json";}}
     if(!invalidCode){try{normalized=normalizeBatch(parsed)}catch{invalidCode="invalid-envelope";}}
     if(!invalidCode&&!normalized.items.length){invalidCode="schema-rejected";lastRejected=normalized.rejected;}
   }
   if(!invalidCode)return {...normalized,provider,attempts};
   status=attempt.status="invalid-provider-output";
   attempt.failurePhase=attempt.failurePhase||"validation";
   attempt.diagnosticCode=invalidCode;
   lastError="invalid-provider-output";
 }
 cooldowns?.trip(provider,attempt,now());
 if(status!==402&&!canFallback(status))break;
 }
 return {items:[],rejected:lastRejected,attempts,error:lastError};
}
