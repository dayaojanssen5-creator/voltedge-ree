// Clean Scan contract. No legacy routing or answer generation.
const obj=properties=>({type:"object",properties,required:Object.keys(properties),additionalProperties:false});
const str={type:"string"};
const list=items=>({type:"array",items});
export const itemSchema=obj({id:str,stem:str,choices:list(obj({letter:str,text:str})),type:{type:"string",enum:["numeric","theory","diagram"]},givens:list(obj({name:str,value:{type:"number"},unit:str})),target:str,targetUnit:str,roles:list(obj({quantity:str,role:str,evidence:str})),missingCritical:list(str)});
export const batchSchema=obj({items:list(itemSchema)});
export const extractionInstruction="Extract only; do not solve. Read each whole question; identify its target, givens, units and physical conditions. Copy the stem verbatim (including question number), choices separately, preserving order, IDs, signs and symbols. Bind each given to a short exact source span; never infer givens from choices. For numerical items specify target and targetUnit (1 if dimensionless); unknowns go in missingCritical. Return only the schema.";
const rlcInstruction="For direct series RLC impedance use impedance, resistance, inductive_reactance, capacitive_reactance.";
const notationInstruction="For powers-of-ten notation, encode the complete numeric value as a JSON number and retain its original notation in the evidence span; keep the printed unit.";
const imageInstruction="Transcribe visible text; preserve subscripts, superscripts, Greek letters and unit prefixes. Do not guess unreadable values or diagram connections; record missingCritical.";
export function extractionPrompt({text="",image=null}={}){
 return [extractionInstruction,(image||/\bRLC\b|inductive reactance|capacitive reactance/i.test(text))?rlcInstruction:null,(image||/\d\s*(?:[eE][+\-−]?\d|[×xX*]\s*10\s*(?:\^|[⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹]))/.test(text))?notationInstruction:null,image?imageInstruction:null].filter(Boolean).join(" ");
}
export function groqPayload(text){return {model:"openai/gpt-oss-120b",reasoning_effort:"low",messages:[{role:"system",content:extractionPrompt({text})},{role:"user",content:text}],response_format:{type:"json_schema",json_schema:{name:"scan_items",strict:true,schema:batchSchema}}};}
export function canFallback(status){return status===429||status===408||(Number.isInteger(status)&&status>=500&&status<=599)||status==="timeout"||status==="network-error"||status==="invalid-provider-output";}
export function gate(item){
 if(!item||!item.id||!item.stem||!["numeric","theory","diagram"].includes(item.type))return {route:"review",reason:"invalid-item"};
 if(item.type!=="numeric")return {route:"study",reason:item.type};
 if(!item.target?.trim()||!item.targetUnit?.trim())return {route:"review",reason:"missing-target-or-unit"};
 // Only deterministic, model-specific evidence can clear missing information. Never trust choice matching.
 if(item.missingCritical?.length)return {route:"review",reason:"unresolved-critical-information"};
 if(!Array.isArray(item.givens)||!item.givens.length||item.givens.some(g=>!g.name||!Number.isFinite(g.value)||!g.unit))return {route:"review",reason:"invalid-givens"};
 return {route:"plan",reason:"requires-source-and-method-validation"};
}
