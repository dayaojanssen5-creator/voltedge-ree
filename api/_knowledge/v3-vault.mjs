// V3-only, read-only Vault retrieval. No worked examples, user inputs or executable formulas in the registry.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {isOwnerStudyReference,ownerMethodCandidateContext} from './method-bank.js';
const ACCESS=/role|private|access|owner|beta|tier|visibility|permission/i;
const CATS=['EE','ESAS','MATH'];
const literal=(raw,prefix)=>{const text=raw.trim().replace(/^(?:\/\*[\s\S]*?\*\/\s*)+/,'');if(!text.startsWith(prefix))throw Error('missing Vault wrapper');let payload=text.slice(prefix.length).trim();const suffix='globalThis.veAcceptVaultData?.(vaultData);';if(prefix==='const vaultData = '&&payload.endsWith(suffix))payload=payload.slice(0,-suffix.length).trim();if(!payload.endsWith(';'))throw Error('invalid Vault wrapper');return JSON.parse(payload.slice(0,-1));};
export async function loadV3VaultCatalog(root=process.cwd()){
 try{
  const read=async path=>{const raw=await readFile(join(root,path),'utf8');if(Buffer.byteLength(raw)>4_000_000)throw Error('oversize source');return raw;};
  const [vaultText,linkText,...guideTexts]=await Promise.all([read('data/vault.js'),read('api/_knowledge/v3-vault-links.json'),...CATS.map(cat=>read('data/formula-guides/'+cat.toLowerCase()+'.js'))]);
  const entries=literal(vaultText,'const vaultData = ');
  const links=JSON.parse(linkText);
  if(!Array.isArray(entries)||!entries.length||entries.some(e=>!e||!CATS.includes(e.cat)||!['FORMULA','THEORY'].includes(e.type)||typeof e.title!=='string')||!links||Array.isArray(links)||typeof links!=='object'||Object.values(links).some(t=>typeof t!=='string'))throw Error('invalid Vault schema');
  const guides={};
  for(const [i,cat] of CATS.entries()){guides[cat]=literal(guideTexts[i],'(globalThis.VE_FORMULA_STUDY ||= {})["'+cat+'"] = ');if(!guides[cat]||Array.isArray(guides[cat])||typeof guides[cat]!=='object'||Object.values(guides[cat]).some(x=>typeof x!=='string'))throw Error('invalid guide schema');}
  const refs=entries.filter(e=>!Object.keys(e).some(k=>ACCESS.test(k))).map(e=>({title:e.title,topic:e.topic||e.cat,formula:e.type==='FORMULA'?String(e.formula||''):'',note:String(e.type==='THEORY'?e.answer||e.note||'':e.note||''),condition:String(e.condition||e.note||''),verification:e.formulaVerification||'',usage:e.type==='FORMULA'?String(guides[e.cat][e.title]||''):'',trap:String(e.trap||''),type:e.type,cat:e.cat})).map(e=>({...e,referenceRequired:!isOwnerStudyReference(e)}));
  const formulaTitles=new Set(refs.filter(e=>e.type==='FORMULA').map(e=>e.title));
  return {status:'available',references:refs,links,formulaCount:refs.filter(e=>e.type==='FORMULA').length,theoryCount:refs.filter(e=>e.type==='THEORY').length,linkedFormulaCount:new Set(Object.values(links).filter(t=>formulaTitles.has(t))).size,linkedModelCount:Object.values(links).filter(t=>formulaTitles.has(t)).length};
 }catch{return {status:'unavailable',references:[],links:{},linkedModelCount:0};}
}
// Candidate recognition uses the stem and requested quantity, never the options.
const CUES=[
 [/\blinear inductor\b/i,/\b(?:energy|inductance)\b/i,['inductor_energy']],
 [/\bper-unit\b/i,/\b(?:impedance|base)\b/i,['per_unit_base_conversion']],
 [/\bhyperbola\b/i,/\b(?:focus|focal)\b/i,['hyperbola_focal_distance']],
 [/\bconditional probability\b|P\(A given B\)/i,/\b(?:probability|percent)\b/i,['conditional_probability']],
 [/\bCarnot\b/i,/\befficiency\b/i,['carnot_efficiency']],
 [/\brotating shaft\b/i,/\b(?:shaft power|mechanical power)\b/i,['shaft_power']],
 [/\bseries RLC\b/i,/\b(?:resonant frequency|resonates|resonance)\b/i,['series_lc_resonance']],
 [/\bellipse\b/i,/\b(?:focus|focal|semiminor|semimajor)\b/i,['ellipse_focal_distance']],
 [/\b(?:static liquid|hydrostatic)\b/i,/\b(?:gauge pressure|depth)\b/i,['hydrostatic_gauge_pressure']],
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

// Search the complete authorized static catalog, including formulas without Python methods.
// Code-dependent entries are discoverable by title but never supply unverified rule values.
const STOP=new Set('a an the of in to on at by with for from and or is are was were be given find calculate determine compute what how much many value using use per total formula method law equation'.split(' '));
const words=s=>new Set(String(s||'').normalize('NFKC').toLowerCase().match(/[\p{L}][\p{L}\p{N}]*/gu)?.filter(w=>!STOP.has(w))||[]);
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
function sourceStem(question){
 const raw=String(question||'').slice(0,12000);
 const line=raw.match(/(?:^|\n)\s*A[.)]\s+/);
 const marks=[...raw.matchAll(/(?:^|\s)([A-D])[.)]\s+/g)];
 const start=marks.findIndex((m,i)=>marks.slice(i,i+4).map(t=>t[1]).join('')==='ABCD');
 return line?raw.slice(0,line.index):start>=0?raw.slice(0,marks[start].index):raw;
}
function catalogRank(stem,refs){
 const query=words(stem),normalized=norm(stem);
 const overlap=set=>[...query].filter(w=>set.has(w)).length;
 return refs.map(e=>{
  const title=words(e.title),a=overlap(title),b=overlap(words(e.topic)),c=overlap(words([e.note,e.condition,e.trap,e.usage].join(' ')));
  const exact=normalized.includes(norm(e.title));
  return {e,exact,score:exact?10000+norm(e.title).length:8*a+3*b+Math.min(c,4),eligible:exact||a>=2||(a>=1&&b>=1&&c>=1)};
 }).filter(r=>r.eligible).sort((a,b)=>b.score-a.score||a.e.title.localeCompare(b.e.title));
}
export function v3VaultCandidates(question,catalog){
 const stem=sourceStem(question);
 if(/\b(?:diagram|figure|shown below|shown above)\b/i.test(stem))return [];
 const refs=catalog.references||[],byTitle=new Map(refs.filter(e=>e.type==='FORMULA').map(e=>[e.title,e]));
 const modelIds=title=>Object.keys(catalog.links||{}).filter(id=>catalog.links[id]===title);
 const found=new Map();
 const add=e=>{if(e&&!found.has(e.title))found.set(e.title,{...e,modelIds:modelIds(e.title)});};
 const ranked=catalogRank(stem,refs);
 // Explicit formula/topic names take priority; do not restrict retrieval to registered IDs.
 for(const row of ranked.filter(r=>r.exact))add(row.e);
 const code=/\b(?:PEC|NEC|Philippine Electrical Code|RA\s*7920)\b/i.test(stem)||ranked.some(r=>r.exact&&r.e.referenceRequired);
 if(code){
  for(const row of ranked.filter(r=>r.e.referenceRequired))add(row.e);
  return [...found.values()].filter(e=>e.referenceRequired).slice(0,3);
 }
 for(const [domain,target,ids] of CUES)if(domain.test(stem)&&target.test(stem)){
  for(const id of ids)add(byTitle.get(catalog.links[id]));
 }
 for(const row of ranked)if(!row.e.referenceRequired)add(row.e);
 return [...found.values()].slice(0,3);
}
export function v3VaultGuidance(q,catalog){
 if(catalog.status!=='available')return 'Vault unavailable; use only registered equations and independently validate applicability.';
 if(q.needsImage===true)return 'Inspect the original figure before selecting a formula.';
 const chosen=v3VaultCandidates(q.question,catalog);
 if(!chosen.length)return ownerMethodCandidateContext([q],catalog.references.filter(e=>!e.referenceRequired)).slice(0,850);
 const clean=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
 const rows=chosen.map((e,i)=>{
  if(e.referenceRequired)return 'Study topic: '+e.title+'. Official applicable code/reference and conditions required. No unverified rule values supplied; do not infer missing multipliers.';
  const kind=e.modelIds.length?'registered method candidate':'study reference only; no linked Python method';
  const body=e.type==='FORMULA'?'Formula: '+clean(e.formula,i===0?300:120):'Concept: '+clean(e.note,i===0?250:100);
  return 'Reference: '+e.title+' ['+kind+(e.modelIds.length?': '+e.modelIds.join(', '):'')+']\n'+body+'\nCondition: '+clean(e.condition,100)+'\nTrap: '+clean(e.trap,80)+'\nReview: '+clean(e.verification||'not independently verified',45);
 });
 return rows.join('\n').slice(0,850);
}
