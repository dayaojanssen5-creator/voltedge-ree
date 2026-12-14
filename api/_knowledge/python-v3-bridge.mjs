// Independent arithmetic, not independent proof of AI-selected inputs or model.
export const PYTHON_GUIDANCE='When an exact supported model applies, supply pythonPlan: {model, givens: {quantity_name:{value:number,unit:string}}, output_unit:string}. Use original stated quantities and units, never choice values or executable code. Omit the plan otherwise. Models and givens: electron_escape_speed(work_function in eV or J); center_tap_rectifier_dc_current(half_secondary_rms,load_resistance); center_tap_rectifier_piv(half_secondary_rms); bridge_rectifier_piv(secondary_rms); ohm_voltage(current,resistance); ohm_current(voltage,resistance); resistor_power_voltage(voltage,resistance); resistor_power_current(current,resistance). Rectifier models require ideal diodes, sinusoidal source and unfiltered output; half-secondary voltage means RMS of each half, not end-to-end. Distinguish average current and diode PIV. Resistor models require actual resistor voltage/current. Omit ambiguous or image-dependent models. Output unit must be the requested unit.';
const MODELS=new Set(['electron_escape_speed','center_tap_rectifier_dc_current','center_tap_rectifier_piv','bridge_rectifier_piv','ohm_voltage','ohm_current','resistor_power_voltage','resistor_power_current']);
export function pythonRequests(items,batch,choices){
 return items.flatMap(item=>{
   const q=batch.find(q=>q.id===item.batchId),p=item.pythonPlan;
   if(!q||q.needsImage!==false||item.itemType==='THEORY'||!p||!MODELS.has(p.model)||!p.givens||typeof p.givens!=='object'||Array.isArray(p.givens)||typeof p.output_unit!=='string')return [];
   const stem=q.question.split(/(?:^|\s)A[.)]\s+/)[0];
   if(p.model.startsWith('center_tap_')&&!/cent(?:er|re)[ -]?tap/i.test(stem))return [];
   if(p.model==='bridge_rectifier_piv'&&(!/\bbridge\b/i.test(stem)||/cent(?:er|re)[ -]?tap/i.test(stem)))return [];
   if(p.model==='electron_escape_speed'&&(!/\belectron/i.test(stem)||!/work function/i.test(stem)))return [];
   if(p.model.includes('rectifier')&&/\b(?:filtered|capacitor filter|forward drop|forward resistance|nonideal|non-ideal)\b/i.test(stem))return [];
   const givens=Object.fromEntries(Object.entries(p.givens).map(([k,v])=>[k,{value:v?.value,unit:v?.unit}]));
   if(Object.keys(givens).length>8||Object.values(givens).some(v=>typeof v.value!=='number'||!Number.isFinite(v.value)||typeof v.unit!=='string'||v.unit.length>24)||p.output_unit.length>24)return [];
   return [{id:q.id,plan:{model:p.model,givens,output_unit:p.output_unit},choices:choices(q.question)}];
 });
}
export async function pythonBatch(records,{url,secret,fetcher=globalThis.fetch,timeoutMs=2500,sign}={}){
 if(!records.length)return {status:'no-supported-plans',results:new Map()};
 if(!url||!secret||secret.length<32)return {status:'not-configured',results:new Map()};
 try{
   const dest=new URL(url);
   if(dest.protocol!=='https:'||dest.username||dest.password||dest.pathname!=='/api/python-v3'||dest.search||dest.hash)return {status:'invalid-config',results:new Map()};
   const body=JSON.stringify(records),stamp=String(Math.floor(Date.now()/1000));
   if(!sign){const {createHmac}=await import('node:crypto');sign=(key,msg)=>createHmac('sha256',key).update(msg).digest('hex');}
   const resp=await fetcher(dest.toString(),{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','X-V3-Time':stamp,'X-V3-Signature':sign(secret,stamp+'.'+body)},body,signal:AbortSignal.timeout(Math.max(100,Math.min(timeoutMs,3000)))});
   if(!resp.ok)return {status:'unavailable',results:new Map()};
   const payload=await resp.json(),results=new Map();
   if(!Array.isArray(payload.results))return {status:'invalid-response',results};
   for(const r of payload.results){
      const expected=records.find(x=>x.id===r?.id);
      if(!expected||results.has(r.id)||r.model!==expected.plan.model||r.unit!==expected.plan.output_unit||!Number.isFinite(r.value)||!['unique-match','no-matching-choice','ambiguous-choices','unparseable-choices'].includes(r.status)||r.status==='unique-match'&&!/^[ABCD]$/.test(r.letter))continue;
      results.set(r.id,{model:r.model,value:r.value,unit:r.unit,status:r.status,letter:r.status==='unique-match'?r.letter:null});
   }
   return {status:'completed',results};
 }catch{return {status:'unavailable',results:new Map()};}
}
export function applyPythonCheck(candidate,computed){
 if(!computed)return candidate;
 const letter=String(candidate.answer||'').match(/^([A-D])[.)]\s+/)?.[1];
 const verificationStatus=computed.status==='unique-match'?(letter===computed.letter?'python-agreement-conditional':'python-disagreement'):('python-'+computed.status);
 return {...candidate,pythonCheck:computed,verificationStatus,calculationChecked:false,reviewRequired:true};
}
