// Clean Scan contract. No legacy routing or answer generation.
const obj=properties=>({type:"object",properties,required:Object.keys(properties),additionalProperties:false});
const str={type:"string"};
const list=items=>({type:"array",items});
export const itemSchema=obj({id:str,stem:str,choices:list(obj({letter:str,text:str})),type:{type:"string",enum:["numeric","theory","diagram"]},givens:list(obj({name:str,value:{type:"number"},unit:str})),target:str,targetUnit:str,roles:list(obj({quantity:str,role:str,evidence:str})),missingCritical:list(str)});
export const batchSchema=obj({items:list(itemSchema)});
export const extractionInstruction="Extract and interpret only. Read each entire question first, identify its requested quantity using the request clause (often at the end), then identify values, units and physical conditions. Keep each numbered item independent and in source order. Use short exact source spans for evidence. Do not solve or select answers. Copy the complete original stem verbatim, including its printed question number; exclude printed choices from stem. Preserve original numbers, signs, symbols, printed choices and IDs. For direct series RLC impedance use target impedance and quantity names resistance, inductive_reactance, capacitive_reactance. Never invent a given. Record physical roles with source evidence. For numerical items identify target and targetUnit (use 1 for dimensionless). If unknown leave empty and record missingCritical. Do not use answer choices to infer givens or roles. Return only the schema.";
export function groqPayload(text){return {model:"openai/gpt-oss-120b",reasoning_effort:"low",messages:[{role:"system",content:extractionInstruction},{role:"user",content:text}],response_format:{type:"json_schema",json_schema:{name:"scan_items",strict:true,schema:batchSchema}}};}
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
