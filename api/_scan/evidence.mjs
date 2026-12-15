// Independent, deliberately narrow source parser for the first four methods.
// No answer-choice values, AI evidence spans, or AI role labels are used.
const n="([+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))";
const norm=t=>t.normalize("NFC").replace(/[μµ]/g,"u").replace(/Ω/g,"Ω").replace(/−/g,"-");
const read=(stem,pattern,unit)=>{
 const matches=[...stem.matchAll(new RegExp(pattern,"gi"))];
 if(matches.length!==1)return null;
 return {value:Number(matches[0][1]),unit};
};
export function independentEvidence(item,plan){
 const stem=norm(item.stem).split(/\n\s*[A-D][.)]/)[0];
 const r=(p,u)=>read(stem,p,u);
 let givens,target;
 switch(plan.method){
 case "ohms_law_current":
 // Narrow complete template: one DC source, one resistor, current requested.
 if(!new RegExp("^\\s*(?:\\d+\\.\\s*)?A\\s+"+n+"\\s*V DC source supplies a\\s+"+n+"\\s*Ω resistor\\.\\s*Find the current in amperes\\.\\s*$","i").test(stem))return false;
 target="current";givens={voltage:r(n+"\\s*V DC source","V"),resistance:r(n+"\\s*Ω resistor","Ω")};break;
 case "series_rlc":
 // Only certify the direct, unchanged series-RLC configuration. Compound
 // stems can modify the original reactances/resistance and need a separate plan.
 const directRlc="^\\s*(?:\\d+\\.\\s*)?A\\s+series\\s+RLC\\s+circuit\\s+has\\s+(?:a\\s+)?(?:R|resistance(?: of)?)\\s*=?\\s*"+n+"\\s*Ω,\\s*(?:XL|inductive reactance(?: of)?)\\s*=?\\s*"+n+"\\s*Ω(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+)(?:XC|capacitive reactance(?: of)?)\\s*=?\\s*"+n+"\\s*Ω\\.\\s*(?:Determine|Calculate|Find)\\s+(?:the\\s+)?(?:impedance magnitude|magnitude of (?:its |the )?impedance)\\.\\s*$";
 if(!new RegExp(directRlc,"i").test(stem))return false;
 if(!/\bseries\s+RLC\b/i.test(stem)||!/\b(?:impedance magnitude|magnitude of (?:its |the )?impedance)\b/i.test(stem))return false;
 target="impedance";
 givens={resistance:r("\\b(?:R|resistance(?: of)?)\\s*=?\\s*"+n+"\\s*Ω","Ω"),inductive_reactance:r("\\b(?:XL|inductive reactance(?: of)?)\\s*=?\\s*"+n+"\\s*Ω","Ω"),capacitive_reactance:r("\\b(?:XC|capacitive reactance(?: of)?)\\s*=?\\s*"+n+"\\s*Ω","Ω")};break;
 case "three_phase_line_power":
 if(!/\bbalanced three[- ]phase\b/i.test(stem)||!/\b(?:total )?real power\b/i.test(stem))return false;
 target="real_power";givens={line_voltage:r("\\bline voltage(?: of)?\\s*"+n+"\\s*V\\b","V"),line_current:r("\\bline current(?: of)?\\s*"+n+"\\s*A\\b","A"),power_factor:r(n+"\\s*power factor\\b","1")||r("\\bpower factor(?: of)?\\s*"+n,"1")};break;
 case "ideal_transformer_voltage":
 if(!/\bideal transformer\b/i.test(stem)||!/\b(?:determine|calculate|find) (?:the )?secondary voltage\b/i.test(stem))return false;
 target="secondary_voltage";givens={primary_voltage:r("\\bprimary voltage(?: is| of)?\\s*"+n+"\\s*V\\b","V"),primary_turns:r(n+"\\s*primary turns\\b","turns"),secondary_turns:r(n+"\\s*secondary turns\\b","turns")};break;
 case "bjt_emitter_current":
 if(!/\bforward[- ]active\b/i.test(stem)||!/\b(?:determine|calculate|find) (?:the )?emitter current\b/i.test(stem))return false;
 target="emitter_current";givens={base_current:r("\\bbase current(?: of)?\\s*"+n+"\\s*uA\\b","uA"),beta_gain:r("(?:β|current gain)\\s*=?\\s*"+n,"1")};break;
 default:return false;
 }
 if(target!==plan.target||Object.keys(givens).length!==Object.keys(plan.givens).length)return false;
 return Object.entries(givens).every(([name,g])=>g&&plan.givens[name]&&g.value===plan.givens[name].value&&norm(g.unit)===norm(plan.givens[name].unit));
}
