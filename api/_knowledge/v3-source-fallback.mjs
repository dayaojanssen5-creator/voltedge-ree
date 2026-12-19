import {engineeringMethod} from './v3-engineering-source.mjs';
import {computedValueAvailable,computedDisplay} from './python-v3-bridge.mjs';
import {expansionPlan,REQUEST_WORDS} from './v3-expansion.mjs';
// Conservative source-only adapters for registered relations; never read choice values.
const q=(value,unit)=>({value,unit});
const n=s=>Number(s.replace(/,/g,''));
const p=(relations,target,givens,output_unit)=>({model:'symbolic',relations,target,givens,output_unit});
const N='((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)';
const ask=REQUEST_WORDS+'\\s+(?:the\\s+|its\\s+)?';
const pattern=s=>new RegExp('^'+s+'[?.!]?$', 'i');
const rules=[
 [pattern('(?:a|the)\\s+capacitor has\\s+(?:a\\s+)?capacitance of '+N+'\\s*(µF|nF|pF|F)\\s+and is charged to '+N+'\\s*V\\.\\s*'+ask+'(?:stored energy|energy stored)(?: in (?:the )?capacitor)?'),m=>['µF','nF','pF','F'].includes(m[2])?p(['capacitor_energy'],'energy',{capacitance:q(n(m[1]),m[2]),voltage:q(n(m[3]),'V')},'J'):null],
 [pattern('(?:a|the)\\s+(?:series\\s+)?RC circuit has\\s+(?:a\\s+)?resistance of '+N+'\\s*(Ω|kΩ|MΩ)\\s+and\\s+(?:a\\s+)?capacitance of '+N+'\\s*(µF|nF|pF|F)\\.\\s*'+ask+'time constant'),m=>['Ω','kΩ','MΩ'].includes(m[2])&&['µF','nF','pF','F'].includes(m[4])?p(['rc_time_constant'],'time_constant',{resistance:q(n(m[1]),m[2]),capacitance:q(n(m[3]),m[4])},'s'):null],
 [pattern('(?:a|the)\\s+current of '+N+'\\s*(A|mA|µA)\\s+flows through\\s+(?:a\\s+)?'+N+'\\s*(Ω|kΩ|MΩ)\\s+resistor\\.\\s*'+ask+'(?:voltage|voltage drop)(?: across (?:the )?resistor)?'),m=>['A','mA','µA'].includes(m[2])&&['Ω','kΩ','MΩ'].includes(m[4])?p(['dc_ohm'],'voltage',{current:q(n(m[1]),m[2]),resistance:q(n(m[3]),m[4])},'V'):null],
 [pattern('(?:a|the)\\s+forward[- ]active\\s+(?:BJT|bipolar junction transistor)\\s+has\\s+(?:a\\s+)?base current of '+N+'\\s*(µA|mA|A)\\s+and\\s+(?:a\\s+)?(?:current gain(?:\\s+β)?|beta|β)\\s+(?:of\\s+)?'+N+'\\.\\s*'+ask+'(emitter|collector) current'),m=>['µA','mA','A'].includes(m[2])?p(m[4].toLowerCase()==='emitter'?['bjt_gain','bjt_kcl']:['bjt_gain'],m[4].toLowerCase()+'_current',{base_current:q(n(m[1]),m[2]),beta_gain:q(n(m[3]),'1')},'mA'):null],
 [pattern('(?:a|the)\\s+series RLC circuit has\\s+R\\s*=\\s*'+N+'\\s*Ω,\\s*X_L\\s*=\\s*'+N+'\\s*Ω,\\s*and\\s+X_C\\s*=\\s*'+N+'\\s*Ω\\.\\s*'+ask+'(?:impedance magnitude|magnitude of (?:its|the) impedance)'),m=>p(['series_rlc_magnitude'],'impedance_magnitude',{resistance:q(n(m[1]),'Ω'),inductive_reactance:q(n(m[2]),'Ω'),capacitive_reactance:q(n(m[3]),'Ω')},'Ω')],
 [pattern('(?:a|the)\\s+balanced three[- ]phase load draws (?:a )?line current of '+N+'\\s*A at (?:a )?line voltage of '+N+'\\s*V and '+N+'\\s*(?:(?:lagging|leading)\\s+)?power factor\\.\\s*'+ask+'(?:total )?real power'),m=>p(['three_phase_va','ac_real_power'],'real_power',{line_current:q(n(m[1]),'A'),line_voltage:q(n(m[2]),'V'),power_factor:q(n(m[3]),'1')},'kW')],
 [pattern('(?:a|the)\\s+(?:'+N+'\\s*(?:kVA|VA|MVA)\\s+)?transformer has (?:a )?full[- ]load copper loss of '+N+'\\s*(W|kW)\\.\\s*'+ask+'copper loss (?:when operating )?at '+N+'\\s*% of (?:its |the )?rated current'),m=>p(['transformer_copper_loss'],'copper_loss',{full_load_copper_loss:q(n(m[2]),m[3]),load_fraction:q(n(m[4]),'%')},m[3])],
 [pattern('(?:a|the)\\s+water turbine receives (?:a )?flow rate of '+N+'\\s*m³/s under (?:a )?net head of '+N+'\\s*m\\.\\s*If its efficiency is '+N+'\\s*%,\\s*'+ask+'mechanical output power\\.\\s*Use water density of '+N+'\\s*kg/m³ and gravity of '+N+'\\s*m/s²'),m=>p(['turbine_output'],'turbine_output_power',{flow:q(n(m[1]),'m³/s'),head:q(n(m[2]),'m'),efficiency:q(n(m[3]),'%'),density:q(n(m[4]),'kg/m³'),gravity:q(n(m[5]),'m/s²')},'kW')],
 [pattern('(?:a|the)\\s+steel rod with (?:a )?length of '+N+'\\s*m experiences (?:a )?temperature increase of '+N+'\\s*°C\\.\\s*Its coefficient of linear thermal expansion is '+N+'\\s*[×x]\\s*10⁻⁶\\s*/°C\\.\\s*'+ask+'free expansion'),m=>p(['thermal_free_expansion'],'thermal_extension',{original_length:q(n(m[1]),'m'),temperature_change:q(n(m[2]),'°C'),thermal_coefficient:q(n(m[3])*1e-6,'/°C')},'mm')],

 [pattern('(?:a|the)\\s+series RLC circuit has (?:a )?resistance of '+N+'\\s*Ω,?\\s+inductive reactance of '+N+'\\s*Ω\\s+and capacitive reactance of '+N+'\\s*Ω\\.\\s*'+ask+'magnitude of (?:its|the) impedance'),m=>p(['series_rlc_magnitude'],'impedance_magnitude',{resistance:q(n(m[1]),'Ω'),inductive_reactance:q(n(m[2]),'Ω'),capacitive_reactance:q(n(m[3]),'Ω')},'Ω')],
 [pattern('(?:a|the)\\s+transformer has (?:a )?full[- ]load copper loss of '+N+'\\s*(W|kW)\\.\\s*'+ask+'copper loss when operating at (two[- ]thirds|one[- ]half|one[- ]quarter|three[- ]quarters) of its rated current'),m=>p(['transformer_copper_loss'],'copper_loss',{full_load_copper_loss:q(n(m[1]),m[2]),load_fraction:q(({'two-thirds':2/3,'one-half':.5,'one-quarter':.25,'three-quarters':.75})[m[3].toLowerCase().replace(' ','-')],'1')},m[2])],
 [pattern('(?:a|the)\\s+capacitor stores '+N+'\\s*J of energy when charged to '+N+'\\s*V\\.\\s*'+ask+'capacitance'),m=>p(['capacitor_energy'],'capacitance',{energy:q(n(m[1]),'J'),voltage:q(n(m[2]),'V')},'µF')],
 [pattern('(?:a|the)\\s+synchronous generator operates at '+N+'\\s*rpm and generates a frequency of '+N+'\\s*Hz\\.\\s*'+ask+'number of (?:magnetic )?poles'),m=>p(['synchronous_speed'],'poles',{synchronous_rpm:q(n(m[1]),'rpm'),frequency:q(n(m[2]),'Hz')},'poles')],

 [pattern('(?:an?|the)\\s+ideal\\s+boost converter\\s+(?:operating\\s+)?in\\s+continuous conduction(?: mode)?\\s+has\\s+(?:an?\\s+)?input voltage of '+N+'\\s*(V)\\s+and\\s+(?:a\\s+)?duty cycle of '+N+'\\s*%\\.\\s*'+ask+'output voltage'),m=>p(['boost_ideal'],'output_voltage',{input_voltage:q(n(m[1]),'V'),duty_cycle:q(n(m[3]),'%')},'V')],
 [pattern('(?:a|the)\\s+lossless transmission line has\\s+(?:an?\\s+)?inductance(?: of)?\\s+'+N+'\\s*(mH/km|H/km|µH/m|H/m)\\s+and\\s+(?:a\\s+)?capacitance(?: of)?\\s+'+N+'\\s*(nF/km|F/km|pF/m|F/m)\\.\\s*'+ask+'characteristic impedance'),m=>p(['lossless_impedance'],'characteristic_impedance',{inductance_per_length:q(n(m[1]),m[2]),capacitance_per_length:q(n(m[3]),m[4])},'Ω')],
 [pattern('(?:a|the)\\s+'+N+'\\s*(kVA|VA|MVA)\\s+transformer has\\s+(?:a\\s+)?(?:core|iron) loss(?: of)?\\s+'+N+'\\s*(W|kW)\\s+and\\s+(?:a\\s+)?full[- ]load copper loss(?: of)?\\s+'+N+'\\s*(W|kW)\\.\\s*'+ask+'efficiency at '+N+'\\s*%\\s+load and '+N+'\\s*(?:(?:lagging|leading)\\s+)?power factor'),m=>p(['transformer_output','transformer_copper_loss','transformer_efficiency'],'efficiency',{rated_va:q(n(m[1]),m[2]),core_loss:q(n(m[3]),m[4]),full_load_copper_loss:q(n(m[5]),m[6]),load_fraction:q(n(m[7]),'%'),power_factor:q(n(m[8]),'1')},'%')],
 [pattern('(?:a|the)\\s+(two|four|six|eight|ten|twelve|\\d+)[- ]pole,?\\s+'+N+'\\s*Hz\\s+induction motor\\s+(?:operates|runs) at '+N+'\\s*rpm\\.\\s*'+ask+'rotor frequency'),m=>p(['synchronous_speed','motor_slip','rotor_frequency'],'rotor_frequency',{poles:q(({two:2,four:4,six:6,eight:8,ten:10,twelve:12})[m[1].toLowerCase()]??n(m[1]),'poles'),frequency:q(n(m[2]),'Hz'),rotor_rpm:q(n(m[3]),'rpm')},'Hz')],
 [pattern('(?:a|the)\\s+balanced three[- ]phase load draws '+N+'\\s*A\\s+from\\s+(?:an?\\s+)?'+N+'\\s*V\\s+line[- ]to[- ]line supply at '+N+'\\s*(?:(?:lagging|leading)\\s+)?power factor\\.\\s*'+ask+'real power'),m=>p(['three_phase_va','ac_real_power'],'real_power',{line_current:q(n(m[1]),'A'),line_voltage:q(n(m[2]),'V'),power_factor:q(n(m[3]),'1')},'kW')]
];
// Source-only typed quantities. Capture SI spelling literally and pass the
// original units to the existing independent evidence and Python checks.
function quantities(template,relations,target,unit){
 const fields=[];
 const source=template.replace(/@(\w+)\[([^\]]+)\]/g,(_,name,u)=>{
  fields.push([name,u]);
  const value=u==='terms'?'[1-9][0-9]{0,5}':N.slice(1,-1);
  return '(?<'+name+'>'+value+')'+(['1','terms'].includes(u)?'':' *(?<'+name+'_unit>'+u+')');
 }).replace('ASK',()=>ask);
 rules.push([new RegExp('^'+source+'[.?]?$'),m=>{
  const givens=Object.fromEntries(fields.map(([k,u])=>[k,q(n(m.groups[k]),m.groups[k+'_unit']||u)]));
  if(givens.power_factor&&givens.power_factor.value>(givens.power_factor.unit==='%'?100:1))return null;
  return p(relations,target,givens,unit);
 }]);
}
const tensile='(?:[Aa]|The) (?:rod|bar|member)';
const modulus='Young[’\']s modulus (?:of )?@young_modulus[GPa|MPa]';
quantities(tensile+' (?:carries|supports) an axial tensile force of @force[kN|N] over (?:an? )?(?:cross-sectional )?area of @area[mm²|cm²|m²]\\. ASK(?:normal |axial )?stress',['axial_stress'],'stress','MPa');
quantities(tensile+' in axial tension has (?:a )?stress (?:of )?@stress[MPa|Pa] and '+modulus+'\\. ASK(?:axial )?strain',['hooke_axial'],'strain','1');
quantities(tensile+' under (?:an )?axial tensile force (?:of )?@force[kN|N] has (?:an )?area (?:of )?@area[mm²|cm²|m²] and '+modulus+'\\. ASK(?:axial )?strain',['axial_stress','hooke_axial'],'strain','1');
quantities('(?:Incompressible (?:water|fluid)|Water) flows through a (?:pipe|duct) of (?:cross-sectional )?area @area[cm²|m²|mm²] at (?:a )?(?:mean )?speed (?:of )?@speed[m/s]\\. ASK(?:volumetric flow(?: rate)?|flow rate)',['incompressible_flow'],'flow','L/s');
quantities('(?:An object|A body|A particle) of mass @mass[kg|g] (?:moves|travels) at (?:a speed of )?@speed[m/s]\\. ASKkinetic energy',['kinetic_energy'],'energy','J');
quantities('For (?:a|the) forward-active (?:BJT|transistor), (?:the )?base current is @base_current[µA|mA|A] and (?:beta|current gain) is @beta_gain[1]\\. ASKcollector current',['bjt_gain'],'collector_current','mA');
quantities('(?:A|The) balanced three-phase load draws @line_current[A] line current from (?:a |an )?@line_voltage[V|kV] line-to-line supply[;.] (?:the |The )?power factor is @power_factor[%] (?:lagging|leading)\\. ASK(?:total )?(?:real|active) power',['three_phase_va','ac_real_power'],'real_power','kW');
const sequence='(?:An|The) arithmetic (?:sequence|progression) has (?:a )?first term (?:of )?@first_term[1] and (?:a )?common difference (?:of )?@common_difference[1]\\. ASK';
quantities(sequence+'@term_count[terms](?:st|nd|rd|th) term',['ap_nth'],'nth_term','1');
quantities(sequence+'sum of (?:the )?first @term_count[terms] terms',['ap_nth','ap_sum'],'series_sum','1');
for(const u of ['cm','mm','m']){
 const area=u+'²';
 quantities('(?:A|The) triangle has (?:a )?base (?:of )?@base['+u+'] and (?:a )?height (?:of )?@height['+u+']\\. ASKarea',['triangle_area'],'area',area);
 quantities('(?:A|The) right triangle has leg a (?:of )?@leg_a['+u+'] and leg b (?:of )?@leg_b['+u+']\\. ASKhypotenuse',['right_triangle'],'hypotenuse',u);
 quantities('(?:A|The) rectangle has (?:an )?area (?:of )?@area['+area+'] and (?:a )?length (?:of )?@length['+u+']\\. ASKwidth',['rectangle_area'],'width',u);
}
// Accept only explicit dimensions and named source roles. No values from options.
quantities('(?:A|The) (?:pipe|duct) carries water at (?:an? )?(?:mean|average) velocity of @speed[m/s] through (?:a )?cross-sectional area of @area[mm²|cm²|m²]\\. ASK(?:volumetric flow(?: rate)?|flow rate)',['incompressible_flow'],'flow','L/s');
quantities('(?:A|The) (?:steel )?(?:bar|rod|member) has (?:a )?cross-sectional area of @area[mm²|cm²|m²] and (?:carries|supports) an axial tensile (?:load|force) of @force[kN|N]\\. ASK(?:tensile |normal |axial )?stress',['axial_stress'],'stress','MPa');
quantities('The first term of an arithmetic (?:progression|sequence) is @first_term[1] and the common difference is @common_difference[1]\\. ASKsum of (?:the )?first @term_count[terms] terms',['ap_nth','ap_sum'],'series_sum','1');
for(const u of ['cm','mm','m']){
 quantities('The (?:perpendicular )?legs of a right triangle measure @leg_a['+u+'] and @leg_b['+u+']\\. ASKhypotenuse',['right_triangle'],'hypotenuse',u);
 quantities('(?:A|The) rectangle is @length['+u+'] long and has an area of @area['+u+'²]\\. ASKwidth',['rectangle_area'],'width',u);
}
quantities('(?:A|The) @voltage[V] source supplies (?:a |an )?@resistance[Ω|kΩ|MΩ] resistor\\. ASKcurrent',['dc_ohm'],'current','A');
quantities('(?:A|The) @capacitance[µF|nF|pF|F] capacitor is (?:initially )?charged to @voltage[V]\\. ASK(?:stored energy|energy stored)',['capacitor_energy'],'energy','J');
quantities('(?:A|The) series RLC circuit has R *= *@resistance[Ω], X_L *= *@inductive_reactance[Ω](?:,)? and X_C *= *@capacitive_reactance[Ω]\\. ASK(?:impedance magnitude|magnitude of (?:its|the) impedance)',['series_rlc_magnitude'],'impedance_magnitude','Ω');
quantities('Water flows at @speed[m/s] through a (?:pipe|duct) with a cross-sectional area of @area[mm²|cm²|m²]\\. ASK(?:volumetric flow(?: rate)?|flow rate)',['incompressible_flow'],'flow','L/s');
export function sourceFallbackPlan(original){
 if(original?.needsImage!==false||typeof original.question!=='string'||original.question.length>2200)return null;
 const raw=original.question;
 const marks=[...raw.matchAll(/(?:^|\s)([A-D])[.)]\s*/g)];
 const starts=marks.filter((m,i)=>marks.length-i===4&&marks.slice(i).map(t=>t[1]).join('')==='ABCD');
 if(starts.length!==1)return null;
 const stem=raw.slice(0,starts[0].index).replace(/^\s*\d+[.)]\s*/,'').trim().replace(/\s+/g,' ').replace(/μ/g,'µ').replace(/[–−]/g,'-').replace(/\bX(?:_?[lLcC]|ₗ)(?=\s*=)/g,m=>'X_'+(/c/i.test(m)?'C':'L'));
 // DC current gain from two explicitly labelled, same-unit current magnitudes.
 const bjt=stem.match(/^(?:If in a (?:transistor|BJT),?|(?:A|The) (?:transistor|BJT) (?:has|operates in the forward-active region with)) (?:I_?[Cc]|collector current) *(?:=|of|is)? *(\d+(?:\.\d+)?) *(µA|mA|A) and (?:I_?[Ee]|emitter current) *(?:=|of|is)? *(\d+(?:\.\d+)?) *\2(?:, then the value of |\. (?:Calculate|Find|Determine) (?:(?:the|its) )?)(?:(?:DC )?current (?:amplification factor|gain)(?:,? β)?|β)(?: is)?[ ._?]*$/);
 if(bjt&&n(bjt[3])>n(bjt[1])&&n(bjt[1])>0&&Number.isFinite(n(bjt[3]))){
  return p(['bjt_kcl','bjt_gain'],'beta_gain',{collector_current:q(n(bjt[1]),bjt[2]),emitter_current:q(n(bjt[3]),bjt[2])},'1');
 }
 // An explicitly ideal transformer with both voltages expressed in the
 // same unspecified convention (no peak/RMS conversion or load inference).
 const turns=stem.match(/^An ideal transformer has (\d+) primary turns and (\d+) secondary turns\. If the (primary|secondary) voltage is (\d+(?:\.\d+)?) (V|kV), (?:find|determine|calculate) the (primary|secondary) voltage[.?]?$/);
 if(turns&&turns[3]!==turns[6]&&[turns[1],turns[2],turns[4]].every(x=>Number.isFinite(+x)&&+x>0)){
  return p(['ideal_transformer_voltage'],turns[6]+'_voltage',{primary_turns:q(+turns[1],'turns'),secondary_turns:q(+turns[2],'turns'),[turns[3]+'_voltage']:q(+turns[4],turns[5])},turns[5]);
 }
 const expanded=expansionPlan(stem);if(expanded)return expanded;
 for(const [re,build] of rules){const m=stem.match(re);if(!m)continue;const result=build(m);if(result&&Object.values(result.givens).every(g=>Number.isFinite(g.value)&&g.value>0))return result;}
 return null;
}

// A source-matched calculation may be displayed immediately, but does not certify
// transcription, applicability or the selected answer. No fabricated intermediate values.
export function directStudyDetails(record,computed,evidence){
 if(evidence?.status!=='source-matched'||!computedValueAvailable(computed)||computed.status!=='unique-match'||computed.unit!==record?.plan?.output_unit)return {};
 const plan=record.plan,ids=plan.relations||[];
 if(plan.model==='engineering_registered'){
  const formula=engineeringMethod(plan.method)?.formula;
  if(!formula||computed.method!==plan.method)return {};
  const givens=Object.entries(plan.givens).map(([k,v])=>k.replaceAll('_',' ')+': '+v).join('; ');
  const note='Python applied a registered engineering method to source-matched quantities and units. Confirm transcription and applicability; conditional verification.';
  return {formula,steps:'Given (in units stated in question): '+givens+'\nMethod: '+formula+'\nPython result: '+computedDisplay(computed)+'\nVerification: '+note,keypoints:note,calculator:'N/A',shortcut:'N/A',distractors:[]};
 }
 if(plan.model==='math_registered'){
  const methods={
   derivative:"f′(a) = (df/dx)|x=a",integral:"∫ₐᵇ f(x) dx = F(b) − F(a)",
   determinant:"det(A) by cofactor expansion",larger_eigenvalue:"λmax = (tr A + √((tr A)² − 4 det A))/2 for real distinct 2×2 eigenvalues",trace:"tr(A) = Σ aᵢᵢ",
   dice_sum:"P(sum = s) = number of ordered outcomes satisfying a+b=s / 36",die_exactly_one:"P(X=1) = 2p(1−p), p=1/6",two_red:"P = r/(r+b) × (r−1)/(r+b−1)",two_blue:"P = b/(r+b) × (b−1)/(r+b−1)",
   population_variance:"σ² = Σ(xᵢ−μ)²/N",population_sd:"σ = √(Σ(xᵢ−μ)²/N)",sample_variance:"s² = Σ(xᵢ−x̄)²/(n−1)",
   complex_magnitude:"|z| = √(Re(z)² + Im(z)²)",complex_real:"Simplify complex arithmetic and confirm Im(z)=0",complex_product:"(a+bi)(c+di) = (ac−bd)+(ad+bc)i",
   point_distance:"d = √((x₂−x₁)²+(y₂−y₁)²)",point_line_distance:"d = |Ax₀+By₀+C|/√(A²+B²)",perpendicular_slope:"m⊥ = B/A for Ax+By=C",
   ap_sum:"Sₙ = n[2a+(n−1)d]/2",ap_term:"aₙ = a+(n−1)d",gp_sum:"Sₙ = Σ a rᵏ, k=0,…,n−1",
   exponential_ode:"y(x) = y(0)e^(kx) for y′=ky",cosine_rule:"c = √(a²+b²−2ab cos C)",right_leg:"b = √(h²−a²)",
   combination:"C(n,k) = n!/[k!(n−k)!]",permutation:"P(n,k) = n!/(n−k)!",
   log_equation:"log_b(u)=k ⇒ u=bᵏ, b>0 and b≠1",quadratic_roots:"x₁,₂ = (−b±√(b²−4ac))/(2a)",larger_root:"x₁,₂ = (−b±√(b²−4ac))/(2a); select the larger real root",positive_root:"x = (−b±√(b²−4ac))/(2a); select the unique positive root",
   rectangle_max:"Amax = (P/4)² at equal side lengths",newton_step:"x₁ = x₀ − f(x₀)/f′(x₀)",quadratic_min:"fmin = c−b²/(4a), a>0",bisection_mid:"xmid = (a+b)/2 with a sign-changing bracket",
   linear_system_x:"x = (c₁b₂−b₁c₂)/(a₁b₂−b₁a₂) for aᵢx+bᵢy=cᵢ",
  };
  const formula=methods[plan.method];if(!formula||computed.method!==plan.method)return {};
  const givens=Object.entries(plan.givens).map(([k,v])=>k.replaceAll('_',' ')+': '+JSON.stringify(v)).join('; ');
  const note='Python computed from the source-matched mathematical expression or data. Check transcription and method applicability; this is conditional verification.';
  return {formula,steps:'Given: '+givens+'\nMethod: '+formula+'\nPython result: '+computedDisplay(computed)+'\nVerification: '+note,keypoints:note,calculator:'N/A',shortcut:'N/A',distractors:[]};
 }
 const formulas={
  inductor_energy:'W = ½LI²',
  per_unit_base_conversion:'Znew = Zold × (Vold / Vnew)² × (Snew / Sold)',
  hyperbola_focal_distance:'c = √(a² + b²)',
  conditional_probability:'P(A|B) = P(A∩B) / P(B)',
  carnot_efficiency:'η = 1 − TL / TH',
  shaft_power:'P = 2πNT / 60',
  series_lc_resonance:'fr = 1 / (2π√(LC))',
  ellipse_focal_distance:'c = √(a² − b²)',
  hydrostatic_gauge_pressure:'Pg = ρgh',
  series_rlc_magnitude:'Z = √(R² + (XL − XC)²)',
  ideal_transformer_voltage:'Vs / Vp = Ns / Np',
  three_phase_va:'S = √3 × VL × IL',
  ac_real_power:'P = S × PF',
  transformer_copper_loss:'Pcu = x² × Pcu,FL',
  transformer_output:'Pout = Srated × x × PF',
  transformer_efficiency:'η = Pout / (Pout + Pcore + Pcu)',
  turbine_output:'Pout = ρgQHη',
  thermal_free_expansion:'ΔL = αLΔT',
  capacitor_energy:'E = ½CV²',
  rc_time_constant:'τ = RC',
  dc_ohm:'V = IR',
  dc_power:'P = VI',
  constant_power_energy:'E = Pt',
  buck_ideal:'Vo = DVi',
  noninverting_gain:'Av = 1 + Rf/Rg',
  axial_stress:'σ = F/A',hooke_axial:'σ = Eε',incompressible_flow:'Q = Av',
  kinetic_energy:'KE = mv²/2',triangle_area:'A = bh/2',right_triangle:'c = √(a² + b²)',
  rectangle_area:'A = lw',ap_nth:'aₙ = a₁ + (n−1)d',ap_sum:'Sₙ = n(a₁ + aₙ)/2',
  bjt_gain:'Ic = βIb',
  bjt_kcl:'Ie = Ic + Ib',
  synchronous_speed:'Ns = 120f / p',
  motor_slip:'s = (Ns − Nr) / Ns',
  rotor_frequency:'fr = sf',
  boost_ideal:'Vo = Vi / (1 − D)',
  lossless_impedance:'Z0 = √(L′ / C′)'
 };
 if(!ids.length||ids.some(id=>!Object.hasOwn(formulas,id)))return {};
 const formula=ids.map(id=>formulas[id]).join('\n');
 const givens=Object.entries(plan.givens).map(([key,g])=>key.replaceAll('_',' ')+': '+g.value+' '+g.unit).join('; ');
 const result=Number(computed.value.toPrecision(12))+' '+computed.unit;
 const sourceValue=k=>{const g=plan.givens[k];return g?g.value+' '+g.unit:null;};
 const target=plan.target;
 if(target==='beta_gain'&&ids.includes('bjt_gain')&&ids.includes('bjt_kcl')&&plan.givens.collector_current?.unit===plan.givens.emitter_current?.unit&&plan.givens.collector_current){
  const c=plan.givens.collector_current,e=plan.givens.emitter_current;
  if(e.value>c.value&&c.value>0&&['mA','µA','A'].includes(c.unit)){
   const unit=c.unit==='µA'?'\\mu\\mathrm{A}':'\\mathrm{'+c.unit+'}';
   const eq='\\(I_{B}=I_{E}-I_{C}\\), \\(\\beta=\\dfrac{I_{C}}{I_{B}}\\)';
   return {formula:eq,steps:eq+'\n\\(I_{B}=('+e.value+'-'+c.value+')\\,'+unit+'='+Number((e.value-c.value).toPrecision(10))+'\\,'+unit+'\\)\n\\(\\beta=\\dfrac{'+c.value+'}{'+e.value+'-'+c.value+'}\\approx '+Number(computed.value.toPrecision(10))+'\\)',keypoints:'DC gain is dimensionless. Check current magnitudes, decimal points and units.',calculator:'N/A',shortcut:'N/A',distractors:[]};
  }
 }
 let substitution='';
 if(ids.length===1&&ids[0]==='inductor_energy')substitution=target==='magnetic_energy'?'W = ½ × ('+sourceValue('inductance')+') × ('+sourceValue('current')+')²':target==='inductance'?'L = 2 × ('+sourceValue('magnetic_energy')+') / ('+sourceValue('current')+')²':'';
 if(ids.length===1&&ids[0]==='per_unit_base_conversion')substitution='Znew = ('+sourceValue('old_impedance_pu')+') × (('+sourceValue('old_base_voltage')+') / ('+sourceValue('new_base_voltage')+'))² × (('+sourceValue('new_base_va')+') / ('+sourceValue('old_base_va')+'))';
 if(ids.length===1&&ids[0]==='hyperbola_focal_distance')substitution='c = √(('+sourceValue('transverse_semiaxis')+')² + ('+sourceValue('conjugate_semiaxis')+')²)';
 if(ids.length===1&&ids[0]==='conditional_probability')substitution='P(A|B) = ('+sourceValue('joint_probability')+') / ('+sourceValue('conditioning_probability')+')';
 if(ids.length===1&&ids[0]==='carnot_efficiency')substitution='η = 1 − ('+sourceValue('cold_temperature')+') / ('+sourceValue('hot_temperature')+')';
 if(ids.length===1&&ids[0]==='shaft_power')substitution='P = 2π × ('+sourceValue('shaft_speed')+') × ('+sourceValue('shaft_torque')+') / 60';
 if(ids.length===1&&ids[0]==='series_lc_resonance')substitution=target==='resonant_frequency'?'fr = 1 / (2π√(('+sourceValue('inductance')+') × ('+sourceValue('capacitance')+')))':target==='inductance'?'L = 1 / (4π² × ('+sourceValue('resonant_frequency')+')² × ('+sourceValue('capacitance')+'))':'';
 if(ids.length===1&&ids[0]==='ellipse_focal_distance')substitution=target==='focal_distance'?'c = √(('+sourceValue('semimajor_axis')+')² − ('+sourceValue('semiminor_axis')+')²)':target==='semiminor_axis'?'b = √(('+sourceValue('semimajor_axis')+')² − ('+sourceValue('focal_distance')+')²)':'';
 if(ids.length===1&&ids[0]==='hydrostatic_gauge_pressure')substitution=target==='gauge_pressure'?'Pg = ('+sourceValue('density')+') × ('+sourceValue('gravity')+') × ('+sourceValue('depth')+')':target==='depth'?'h = ('+sourceValue('gauge_pressure')+') / (('+sourceValue('density')+') × ('+sourceValue('gravity')+'))':'';

 const note='Python evaluated the registered equation(s) from source-matched inputs. Confirm the original text, physical assumptions and units; this is not independent proof of interpretation.';
 return {formula,steps:'Given: '+givens+'\nRequired: '+plan.target.replaceAll('_',' ')+'\nCalculation: '+formula+(substitution?'\nSubstitution (convert units consistently): '+substitution:'')+'\nPython result: '+result+'\nVerification: '+note,keypoints:note,calculator:'N/A',shortcut:'N/A',distractors:[]};
}
