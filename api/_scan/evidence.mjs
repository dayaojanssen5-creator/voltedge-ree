// Independent, deliberately narrow source parser for the first four methods.
// No answer-choice values, AI evidence spans, or AI role labels are used.
const decimal=String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)`;
const exp=String.raw`(?:[eE][+-]?\d+|\s*[×xX*]\s*10\s*(?:\^\s*[+-]?\d+|[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))`;
// One capture for the complete source literal; reject partial exponent matches.
const n="(?<![\\w.+\\-^⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻])("+decimal+"(?:"+exp+")?)(?![\\d.eE⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]|\\s*[×xX*]\\s*10)";
const superscripts="⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻";
function sourceNumber(raw){
 const text=raw.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g,c=>"0123456789+-"[superscripts.indexOf(c)]);
 const m=text.match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:[eE]([+-]?\d+)|\s*[×xX*]\s*10\s*\^?\s*([+-]?\d+))?$/);
 if(!m||m[1].length>80)return null;
 const exponent=m[2]??m[3]??"0";
 if(exponent.length>4||Math.abs(Number(exponent))>100)return null;
 const value=Number(m[1]+"e"+exponent);
 return Number.isFinite(value)?value:null;
}
const norm=t=>t.normalize("NFC").replace(/[μµ]/g,"u").replace(/Ω/g,"Ω").replace(/−/g,"-");
const read=(stem,pattern,unit)=>{
 const matches=[...stem.matchAll(new RegExp(pattern,"gi"))];
 if(matches.length!==1)return null;
 const match=matches[0];
 // Do not independently bind a suffix of malformed or unsupported multiplication notation.
 const before=stem.slice(0,match.index);
 if(/(?:[×*^]|\d\s+[xX])\s*$/.test(before))return null;
 const value=sourceNumber(match[1]);
 return value===null?null:{value,unit,evidence:match[0]};
};
function independentlyBound(item,plan){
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
 return Object.entries(givens).every(([name,g])=>g&&plan.givens[name]&&g.value===plan.givens[name].value&&norm(g.unit)===norm(plan.givens[name].unit))?givens:false;
}

export function independentEvidence(item,plan){return Boolean(independentlyBound(item,plan));}
// Only repair missing/verbatim evidence for existing complete direct templates.
// The AI must still supply the correct method target, names, values and units.
// Never infer a role from a bare number or an answer option.
export function recoverDirectEvidence(item){
 if(item.type!=="numeric"||item.missingCritical.length)return item;
 const method=item.target==="impedance"?"series_rlc":item.target==="current"?"ohms_law_current":null;
 if(!method||new Set(item.givens.map(g=>g.name)).size!==item.givens.length)return item;
 const plan={method,target:item.target,givens:Object.fromEntries(item.givens.map(g=>[g.name,g]))};
 const bindings=independentlyBound(item,plan);
 if(!bindings||Object.values(bindings).some(g=>!item.stem.includes(g.evidence)))return item;
 const roles=[...item.roles];
 for(const [quantity,binding] of Object.entries(bindings)){
   const matching=roles.filter(r=>r.quantity===quantity&&r.evidence&&item.stem.includes(r.evidence));
   if(matching.length===1)continue;
   // Conflicting duplicate role entries stay blocked, even if their text is valid.
   if(roles.filter(r=>r.quantity===quantity).length>1)return item;
   const i=roles.findIndex(r=>r.quantity===quantity);
   const role={quantity,role:quantity,evidence:binding.evidence};
   if(i<0)roles.push(role);else roles[i]=role;
 }
 return {...item,roles};
}
