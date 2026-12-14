// Independent arithmetic, not independent proof of AI-selected inputs or model.
export const PYTHON_GUIDANCE='When an exact supported model applies, supply pythonPlan: {model, givens: {quantity_name:{value:number,unit:string}}, output_unit:string}. Use original stated quantities and units, never choice values or executable code. Omit the plan otherwise. Models and givens: electron_escape_speed(work_function in eV or J); center_tap_rectifier_dc_current(half_secondary_rms,load_resistance); center_tap_rectifier_piv(half_secondary_rms); bridge_rectifier_piv(secondary_rms); ohm_voltage(current,resistance); ohm_current(voltage,resistance); resistor_power_voltage(voltage,resistance); resistor_power_current(current,resistance). Rectifier models require ideal diodes, sinusoidal source and unfiltered output; half-secondary voltage means RMS of each half, not end-to-end. Distinguish average current and diode PIV. Resistor models require actual resistor voltage/current. Omit ambiguous or image-dependent models. Output unit must be the requested unit. Alternatively use model symbolic with relations:[one to three registered IDs], target:exact unknown variable name, givens and output_unit. Choose only related equations with stated applicability. DC circuit: dc_ohm(voltage,current,resistance), dc_power(power,voltage,current), constant_power_energy(energy,power,time). Ideal single-phase transformer: ideal_transformer_voltage(primary_voltage,secondary_voltage,primary_turns,secondary_turns), ideal_transformer_current(primary_current,secondary_current,primary_turns,secondary_turns), ideal_transformer_secondary_va(secondary_va,secondary_voltage,secondary_current). Induction motor in positive motoring slip below 1: synchronous_speed(synchronous_rpm,frequency,poles), motor_slip(synchronous_rpm,rotor_rpm,slip), rotor_frequency(rotor_frequency,frequency,slip). Incompressible flow: incompressible_flow(flow,area,speed). Rectangle: rectangle_area(area,length,width). Use turns and poles as count units, rpm, Hz, pu or %, VA/kVA, m² or cm², m³/s or L/s, s/h, J/Wh as appropriate. Supply only actual givens, not precomputed intermediates. Never supply formula strings or arbitrary expressions. Additional relations: balanced sinusoidal AC three_phase_va(apparent_power,line_voltage,line_current), ac_real_power(real_power,apparent_power,power_factor), ac_power_triangle(apparent_power,real_power,reactive_magnitude). For three-phase VA use explicitly balanced load and line RMS quantities; reactive magnitude is unsigned, not signed Q; do not use triangle for distortion. Transformer loss family: transformer_output(output_power,rated_va,load_fraction,power_factor), transformer_copper_loss(copper_loss,full_load_copper_loss,load_fraction), transformer_efficiency(efficiency,output_power,core_loss,copper_loss). Assume constant core loss and copper loss proportional to load fraction squared, rated-or-below operation; do not use for maximum-efficiency conditions without separate justification. Motor family: rotor_copper_loss(rotor_copper_loss,airgap_power,slip), rotor_developed_power(developed_power,airgap_power,slip); air-gap power is not electrical input; developed power excludes shaft rotational losses. Fractions efficiency, load_fraction and power_factor must be in (0,1]; use var/kvar for reactive magnitude.';
const MODELS=new Set(['symbolic','electron_escape_speed','center_tap_rectifier_dc_current','center_tap_rectifier_piv','bridge_rectifier_piv','ohm_voltage','ohm_current','resistor_power_voltage','resistor_power_current']);
const SYMBOLIC_FAMILIES=[
 {dc_ohm:['voltage','current','resistance'],dc_power:['power','voltage','current'],constant_power_energy:['energy','power','time']},
 {ideal_transformer_voltage:['primary_voltage','secondary_voltage','primary_turns','secondary_turns'],ideal_transformer_current:['primary_current','secondary_current','primary_turns','secondary_turns'],ideal_transformer_secondary_va:['secondary_va','secondary_voltage','secondary_current']},
 {synchronous_speed:['synchronous_rpm','frequency','poles'],motor_slip:['synchronous_rpm','rotor_rpm','slip'],rotor_frequency:['rotor_frequency','frequency','slip'],rotor_copper_loss:['rotor_copper_loss','airgap_power','slip'],rotor_developed_power:['developed_power','airgap_power','slip']},
 {three_phase_va:['apparent_power','line_voltage','line_current'],ac_real_power:['real_power','apparent_power','power_factor'],ac_power_triangle:['apparent_power','real_power','reactive_magnitude']},
 {transformer_output:['output_power','rated_va','load_fraction','power_factor'],transformer_copper_loss:['copper_loss','full_load_copper_loss','load_fraction'],transformer_efficiency:['efficiency','output_power','core_loss','copper_loss']},
 {incompressible_flow:['flow','area','speed']},{rectangle_area:['area','length','width']}
];
// Conservative screening of explicitly incompatible contexts; not proof of model selection.
function expandedApplicability(plan,stem){
 if(plan.model!=='symbolic')return true;
 const ids=plan.relations;
 const ac=ids.some(x=>['three_phase_va','ac_real_power','ac_power_triangle'].includes(x));
 if(ac&&/\b(?:unbalanced|non[- ]?sinusoidal|harmonic distortion|distorted|nonlinear load)\b/i.test(stem))return false;
 if(ids.includes('three_phase_va')&&(!/\b(?:three|3)[ -]?phase\b|3\s*φ/i.test(stem)||!/\b(?:balanced|symmetrical)\b/i.test(stem)||/\b(?:single|1)[ -]?phase\b/i.test(stem)))return false;
 if(ids.some(x=>x.startsWith('transformer_'))&&(!/\btransformer\b/i.test(stem)||/\b(?:maximum|peak|maximal)\s+efficiency\b/i.test(stem)))return false;
 if(ids.some(x=>['rotor_copper_loss','rotor_developed_power'].includes(x))&&(!/\binduction\s+(?:motor|machine)\b/i.test(stem)||/\b(?:generator|generating|plugging)\b/i.test(stem)))return false;
 return true;
}
function symbolicPlan(p,givens){
 if(!Array.isArray(p.relations)||p.relations.length<1||p.relations.length>3||new Set(p.relations).size!==p.relations.length||typeof p.target!=='string'||Object.hasOwn(givens,p.target))return null;
 const family=SYMBOLIC_FAMILIES.find(f=>p.relations.every(id=>typeof id==='string'&&Object.hasOwn(f,id)));
 if(!family)return null;
 const variables=new Set(p.relations.flatMap(id=>family[id]));
 if(!variables.has(p.target)||!Object.keys(givens).length||!Object.keys(givens).every(k=>variables.has(k)))return null;
 return {model:'symbolic',relations:[...p.relations],target:p.target,givens,output_unit:p.output_unit};
}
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
   const plan=p.model==='symbolic'?symbolicPlan(p,givens):{model:p.model,givens,output_unit:p.output_unit};
   return plan&&expandedApplicability(plan,stem)?[{id:q.id,plan,choices:choices(q.question)}]:[];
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
      if(r.model==='symbolic'&&(r.target!==expected.plan.target||JSON.stringify(r.relations)!==JSON.stringify(expected.plan.relations)))continue;
      results.set(r.id,{model:r.model,value:r.value,unit:r.unit,status:r.status,letter:r.status==='unique-match'?r.letter:null,...(r.model==='symbolic'?{target:r.target,relations:r.relations}:{})});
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
