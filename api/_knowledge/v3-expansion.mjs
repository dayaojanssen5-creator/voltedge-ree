// Bounded source grammar and independent named-quantity roles. Never read option values.
const q=(value,unit)=>({value:Number(value.replace(/,/g,'')),unit});
const N='((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)';
const plan=(id,target,givens,output_unit)=>({model:'symbolic',relations:[id],target,givens,output_unit});
export const EXPANSION_IDS=new Set(['series_lc_resonance','ellipse_focal_distance','hydrostatic_gauge_pressure','inductor_energy','per_unit_base_conversion','hyperbola_focal_distance','conditional_probability','carnot_efficiency','shaft_power']);
// Case-fold instruction words only; never case-fold SI units.
const requestWords=['find','determine','calculate','compute','evaluate','obtain','work out','solve for','what is'];
const caseWord=word=>[...word].map(c=>/[a-z]/.test(c)?'['+c.toUpperCase()+c+']':c===' '?'\\s+':c).join('');
export const REQUEST_WORDS='(?:'+requestWords.map(caseWord).join('|')+')';
const requestGroup=/\(\?:(?:What is\|)?(?:Find|Determine|Calculate|find|determine|calculate)(?:\|(?:Find|Determine|Calculate|find|determine|calculate))+\)/g;
const make=s=>new RegExp('^'+s.replace(requestGroup,REQUEST_WORDS).replace('(?:What magnetic energy is stored|Find the stored magnetic energy|Determine the stored magnetic energy)','(?:What magnetic energy is stored|'+REQUEST_WORDS+' (?:the )?stored magnetic energy)')+'[?.!]?$','u');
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

// Bounded paraphrases: bind each numeric token to its role; never infer values from options.
const fixed=(model,givens,output_unit)=>({model,givens,output_unit});
const positiveInteger=s=>Number.isSafeInteger(Number(s))&&Number(s)>0;
const variants=[
 [make('(?:Each half of an ideal center-tap rectifier secondary provides|An ideal center-tap rectifier provides on each half of its secondary) '+N+'\\s*V RMS, sinusoidal and unfiltered\\. (?:Determine|Find|Calculate) (?:the )?(?:diode )?peak inverse voltage'),m=>fixed('center_tap_rectifier_piv',{half_secondary_rms:q(m[1],'V')},'V')],
 [make('The width of a rectangle is '+N+'\\s*(m|cm|mm) and its length is '+N+'\\s*(m|cm|mm)\\. (?:Determine|Find|Calculate) (?:the )?area(?: in (m²|cm²|mm²))?'),m=>m[5]||m[2]===m[4]?plan('rectangle_area','area',{width:q(m[1],m[2]),length:q(m[3],m[4])},m[5]||m[2]+'²'):null],
 [make('A two-wire DC supply has each conductor '+N+'\\s*m in one-way length, conductor area '+N+'\\s*(mm²|cm²|m²) and resistivity '+N+'\\s*Ω·m\\. (?:Find|Determine|Calculate) (?:the )?(?:total )?loop resistance'),m=>plan('two_wire_loop','loop_resistance',{one_way_length:q(m[1],'m'),conductor_area:q(m[2],m[3]),resistivity:q(m[4],'Ω·m')},'Ω')],
 [make('An ideal boost converter in continuous conduction mode supplies output voltage of '+N+'\\s*V from input voltage of '+N+'\\s*V\\. (?:Find|Determine|Calculate) (?:the )?duty cycle(?: in percent)?'),m=>Number(m[1])>Number(m[2])?plan('boost_ideal','duty_cycle',{output_voltage:q(m[1],'V'),input_voltage:q(m[2],'V')},'%'):null],
 [make('An ideal (three|six|twelve|3|6|12)-phase rotary converter has (three|six|twelve|3|6|12) equally spaced slip rings\\. (?:Find|Determine|Calculate) (?:the )?ratio of AC voltage between adjacent rings to DC voltage'),m=>{const n=s=>({three:3,six:6,twelve:12})[s]??Number(s);return n(m[1])===n(m[2])?fixed('rotary_adjacent_voltage_ratio',{phase_count:{value:n(m[1]),unit:'phases'}},'1'):null;}],
 [make('A '+N+'\\s*(H|mH|µH) linear inductor carries '+N+'\\s*(A|mA|µA) of instantaneous current\\. (?:What magnetic energy is stored|Find the stored magnetic energy|Determine the stored magnetic energy) in (J|mJ)'),m=>plan('inductor_energy','magnetic_energy',{inductance:q(m[1],m[2]),current:q(m[3],m[4])},m[5])],
 [make('Convert (?:a )?'+N+'\\s*pu impedance magnitude from '+N+'\\s*(kV|V) and '+N+'\\s*(MVA|kVA|VA) bases to '+N+'\\s*(kV|V) and '+N+'\\s*(MVA|kVA|VA) bases on the same winding side\\. (?:Find|Determine|Calculate) (?:the )?new per-unit impedance magnitude'),m=>plan('per_unit_base_conversion','new_impedance_pu',{old_impedance_pu:q(m[1],'pu'),old_base_voltage:q(m[2],m[3]),old_base_va:q(m[4],m[5]),new_base_voltage:q(m[6],m[7]),new_base_va:q(m[8],m[9])},'pu')],
 [make('For a hyperbola, the semitransverse and semiconjugate axes are '+N+'\\s*(m|cm|mm) and '+N+'\\s*(m|cm|mm) respectively\\. (?:Determine|Find|Calculate) (?:the )?center-to-focus distance in (m|cm|mm)'),m=>plan('hyperbola_focal_distance','hyperbola_focus',{transverse_semiaxis:q(m[1],m[2]),conjugate_semiaxis:q(m[3],m[4])},m[5])],
 [make('If P\\(B\\) = '+N+'\\s*% and P\\(A and B\\) = '+N+'\\s*%, (?:determine|find|calculate) P\\(A given B\\) in percent'),m=>plan('conditional_probability','conditional_probability',{conditioning_probability:q(m[1],'%'),joint_probability:q(m[2],'%')},'%')],
 [make('A reversible Carnot heat engine uses reservoirs at '+N+'\\s*K hot and '+N+'\\s*K cold\\. (?:What is|Find|Determine|Calculate) (?:the )?thermal efficiency in percent'),m=>plan('carnot_efficiency','carnot_efficiency',{hot_temperature:q(m[1],'K'),cold_temperature:q(m[2],'K')},'%')],
 [make('A shaft turns at '+N+'\\s*rpm while transmitting a constant torque of '+N+'\\s*(N·m|kN·m)\\. (?:Determine|Find|Calculate) (?:the )?mechanical power in (W|kW)'),m=>plan('shaft_power','shaft_power',{shaft_speed:q(m[1],'rpm'),shaft_torque:q(m[2],m[3])},m[4])],
 [make('An ideal series RLC circuit contains a '+N+'\\s*(H|mH|µH) inductor and a '+N+'\\s*(F|µF|nF|pF) capacitor\\. (?:Determine|Find|Calculate) (?:its |the )?resonant frequency in (Hz|kHz)'),m=>plan('series_lc_resonance','resonant_frequency',{inductance:q(m[1],m[2]),capacitance:q(m[3],m[4])},m[5])],
 [make('The semimajor and semiminor axes of an ellipse are '+N+'\\s*(m|cm|mm) and '+N+'\\s*(m|cm|mm), respectively\\. (?:Find|Determine|Calculate) (?:the )?center-to-focus distance in (m|cm|mm)'),m=>plan('ellipse_focal_distance','focal_distance',{semimajor_axis:q(m[1],m[2]),semiminor_axis:q(m[3],m[4])},m[5])],
 [make('A static liquid of density '+N+'\\s*kg/m³ has a depth of '+N+'\\s*m below an atmospheric free surface\\. With gravity of '+N+'\\s*m/s², (?:find|determine|calculate) (?:the )?gauge pressure in (Pa|kPa|MPa)'),m=>plan('hydrostatic_gauge_pressure','gauge_pressure',{density:q(m[1],'kg/m³'),depth:q(m[2],'m'),gravity:q(m[3],'m/s²')},m[4])],
 // Additional reorderings, with explicit assumptions and targets.
 [make('A linear inductor of '+N+'\\s*(H|mH|µH) carries an instantaneous current of '+N+'\\s*(A|mA|µA)\\. (?:Find|Determine|Calculate) (?:the )?stored magnetic energy in (J|mJ)'),m=>plan('inductor_energy','magnetic_energy',{inductance:q(m[1],m[2]),current:q(m[3],m[4])},m[5])],
 [make('A hyperbola has semiconjugate axis '+N+'\\s*(m|cm|mm) and semitransverse axis '+N+'\\s*(m|cm|mm)\\. (?:Find|Determine|Calculate) (?:the )?center-to-focus distance in (m|cm|mm)'),m=>plan('hyperbola_focal_distance','hyperbola_focus',{conjugate_semiaxis:q(m[1],m[2]),transverse_semiaxis:q(m[3],m[4])},m[5])],
 [make('A reversible Carnot heat engine receives heat at '+N+'\\s*K and rejects heat at '+N+'\\s*K\\. (?:Find|Determine|Calculate) (?:the )?thermal efficiency in percent'),m=>plan('carnot_efficiency','carnot_efficiency',{hot_temperature:q(m[1],'K'),cold_temperature:q(m[2],'K')},'%')],
 [make('In a static liquid of density '+N+'\\s*kg/m³, a point is '+N+'\\s*m below the atmospheric free surface\\. Using gravity of '+N+'\\s*m/s², (?:find|determine|calculate) (?:the )?gauge pressure in (Pa|kPa|MPa)'),m=>plan('hydrostatic_gauge_pressure','gauge_pressure',{density:q(m[1],'kg/m³'),depth:q(m[2],'m'),gravity:q(m[3],'m/s²')},m[4])],
 [make('An ideal series RLC circuit uses a capacitor of '+N+'\\s*(F|µF|nF|pF) and an inductor of '+N+'\\s*(H|mH|µH)\\. (?:Find|Determine|Calculate) (?:the )?resonant frequency in (Hz|kHz)'),m=>plan('series_lc_resonance','resonant_frequency',{capacitance:q(m[1],m[2]),inductance:q(m[3],m[4])},m[5])]
];


// Labelled clauses can be reordered. Each input must have one unique role,
// every required field must appear, and every clause must be recognized.
const fields=(key,label,unit)=>({key,re:new RegExp('^'+label+'\\s*(?:=|:|is|of)\\s*'+N+'\\s*('+unit+')$','u')});
const target=(name,label,unit)=>({name,re:new RegExp('^'+REQUEST_WORDS+'\\s+(?:the\\s+)?'+label+'\\s+in\\s+('+unit+')[?.!]?$','u')});
const L='m|cm|mm', H='H|mH|µH', C='F|µF|nF|pF', A='A|mA|µA', V='V|kV', S='VA|kVA|MVA';
const namedSchemas=[
 {head:'A linear inductor',id:'inductor_energy',fields:[fields('inductance','[Ii]nductance',H),fields('current','[Ii]nstantaneous current',A)],target:target('magnetic_energy','(?:stored magnetic energy|magnetic energy stored)','J|mJ')},
 {head:'An ideal series RLC circuit',id:'series_lc_resonance',fields:[fields('inductance','[Ii]nductance',H),fields('capacitance','[Cc]apacitance',C)],target:target('resonant_frequency','resonant frequency','Hz|kHz')},
 {head:'An ellipse',id:'ellipse_focal_distance',fields:[fields('semimajor_axis','[Ss]emimajor axis',L),fields('semiminor_axis','[Ss]emiminor axis',L)],target:target('focal_distance','center-to-focus distance',L)},
 {head:'A hyperbola',id:'hyperbola_focal_distance',fields:[fields('transverse_semiaxis','[Ss]emitransverse axis',L),fields('conjugate_semiaxis','[Ss]emiconjugate axis',L)],target:target('hyperbola_focus','center-to-focus distance',L)},
 {head:'A reversible Carnot heat engine',id:'carnot_efficiency',fields:[fields('hot_temperature','[Hh]ot reservoir temperature','K'),fields('cold_temperature','[Cc]old reservoir temperature','K')],target:target('carnot_efficiency','thermal efficiency','%|percent')},
 {head:'A static liquid with an atmospheric free surface',id:'hydrostatic_gauge_pressure',fields:[fields('density','[Dd]ensity','kg/m³'),fields('depth','[Dd]epth below the free surface',L),fields('gravity','[Gg]ravity','m/s²')],target:target('gauge_pressure','gauge pressure','Pa|kPa|MPa')},
 {head:'A rotating shaft transmitting steady torque',id:'shaft_power',fields:[fields('shaft_speed','[Ss]haft speed','rpm'),fields('shaft_torque','[Tt]orque','N·m|kN·m')],target:target('shaft_power','(?:shaft power|mechanical power)','W|kW')},
 {head:'A per-unit impedance magnitude on the same winding side',id:'per_unit_base_conversion',fields:[fields('old_impedance_pu','[Oo]ld impedance magnitude','pu'),fields('old_base_voltage','[Oo]ld voltage base',V),fields('new_base_voltage','[Nn]ew voltage base',V),fields('old_base_va','[Oo]ld power base',S),fields('new_base_va','[Nn]ew power base',S)],target:target('new_impedance_pu','new per-unit impedance magnitude','pu')},
 {head:'Two events A and B',id:'conditional_probability',fields:[fields('conditioning_probability','P\\(B\\)','%'),fields('joint_probability','P\\(A and B\\)','%')],target:target('conditional_probability','P\\(A given B\\)','%|percent')},
 {head:'A rectangle',id:'rectangle_area',fields:[fields('length','[Ll]ength',L),fields('width','[Ww]idth',L)],target:target('area','area','m²|cm²|mm²')},
 {head:'An ideal boost converter in continuous conduction mode',id:'boost_ideal',fields:[fields('input_voltage','[Ii]nput voltage','V'),fields('output_voltage','[Oo]utput voltage','V')],target:target('duty_cycle','duty cycle','%|percent')},
 {head:'A two-wire DC circuit with identical conductors',id:'two_wire_loop',fields:[fields('one_way_length','[Ll]ength of each conductor','m'),fields('conductor_area','[Cc]onductor cross-sectional area','mm²|cm²|m²'),fields('resistivity','[Rr]esistivity','Ω·m')],target:target('loop_resistance','(?:total )?loop resistance','Ω')}
];
function namedClausePlan(stem){
 const parts=stem.split(/;\s*|\.\s+/).map(x=>x.trim());
 const schema=namedSchemas.find(x=>x.head===parts[0]);
 if(!schema||parts.length!==schema.fields.length+2)return null;
 const required=parts.at(-1).match(schema.target.re);if(!required)return null;
 const givens=Object.create(null);
 for(const part of parts.slice(1,-1)){
  const matches=schema.fields.map(f=>({f,m:part.match(f.re)})).filter(x=>x.m);
  if(matches.length!==1||Object.hasOwn(givens,matches[0].f.key))return null;
  const {f,m}=matches[0];givens[f.key]=q(m[1],m[2]);
 }
 if(schema.id==='boost_ideal'&&givens.output_voltage.value<=givens.input_voltage.value)return null;
 return plan(schema.id,schema.target.name,givens,required[1]==='percent'?'%':required[1]);
}

// Maximum ideal heat-engine efficiency is Carnot efficiency; absolute temperatures only.
const idealMaximumRule=[make('An ideal heat engine operates between reservoirs at '+N+'\\s*K and '+N+'\\s*K\\. (?:Find|Determine|Calculate) (?:its|the) maximum thermal efficiency(?: in percent)?'),m=>plan('carnot_efficiency','carnot_efficiency',{hot_temperature:q(String(Math.max(Number(m[1]),Number(m[2]))),'K'),cold_temperature:q(String(Math.min(Number(m[1]),Number(m[2]))),'K')},'%')];
const allRules=[...rules,...variants,idealMaximumRule];
export function expansionPlan(question){
 if(typeof question!=='string'||question.length>2200)return null;
 const raw=question.normalize('NFC').replace(/μ/g,'µ');
 const marks=[...raw.matchAll(/(?:^|\s)([A-D])[.)]\s+/g)],tail=marks.slice(-4);
 const stem=(tail.length===4&&tail.map(x=>x[1]).join('')==='ABCD'?raw.slice(0,tail[0].index):raw).replace(/^\s*\d+[.)]\s*/,'').trim().replace(/\s+/g,' ');
 const named=namedClausePlan(stem);
 const candidates=named?[named]:[];
 if(!named)for(const [re,build] of allRules){const m=stem.match(re);if(m){candidates.push(build(m));break;}}
 for(const p of candidates){
  if(!p||!Object.values(p.givens).every(v=>Number.isFinite(v.value)&&v.value>0))return null;
  if(p.relations?.[0]==='ellipse_focal_distance'){
   const scale={m:1,cm:.01,mm:.001},a=p.givens.semimajor_axis,b=p.givens.semiminor_axis??p.givens.focal_distance;
   if(a.value*scale[a.unit]<=b.value*scale[b.unit])return null;
  }
  if(p.relations?.[0]==='carnot_efficiency'&&p.givens.cold_temperature.value>=p.givens.hot_temperature.value)return null;
  if(p.relations?.[0]==='conditional_probability'&&(p.givens.conditioning_probability.value>100||p.givens.joint_probability.value>p.givens.conditioning_probability.value))return null;
  return p;
 }
 return null;
}
export function isExpansionPlan(p){return Array.isArray(p?.relations)&&p.relations.some(id=>EXPANSION_IDS.has(id));}
export function matchesExpansionPlan(p,question){
 const expected=expansionPlan(question);
 if(!expected||p?.model!==expected.model||p.target!==expected.target||p.output_unit!==expected.output_unit||!p.givens)return false;
 if(expected.model==='symbolic'&&(p.relations?.length!==expected.relations.length||p.relations.some((id,i)=>id!==expected.relations[i])))return false;
 const keys=Object.keys(expected.givens);
 return Object.keys(p.givens).length===keys.length&&keys.every(k=>Object.hasOwn(p.givens,k)&&p.givens[k]?.value===expected.givens[k].value&&p.givens[k]?.unit===expected.givens[k].unit);
}
