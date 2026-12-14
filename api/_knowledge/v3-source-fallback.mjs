// Conservative source-only adapters for registered relations; never read choice values.
const q=(value,unit)=>({value,unit});
const n=s=>Number(s.replace(/,/g,''));
const p=(relations,target,givens,output_unit)=>({model:'symbolic',relations,target,givens,output_unit});
const N='((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)';
const ask='(?:find|calculate|determine|compute|what is)\\s+(?:the\\s+|its\\s+)?';
const pattern=s=>new RegExp('^'+s+'[?.!]?$', 'i');
const rules=[
 [pattern('(?:an?|the)\\s+ideal\\s+boost converter\\s+(?:operating\\s+)?in\\s+continuous conduction(?: mode)?\\s+has\\s+(?:an?\\s+)?input voltage of '+N+'\\s*(V)\\s+and\\s+(?:a\\s+)?duty cycle of '+N+'\\s*%\\.\\s*'+ask+'output voltage'),m=>p(['boost_ideal'],'output_voltage',{input_voltage:q(n(m[1]),'V'),duty_cycle:q(n(m[3]),'%')},'V')],
 [pattern('(?:a|the)\\s+lossless transmission line has\\s+(?:an?\\s+)?inductance(?: of)?\\s+'+N+'\\s*(mH/km|H/km|µH/m|H/m)\\s+and\\s+(?:a\\s+)?capacitance(?: of)?\\s+'+N+'\\s*(nF/km|F/km|pF/m|F/m)\\.\\s*'+ask+'characteristic impedance'),m=>p(['lossless_impedance'],'characteristic_impedance',{inductance_per_length:q(n(m[1]),m[2]),capacitance_per_length:q(n(m[3]),m[4])},'Ω')],
 [pattern('(?:a|the)\\s+'+N+'\\s*(kVA|VA|MVA)\\s+transformer has\\s+(?:a\\s+)?(?:core|iron) loss(?: of)?\\s+'+N+'\\s*(W|kW)\\s+and\\s+(?:a\\s+)?full[- ]load copper loss(?: of)?\\s+'+N+'\\s*(W|kW)\\.\\s*'+ask+'efficiency at '+N+'\\s*%\\s+load and '+N+'\\s*(?:(?:lagging|leading)\\s+)?power factor'),m=>p(['transformer_output','transformer_copper_loss','transformer_efficiency'],'efficiency',{rated_va:q(n(m[1]),m[2]),core_loss:q(n(m[3]),m[4]),full_load_copper_loss:q(n(m[5]),m[6]),load_fraction:q(n(m[7]),'%'),power_factor:q(n(m[8]),'1')},'%')],
 [pattern('(?:a|the)\\s+(two|four|six|eight|ten|twelve|\\d+)[- ]pole,?\\s+'+N+'\\s*Hz\\s+induction motor\\s+(?:operates|runs) at '+N+'\\s*rpm\\.\\s*'+ask+'rotor frequency'),m=>p(['synchronous_speed','motor_slip','rotor_frequency'],'rotor_frequency',{poles:q(({two:2,four:4,six:6,eight:8,ten:10,twelve:12})[m[1].toLowerCase()]??n(m[1]),'poles'),frequency:q(n(m[2]),'Hz'),rotor_rpm:q(n(m[3]),'rpm')},'Hz')],
 [pattern('(?:a|the)\\s+balanced three[- ]phase load draws '+N+'\\s*A\\s+from\\s+(?:an?\\s+)?'+N+'\\s*V\\s+line[- ]to[- ]line supply at '+N+'\\s*(?:(?:lagging|leading)\\s+)?power factor\\.\\s*'+ask+'real power'),m=>p(['three_phase_va','ac_real_power'],'real_power',{line_current:q(n(m[1]),'A'),line_voltage:q(n(m[2]),'V'),power_factor:q(n(m[3]),'1')},'kW')]
];
export function sourceFallbackPlan(original){
 if(original?.needsImage!==false||typeof original.question!=='string'||original.question.length>2200)return null;
 const raw=original.question,marker=raw.match(/(?:^|\n)\s*A[.)]\s+/);
 if(!marker)return null;
 const stem=raw.slice(0,marker.index).replace(/^\s*\d+[.)]\s*/,'').trim().replace(/\s+/g,' ').replace(/μ/g,'µ').replace(/[–−]/g,'-');
 for(const [re,build] of rules){const m=stem.match(re);if(!m)continue;const result=build(m);if(Object.values(result.givens).every(g=>Number.isFinite(g.value)&&g.value>0))return result;}
 return null;
}
