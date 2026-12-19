import {engineeringEvidence} from './v3-engineering-source.mjs';
import {mathEvidence} from './v3-math-source.mjs';
import {expansionPlan,isExpansionPlan,matchesExpansionPlan,REQUEST_WORDS} from './v3-expansion.mjs';
// Checks explicit source evidence, not OCR correctness or semantic proof.
const norm=s=>String(s??'').normalize('NFC').replace(/μ/g,'µ').replace(/[−–]/g,'-').replace(/([+-])[ \t]+(?=\d|\.\d)/g,'$1').replace(/\bX(?:_?[lLcC]|ₗ)(?=\s*=)/g,m=>'X_'+(/c/i.test(m)?'C':'L'));
const alias={microfarad:'µF',microfarads:'µF',microampere:'µA',microamperes:'µA',nanofarad:'nF',nanofarads:'nF',picofarad:'pF',picofarads:'pF',millijoule:'mJ',millijoules:'mJ',kiloohm:'kΩ',kiloohms:'kΩ',milliampere:'mA',milliamperes:'mA',uf:'µF','ohm·m':'Ω·m','kg/m^3':'kg/m³','m/s^2':'m/s²',ohm:'Ω',ohms:'Ω',volts:'V',volt:'V',vrms:'V','v rms':'V',amperes:'A',ampere:'A',amps:'A','cm/sec':'cm/s','m/sec':'m/s',percent:'%',hours:'h',hour:'h',seconds:'s',second:'s',turn:'turns',pole:'poles','cm^2':'cm²','m^2':'m²','m^3/s':'m³/s',ua:'µA'};
const canon=u=>{u=norm(u).trim().replace(/\s+/g,' ');return Object.hasOwn(alias,u.toLowerCase())?alias[u.toLowerCase()]:u;};
const units='microamperes|milliamperes|microfarads|microampere|millijoules|milliampere|microfarad|nanofarads|picofarads|millijoule|nanofarad|picofarad|kiloohms|kiloohm|uF|mJ|/°C|°C|Ω·m|kg/m³|m/s²|mH/km|H/km|µH/m|H/m|nF/km|F/km|pF/m|F/m|mm²|µF|nF|pF|F|MPa|GPa|kPa|Pa|kN|N|kg|g|phases|terms|mm|cm/sec|m/sec|V rms|Vrms|ohms|ohm|volts|volt|amperes|ampere|amps|percent|hours|hour|seconds|second|turns|turn|poles|pole|m\\^3/s|m³/s|cm\\^2|cm²|m\\^2|m²|km/h|cm/s|m/s|L/s|Mvar|kvar|var|MVA|kVA|VA|kWh|Wh|MW|kW|W|kHz|Hz|mV|kV|V|mA|µA|uA|A|MΩ|kΩ|Ω|eV|J|rpm|ms|min|s|h|cm|m|pu|%';
const num='[+-]?(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)(?:(?:[eE][+-]?\\d+)|(?:\\s*[×xX*]\\s*10\\s*(?:\\^\\s*[+-]?\\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+)))?';
const sup={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','⁺':'+'};
const number=s=>{
 const raw=String(s).replace(/,/g,'').replace(/[×xX*]\s*10\s*\^?\s*/,'e').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g,c=>sup[c]).replace(/\s/g,'');
 const m=raw.match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:[eE]([+-]?\d+))?$/);
 if(!m)return NaN;
 const v=Number(raw);
 return Number.isFinite(v)&&!(v===0&&Number(m[1])!==0)?v:NaN;
};
// Guard against binding the exponent alone when an OCR literal is malformed.
const partialLiteral=(stem,start)=>/(?:[×*^]\s*[+-]?|\d\s+[xX]\s*)\s*$/.test(stem.slice(0,start));
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-10*Math.max(Math.abs(a),Math.abs(b));
function tokens(stem){
 const re=new RegExp('(?<![\\w.,])('+num+')\\s*[- ]?\\s*('+units+')(?![\\p{L}\\d²³/])','gu');
 return [...stem.matchAll(re)].filter(m=>!partialLiteral(stem,m.index)).map(m=>({value:number(m[1]),unit:canon(m[2]),start:m.index,end:m.index+m[0].length})).filter(t=>Number.isFinite(t.value));
}
const fixed={halfwave_nonideal_avg:'dc_voltage',rotary_adjacent_voltage_ratio:'rotary_voltage_ratio',rotary_line_current_ratio:'rotary_current_ratio',electron_escape_speed:'speed',center_tap_rectifier_dc_current:'dc_current',center_tap_rectifier_piv:'piv',bridge_rectifier_piv:'piv',ohm_voltage:'voltage',ohm_current:'current',resistor_power_voltage:'power',resistor_power_current:'power'};
const targets={speed:/\b(?:speed|velocity)\b/i,dc_current:/\b(?:dc|direct|average|mean)\s+(?:(?:load|output)\s+)?current\b/i,piv:/\b(?:peak inverse voltage|piv)\b/i,voltage:/\bvoltage\b/i,current:/\bcurrent\b/i,resistance:/\bresistance\b/i,power:/\b(?:power|wattage)\b/i,energy:/\benergy\b/i,time:/\b(?:time|duration)\b/i,primary_voltage:/\bprimary\s+(?:rms\s+)?voltage\b/i,secondary_voltage:/\bsecondary\s+(?:rms\s+)?voltage\b/i,primary_current:/\bprimary\s+current\b/i,secondary_current:/\bsecondary\s+current\b/i,primary_turns:/\bprimary\s+(?:winding\s+)?turns\b/i,secondary_turns:/\bsecondary\s+(?:winding\s+)?turns\b/i,secondary_va:/\bsecondary\s+(?:apparent power|va|kva)\b/i,synchronous_rpm:/\bsynchronous\s+speed\b/i,rotor_rpm:/\b(?:rotor|running|mechanical)\s+speed\b/i,frequency:/\bfrequency\b/i,poles:/\bpoles\b/i,slip:/\bslip\b/i,rotor_frequency:/\brotor\s+(?:electrical\s+)?frequency\b/i,flow:/\b(?:flow rate|volumetric flow|discharge)\b/i,area:/\barea\b/i,length:/\blength\b/i,width:/\bwidth\b/i,apparent_power:/\b(?:apparent power|kva|mva)\b/i,real_power:/\b(?:real|active|true)\s+power\b/i,reactive_magnitude:/\b(?:reactive power|kvar|var)\b/i,line_voltage:/\bline(?:[- ]to[- ]line)?\s+voltage\b/i,line_current:/\bline\s+current\b/i,power_factor:/\bpower\s+factor\b/i,output_power:/\boutput\s+power\b/i,rated_va:/\b(?:rated\s+(?:apparent power|va|kva)|kva rating)\b/i,load_fraction:/\b(?:load fraction|fraction of (?:full|rated) load|percentage of (?:full|rated) load)\b/i,copper_loss:/\bcopper\s+loss(?:es)?\b/i,full_load_copper_loss:/\bfull[- ]load\s+copper\s+loss(?:es)?\b/i,efficiency:/\befficiency\b/i,core_loss:/\b(?:core|iron)\s+loss(?:es)?\b/i,airgap_power:/\bair[- ]gap\s+power\b/i,rotor_copper_loss:/\brotor\s+copper\s+loss(?:es)?\b/i,developed_power:/\b(?:developed\s+(?:mechanical\s+)?power|power\s+developed)\b/i};
Object.assign(targets,Object.fromEntries(Object.entries({"collector_current":"collector\\s+current","base_current":"base\\s+current","emitter_current":"emitter\\s+current","beta_gain":"beta|current gain|hfe","output_voltage":"output\\s+voltage","input_voltage":"input\\s+voltage","duty_cycle":"duty\\s+(?:cycle|ratio)","voltage_gain":"voltage gain|closed[- ]loop gain|gain","feedback_resistance":"feedback\\s+resist(?:ance|or)","ground_resistance":"(?:ground|grounded)\\s+resist(?:ance|or)","capacitance":"capacitance","time_constant":"time\\s+constant","dc_voltage":"(?:dc|direct|average|mean)\\s+(?:(?:load|output)\\s+)?voltage","secondary_rms":"secondary\\s+(?:rms\\s+)?voltage","stress":"stress","strain":"strain","force":"force","extension":"extension|elongation","original_length":"original\\s+length","young_modulus":"young.s\\s+modulus|modulus of elasticity","mass":"mass","hypotenuse":"hypotenuse","leg_a":"leg a|first leg","leg_b":"leg b|second leg|other leg","base":"base","height":"height","nth_term":"(?:nth|\\d+(?:st|nd|rd|th)|last)\\s+term","first_term":"first\\s+term","term_count":"(?:number of|how many)\\s+terms","common_difference":"common\\s+difference","series_sum":"sum|total","rotary_voltage_ratio":"(?:ratio|times)\\b.*\\b(?:ac|alternating)\\b.*\\bvoltage\\b.*\\b(?:dc|direct)\\b.*\\bvoltage","rotary_current_ratio":"(?:ratio|times)\\b.*\\b(?:ac|alternating)\\b.*\\b(?:line\\s+)?current\\b.*\\b(?:dc|direct)\\b.*\\bcurrent"}).map(([k,p])=>[k,new RegExp('\\b(?:'+p+')\\b','i')])));
Object.assign(targets,{characteristic_impedance:/\bcharacteristic\s+impedance\b/i,inductance_per_length:/\binductance\b/i,capacitance_per_length:/\bcapacitance\b/i});
Object.assign(targets,{impedance_magnitude:/\b(?:magnitude of (?:its |the )?impedance|impedance magnitude)\b/i,back_emf:/\bback[- ]?emf\b/i,armature_current:/\barmature current\b/i,load_voltage:/\b(?:voltage across (?:the )?load|load voltage)\b/i,loop_resistance:/\b(?:total )?loop resistance\b/i,shaft_input_power:/\b(?:shaft input power|input shaft power)\b/i,common_ratio:/\bcommon ratio\b/i});
Object.assign(targets,{turbine_output_power:/\b(?:mechanical|shaft)\s+output power\b/i,thermal_extension:/\b(?:free expansion|thermal expansion|increase in length|extension)\b/i});
const incompatible={voltage:/\b(?:peak inverse|primary|secondary|line|phase|induced)\s+voltage\b/i,current:/\b(?:primary|secondary|line|phase|rotor|dc|direct|average|mean)\s+current\b/i,power:/\b(?:apparent|reactive|input|output|developed|air[- ]gap|shaft|rated)\s+power\b/i,speed:/\b(?:synchronous|rotor|motor)\s+speed\b/i,frequency:/\brotor\s+(?:electrical\s+)?frequency\b/i,copper_loss:/\b(?:full[- ]load|rotor)\s+copper\s+loss/i,reactive_magnitude:/\b(?:signed|leading|capacitive)\b/i};
const roles={primary_voltage:/\bprimary\b/i,secondary_voltage:/\bsecondary\b/i,primary_current:/\bprimary\b/i,secondary_current:/\bsecondary\b/i,primary_turns:/\bprimary\b/i,secondary_turns:/\bsecondary\b/i,core_loss:/\b(?:core|iron)\s+loss/i,copper_loss:/\bcopper\s+loss/i,full_load_copper_loss:/\bfull[- ]load\s+copper\s+loss/i,airgap_power:/\bair[- ]gap\s+power/i,developed_power:/\b(?:developed\s+(?:mechanical\s+)?power|power\s+developed)\b/i,rotor_copper_loss:/\brotor\s+copper\s+loss/i,half_secondary_rms:/\b(?:each|per)\s+(?:side|half)|\bhalf[- ]secondary\b/i,line_voltage:/\bline(?:[- ]to[- ]line)?\s+voltage\b/i,line_current:/\bline\s+current\b/i,real_power:/\b(?:real|active|true)\s+power\b/i,rated_va:/\b(?:rated|rating)\b/i,rotor_rpm:/\b(?:rotor|runs?|running)\b/i,synchronous_rpm:/\bsynchronous\b/i,rotor_frequency:/\brotor\s+(?:electrical\s+)?frequency\b/i,output_power:/\boutput\s+power\b/i,work_function:/\bwork function\b/i,power_factor:/\b(?:power factor|pf)\b/i,slip:/\bslip\b/i,efficiency:/\befficiency\b/i,load_fraction:/\b(?:load fraction|(?:full|rated) load)\b/i};
Object.assign(roles,Object.fromEntries(Object.entries({"collector_current":"collector","base_current":"base","emitter_current":"emitter","beta_gain":"beta|current gain|hfe","output_voltage":"output","input_voltage":"input","duty_cycle":"duty\\s+(?:cycle|ratio)","voltage_gain":"voltage gain|closed[- ]loop gain|gain","feedback_resistance":"feedback","ground_resistance":"ground(?:ed)?","time_constant":"time\\s+constant","dc_voltage":"dc|direct|average|mean","secondary_rms":"secondary|rms","forward_voltage":"forward|threshold|barrier","series_resistance":"(?:series|transformer)\\s+resist(?:ance|or)","diode_resistance":"diode\\s+resist(?:ance|or)","load_resistance":"load|resistor","young_modulus":"young.s\\s+modulus|modulus of elasticity","stress":"stress","original_length":"original\\s+length","extension":"extension|elongation","strain":"strain","hypotenuse":"hypotenuse","leg_a":"leg a|first leg","leg_b":"leg b|second leg|other leg","base":"base","height":"height","first_term":"first\\s+term","nth_term":"(?:nth|\\d+(?:st|nd|rd|th)|last)\\s+term","common_difference":"common\\s+difference","series_sum":"sum|total"}).map(([k,p])=>[k,new RegExp('\\b(?:'+p+')\\b','i')])));
Object.assign(roles,{inductance_per_length:/\binductance\b/i,capacitance_per_length:/\bcapacitance\b/i});
Object.assign(roles,{inductive_reactance:/\binductive reactance\b/i,capacitive_reactance:/\bcapacitive reactance\b/i,field_current:/\bfield current\b/i,armature_resistance:/\barmature resistance\b/i,terminal_voltage:/\b(?:terminal voltage|DC shunt motor)\b/i,source_voltage:/\b(?:DC source|supply voltage|source voltage)\b/i,upper_resistance:/\b(?:upper|series with)\b/i,lower_resistance:/\b(?:lower|in series with)\b/i,phase_resistance:/\b(?:resistors?|phase resistance)\b/i,resistivity:/\bresistivity\b/i,one_way_length:/\b(?:located|from the source|one.way)\b/i,conductor_area:/\bcross.sectional area\b/i,density:/\bdensity\b/i,gravity:/\bgravitational acceleration\b/i,flow:/\b(?:delivers|flow|discharge)\b/i,head:/\bhead\b/i,common_ratio:/\bcommon ratio\b/i});
Object.assign(roles,{temperature_change:/\btemperature increase\b/i,thermal_coefficient:/\bcoefficient of linear thermal expansion\b/i});
const opposite={core_loss:/\bcopper\s+loss/i,copper_loss:/\b(?:core|iron)\s+loss|full[- ]load\s+copper\s+loss/i,full_load_copper_loss:/\b(?:core|iron)\s+loss/i,primary_voltage:/\bsecondary\b/i,secondary_voltage:/\bprimary\b/i,primary_current:/\bsecondary\b/i,secondary_current:/\bprimary\b/i,primary_turns:/\bsecondary\b/i,secondary_turns:/\bprimary\b/i,airgap_power:/\b(?:shaft|input|developed)\s+power\b/i};
Object.assign(opposite,Object.fromEntries(Object.entries({"collector_current":"base|emitter","base_current":"collector|emitter","emitter_current":"base|collector","output_voltage":"input","input_voltage":"output","feedback_resistance":"ground(?:ed)?","ground_resistance":"feedback","series_resistance":"(?:diode|load)\\s+resist","diode_resistance":"(?:series|load)\\s+resist","load_resistance":"(?:series|diode|transformer)\\s+resist","stress":"young.s\\s+modulus|modulus of elasticity","young_modulus":"stress","original_length":"extension|elongation","extension":"original\\s+length"}).map(([k,p])=>[k,new RegExp('\\b(?:'+p+')\\b','i')])));
function roleMatch(stem,t,key){
 const leftText=stem.slice(Math.max(0,t.start-65),t.start),rightText=stem.slice(t.end,t.end+70);
 if(key==='original_length'&&/\bsteel rod\b/i.test(stem)&&/\b(?:with a |with )?length of\s*$/i.test(leftText))return true;
 if(key==='gravity'&&/\bgravity of\s*$/i.test(leftText))return true;
 if(/\bseries RLC\b/i.test(stem)){
  if(key==='resistance')return /(?:\bresistance of|\bR\s*=)\s*$/i.test(leftText)&&!/reactance of\s*$/i.test(leftText);
  if(key==='inductive_reactance'&&/\bX_L\s*=\s*$/i.test(leftText))return true;
  if(key==='capacitive_reactance'&&/\bX_C\s*=\s*$/i.test(leftText))return true;
 }
 if(key==='line_voltage'&&/\bbalanced delta[- ]connected\b/i.test(stem)&&/^\s*three[- ]phase supply\b/i.test(rightText))return true;
 if(key==='synchronous_rpm'&&/\bsynchronous generator\b/i.test(stem)&&/\b(?:operates|runs) at\s*$/i.test(leftText))return true;
 if(key==='upper_resistance'&&/\b(?:supplies|feeds) (?:an? )?\s*$/i.test(leftText)&&/^\s*resistor in series with\b/i.test(rightText))return true;
 if(key==='lower_resistance'&&/\bin series with (?:an? )?\s*$/i.test(leftText)&&/^\s*resistor\b/i.test(rightText))return true;
 if(key==='load_resistance'&&/\b(?:another|a|an) \s*$/i.test(leftText)&&/^\s*load resistor\b/i.test(rightText))return true;

 const role=roles[key];if(!role)return true;
 const before=stem.slice(Math.max(0,t.start-55),t.start).split(/[;,\n]|\.(?=\s|$)|\band\b|\b(?:find|calculate|determine|compute|what is)\b/i).at(-1);
 const after=stem.slice(t.end,t.end+45).split(/[;,\n]|\.(?=\s|$)|\band\b|\b(?:find|calculate|determine|compute|what is)\b/i)[0];
 const local=before+' '+after;
 // Strict directional context for common textbook descriptions; never infer from options.
 const left=stem.slice(Math.max(0,t.start-55),t.start),right=stem.slice(t.end,t.end+45);
 if(!/\b(?:not|instead|rather than|unbalanced)\b/i.test(stem)){
  if(key==='line_voltage'&&/\bbalanced\b/i.test(stem)&&/^\s*line[- ]to[- ]line\s+(?:supply|source|voltage)\b/i.test(right))return true;
  if(key==='line_current'&&/\bbalanced\b/i.test(stem)&&/\b(?:three|3)[ -]?phase\b/i.test(stem)&&/\b(?:line[- ]to[- ]line|line voltage)\b/i.test(stem)&&/\b(?:load\s+)?draws\s*$/i.test(left)&&!/^\s*(?:per\s+phase|phase\s+current)/i.test(right)&&!/\b(?:phase current|winding current|per phase)\b/i.test(stem))return true;
  if(key==='output_voltage'&&/\b(?:ideal\s+)?(?:buck|boost)\s+converter\b/i.test(stem)&&/\bsupplies\s*$/i.test(left)&&/^\s+from\s+(?:an?\s+)?\d/i.test(right))return true;
  if(key==='input_voltage'&&/\b(?:buck|boost)\s+converter\b/i.test(stem)&&/\bfrom\s+(?:an?\s+)?$/i.test(left)&&/^\s*(?:dc\s+)?input\b/i.test(right))return true;
  if(key==='rated_va'&&/^\s*transformer\b/i.test(right)&&/\b(?:kVA|MVA|VA)\b/.test(t.unit))return true;
 }
 return role.test(local)&&!opposite[key]?.test(local);
}
// Bind a written turn count to its winding before comparing the proposed inputs.
function namedTurns(stem,side){
 const patterns=[
  '(^|[^\\p{L}\\d.,])('+num+')\\s+'+side+'\\s+(?:winding\\s+)?turns?\\b',
  '\\b'+side+'(?:\\s+winding)?\\s+(?:has|contains|of)\\s+('+num+')\\s+turns?\\b',
  '\\b'+side+'\\s+(?:winding\\s+)?turns?\\s*(?::|=|\\bare\\b|\\bis\\b)\\s*('+num+')(?![\\p{L}\\d]|[.,]\\d)'
 ];
 const values=[], invalid=[];
 for(const [i,pattern] of patterns.entries())for(const match of stem.matchAll(new RegExp(pattern,'giu'))){
  const value=number(match[i===0?2:1]);
  const start=match.index+(i===0?match[1].length:0);
  const lead=stem.slice(Math.max(0,start-24),start);
  if(partialLiteral(stem,start)||!Number.isSafeInteger(value)||value<=0||/\b(?:not|rather than|instead of)\s*$/i.test(lead))invalid.push(value);
  else values.push(value);
 }
 return {values:[...new Set(values)],invalid:invalid.length>0};
}
function scalar(stem,key,value){
 if(key==='beta_gain'){
  const re=new RegExp('(?:\\b(?:current gain(?:\\s+β)?|beta|hfe)\\b|β)\\s*(?:of\\s+|=\\s*)?('+num+')(?![\\w]|[.,]\\d)','giu');
  const found=[...stem.matchAll(re)].map(m=>number(m[1]));
  if(found.length)return found.every(Number.isFinite)&&new Set(found).size===1&&near(found[0],value)&&!/\b(?:not|rather than|instead of)\b/i.test(stem);
 }
 if(!['power_factor','slip','efficiency','load_fraction','beta_gain','duty_cycle','voltage_gain','strain','first_term','nth_term','common_difference','series_sum','common_ratio'].includes(key))return false;
 const re=new RegExp('(?<![\\w.,])('+num+')(?![\\w]|[.,]\\d)','gu');
 for(const m of stem.matchAll(re)){
  if(partialLiteral(stem,m.index)||!near(number(m[1]),value))continue;
  const end=m.index+m[0].length,after=stem.slice(end);
  if(/^\s*%/.test(after)||/^\s*(?:V|A|W|kW|kVA|Ω|Hz|rpm)\b/.test(after))continue;
  if(roleMatch(stem,{start:m.index,end},key))return true;
 }
 return false;
}
// Do not mistake an ampere followed by a period for option A.
function questionStem(question){
 const raw=norm(question);
 const line=raw.match(/(?:^|\n)\s*A[.)]\s+/);
 if(line)return raw.slice(0,line.index).replace(/^\s*\d+[.)]\s*/,'');
 const marks=[...raw.matchAll(/(?:^|\s)([A-D])[.)]\s+/g)];
 for(let i=marks.length-4;i>=0;i--){
  if(marks.slice(i,i+4).map(m=>m[1]).join('')==='ABCD')return raw.slice(0,marks[i].index).replace(/^\s*\d+[.)]\s*/,'');
 }
 return raw.replace(/^\s*\d+[.)]\s*/,'');
}
export function checkPlanEvidence(plan,question){
 if(plan?.model==='engineering_registered')return engineeringEvidence(plan,question)?{status:'source-matched',matched:Object.keys(plan.givens),issues:[]}:{status:'source-unconfirmed',matched:[],issues:['engineering-source-or-assumption-unconfirmed']};
 if(plan?.model==='math_registered')return mathEvidence(plan,question)?{status:'source-matched',matched:Object.keys(plan.givens),issues:[]}:{status:'source-unconfirmed',matched:[],issues:['math-source-or-assumption-unconfirmed']};
 if(isExpansionPlan(plan)||expansionPlan(question))return matchesExpansionPlan(plan,question)?{status:'source-matched',matched:Object.keys(plan.givens),issues:[]}:{status:'source-unconfirmed',matched:[],issues:['expanded-source-or-assumption-unconfirmed']};
 const stem=questionStem(question);
 const target=plan.model==='symbolic'?plan.target:fixed[plan.model];
 if(target==='beta_gain'&&plan.model==='symbolic'&&plan.relations?.length===2&&plan.relations.includes('bjt_gain')&&plan.relations.includes('bjt_kcl')){
  const labels=[...stem.matchAll(/(?:\bI_?([CcEe])\b|\b(collector|emitter) current) *(?:=|of|is) *(\d+(?:\.\d+)?) *(µA|mA|A)\b/g)];
  const c=plan.givens?.collector_current,e=plan.givens?.emitter_current;
  const matches=(m,k,g)=>m&&(m[1]||m[2])[0].toLowerCase()===k&&Number(m[3])===g?.value&&g?.unit===m[4];
  if(labels.length===2&&matches(labels[0],'c',c)&&matches(labels[1],'e',e)&&c.unit===e.unit&&e.value>c.value&&c.value>0&&
    Object.keys(plan.givens).length===2&&plan.output_unit==='1'&&/\b(?:transistor|BJT)\b/.test(stem)&&
    !/\b(?:not|except|saturation|cutoff|saturated|instead|rather)\b/i.test(stem)&&
    /(?:then the value of|Find|Determine|Calculate) (?:the )?(?:(?:DC )?current (?:amplification factor|gain)(?:,? β)?|β)(?: is)?[ ._?]*$/.test(stem)){
    return {status:'source-matched',matched:['collector_current','emitter_current'],issues:[]};
  }
 }
 const cues=[...stem.matchAll(new RegExp('\\b(?:'+REQUEST_WORDS+'|estimate|what\\s+(?:are|must be|will be)|how much|how many)\\b','gi'))];
 const last=cues.at(-1),clause=last?stem.slice(last.index+last[0].length).trim():'';
 const issues=[],matched=[];
 const ratioTarget=target==='rotary_voltage_ratio'||target==='rotary_current_ratio';
 if(!clause||!targets[target]?.test(clause))issues.push('target-unconfirmed');
 else if(incompatible[target]?.test(clause)||/\b(?:not|except|difference between|compared with)\b/i.test(clause)||(!ratioTarget&&/\bratio of\b/i.test(clause)))issues.push('target-ambiguous');
 const explicit=clause.match(new RegExp('\\bin\\s+('+units+')(?![\\p{L}\\d²³/])','u'));
 if(explicit&&canon(explicit[1])!==canon(plan.output_unit))issues.push('output-unit-conflict');
 const givenText=stem;
 const ts=tokens(givenText);
 // Verify both ordered leg values independently, including unit and target.
 const legs=target==='hypotenuse'&&plan.relations?.length===1&&plan.relations[0]==='right_triangle'
   ? stem.match(new RegExp('^The (?:perpendicular )?legs of a right triangle measure ('+num+') *(mm|cm|m) and ('+num+') *\\2\\. '+REQUEST_WORDS+' (?:the |its )?hypotenuse[.?!]?$')) : null;
 for(const [key,g] of Object.entries(plan.givens||{})){
  const u=canon(g.unit);
  if(legs&&(key==='leg_a'||key==='leg_b')){
   const pos=key==='leg_a'?1:3;
   if(u===legs[2]&&g.value>0&&near(g.value,number(legs[pos])))matched.push(key);
   else issues.push('given-unconfirmed:'+key);
   continue;
  }
  if((key==='primary_turns'||key==='secondary_turns')&&(u==='turns'||u==='1')){
   const datum=namedTurns(givenText,key.split('_')[0]);
   if(datum.invalid||datum.values.length>1){issues.push('role-unconfirmed:'+key);continue;}
   if(datum.values.length===1){
    if(near(datum.values[0],g.value)){matched.push(key);continue;}
    issues.push('given-unconfirmed:'+key);continue;
   }
  }
  if(key==='poles'&&u==='poles'&&Number.isSafeInteger(g.value)&&g.value>0){
   const words={two:2,four:4,six:6,eight:8,ten:10,twelve:12,fourteen:14,sixteen:16};
   const written=[...stem.matchAll(/\b(\d+|two|four|six|eight|ten|twelve|fourteen|sixteen)[ -]+poles?\b/gi)].map(m=>words[m[1].toLowerCase()]??Number(m[1]));
   if(written.length&&new Set(written).size===1&&written[0]===g.value&&!/\b(?:not|instead of|rather than)\b/i.test(stem)){matched.push(key);continue;}
  }
  if(key==='phase_count'&&u==='phases'&&[3,6,12].includes(g.value)){
   const label={3:'three',6:'six',12:'twelve'}[g.value];
   const phases=new RegExp('\\b(?:'+g.value+'|'+label+')[ -]?phase\\b','i');
   const rings=new RegExp('\\b(?:'+g.value+'|'+label+')[ -]?(?:slip[ -]?)?rings?\\b','i');
   if(phases.test(stem)&&rings.test(stem)){matched.push(key);continue;}
  }
  if((key==='efficiency'||key==='power_factor')&&(u==='1'||u==='pu')&&near(g.value,1)){
   const unity=key==='efficiency'?/\bunity\s+efficiency\b|\befficiency\s+(?:is\s+)?unity\b/i:/\bunity\s+(?:power factor|pf)\b|\b(?:power factor|pf)\s+(?:is\s+)?unity\b/i;
   if(unity.test(stem)){matched.push(key);continue;}
  }
  if(key==='rotor_rpm'&&u==='rpm'&&/\binduction\s+motor\b/i.test(stem)&&! /\b(?:synchronous speed|not|rather than|instead of)\b/i.test(stem)&&ts.filter(t=>t.unit==='rpm').length===1){const t=ts.find(t=>t.unit==='rpm');if(near(t.value,g.value)&&/\b(?:operates|runs|running)\s+at\s*$/i.test(stem.slice(Math.max(0,t.start-35),t.start))){matched.push(key);continue;}}
  if(key==='term_count'&&u==='terms'&&Number.isSafeInteger(g.value)&&g.value>0&&!/\b(?:not|instead of|rather than)\b/i.test(stem)){
   const written={two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
   const counts=[...stem.matchAll(/\b(?:first\s+(\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+terms|(\d+)(?:st|nd|rd|th)\s+term)\b/gi)].map(m=>written[(m[1]||m[2]).toLowerCase()]??Number(m[1]||m[2]));
   if(counts.length&&new Set(counts).size===1&&counts[0]===g.value){matched.push(key);continue;}
   if(counts.length){issues.push('given-unconfirmed:'+key);continue;}
  }
  if(key==='power_factor'&&['%','1','pu'].includes(u)){
   // Accept exactly one named PF across label-first/label-last forms. Do not
   // silently bind a correction target, a different dimensionless value or a choice.
   const unsafe=/\b(?:not|instead of|rather than|corrected|correction|improve|improved|raise|raised)\b/i.test(stem);
   const label='(?:power\\s+factor|pf)\\b';
   const patterns=[
    new RegExp('(?<![\\w.,])('+num+')\\s*(%)?\\s*(?:(?:lagging|leading)\\s+)?'+label,'gi'),
    new RegExp('\\b'+label+'\\s*(?:is\\s+|of\\s+|=\\s*|:\\s*)?('+num+')\\s*(%)?(?![\\p{L}\\d.,])','giu')
   ];
   const values=patterns.flatMap(p=>[...stem.matchAll(p)].filter(m=>!partialLiteral(stem,m.index)).map(m=>number(m[1])/(m[2]?100:1)));
   if(!unsafe&&values.length&&values.every(x=>Number.isFinite(x)&&x>0&&x<=1)&&values.every(x=>near(x,values[0]))&&near(values[0],u==='%'?g.value/100:g.value)){matched.push(key);continue;}
   if(unsafe||values.length){issues.push('given-unconfirmed:'+key);continue;}
  }
  if(key==='load_fraction'&&['%','1','pu'].includes(u)&&/\b(?:of (?:its |the )?rated current|of (?:its |the )?full[- ]load current)\b/i.test(stem)&&!/\b(?:not|instead of|rather than|overload)\b/i.test(stem)){
   const percentCurrent=[...stem.matchAll(/\b(\d+(?:\.\d+)?)\s*%\s+of (?:its |the )?(?:rated|full[- ]load) current\b/gi)].map(m=>Number(m[1])/100);
   if(percentCurrent.length&&new Set(percentCurrent).size===1&&near(percentCurrent[0],u==='%'?g.value/100:g.value)){matched.push(key);continue;}
   if(percentCurrent.length){issues.push('given-unconfirmed:'+key);continue;}
   const wordFractions={'one-third':1/3,'two-thirds':2/3,'one-quarter':1/4,'three-quarters':3/4,'one-half':1/2};
   const m=stem.match(/\b(one-third|two-thirds|one-quarter|three-quarters|one-half)\s+of (?:its |the )?(?:rated|full[- ]load) current\b/i);
   if(m&&near(wordFractions[m[1].toLowerCase()],u==='%'?g.value/100:g.value)){matched.push(key);continue;}
  }
  if(key==='load_fraction'&&['%','1','pu'].includes(u)&&!/\b(?:not|instead of|rather than|overload)\b/i.test(stem)){
   const values=[...stem.matchAll(/\b(?:at|operates at|operating at)\s+(\d+(?:\.\d+)?)\s*%\s+(?:(?:of\s+)?(?:full|rated)\s+)?load\b/gi)].map(m=>Number(m[1]));
   if(values.length&&new Set(values).size===1&&near(values[0],u==='%'?g.value:g.value*100)){matched.push(key);continue;}
   if(values.length){issues.push('given-unconfirmed:'+key);continue;}
  }
  const c=ts.filter(t=>t.unit===u&&near(t.value,g.value));
  if(c.some(t=>roleMatch(givenText,t,key))){
   // Generic names cannot distinguish multiple unequal quantities of the same stated unit.
   const distinct=new Set(ts.filter(t=>t.unit===u).map(t=>t.value));
   if(!roles[key]&&distinct.size>1&&!(key==='resistance'&&plan.relations?.includes('series_rlc_magnitude'))){issues.push('role-unconfirmed:'+key);continue;}
   matched.push(key);continue;
  }
  if((u==='1'||u==='pu')&&scalar(givenText,key,g.value)){matched.push(key);continue;}
  if(key==='load_fraction'&&((u==='1'||u==='pu')&&near(g.value,.5)||u==='%'&&near(g.value,50))&&/\bhalf[- ]load\b/i.test(givenText)){matched.push(key);continue;}
  issues.push(c.length?'role-unconfirmed:'+key:'given-unconfirmed:'+key);
 }
 return {status:issues.length?'source-unconfirmed':'source-matched',matched,issues};
}

export function screenPythonPlans(records,batch){
 const accepted=[],evidence=new Map();
 for(const record of records){
  const original=batch.find(q=>q.id===record.id);
  if(!original||original.needsImage!==false)continue;
  const checked=checkPlanEvidence(record.plan,original.question);
  evidence.set(record.id,checked);
  if(checked.status==='source-matched')accepted.push(record);
 }
 return {accepted,evidence};
}
export function applyInputEvidence(candidate,evidence){
 if(!evidence)return candidate;
 const out={...candidate,pythonInputEvidence:evidence,reviewRequired:true,calculationChecked:false};
 if(evidence.status!=='source-matched')out.verificationStatus='python-input-unconfirmed';
 return out;
}
