// Fail closed until each method's applicability and source quantities are checked.
import {gate} from "./contract.mjs";
const methods=[
 ["ohms_law_current","current",["voltage","resistance"],/\bDC\b/i],
 ["series_rlc","impedance",["resistance","inductive_reactance","capacitive_reactance"],/\bseries\b/i],
 ["three_phase_line_power","real_power",["line_voltage","line_current","power_factor"],/\bbalanced\b/i],
 ["ideal_transformer_voltage","secondary_voltage",["primary_voltage","primary_turns","secondary_turns"],/\bideal\b/i],
 ["bjt_emitter_current","emitter_current",["base_current","beta_gain"],/\b(?:BJT|bipolar junction transistor)\b/i],
 ["compound_future","future_value",["principal","interest_rate","periods"],/\bcompound(?:ed|ing)?\b/i],
 ["compound_present","present_value",["future_value","interest_rate","periods"],/\bcompound(?:ed|ing)?\b/i],
 ["annuity_future","future_value",["payment","interest_rate","periods"],/\b(?:ordinary annuity|end of each period)\b/i],
 ["annuity_present","present_value",["payment","interest_rate","periods"],/\b(?:ordinary annuity|end of each period)\b/i],
 ["simple_interest","interest",["principal","interest_rate","periods"],/\bsimple interest\b/i]
];
export function planItem(item){
 const decision=gate(item);
 if(decision.route!=="plan")return decision;
 const names=item.givens.map(g=>g.name);
 if(new Set(names).size!==names.length)return {route:"review",reason:"duplicate-givens"};
 const candidates=methods.filter(([m,t,keys,condition])=>t===item.target&&keys.length===names.length&&keys.every(k=>names.includes(k))&&condition.test(item.stem));
 if(candidates.length!==1)return {route:"review",reason:"unsupported-or-ambiguous-method"};
 const [method]=candidates[0];
 if(method==="three_phase_line_power"&&(!/\bline[- ](?:to[- ]line[- ])?voltage\b/i.test(item.stem)||!/\bline[- ]current\b/i.test(item.stem)))return {route:"review",reason:"line-or-phase-values"};
 // AI-provided evidence is not independent: require actual source spans and leave
 // semantic binding verification to the next milestone, before any verified badge.
 for(const g of item.givens){
  const evidence=item.roles.filter(r=>r.quantity===g.name&&r.evidence&&item.stem.includes(r.evidence));
  if(evidence.length!==1)return {route:"review",reason:"missing-source-span"};
 }
 return {route:"candidate-plan",requiresIndependentEvidence:true,plan:{method,target:item.target,targetUnit:item.targetUnit,givens:Object.fromEntries(item.givens.map(g=>[g.name,{value:g.value,unit:g.unit}])),choices:item.choices}};
}
