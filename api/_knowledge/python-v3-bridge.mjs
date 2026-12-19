import {engineeringSourcePlan,engineeringEvidence,engineeringMethod} from './v3-engineering-source.mjs';
export {engineeringSourcePlan};
import {mathEvidence,mathSourcePlan} from './v3-math-source.mjs';
export {mathSourcePlan};
import {isExpansionPlan,matchesExpansionPlan} from './v3-expansion.mjs';
// Independent arithmetic, not independent proof of AI-selected inputs or model.
export const PYTHON_GUIDANCE='When an exact supported model applies, supply pythonPlan: {model, givens: {quantity_name:{value:number,unit:string}}, output_unit:string}. Use original stated quantities and units, never choice values or executable code. Return null otherwise; never omit pythonPlan. Models and givens: electron_escape_speed(work_function in eV or J); center_tap_rectifier_dc_current(half_secondary_rms,load_resistance); center_tap_rectifier_piv(half_secondary_rms); bridge_rectifier_piv(secondary_rms); ohm_voltage(current,resistance); ohm_current(voltage,resistance); resistor_power_voltage(voltage,resistance); resistor_power_current(current,resistance). Rectifier models require ideal diodes, sinusoidal source and unfiltered output; half-secondary voltage means RMS of each half, not end-to-end. Distinguish average current and diode PIV. Resistor models require actual resistor voltage/current. Omit ambiguous or image-dependent models. Output unit must be the requested unit. Alternatively use model symbolic with relations:[one to three registered IDs], target:exact unknown variable name, givens and output_unit. Choose only related equations with stated applicability. DC circuit: dc_ohm(voltage,current,resistance), dc_power(power,voltage,current), constant_power_energy(energy,power,time). Ideal single-phase transformer: ideal_transformer_voltage(primary_voltage,secondary_voltage,primary_turns,secondary_turns), ideal_transformer_current(primary_current,secondary_current,primary_turns,secondary_turns), ideal_transformer_secondary_va(secondary_va,secondary_voltage,secondary_current). Induction motor in positive motoring slip below 1: synchronous_speed(synchronous_rpm,frequency,poles), motor_slip(synchronous_rpm,rotor_rpm,slip), rotor_frequency(rotor_frequency,frequency,slip). Lossless uniform transmission line: lossless_impedance(characteristic_impedance,inductance_per_length,capacitance_per_length), use H/km, mH/km, H/m, µH/m, F/km, nF/km, F/m, pF/m and Ω; never use for a lossy line. Incompressible flow: incompressible_flow(flow,area,speed). Rectangle: rectangle_area(area,length,width). Use turns and poles as count units, rpm, Hz, pu or %, VA/kVA, m² or cm², m³/s or L/s, s/h, J/Wh as appropriate. Supply only actual givens, not precomputed intermediates. Never supply formula strings or arbitrary expressions. Additional relations: balanced sinusoidal AC three_phase_va(apparent_power,line_voltage,line_current), ac_real_power(real_power,apparent_power,power_factor), ac_power_triangle(apparent_power,real_power,reactive_magnitude). For three-phase VA use explicitly balanced load and line RMS quantities; reactive magnitude is unsigned, not signed Q; do not use triangle for distortion. Transformer loss family: transformer_output(output_power,rated_va,load_fraction,power_factor), transformer_copper_loss(copper_loss,full_load_copper_loss,load_fraction), transformer_efficiency(efficiency,output_power,core_loss,copper_loss). Assume constant core loss and copper loss proportional to load fraction squared, rated-or-below operation; do not use for maximum-efficiency conditions without separate justification. Motor family: rotor_copper_loss(rotor_copper_loss,airgap_power,slip), rotor_developed_power(developed_power,airgap_power,slip); air-gap power is not electrical input; developed power excludes shaft rotational losses. Fractions efficiency, load_fraction and power_factor must be in (0,1]; use var/kvar for reactive magnitude.'+" Additional registered symbolic IDs (only use under their physical assumptions): bjt_gain(collector_current,base_current,beta_gain); bjt_kcl(emitter_current,collector_current,base_current); buck_ideal(output_voltage,input_voltage,duty_cycle); boost_ideal(output_voltage,input_voltage,duty_cycle); noninverting_gain(voltage_gain,feedback_resistance,ground_resistance); capacitor_energy(energy,capacitance,voltage); rc_time_constant(time_constant,resistance,capacitance); bridge_average_ideal(dc_voltage,secondary_rms); axial_stress(stress,force,area); axial_strain(strain,extension,original_length); hooke_axial(stress,strain,young_modulus); kinetic_energy(energy,mass,speed); right_triangle(hypotenuse,leg_a,leg_b); triangle_area(area,base,height); ap_nth(nth_term,first_term,term_count,common_difference); ap_sum(series_sum,first_term,nth_term,term_count). BJT forward-active current magnitudes; ideal buck/boost steady CCM; noninverting ideal linear negative-feedback opamp; linear capacitance, single RC time constant; ideal unfiltered sinusoidal full-wave bridge; uniform axial tension and linear elasticity for Hooke; nonrelativistic kinetic energy; right triangle; positive increasing arithmetic progression only, unit 1 for terms and difference, terms for count. Fixed models: halfwave_nonideal_avg(secondary_rms,forward_voltage,series_resistance,diode_resistance,load_resistance) uses constant forward drop and linear resistances, sinusoidal unfiltered half-wave; rotary_adjacent_voltage_ratio(phase_count) uses equally spaced rings and ideal sinusoidal induced voltage; rotary_line_current_ratio(phase_count,efficiency,power_factor) assumes balanced AC input to DC output, ring-neutral phase voltage and given efficiency/PF. Use phases for ring count (3/6/12), unit 1 or % for ratio. Units F/µF/nF/pF, Pa/MPa/GPa, N/kN, kg/g, mm/mm². If a plan lacks an input, omit that given rather than invent it. Do not claim full verification.";
const TRIAL2_GUIDANCE=" Additional registered methods (positive quantities; preserve the precise given roles): series_rlc_magnitude(impedance_magnitude,resistance,inductive_reactance,capacitive_reactance), sinusoidal series RLC magnitude only; shunt_armature_current(armature_current,line_current,field_current) + shunt_back_emf(back_emf,terminal_voltage,armature_current,armature_resistance), DC shunt motor only, neglect brush drop only if unstated; loaded_divider(load_voltage,source_voltage,upper_resistance,lower_resistance,load_resistance), single source and two series resistors with one load across lower resistor only; delta_resistive_current(line_current,line_voltage,phase_resistance), balanced purely resistive delta; two_wire_loop(loop_resistance,resistivity,one_way_length,conductor_area), two equal DC wires and one-way length, not total length; pump_input(shaft_input_power,density,gravity,flow,head,efficiency), pump shaft input = hydraulic output / efficiency, NOT turbine output. gp_sum(series_sum,first_term,common_ratio,term_count), finite positive GP, 2–100 terms, ratio not 1, target series_sum only. Units Ω, Ω·m, kg/m³, m/s², m, mm², m³/s, kW, terms, 1. Do not use a computed intermediate as a given; select synchronous_speed to solve generator pole count or transformer_copper_loss for current fraction; express a written fraction like two-thirds as 0.6666666666666666 unit 1. ";
const FIXED_TARGETS={halfwave_nonideal_avg:'dc_voltage',rotary_adjacent_voltage_ratio:'rotary_voltage_ratio',rotary_line_current_ratio:'rotary_current_ratio',electron_escape_speed:'speed',center_tap_rectifier_dc_current:'dc_current',center_tap_rectifier_piv:'piv',bridge_rectifier_piv:'piv',ohm_voltage:'voltage',ohm_current:'current',resistor_power_voltage:'power',resistor_power_current:'power'};
export const V3_INTERPRETATION_MODELS=['','symbolic',...Object.keys(FIXED_TARGETS)];
const MODELS=new Set(['halfwave_nonideal_avg','rotary_adjacent_voltage_ratio','rotary_line_current_ratio','symbolic','electron_escape_speed','center_tap_rectifier_dc_current','center_tap_rectifier_piv','bridge_rectifier_piv','ohm_voltage','ohm_current','resistor_power_voltage','resistor_power_current']);
const SYMBOLIC_FAMILIES=[
 {"inductor_energy":["magnetic_energy","inductance","current"]},
 {"per_unit_base_conversion":["old_impedance_pu","new_impedance_pu","old_base_voltage","new_base_voltage","old_base_va","new_base_va"]},
 {"hyperbola_focal_distance":["hyperbola_focus","transverse_semiaxis","conjugate_semiaxis"]},
 {"conditional_probability":["conditional_probability","conditioning_probability","joint_probability"]},
 {"carnot_efficiency":["carnot_efficiency","hot_temperature","cold_temperature"]},
 {"shaft_power":["shaft_power","shaft_torque","shaft_speed"]},
 {series_lc_resonance:['resonant_frequency','inductance','capacitance']},
 {ellipse_focal_distance:['focal_distance','semimajor_axis','semiminor_axis']},
 {hydrostatic_gauge_pressure:['gauge_pressure','density','gravity','depth']},
 {turbine_output:['turbine_output_power','density','gravity','flow','head','efficiency']},
 {thermal_free_expansion:['thermal_extension','original_length','temperature_change','thermal_coefficient']},
 ...[{"series_rlc_magnitude":["impedance_magnitude","resistance","inductive_reactance","capacitive_reactance"]},{"shunt_armature_current":["armature_current","line_current","field_current"],"shunt_back_emf":["back_emf","terminal_voltage","armature_current","armature_resistance"]},{"loaded_divider":["load_voltage","source_voltage","upper_resistance","lower_resistance","load_resistance"]},{"delta_resistive_current":["line_current","line_voltage","phase_resistance"]},{"two_wire_loop":["loop_resistance","resistivity","one_way_length","conductor_area"]},{"pump_input":["shaft_input_power","density","gravity","flow","head","efficiency"]},{"gp_sum":["series_sum","first_term","common_ratio","term_count"]}],
 {dc_ohm:['voltage','current','resistance'],dc_power:['power','voltage','current'],constant_power_energy:['energy','power','time']},
 {ideal_transformer_voltage:['primary_voltage','secondary_voltage','primary_turns','secondary_turns'],ideal_transformer_current:['primary_current','secondary_current','primary_turns','secondary_turns'],ideal_transformer_secondary_va:['secondary_va','secondary_voltage','secondary_current']},
 {synchronous_speed:['synchronous_rpm','frequency','poles'],motor_slip:['synchronous_rpm','rotor_rpm','slip'],rotor_frequency:['rotor_frequency','frequency','slip'],rotor_copper_loss:['rotor_copper_loss','airgap_power','slip'],rotor_developed_power:['developed_power','airgap_power','slip']},
 {three_phase_va:['apparent_power','line_voltage','line_current'],ac_real_power:['real_power','apparent_power','power_factor'],ac_power_triangle:['apparent_power','real_power','reactive_magnitude']},
 {transformer_output:['output_power','rated_va','load_fraction','power_factor'],transformer_copper_loss:['copper_loss','full_load_copper_loss','load_fraction'],transformer_efficiency:['efficiency','output_power','core_loss','copper_loss']},
 {incompressible_flow:['flow','area','speed']},{rectangle_area:['area','length','width']},{lossless_impedance:['characteristic_impedance','inductance_per_length','capacitance_per_length']},
 ...[{"bjt_gain":["collector_current","base_current","beta_gain"],"bjt_kcl":["emitter_current","collector_current","base_current"]},{"buck_ideal":["output_voltage","input_voltage","duty_cycle"]},{"boost_ideal":["output_voltage","input_voltage","duty_cycle"]},{"noninverting_gain":["voltage_gain","feedback_resistance","ground_resistance"]},{"capacitor_energy":["energy","capacitance","voltage"]},{"rc_time_constant":["time_constant","resistance","capacitance"]},{"bridge_average_ideal":["dc_voltage","secondary_rms"]},{"axial_stress":["stress","force","area"],"axial_strain":["strain","extension","original_length"],"hooke_axial":["stress","strain","young_modulus"]},{"kinetic_energy":["energy","mass","speed"]},{"right_triangle":["hypotenuse","leg_a","leg_b"]},{"triangle_area":["area","base","height"]},{"ap_nth":["nth_term","first_term","term_count","common_difference"],"ap_sum":["series_sum","first_term","nth_term","term_count"]}]
];
// Conservative screening of explicitly incompatible contexts; not proof of model selection.
function expandedApplicability(plan,stem){
 if(plan.model==='halfwave_nonideal_avg')return /\bhalf[- ]wave\b/i.test(stem)&&/\brectifier\b/i.test(stem)&&!/\b(?:capacitor filter|filtered output|inductive load|full[- ]wave)\b/i.test(stem);
 if(plan.model.startsWith('rotary_'))return /\b(?:rotary|synchronous)\s+converter\b/i.test(stem)&&/\b(?:rings?|slip rings?)\b/i.test(stem)&&!/\b(?:inverted|inverter|dc[- ]to[- ]ac|unbalanced)\b/i.test(stem);
 if(plan.model!=='symbolic')return true;
 const ids=plan.relations;
 if(isExpansionPlan(plan))return matchesExpansionPlan(plan,stem);
 if(ids.includes('series_rlc_magnitude')&&(!/\bseries\b/i.test(stem)||!/\bRLC\b/i.test(stem)||/\bparallel\b/i.test(stem)))return false;
 if(ids.some(x=>x.startsWith('shunt_'))&&(!/\b(?:dc|direct.current)\b/i.test(stem)||!/\bshunt motor\b/i.test(stem)||/\b(?:brush drop|compound|generator|field weakening)\b/i.test(stem)))return false;
 if(ids.includes('loaded_divider')){
  const topology=stem.match(/\b(?:supplies|feeds)\s+(?:an?\s+)?(\d+(?:\.\d+)?)\s*Ω\s+resistor in series with\s+(?:an?\s+)?(\d+(?:\.\d+)?)\s*Ω\s+resistor\.\s+Another\s+(\d+(?:\.\d+)?)\s*Ω\s+load resistor is connected in parallel with the original\s+(\d+(?:\.\d+)?)\s*Ω\s+resistor\b/i);
  if(!topology||Number(topology[2])!==Number(topology[4])||/\b(?:multiple sources|current source|dependent source)\b/i.test(stem))return false;
 }
 if(ids.includes('delta_resistive_current')&&(!/\bbalanced\b/i.test(stem)||!/\bdelta[- ]connected\b/i.test(stem)||!/\bresistors?\b/i.test(stem)||/\b(?:unbalanced|reactance|inductive|capacitive|wye|star)\b/i.test(stem)))return false;
 if(ids.includes('two_wire_loop')&&(!/\btwo[- ]wire\b/i.test(stem)||!/\bdc\b/i.test(stem)||!/\beach conductor\b/i.test(stem)||/\b(?:total length|combined length|different conductors)\b/i.test(stem)))return false;
 if(ids.includes('turbine_output')&&(!/\bwater turbine\b/i.test(stem)||!/\bnet head\b/i.test(stem)||/\b(?:pump|electrical output|generator efficiency|gross head)\b/i.test(stem)))return false;
 if(ids.includes('thermal_free_expansion')&&(!/\bfree expansion\b/i.test(stem)||!/\btemperature increase\b/i.test(stem)||/\b(?:restrained|constrained|fixed at|temperature decrease)\b/i.test(stem)))return false;
 if(ids.includes('pump_input')&&(!/\bpump\b/i.test(stem)||/\b(?:turbine|generator|electrical input|motor efficiency)\b/i.test(stem)))return false;
 if(ids.includes('gp_sum')&&(!/\bgeometric (?:progression|sequence|series)\b/i.test(stem)||plan.target!=='series_sum'||plan.givens.common_ratio?.unit!=='1'||plan.givens.common_ratio?.value===1||!Number.isInteger(plan.givens.term_count?.value)||plan.givens.term_count.value<2||plan.givens.term_count.value>100))return false;
 if(ids.includes('lossless_impedance')&&(!/\blossless\b/i.test(stem)||!/\btransmission\s+line\b/i.test(stem)||/\b(?:lossy|non[- ]?lossless|not\s+lossless|attenuation|leakage|conductance)\b/i.test(stem)))return false;
 if(ids.some(x=>x.startsWith('bjt_'))&&(!/\b(?:bjt|transistor)\b/i.test(stem)||/\b(?:saturated|saturation|cutoff|mosfet|jfet)\b/i.test(stem)))return false;
 if(ids.includes('buck_ideal')&&(!/\bbuck\b/i.test(stem)||!/\bideal\b/i.test(stem)||!/\b(?:ccm|continuous conduction)\b/i.test(stem)||/\bbuck[- ]boost\b|\bdiscontinuous\b/i.test(stem)))return false;
 if(ids.includes('boost_ideal')&&(!/\bboost\b/i.test(stem)||!/\bideal\b/i.test(stem)||!/\b(?:ccm|continuous conduction)\b/i.test(stem)||/\bbuck[- ]boost\b|\bdiscontinuous\b/i.test(stem)))return false;
 if(ids.includes('noninverting_gain')&&(!/\bnon[- ]?inverting\b/i.test(stem)||!/\b(?:op[- ]?amp|operational amplifier)\b/i.test(stem)||/\b(?:saturat\w*|slew|clipping)\b/i.test(stem)))return false;
 if(ids.includes('bridge_average_ideal')&&(!/\bbridge\b/i.test(stem)||!/\brectifier\b/i.test(stem)||!/\bideal\b/i.test(stem)||/\b(?:scr|controlled|forward drop|filter capacitor|filtered output|center[- ]tap)\b/i.test(stem)))return false;
 if(ids.includes('capacitor_energy')&&(!/\bcapacitor\b/i.test(stem)||/\b(?:nonlinear|variable capacitance)\b/i.test(stem)))return false;
 if(ids.includes('rc_time_constant')&&(!/\b(?:rc|resistor.capacitor)\b/i.test(stem)||/\b(?:rlc|multiple capacitors)\b/i.test(stem)))return false;
 if(ids.some(x=>['axial_stress','axial_strain','hooke_axial'].includes(x))&&(!/\b(?:axial|tension|tensile|elongation|young.s modulus)\b/i.test(stem)||/\b(?:shear|bending|plastic|compression|compressive)\b/i.test(stem)))return false;
 if(ids.includes('kinetic_energy')&&/\b(?:relativistic|speed of light)\b/i.test(stem))return false;
 if(ids.includes('right_triangle')&&!/\bright[- ](?:angle[d]?|triangle)\b/i.test(stem))return false;
 if(ids.some(x=>x.startsWith('ap_'))&&(!/\b(?:arithmetic progression|arithmetic sequence|arithmetic series)\b/i.test(stem)||/\b(?:decreasing|negative|descending)\b/i.test(stem)))return false;
 const ac=ids.some(x=>['three_phase_va','ac_real_power','ac_power_triangle'].includes(x));
 if(ac&&/\b(?:unbalanced|non[- ]?sinusoidal|harmonic distortion|distorted|nonlinear load)\b/i.test(stem))return false;
 if(ids.includes('three_phase_va')&&(!/\b(?:three|3)[ -]?phase\b|3\s*φ/i.test(stem)||!/\b(?:balanced|symmetrical)\b/i.test(stem)||/\b(?:single|1)[ -]?phase\b/i.test(stem)))return false;
 if(ids.some(x=>x.startsWith('transformer_'))&&(!/\btransformer\b/i.test(stem)||/\b(?:maximum|peak|maximal)\s+efficiency\b/i.test(stem)))return false;
 if(ids.some(x=>['rotor_copper_loss','rotor_developed_power'].includes(x))&&(!/\binduction\s+(?:motor|machine)\b/i.test(stem)||/\b(?:generator|generating|plugging)\b/i.test(stem)))return false;
 return true;
}
// Bounded forward graph closure: use only registered variables, never manufacture values.
function closure(ids,family,givens){
 const known=new Set(Object.keys(givens));let changed=true;
 while(changed){changed=false;for(const id of ids){const unknown=family[id].filter(k=>!known.has(k));if(unknown.length===1){known.add(unknown[0]);changed=true;}}}
 if(ids.includes('bjt_gain')&&ids.includes('bjt_kcl')&&known.has('emitter_current')&&known.has('beta_gain')){known.add('base_current');known.add('collector_current');}
 return known;
}
function selectChain(ids,family,givens,target){
 const keys=Object.keys(givens);
 const valid=rs=>{const vars=new Set(rs.flatMap(id=>family[id]));const known=closure(rs,family,givens);return keys.every(k=>vars.has(k))&&vars.has(target)&&[...vars].every(k=>known.has(k));};
 if(valid(ids))return ids;
 // Expand only narrowly scoped, internally consistent families. Preserve other families.
 if(!['dc_ohm','bjt_gain','ap_nth','axial_stress','synchronous_speed','transformer_output','three_phase_va','shunt_armature_current'].some(id=>Object.hasOwn(family,id)))return ids;
 const all=Object.keys(family);const found=[];
 for(let mask=1;mask<(1<<all.length);mask++){const rs=all.filter((_,i)=>mask&(1<<i));if(rs.length<=3&&valid(rs))found.push(rs);}
 const size=Math.min(...found.map(x=>x.length)),minimal=found.filter(x=>x.length===size);
 return minimal.length===1?minimal[0]:ids;
}
function symbolicPlan(p,givens){
 if(!Array.isArray(p.relations)||p.relations.length<1||p.relations.length>3||new Set(p.relations).size!==p.relations.length||typeof p.target!=='string'||Object.hasOwn(givens,p.target))return null;
 const family=SYMBOLIC_FAMILIES.find(f=>p.relations.every(id=>typeof id==='string'&&Object.hasOwn(f,id)));
 if(!family)return null;
 const selected=selectChain(p.relations,family,givens,p.target);
 const variables=new Set(selected.flatMap(id=>family[id]));
 if(!variables.has(p.target)||!Object.keys(givens).length||!Object.keys(givens).every(k=>variables.has(k)))return null;
 return {model:'symbolic',relations:[...selected],target:p.target,givens,output_unit:p.output_unit};
}
// Interpretation schema uses a finite registry. Never execute or parse AI formula code.
const PLAN_UNIT_ALIASES={'ohm':'Ω','ohms':'Ω','volts':'V','volt':'V','amperes':'A','amps':'A','uA':'µA','uF':'µF','m^3/s':'m³/s','mm^2':'mm²','m^2':'m²','cm^2':'cm²','kg/m^3':'kg/m³','m/s^2':'m/s²','ohm*m':'Ω·m','Ω m':'Ω·m','percent':'%','dimensionless':'1','unitless':'1','count':'1','p.u.':'pu','p.u':'pu','V RMS':'V','V rms':'V','Vrms':'V','A RMS':'A','A rms':'A','rms V':'V','mm2':'mm²','cm2':'cm²','m2':'m²','fraction':'1'};
const PLAN_KEY_ALIASES={pf:'power_factor',powerfactor:'power_factor',rotor_electrical_frequency:'rotor_frequency',normal_stress:'stress',axial_stress:'stress',axial_strain:'strain',volumetric_flow:'flow',secondary_rms_voltage:'secondary_voltage',primary_rms_voltage:'primary_voltage',secondary_rms_current:'secondary_current',primary_rms_current:'primary_current',total_real_power:'real_power',sum_of_terms:'series_sum',series_total:'series_sum',input_power:'shaft_input_power',back_emf_voltage:'back_emf',number_of_poles:'poles',magnetic_poles:'poles',impedance:'impedance_magnitude',total_loop_resistance:'loop_resistance',load_fraction_current:'load_fraction',rated_current_fraction:'load_fraction',cross_sectional_area:'conductor_area',gravitational_acceleration:'gravity',water_density:'density',volumetric_flow_rate:'flow',flow_rate:'flow',total_head:'head',number_of_terms:'term_count'};
const keyName=k=>String(k??'').trim().toLowerCase().replace(/[\s-]+/g,'_');
const keyAlias=k=>Object.hasOwn(PLAN_KEY_ALIASES,k)?PLAN_KEY_ALIASES[k]:k;
const normUnit=u=>{if(typeof u!=='string')return null;u=u.trim().replace(/μ/g,'µ');return Object.hasOwn(PLAN_UNIT_ALIASES,u)?PLAN_UNIT_ALIASES[u]:u;};
function readQuantity(v){
 if(typeof v==='string'){
  const m=v.trim().match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)\s+(.{1,24})$/i);
  if(!m)return null;
  v={value:Number(m[1]),unit:m[2]};
 }
 if(!v||typeof v!=='object'||Array.isArray(v)||!Object.hasOwn(v,'value')||!Object.hasOwn(v,'unit'))return null;
 const val=typeof v.value==='string'&&/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v.value.trim())?Number(v.value):v.value;
 const unit=normUnit(v.unit);
 return typeof val==='number'&&Number.isFinite(val)&&unit&&unit.length<=24?{value:val,unit}:null;
}
function normalizeInterpretation(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {issue:'missing-interpretation'};
 if(raw.model!=null&&typeof raw.model!=='string')return {issue:'invalid-model-shape'};
 const target=typeof raw.target==='string'?keyAlias(keyName(raw.target)):'',unit=normUnit(raw.output_unit??raw.outputUnit);
 if(!target||!unit||unit.length>24)return {issue:'missing-target-or-output-unit'};
 if(!raw.givens||typeof raw.givens!=='object'||Array.isArray(raw.givens))return {issue:'givens-not-object'};
 const keys=Object.entries(raw.givens);
 if(keys.length<1||keys.length>8)return {issue:'given-count-out-of-range'};
 const givens=Object.create(null);
 for(const [name,v] of keys){
  const k=keyAlias(keyName(name)),q=readQuantity(v);
  if(!/^[a-z][a-z_]{0,49}$/.test(k)||!q)return {issue:'invalid-quantity-shape'};
  if(Object.hasOwn(givens,k)||k===target)return {issue:'duplicate-or-target-as-given'};
  givens[k]=q;
 }
 for(const k of Object.keys(givens))if(['term_count','poles','primary_turns','secondary_turns'].includes(k)&&['1','count','pole','turn','term'].includes(givens[k].unit))givens[k].unit=({term_count:'terms',poles:'poles',primary_turns:'turns',secondary_turns:'turns'})[k];
 // An arithmetic sequence value is dimensionless, unlike the number of terms.
 for(const k of ['first_term','nth_term','series_sum','common_difference','common_ratio'])
  if(givens[k]&&['term','terms'].includes(givens[k].unit))givens[k].unit='1';
 const outputUnit=['first_term','nth_term','series_sum','common_difference','common_ratio'].includes(target)&&['term','terms'].includes(unit)?'1':unit;
 return {model:typeof raw.model==='string'?keyName(raw.model):raw.model,target,givens,output_unit:target==='poles'&&['1','pole','count'].includes(unit)?'poles':outputUnit};
}
function registeredChains(p){
 const candidates=[];
 for(const family of SYMBOLIC_FAMILIES){
  const ids=Object.keys(family);
  for(let mask=1;mask<(1<<ids.length);mask++){
   const rs=ids.filter((_,i)=>mask&(1<<i));if(rs.length>3)continue;
   const vars=new Set(rs.flatMap(id=>family[id]));
   if(!vars.has(p.target)||!Object.keys(p.givens).every(k=>vars.has(k)))continue;
   const known=closure(rs,family,p.givens);
   if([...vars].every(k=>known.has(k)))candidates.push({model:'symbolic',relations:rs,target:p.target,givens:p.givens,output_unit:p.output_unit});
  }
 }
 return candidates;
}
// A provider may transcribe a mathematically equivalent current in a
// different SI prefix. Bind it back to a uniquely source-matched unit; never
// change its physical magnitude, take values from options or relax evidence.
const CURRENT_PREFIX_COUNTS=Object.freeze({'µA':1e-6,mA:1e-3,A:1});
function reconcileEquivalentCurrentUnits(plan,question,checkEvidence){
 let repaired=plan;
 let evidence=checkEvidence(repaired,question);
 for(const [key,given] of Object.entries(plan.givens)){
  if(!/^(?:current|[a-z_]+_current)$/.test(key)||!Object.hasOwn(CURRENT_PREFIX_COUNTS,given.unit)||!evidence.issues?.includes('given-unconfirmed:'+key))continue;
  const alternatives=[];
  for(const [unit,scale] of Object.entries(CURRENT_PREFIX_COUNTS)){
   if(unit===given.unit)continue;
   const value=Number((given.value*CURRENT_PREFIX_COUNTS[given.unit]/scale).toPrecision(14));
   if(!Number.isFinite(value))continue;
   const candidate={...repaired,givens:{...repaired.givens,[key]:{value,unit}}};
   const checked=checkEvidence(candidate,question);
   if(checked.matched?.includes(key)&&!checked.issues?.some(issue=>issue.endsWith(':'+key)))alternatives.push({plan:candidate,evidence:checked});
  }
  if(alternatives.length===1){repaired=alternatives[0].plan;evidence=alternatives[0].evidence;}
 }
 return {plan:repaired,evidence};
}
export function resolveV3Interpretation(item,q,choices,checkEvidence){
 const raw=item.interpretation??item.pythonPlan;
 const explicit=pythonRequests([item],[q],choices);
 if(explicit.length&&checkEvidence(explicit[0].plan,q.question).status==='source-matched')return {plan:explicit[0].plan,source:'ai',issues:[]};
 if(!raw)return {issues:['missing-plan-and-interpretation']};
 if(!item.interpretation&&explicit.length&&explicit[0].plan.model!=='symbolic')return {issues:checkEvidence(explicit[0].plan,q.question).issues};
 const normalized=normalizeInterpretation(raw);
 if(normalized.issue)return {issues:[normalized.issue]};
 if(q.needsImage!==false)return {issues:['image-dependent']};
 if(item.itemType==='THEORY')return {issues:['theory-not-numeric']};
 // Explicit relation IDs may be repaired only through the same bounded, source-grounded selector.
 const label=normalized.model;
 const isFixed=Object.hasOwn(FIXED_TARGETS,label);
 if(isFixed&&FIXED_TARGETS[label]!==normalized.target)return {issues:['unregistered-or-conflicting-model']};
 const isRelation=SYMBOLIC_FAMILIES.some(f=>Object.hasOwn(f,label));
 // Some readers put the named relationship or a plain descriptive family label
 // in the model slot. It is never executable and never supplies a given.
 // A noncanonical label can only be repaired with a strong stem-derived registry
 // hint, a uniquely eligible chain and the same independent evidence screen.
 const isAdvisory=!!label&&label!=='symbolic'&&!isFixed&&!isRelation;
 if(isAdvisory&&(typeof label!=='string'||!/^[a-z][a-z_0-9]{0,63}$/.test(label)))return {issues:['unregistered-or-conflicting-model']};
 const hintIds=new Set(registeredMethodHints(q,choices).map(h=>h.split('(')[0]));
 if(isAdvisory&&!hintIds.size)return {issues:['unregistered-or-conflicting-model']};
 const fixed=isFixed?[{model:label,givens:normalized.givens,output_unit:normalized.output_unit}]:[];
 const chains=fixed.length?[]:registeredChains(normalized).filter(p=>!isAdvisory||p.relations.every(id=>hintIds.has(id)));
 const rows=[...fixed,...chains].flatMap(plan=>pythonRequests([{...item,pythonPlan:plan}],[q],choices));
 if(!rows.length)return {issues:['no-compatible-registered-chain']};
 const evaluated=rows.map(r=>{
  if(!item.interpretation)return {row:r,evidence:checkEvidence(r.plan,q.question)};
  const repaired=reconcileEquivalentCurrentUnits(r.plan,q.question,checkEvidence);
  const valid=pythonRequests([{...item,pythonPlan:repaired.plan}],[q],choices);
  if(!valid.length)return {row:r,evidence:checkEvidence(r.plan,q.question)};
  return {row:valid[0],evidence:repaired.evidence};
 });
 const accepted=evaluated.filter(x=>x.evidence.status==='source-matched').map(x=>x.row);
 if(!accepted.length)return {issues:[...new Set(evaluated.flatMap(x=>x.evidence.issues||[]))].slice(0,12)};
 const min=Math.min(...accepted.map(r=>(r.plan.relations?.length??0)));
 const shortest=accepted.filter(r=>(r.plan.relations?.length??0)===min);
 if(shortest.length!==1)return {issues:['ambiguous-registered-chain']};
 if(isRelation&&!shortest[0].plan.relations?.includes(label))return {issues:['unregistered-or-conflicting-model']};
 return {plan:shortest[0].plan,source:item.interpretation?'ai-interpretation':'ai-normalized',issues:[]};
}
export function pythonRequests(items,batch,choices){
 return items.flatMap(item=>{
   const q=batch.find(q=>q.id===item.batchId),p=item.pythonPlan;
   if(q?.needsImage===false&&item.itemType!=='THEORY'&&p?.model==='engineering_registered')return engineeringEvidence(p,q.question)?[{id:q.id,plan:p,choices:choices(q.question)}]:[];
   if(q?.needsImage===false&&item.itemType!=='THEORY'&&p?.model==='math_registered')return mathEvidence(p,q.question)?[{id:q.id,plan:p,choices:choices(q.question)}]:[];
   if(!q||q.needsImage!==false||item.itemType==='THEORY'||!p||!MODELS.has(p.model)||!p.givens||typeof p.givens!=='object'||Array.isArray(p.givens)||typeof p.output_unit!=='string')return [];
   const raw=q.question;
   const marks=[...raw.matchAll(/(?:^|\s)([A-D])[.)]\s+/g)],tail=marks.slice(-4);
   const stem=tail.length===4&&tail.map(m=>m[1]).join('')==='ABCD'?raw.slice(0,tail[0].index):raw;
   if(p.model.startsWith('center_tap_')&&!/cent(?:er|re)[ -]?tap/i.test(stem))return [];
   if(p.model==='bridge_rectifier_piv'&&(!/\bbridge\b/i.test(stem)||/cent(?:er|re)[ -]?tap/i.test(stem)))return [];
   if(p.model==='electron_escape_speed'&&(!/\belectron/i.test(stem)||!/work function/i.test(stem)))return [];
   if(p.model==='electron_escape_speed'&&/\b(?:photoelectrons?|photoelectric|photons?|incident (?:light|radiation)|wavelength|threshold frequency)\b/i.test(stem))return [];
   if(p.model.includes('rectifier')&&/\b(?:filtered|capacitor filter|forward drop|forward resistance|nonideal|non-ideal)\b/i.test(stem))return [];
   const givens=Object.fromEntries(Object.entries(p.givens).map(([k,v])=>[k,{value:v?.value,unit:['1','count','dimensionless','pole','turn','term'].includes(v?.unit)&&['term_count','poles','primary_turns','secondary_turns'].includes(k)?({term_count:'terms',poles:'poles',primary_turns:'turns',secondary_turns:'turns'})[k]:v?.unit}]));
   if(Object.keys(givens).length>8||Object.values(givens).some(v=>typeof v.value!=='number'||!Number.isFinite(v.value)||typeof v.unit!=='string'||v.unit.length>24)||p.output_unit.length>24)return [];
   const outputUnit=p.model==='symbolic'&&p.target==='poles'&&['1','count','pole'].includes(p.output_unit)?'poles':p.output_unit;
   const normalized={...p,output_unit:outputUnit};
   const plan=p.model==='symbolic'?symbolicPlan(normalized,givens):{model:p.model,givens,output_unit:p.output_unit};
   return plan&&expandedApplicability(plan,stem)?[{id:q.id,plan,choices:choices(q.question)}]:[];
 });
}
// Match the signed endpoint's ten-record limit; retain successful chunks.
export function directPlanSubject(plan){
 if(plan?.model==='engineering_registered')return engineeringMethod(plan.method)?.subject||'EE';
 if(plan?.model==='math_registered')return 'MATH';
 const ids=plan?.relations||[];
 if(ids.some(id=>['ellipse_focal_distance','hyperbola_focal_distance','conditional_probability','ap_nth','ap_sum','gp_sum','right_triangle','triangle_area','rectangle_area'].includes(id)))return 'MATH';
 if(ids.some(id=>['hydrostatic_gauge_pressure','carnot_efficiency','shaft_power','incompressible_flow','kinetic_energy','axial_stress','axial_strain','hooke_axial','thermal_free_expansion','pump_input','turbine_output'].includes(id)))return 'ESAS';
 return 'EE';
}
export function computedValueAvailable(r){
 if(r?.model==='math_registered'&&r.method==='quadratic_roots')return r.value===undefined&&r.complexValue===undefined&&Array.isArray(r.rootValues)&&r.rootValues.length===2&&r.rootValues.every(Number.isFinite)&&r.rootValues[0]<r.rootValues[1];
 if(r?.model==='math_registered'&&r?.method==='complex_product')return r.value===undefined&&r.complexValue&&Object.keys(r.complexValue).length===2&&Number.isFinite(r.complexValue.real)&&Number.isFinite(r.complexValue.imag);
 return Number.isFinite(r?.value)&&r?.complexValue===undefined&&r?.rootValues===undefined;
}
export function computedDisplay(r){
 if(r?.method==='quadratic_roots')return r.rootValues.map(x=>Number(x.toPrecision(12))).join(', ');
 if(r?.model==='math_registered'&&r.method==='complex_product'){
  const {real,imag}=r.complexValue;return Number(real.toPrecision(12))+(imag<0?' − ':' + ')+Number(Math.abs(imag).toPrecision(12))+'i';
 }
 return Number(r.value.toPrecision(12))+(r.unit==='1'?'':' '+r.unit);
}
export async function pythonBatch(records,options={}){
 if(records.length<=10)return pythonBatchChunk(records,options);
 if(records.length>40||new Set(records.map(r=>r.id)).size!==records.length)return {status:'invalid-batch',results:new Map()};
 const chunks=[];for(let i=0;i<records.length;i+=10)chunks.push(records.slice(i,i+10));
 const parts=await Promise.all(chunks.map(chunk=>pythonBatchChunk(chunk,options)));
 const results=new Map(parts.flatMap(part=>[...part.results]));
 return {status:parts.every(p=>p.status==='completed')?'completed':results.size?'partial':parts.every(p=>p.status===parts[0].status)?parts[0].status:'unavailable',results};
}
async function pythonBatchChunk(records,{url,secret,fetcher=globalThis.fetch,timeoutMs=2500,sign}={}){
 if(!records.length)return {status:'no-supported-plans',results:new Map()};
 if(!url||!secret||secret.length<32)return {status:'not-configured',results:new Map()};
 try{
   const dest=new URL(url);
   if(dest.protocol!=='https:'||dest.username||dest.password||dest.pathname!=='/api/python-v3'||dest.search||dest.hash)return {status:'invalid-config',results:new Map()};
   const body=JSON.stringify(records),stamp=String(Math.floor(Date.now()/1000));
   if(!sign){const {createHmac}=await import('node:crypto');sign=(key,msg)=>createHmac('sha256',key).update(msg).digest('hex');}
   // Preview-only internal call, never forward a Vercel bypass to another host.
   const bypass=process.env.V3_PREVIEW_PROTECTION_BYPASS;
   const internal=process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='scan-v3'&&dest.hostname===process.env.VERCEL_URL&&dest.port==='';
   const headers={'Content-Type':'application/json','X-V3-Time':stamp,'X-V3-Signature':sign(secret,stamp+'.'+body),...(internal&&bypass?{'x-vercel-protection-bypass':bypass}:{})};
   const resp=await fetcher(dest.toString(),{method:'POST',redirect:'error',headers,body,signal:AbortSignal.timeout(Math.max(100,Math.min(timeoutMs,3000)))});
   if(!resp.ok)return {status:'unavailable',results:new Map()};
   const payload=await resp.json(),results=new Map();
   if(!Array.isArray(payload?.results))return {status:'invalid-response',results};
   const expectedById=new Map(records.map(r=>[r.id,r]));
   const counts=new Map();
   for(const r of payload.results){if(r&&typeof r.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);}
   for(const r of payload.results){
      const expected=expectedById.get(r?.id);
      if(!expected||counts.get(r.id)!==1||results.has(r.id))continue;
      if(r.status==='missing-information'&&Array.isArray(r.missing)&&r.missing.length<=10&&r.missing.every(x=>typeof x==='string'&&/^[a-z][a-z_]{0,49}$/.test(x))){results.set(r.id,{status:r.status,missing:r.missing});continue;}
      if(r.status==='unsupported-or-invalid'){results.set(r.id,{status:r.status});continue;}
      if(r.model!==expected.plan.model||r.unit!==expected.plan.output_unit||!computedValueAvailable(r)||!['unique-match','no-matching-choice','ambiguous-choices','unparseable-choices'].includes(r.status)||r.status==='unique-match'&&(typeof r.letter!=='string'||!/^[ABCD]$/.test(r.letter)))continue;
      if(['math_registered','engineering_registered'].includes(r.model)&&r.method!==expected.plan.method)continue;
      if(r.model==='symbolic'&&(r.target!==expected.plan.target||JSON.stringify(r.relations)!==JSON.stringify(expected.plan.relations)))continue;
      const vault=r.vault?.status==='available'&&r.vault.referenceOnly===true?{status:'available',referenceOnly:true,linkedFormulaCount:Number.isInteger(r.vault.linkedFormulaCount)?Math.max(0,Math.min(3,r.vault.linkedFormulaCount)):0,linkedModelCount:Number.isInteger(r.vault.linkedModelCount)?Math.max(0,Math.min(3,r.vault.linkedModelCount)):0,linkStatus:r.vault.linkStatus==='complete'?'complete':r.vault.linkStatus==='partial'?'partial':'unknown',linkedTitles:Array.isArray(r.vault.linkedTitles)?r.vault.linkedTitles.filter(t=>typeof t==='string'&&t.length<=180).slice(0,3):[]}: {status:'unavailable',referenceOnly:true};
      results.set(r.id,{model:r.model,...(r.method==='quadratic_roots'?{rootValues:[...r.rootValues]}:r.method==='complex_product'?{complexValue:{real:r.complexValue.real,imag:r.complexValue.imag}}:{value:r.value}),unit:r.unit,status:r.status,letter:r.status==='unique-match'?r.letter:null,vault,...(['math_registered','engineering_registered'].includes(r.model)?{method:r.method}:{}),...(r.model==='symbolic'?{target:r.target,relations:r.relations}:{})});
   }
   return {status:'completed',results};
 }catch{return {status:'unavailable',results:new Map()};}
}
export function applyPythonCheck(candidate,computed){
 if(!computed)return candidate;
 if(['choice-unconfirmed','interpretation-incomplete','python-input-unconfirmed'].includes(candidate.verificationStatus))return {...candidate,pythonCheck:computed,calculationChecked:false,reviewRequired:true};
 if(['missing-information','unsupported-or-invalid'].includes(computed.status))return {...candidate,pythonCheck:computed,verificationStatus:'python-'+computed.status,calculationChecked:false,reviewRequired:true};
 const letter=String(candidate.answer||'').match(/^([A-D])[.)]\s+/)?.[1];
 const verificationStatus=computed.status==='unique-match'?(letter===computed.letter?'python-agreement-conditional':'python-disagreement'):('python-'+computed.status);
 return {...candidate,pythonCheck:computed,verificationStatus,calculationChecked:false,reviewRequired:true};
}

// Topic/target hints only: the source-evidence and registered applicability gates
// remain mandatory. Numeric option shape identifies calculation intent, never a value.
const HINT_RULES=[
 [/\b(?:ideal|single.phase)\b.*\btransformer\b/i,/\b(?:primary|secondary)\s+(?:rms\s+)?(?:voltage|current|turns|va)\b/i,['ideal_transformer_voltage','ideal_transformer_current','ideal_transformer_secondary_va']],
 [/\btransformer\b/i,/\b(?:copper loss|efficiency|output power)\b/i,['transformer_output','transformer_copper_loss','transformer_efficiency']],
 [/\b(?:induction (?:motor|machine)|synchronous (?:motor|generator)|alternator)\b/i,/\b(?:slip|poles|speed|frequency|developed power|rotor copper loss)\b/i,['synchronous_speed','motor_slip','rotor_frequency','rotor_copper_loss','rotor_developed_power']],
 [/\bbalanced\b.*\b(?:three|3)[ -]?phase\b|\b(?:three|3)[ -]?phase\b.*\bbalanced\b/i,/\b(?:real|apparent|reactive|active) power\b|\b(?:kva|mva)\b/i,['three_phase_va','ac_real_power','ac_power_triangle']],
 [/\bseries\b.*\bRLC\b/i,/\bimpedance\b/i,['series_rlc_magnitude']],
 [/\b(?:capacitor|capacitance)\b/i,/\b(?:energy|capacitance)\b/i,['capacitor_energy']],
 [/\b(?:RC|resistor.capacitor)\b/i,/\btime constant\b/i,['rc_time_constant']],
 [/\b(?:BJT|transistor)\b/i,/\b(?:emitter|collector|base) current\b|\b(?:beta|current gain)\b/i,['bjt_gain','bjt_kcl']],
 [/\b(?:resistor|ohm.s law|DC circuit)\b/i,/\b(?:voltage|current|resistance|power)\b/i,['dc_ohm','dc_power']],
 [/\b(?:fluid|incompressible|water)\b/i,/\b(?:flow rate|volumetric flow|discharge|speed|velocity)\b/i,['incompressible_flow']],
 [/\b(?:axial|tensile|tension|young.s modulus)\b/i,/\b(?:stress|strain|extension|elongation)\b/i,['axial_stress','axial_strain','hooke_axial']],
 [/\b(?:mass|body|object|particle)\b/i,/\bkinetic energy\b/i,['kinetic_energy']],
 [/\barithmetic (?:progression|sequence|series)\b/i,/\b(?:term|terms|sum)\b/i,['ap_nth','ap_sum']],
 [/\bgeometric (?:progression|sequence|series)\b/i,/\b(?:sum|total)\b/i,['gp_sum']],
 [/\bright[- ](?:triangle|angle[d]?)\b/i,/\b(?:hypotenuse|leg)\b/i,['right_triangle']],
 [/\btriangle\b/i,/\barea\b/i,['triangle_area']],
 [/\brectangle\b/i,/\b(?:area|length|width)\b/i,['rectangle_area']],
 [/\b(?:pump|water turbine)\b/i,/\b(?:shaft input|mechanical output|shaft output) power\b/i,['pump_input','turbine_output']],
 [/\b(?:linear inductor|inductance)\b/i,/\b(?:stored magnetic energy|magnetic energy|inductance)\b/i,['inductor_energy']],
 [/\b(?:static liquid|hydrostatic)\b/i,/\b(?:gauge pressure|depth)\b/i,['hydrostatic_gauge_pressure']],
 [/\b(?:reversible Carnot|Carnot heat engine)\b/i,/\b(?:thermal efficiency|Carnot efficiency)\b/i,['carnot_efficiency']],
 [/\b(?:shaft|torque)\b/i,/\b(?:shaft power|mechanical power)\b/i,['shaft_power']],
 [/\b(?:ellipse|hyperbola)\b/i,/\b(?:focus|focal distance|semiminor axis)\b/i,['ellipse_focal_distance','hyperbola_focal_distance']],
 [/\bconditional probability\b|P\(A given B\)/i,/\bconditional probability\b|P\(A given B\)/i,['conditional_probability']],
 [/\bper.unit\b|\bpu\b/i,/\bnew per.unit impedance\b/i,['per_unit_base_conversion']],
 [/\b(?:LC|RLC)\b/i,/\b(?:resonant frequency|inductance)\b/i,['series_lc_resonance']],
 [/\b(?:buck|boost) converter\b/i,/\b(?:output voltage|input voltage|duty cycle)\b/i,['buck_ideal','boost_ideal']],
 [/\blossless\b.*\btransmission line\b/i,/\bcharacteristic impedance\b/i,['lossless_impedance']]
];
export function registeredMethodHints(question,choices){
 if(question?.needsImage!==false||typeof question.question!=='string')return [];
 const raw=question.question;
 const marks=[...raw.matchAll(/(?:^|\s)([A-D])[.)]\s+/g)],tail=marks.slice(-4);
 if(tail.length!==4||tail.map(m=>m[1]).join('')!=='ABCD')return [];
 const stem=raw.slice(0,tail[0].index);
 const opts=choices(raw);
 if(opts.length!==4||opts.filter(o=>/^[+−-]?(?:[₱$]\s*)?(?:\d|\.\d)/u.test(String(o.text||'').trim())).length<3)return [];
 const asks=[...stem.matchAll(/\b(?:find|calculate|determine|compute|evaluate|what is|how many|how much|estimate)\b/gi)];
 const target=asks.length?stem.slice(asks.at(-1).index):'';
 if(!/\d/.test(stem)||!target||/\b(?:not|except|which statement|which principle|why)\b/i.test(target))return [];
 const ids=[...new Set(HINT_RULES.filter(([context,request])=>context.test(stem)&&request.test(target)).flatMap(r=>r[2]))];
 return ids.slice(0,8).map(id=>{const f=SYMBOLIC_FAMILIES.find(f=>Object.hasOwn(f,id));return f?id+'('+f[id].join(',')+')':id;});
}

// Subject classification is also independent of the provider for strong,
 // unambiguous registered numeric hints. Unknown or mixed families stay with AI.
export function registeredHintSubject(question,choices){
 const ids=registeredMethodHints(question,choices).map(h=>h.split('(')[0]);
 const subjects=new Set(ids.map(id=>directPlanSubject({relations:[id]})));
 return subjects.size===1?[...subjects][0]:null;
}

// Compact guidance for batches without electronics/mechanics/math expansion cues.
// Core models remain available; unfamiliar language can still be solved by AI.
// Keep quick interpretation format consistent with the provider schema; strip
// legacy pythonPlan instructions while retaining applicability and registered names.
export function quickInterpretationGuidance(batch,choices){
 // Avoid sending the full registry when every item already has precise source
 // hints; use the original compact fallback for mixed or unfamiliar batches.
 if(choices&&batch.length&&batch.every(q=>registeredMethodHints(q,choices).length)){
  const hints=[...new Set(batch.flatMap(q=>registeredMethodHints(q,choices)))];
  return 'Use model "symbolic" for all these relationships, NEVER the relation ID as model. Each parenthesized list contains the variables for that relation, not a list of mandatory givens. Only provide the exact requested variable and ORIGINAL named quantities; the server selects and solves the shortest registered chain. Candidate relationships: '+hints.join('; ')+'. Use the per-question hints, not the whole batch list. Keep percent values in % or exact source fractions in unit 1; first_term and common_difference use unit 1; term_count uses terms; distinguish primary/secondary, line/phase, full_load_copper_loss/copper_loss, named roles and original units. For transformer efficiency, provide rated_va, load_fraction, power_factor, core_loss and full_load_copper_loss when stated. Do not derive intermediate values or calculate the numerical answer as a given.';
 }
 const guidance=pythonGuidanceForBatch(batch);
 const start=guidance.indexOf('Models and givens:');
 const prefix=guidance.indexOf('When an exact supported model applies');
 const registry=start<0?guidance:guidance.slice(0,Math.max(0,prefix))+guidance.slice(start);
 const compact=registry.replace('Alternatively use model symbolic with relations:[one to three registered IDs], target:exact unknown variable name, givens and output_unit.','For symbolic model use the exact registered target and source quantities listed below; the server selects the relation chain.').replace('If a plan lacks an input, omit that given rather than invent it.','If a quantity is not stated, omit that given rather than invent it.');
 return compact+'\nFor power_factor use the source fraction (e.g. 0.84, unit 1, not 0.84%) or original percentage (84, unit %). Fixed model targets: '+Object.entries(FIXED_TARGETS).map(([m,t])=>m+' -> '+t).join('; ')+'.';
}

export function pythonGuidanceForBatch(batch){
 const text=batch.map(q=>String(q.question||'').slice(0,12000)).join(' ');
 const extra=/\b(?:bjt|transistor|beta|buck|boost|converter|op[- ]?amp|operational amplifier|rectifier|capacitor|capacitance|rc\b|kinetic|stress|strain|young|modulus|axial|tensile|elongation|triangle|arithmetic|progression|sequence|series sum|hypotenuse|common difference|rotary)\b|β|µF|μF|MPa|GPa/i.test(text);
 const cut=PYTHON_GUIDANCE.indexOf(' Additional registered symbolic IDs');
 const newGuide=(/\bwater turbine\b/i.test(text)?' turbine_output(turbine_output_power,density,gravity,flow,head,efficiency), net head to mechanical output; kW.':'')+(/\b(?:thermal expansion|free expansion)\b/i.test(text)?' thermal_free_expansion(thermal_extension,original_length,temperature_change,thermal_coefficient), positive free expansion; units m, mm, °C, /°C.':'');
 return newGuide+(extra||cut<0?PYTHON_GUIDANCE:PYTHON_GUIDANCE.slice(0,cut))+( /\b(?:RLC|shunt|delta|loop resistance|two[- ]wire|pump|geometric|divider|parallel|synchronous generator|copper loss)\b/i.test(text)?TRIAL2_GUIDANCE:'');
}

export function applyPythonPrimary(candidate,computed,original,choices){
 if(!computed||!computedValueAvailable(computed)||candidate.pythonInputEvidence?.status!=='source-matched')return applyPythonCheck(candidate,computed);
 if(!['unique-match','no-matching-choice','ambiguous-choices','unparseable-choices'].includes(computed.status))return applyPythonCheck(candidate,computed);
 const aiCandidateAnswer=String(candidate.answer||'').trim();
 const choice=choices(original.question).find(o=>o.letter===computed.letter);
 const selected=computed.status==='unique-match'&&choice?choice.letter+'. '+choice.text:null;
 const priorLetter=aiCandidateAnswer.match(/^([A-D])[.)]\s+/)?.[1];
 const status=selected?(priorLetter===computed.letter?'python-agreement-conditional':priorLetter?'python-primary-disagreement':'python-primary-conditional'):'python-'+computed.status;
 const numeric=computedDisplay(computed);
 return {...candidate,answer:selected||'Review required — calculated '+numeric.trim(),...(aiCandidateAnswer?{aiCandidateAnswer}:{}),answerSource:'python',pythonCheck:computed,verificationStatus:status,calculationChecked:false,reviewRequired:true};
}
