// Narrow, source-bound formula expansion. Exact stems only; no choice values used.
const q=(value,unit)=>({value:Number(value.replace(/,/g,'')),unit});
const N='((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)';
const plan=(id,target,givens,output_unit)=>({model:'symbolic',relations:[id],target,givens,output_unit});
export const EXPANSION_IDS=new Set(['series_lc_resonance','ellipse_focal_distance','hydrostatic_gauge_pressure']);
const make=s=>new RegExp('^'+s+'[?.!]?$','u');
const rules=[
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
