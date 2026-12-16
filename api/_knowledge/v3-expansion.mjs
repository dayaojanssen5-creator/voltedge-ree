// Narrow, source-bound formula expansion. Exact stems only; no choice values used.
const q=(value,unit)=>({value:Number(value.replace(/,/g,'')),unit});
const N='((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)';
const plan=(id,target,givens,output_unit)=>({model:'symbolic',relations:[id],target,givens,output_unit});
export const EXPANSION_IDS=new Set(['series_lc_resonance','ellipse_focal_distance','hydrostatic_gauge_pressure','inductor_energy','per_unit_base_conversion','hyperbola_focal_distance','conditional_probability','carnot_efficiency','shaft_power']);
const make=s=>new RegExp('^'+s+'[?.!]?$','u');
const rules=[
 [make('A linear inductor carries an instantaneous current of '+N+'\\s*(A|mA|µA) and has an inductance of '+N+'\\s*(H|mH|µH)\\. (?:What is|Find|Determine|Calculate) (?:the )?stored magnetic energy in (J|mJ)'),m=>plan('inductor_energy','magnetic_energy',{current:q(m[1],m[2]),inductance:q(m[3],m[4])},m[5])],
 [make('An ellipse has a semiminor axis of '+N+'\\s*(m|cm|mm) and a semimajor axis of '+N+'\\s*(m|cm|mm)\\. (?:What is|Find|Determine|Calculate) (?:the )?center-to-focus distance in (m|cm|mm)'),m=>plan('ellipse_focal_distance','focal_distance',{semiminor_axis:q(m[1],m[2]),semimajor_axis:q(m[3],m[4])},m[5])],
 [make('A reversible Carnot heat engine has a cold reservoir at '+N+'\\s*K and a hot reservoir at '+N+'\\s*K\\. (?:What is|Find|Determine|Calculate) (?:the )?thermal efficiency in percent'),m=>plan('carnot_efficiency','carnot_efficiency',{cold_temperature:q(m[1],'K'),hot_temperature:q(m[2],'K')},'%')],

 [make('(?:A linear inductor has an inductance of|The inductance of a linear inductor is) '+N+'\\s*(H|mH|µH) and (?:its |the )?(?:instantaneous )?current is '+N+'\\s*(A|mA|µA)\\. (?:Find|Determine|Calculate) (?:the )?(?:stored magnetic energy|energy stored) in (J|mJ)'),m=>plan('inductor_energy','magnetic_energy',{inductance:q(m[1],m[2]),current:q(m[3],m[4])},m[5])],
 [make('(?:A linear inductor stores|The stored magnetic energy of a linear inductor is) '+N+'\\s*(J|mJ) (?:when its current is|at a current of) '+N+'\\s*(A|mA|µA)\\. (?:Find|Determine|Calculate) (?:the )?inductance in (H|mH|µH)'),m=>plan('inductor_energy','inductance',{magnetic_energy:q(m[1],m[2]),current:q(m[3],m[4])},m[5])],
 [make('An impedance magnitude is '+N+'\\s*pu on an old base of '+N+'\\s*(kV|V) and '+N+'\\s*(MVA|kVA|VA)\\. On the same winding side, (?:find|determine|calculate) (?:the )?new per-unit impedance magnitude on a base of '+N+'\\s*(kV|V) and '+N+'\\s*(MVA|kVA|VA)'),m=>plan('per_unit_base_conversion','new_impedance_pu',{old_impedance_pu:q(m[1],'pu'),old_base_voltage:q(m[2],m[3]),old_base_va:q(m[4],m[5]),new_base_voltage:q(m[6],m[7]),new_base_va:q(m[8],m[9])},'pu')],
 [make('On the same winding side, the old voltage base is '+N+'\\s*(kV|V), the old power base is '+N+'\\s*(MVA|kVA|VA), and the impedance magnitude is '+N+'\\s*pu\\. (?:Find|Determine|Calculate) (?:the )?new per-unit impedance magnitude using '+N+'\\s*(kV|V) and '+N+'\\s*(MVA|kVA|VA) as the new bases'),m=>plan('per_unit_base_conversion','new_impedance_pu',{old_base_voltage:q(m[1],m[2]),old_base_va:q(m[3],m[4]),old_impedance_pu:q(m[5],'pu'),new_base_voltage:q(m[6],m[7]),new_base_va:q(m[8],m[9])},'pu')],
 [make('(?:A hyperbola has a semitransverse axis of|The semitransverse axis of a hyperbola is) '+N+'\\s*(m|cm|mm) and (?:a semiconjugate axis of|its semiconjugate axis is) '+N+'\\s*(m|cm|mm)\\. (?:Find|Determine|Calculate) (?:the )?(?:center-to-focus distance|distance from its center to one focus) in (m|cm|mm)'),m=>plan('hyperbola_focal_distance','hyperbola_focus',{transverse_semiaxis:q(m[1],m[2]),conjugate_semiaxis:q(m[3],m[4])},m[5])],
 [make('(?:The probability of B is|Given P\\(B\\) = )\\s*'+N+'\\s*% and (?:the probability of both A and B is|P\\(A and B\\) = )\\s*'+N+'\\s*%\\. (?:Find|Determine|Calculate) (?:the )?(?:conditional probability of A given B|P\\(A given B\\)) in percent'),m=>plan('conditional_probability','conditional_probability',{conditioning_probability:q(m[1],'%'),joint_probability:q(m[2],'%')},'%')],
 [make('A reversible Carnot heat engine operates between a hot reservoir at '+N+'\\s*K and a cold reservoir at '+N+'\\s*K\\. (?:Find|Determine|Calculate) (?:the )?(?:thermal efficiency|Carnot efficiency) in percent'),m=>plan('carnot_efficiency','carnot_efficiency',{hot_temperature:q(m[1],'K'),cold_temperature:q(m[2],'K')},'%')],
 [make('The cold reservoir of a reversible Carnot heat engine is at '+N+'\\s*K and the hot reservoir is at '+N+'\\s*K\\. (?:Find|Determine|Calculate) (?:the )?thermal efficiency in percent'),m=>plan('carnot_efficiency','carnot_efficiency',{cold_temperature:q(m[1],'K'),hot_temperature:q(m[2],'K')},'%')],
 [make('A rotating shaft transmits (?:a )?torque of '+N+'\\s*(N·m|kN·m) at (?:a constant speed of )?'+N+'\\s*rpm\\. (?:Find|Determine|Calculate) (?:the )?(?:mechanical power|shaft power) in (W|kW)'),m=>plan('shaft_power','shaft_power',{shaft_torque:q(m[1],m[2]),shaft_speed:q(m[3],'rpm')},m[4])],
 [make('A rotating shaft runs at '+N+'\\s*rpm and transmits (?:a )?torque of '+N+'\\s*(N·m|kN·m)\\. (?:Find|Determine|Calculate) (?:the )?shaft power in (W|kW)'),m=>plan('shaft_power','shaft_power',{shaft_speed:q(m[1],'rpm'),shaft_torque:q(m[2],m[3])},m[4])],

 [make('(?:An|A) ideal series RLC circuit resonates at '+N+'\\s*(Hz|kHz) with a capacitance of '+N+'\\s*(F|µF|nF|pF)\\. (?:Find|Determine|Calculate) (?:the )?inductance in (H|mH|µH)'),m=>plan('series_lc_resonance','inductance',{resonant_frequency:q(m[1],m[2]),capacitance:q(m[3],m[4])},m[5])],
 [make('An ellipse has a semimajor axis of '+N+'\\s*(m|cm|mm) and a center-to-focus distance of '+N+'\\s*(m|cm|mm)\\. (?:Find|Determine|Calculate) (?:the )?semiminor axis in (m|cm|mm)'),m=>plan('ellipse_focal_distance','semiminor_axis',{semimajor_axis:q(m[1],m[2]),focal_distance:q(m[3],m[4])},m[5])],
 [make('A static liquid has a density of '+N+'\\s*kg/m³\\. Its gauge pressure below its atmospheric free surface is '+N+'\\s*(Pa|kPa|MPa)\\. (?:Find|Determine|Calculate) (?:the )?depth using gravity of '+N+'\\s*m/s² in (m|cm|mm)'),m=>plan('hydrostatic_gauge_pressure','depth',{density:q(m[1],'kg/m³'),gauge_pressure:q(m[2],m[3]),gravity:q(m[4],'m/s²')},m[5])],
 [make('(?:An|A) ideal series RLC circuit has an inductance of '+N+'\\s*(H|mH|µH) and a capacitance of '+N+'\\s*(F|µF|nF|pF)\\. (?:Find|Determine|Calculate) (?:the )?resonant frequency in (Hz|kHz)'),m=>plan('series_lc_resonance','resonant_frequency',{inductance:q(m[1],m[2]),capacitance:q(m[3],m[4])},m[5])],
 [make('An ellipse has a semimajor axis of '+N+'\\s*(m|cm|mm) and a semiminor axis of '+N+'\\s*(m|cm|mm)\\. (?:Find|Determine|Calculate) (?:the )?distance from its center to one focus in (m|cm|mm)'),m=>plan('ellipse_focal_distance','focal_distance',{semimajor_axis:q(m[1],m[2]),semiminor_axis:q(m[3],m[4])},m[5])],
 [make('A static liquid has a density of '+N+'\\s*kg/m³\\. (?:Find|Determine|Calculate) (?:the )?gauge pressure at a depth of '+N+'\\s*m below its atmospheric free surface using gravity of '+N+'\\s*m/s² in (Pa|kPa|MPa)'),m=>plan('hydrostatic_gauge_pressure','gauge_pressure',{density:q(m[1],'kg/m³'),depth:q(m[2],'m'),gravity:q(m[3],'m/s²')},m[4])]
];
export function expansionPlan(question){
 if(typeof question!=='string'||question.length>2200)return null;
 const raw=question.normalize('NFC').replace(/μ/g,'µ');
 const stem=raw.split(/\n\s*A[.)]\s+/)[0].replace(/^\s*\d+[.)]\s*/,'').trim().replace(/\s+/g,' ');
 for(const [re,build] of rules){
  const m=stem.match(re);if(!m)continue;
  const p=build(m);
  if(!Object.values(p.givens).every(v=>Number.isFinite(v.value)&&v.value>0))return null;
  if(p.relations[0]==='ellipse_focal_distance'){
   const scale={m:1,cm:.01,mm:.001},a=p.givens.semimajor_axis,b=p.givens.semiminor_axis??p.givens.focal_distance;
   if(a.value*scale[a.unit]<=b.value*scale[b.unit])return null;
  }
  if(p.relations[0]==='carnot_efficiency'&&p.givens.cold_temperature.value>=p.givens.hot_temperature.value)return null;
  if(p.relations[0]==='conditional_probability'&&(p.givens.conditioning_probability.value>100||p.givens.joint_probability.value>p.givens.conditioning_probability.value))return null;
  return p;
 }
 return null;
}
export function isExpansionPlan(p){return Array.isArray(p?.relations)&&p.relations.some(id=>EXPANSION_IDS.has(id));}
export function matchesExpansionPlan(p,question){
 const expected=expansionPlan(question);
 if(!expected||p?.model!==expected.model||p.target!==expected.target||p.output_unit!==expected.output_unit||p.relations?.length!==1||p.relations[0]!==expected.relations[0]||!p.givens)return false;
 const keys=Object.keys(expected.givens);
 return Object.keys(p.givens).length===keys.length&&keys.every(k=>Object.hasOwn(p.givens,k)&&p.givens[k]?.value===expected.givens[k].value&&p.givens[k]?.unit===expected.givens[k].unit);
}
