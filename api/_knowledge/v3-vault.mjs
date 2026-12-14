// V3-only, read-only Vault retrieval. No worked examples, user inputs or executable formulas in the registry.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {isOwnerStudyReference,ownerMethodCandidateContext} from './method-bank.js';
const ACCESS=/role|private|access|owner|beta|tier|visibility|permission/i;
const CATS=['EE','ESAS','MATH'];
const literal=(raw,prefix)=>{const start=raw.indexOf(prefix);if(start<0)throw Error('missing Vault wrapper');const payload=raw.slice(start+prefix.length).trim();if(!payload.endsWith(';'))throw Error('invalid Vault wrapper');return JSON.parse(payload.slice(0,-1));};
export async function loadV3VaultCatalog(root=process.cwd()){
 try{
  const read=async path=>{const raw=await readFile(join(root,path),'utf8');if(Buffer.byteLength(raw)>4_000_000)throw Error('oversize source');return raw;};
  const entries=literal(await read('data/vault.js'),'const vaultData = ');
  const links=JSON.parse(await read('api/_knowledge/v3-vault-links.json'));
  if(!Array.isArray(entries)||!entries.length||entries.some(e=>!e||!CATS.includes(e.cat)||!['FORMULA','THEORY'].includes(e.type)||typeof e.title!=='string')||!links||Array.isArray(links)||typeof links!=='object'||Object.values(links).some(t=>typeof t!=='string'))throw Error('invalid Vault schema');
  const guides={};
  for(const cat of CATS){guides[cat]=literal(await read('data/formula-guides/'+cat.toLowerCase()+'.js'),'(globalThis.VE_FORMULA_STUDY ||= {})["'+cat+'"] = ');if(!guides[cat]||Array.isArray(guides[cat])||typeof guides[cat]!=='object'||Object.values(guides[cat]).some(x=>typeof x!=='string'))throw Error('invalid guide schema');}
  const refs=entries.filter(e=>!Object.keys(e).some(k=>ACCESS.test(k))).map(e=>({title:e.title,topic:e.topic||e.cat,formula:e.type==='FORMULA'?String(e.formula||''):'',note:String(e.type==='THEORY'?e.answer||e.note||'':e.note||''),condition:String(e.condition||e.note||''),verification:e.formulaVerification||'',usage:e.type==='FORMULA'?String(guides[e.cat][e.title]||''):'',trap:String(e.trap||''),type:e.type,cat:e.cat})).filter(isOwnerStudyReference);
  const formulaTitles=new Set(refs.filter(e=>e.type==='FORMULA').map(e=>e.title));
  return {status:'available',references:refs,links,linkedModelCount:Object.values(links).filter(t=>formulaTitles.has(t)).length};
 }catch{return {status:'unavailable',references:[],links:{},linkedModelCount:0};}
}
// Candidate recognition uses the stem and requested quantity, never the options.
const CUES=[
 [/\bseries RLC\b/i,/\bimpedance\b/i,['series_rlc_magnitude']],
 [/\b(?:DC|direct current)\b.*\bshunt motor\b/i,/\b(?:back[- ]?emf|armature current|field current)\b/i,['shunt_armature_current','shunt_back_emf']],
 [/\b(?:series|divider)\b/i,/\b(?:parallel.*load|load.*parallel|loaded divider)\b/i,['loaded_divider']],
 [/\b(?:delta[- ]connected|delta connection)\b/i,/\b(?:line current|phase current|resistive|resistor)\b/i,['delta_resistive_current']],
 [/\b(?:two[- ]wire|conductor)\b/i,/\b(?:loop resistance|resistivity|conductor resistance)\b/i,['two_wire_loop']],
 [/\bpump\b/i,/\b(?:shaft|input|head|efficiency|hydraulic)\b/i,['pump_input']],
 [/\bgeometric (?:progression|sequence|series)\b/i,/\b(?:sum|terms)\b/i,['gp_sum']],
 [/\b(?:arithmetic progression|arithmetic sequence)\b/i,/\b(?:sum|terms?|difference)\b/i,['ap_nth','ap_sum']],
 [/\b(?:electron|work function)\b/i,/\b(?:escape|velocity|speed)\b/i,['electron_escape_speed']],
 [/cent(?:er|re)[ -]?tap/i,/\b(?:rectifier|PIV|peak inverse voltage|dc current|direct current)\b/i,['center_tap_rectifier_dc_current','center_tap_rectifier_piv']],
 [/\bbridge rectifier\b/i,/\b(?:PIV|peak inverse voltage)\b/i,['bridge_rectifier_piv']],
 [/\bbridge rectifier\b/i,/\b(?:average|dc voltage|direct voltage)\b/i,['bridge_average_ideal']],
 [/\bhalf[- ]wave\b/i,/\b(?:rectifier|diode)\b/i,['halfwave_nonideal_avg']],
 [/\brotary converter\b/i,/\bvoltage\b/i,['rotary_adjacent_voltage_ratio']],
 [/\brotary converter\b/i,/\bcurrent\b/i,['rotary_line_current_ratio']],
 [/\btransformer\b/i,/\b(?:secondary apparent power|secondary VA|secondary kVA)\b/i,['ideal_transformer_secondary_va']],
 [/\btransformer\b/i,/\b(?:turns|primary|secondary|ratio)\b/i,['ideal_transformer_voltage','ideal_transformer_current']],
 [/\btransformer\b/i,/\b(?:efficiency|copper loss|output power)\b/i,['transformer_output','transformer_copper_loss','transformer_efficiency']],
 [/\b(?:synchronous generator|induction motor|synchronous speed)\b/i,/\b(?:poles|frequency|slip|rpm|speed)\b/i,['synchronous_speed','motor_slip','rotor_frequency']],
 [/\binduction motor\b/i,/\b(?:rotor copper|air[- ]gap|developed power)\b/i,['rotor_copper_loss','rotor_developed_power']],
 [/\blossless\b/i,/\b(?:line|characteristic impedance)\b/i,['lossless_impedance']],
 [/\b(?:balanced|three[- ]phase)\b/i,/\b(?:apparent power|real power|power factor|line current)\b/i,['three_phase_va','ac_real_power']],
 [/\b(?:reactive power|power triangle|apparent power)\b/i,/\b(?:real power|reactive power|apparent power)\b/i,['ac_power_triangle']],
 [/\b(?:BJT|transistor)\b/i,/\b(?:base|emitter|collector|beta|gain)\b/i,['bjt_gain','bjt_kcl']],
 [/\bbuck converter\b/i,/./,['buck_ideal']],
 [/\bboost converter\b/i,/./,['boost_ideal']],
 [/\b(?:noninverting|non-inverting)\b/i,/\b(?:gain|amplifier)\b/i,['noninverting_gain']],
 [/\bcapacitor\b/i,/\b(?:energy|stores|capacitance)\b/i,['capacitor_energy']],
 [/\bRC circuit\b/i,/\b(?:time constant|capacitance|resistance)\b/i,['rc_time_constant']],
 [/\b(?:axial|Young.s modulus|elastic)\b/i,/\b(?:stress|strain|extension|force)\b/i,['axial_stress','axial_strain','hooke_axial']],
 [/\b(?:kinetic energy|mass)\b/i,/\b(?:energy|speed|velocity)\b/i,['kinetic_energy']],
 [/\b(?:right triangle|right.triangular)\b/i,/\b(?:hypotenuse|leg|side)\b/i,['right_triangle']],
 [/\btriangle\b/i,/\b(?:area|height|base)\b/i,['triangle_area']],
 [/\brectangle\b/i,/\b(?:area|width|length)\b/i,['rectangle_area']],
 [/\b(?:incompressible|pipe|flow rate)\b/i,/\b(?:flow|velocity|area)\b/i,['incompressible_flow']],
 [/\b(?:constant power|constant current|DC|resistor)\b/i,/\b(?:energy|joules|watt.hours|duration)\b/i,['constant_power_energy']],
 [/\b(?:DC|resistor|resistance|ohm)\b/i,/\b(?:voltage|current|power|resistance)\b/i,['dc_ohm','dc_power','ohm_voltage','ohm_current','resistor_power_voltage','resistor_power_current']]
];
export function v3VaultCandidates(question,catalog){
 const stem=String(question||'').split(/(?:^|\n)\s*A[.)]\s+/)[0].slice(0,12000);
 if(/\b(?:diagram|figure|shown below|shown above|PEC|Philippine Electrical Code|RA\s*7920)\b/i.test(stem))return [];
 const byTitle=new Map(catalog.references.filter(e=>e.type==='FORMULA').map(e=>[e.title,e]));
 const found=new Map();
 for(const [domain,target,ids] of CUES)if(domain.test(stem)&&target.test(stem)){
  for(const id of ids){const title=catalog.links[id];if(byTitle.has(title)&&!found.has(title))found.set(title,{...byTitle.get(title),modelIds:ids.filter(i=>catalog.links[i]===title)});}
 }
 return [...found.values()].slice(0,3);
}
export function v3VaultGuidance(q,catalog){
 if(catalog.status!=='available')return 'Vault unavailable; use only registered equations and independently validate applicability.';
 const chosen=v3VaultCandidates(q.question,catalog);
 if(!chosen.length)return ownerMethodCandidateContext([q],catalog.references).slice(0,850);
 const clean=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
 const rows=chosen.map((e,i)=>'Reference only: '+e.title+' ['+e.modelIds.join(', ')+']\nFormula: '+clean(e.formula,i===0?300:150)+'\nCondition: '+clean(e.condition,120)+'\nTrap: '+clean(e.trap,100));
 return rows.join('\n').slice(0,850);
}
