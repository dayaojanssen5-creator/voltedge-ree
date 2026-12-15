import {planItem} from "./planner.mjs";
import {independentEvidence} from "./evidence.mjs";
// Narrow source-driven conditional route, not a guess based on answer choices.
function conditionalPlan(item){
 if(item.type!=="numeric"||item.target!=="real_power"||!["W","kW","MW"].includes(item.targetUnit))return null;
 const m=item.stem.match(/^\s*(?:\d+\.\s*)?A balanced three[- ]phase load has ([0-9]+(?:\.[0-9]+)?) V,\s*([0-9]+(?:\.[0-9]+)?) A,\s*and ([0-9]+(?:\.[0-9]+)?) power factor\.\s*Determine (?:the )?total real power\.\s*$/i);
 if(!m)return null;
 const [v,i,p]=m.slice(1).map(Number);
 return {method:"three_phase_conditional",target:"real_power",targetUnit:item.targetUnit,givens:{voltage:{value:v,unit:"V"},current:{value:i,unit:"A"},power_factor:{value:p,unit:"1"}},choices:[]};
}
export async function solveItems(items,{calculate,sourceConfirmed=false}={}){
 if(!Array.isArray(items)||items.length>20)throw new Error("invalid-batch");
 const counts=new Map();for(const item of items)counts.set(item?.id,(counts.get(item?.id)||0)+1);
 return Promise.all(items.map(async item=>{
 const id=item?.id??null;
 const review=(reason)=>({id,status:"review",reason,letter:null,pythonVerified:false});
 try{
 if(!id||counts.get(id)!==1)return review("invalid-or-duplicate-id");
 const conditional=conditionalPlan(item);
 if(conditional){
   const base={...review("line-or-phase-values"),reviewPrompt:"Review: Are these line or phase values?"};
   if(!sourceConfirmed||typeof calculate!=="function")return base;
   try{
    const result=await calculate(conditional);
    const b=result?.branches;
    if(result?.conditional!==true||!Array.isArray(b)||b.length!==2||b[0].assumption!=="both-line"||b[1].assumption!=="both-phase"||b.some(x=>!Number.isFinite(x.value)||x.unit!==conditional.targetUnit))return base;
    return {...base,conditionalBranches:b,conditional_branches:b,study_note_order:["both-line","both-phase"],pickedChoice:null};
   }catch{return base;}
 }
 const route=planItem(item);
 if(route.route==="study")return {id,status:"study",reason:route.reason,letter:null,pythonVerified:false};
 if(route.route!=="candidate-plan")return review(route.reason);
 if(!independentEvidence(item,route.plan))return review("independent-source-binding-failed");
 if(!sourceConfirmed)return review("transcription-not-independently-confirmed");
 if(typeof calculate!=="function")return review("python-unavailable");
 const result=await calculate(route.plan);
 if(!result||!Number.isFinite(result.value)||result.unit!==route.plan.targetUnit||typeof result.exact!=="string"||typeof result.formula!=="string")return review("invalid-python-result");
 const c=result.choice;
 if(!c||!["exact-match","rounding-match","near-match","no-match","ambiguous-choices"].includes(c.status))return review("invalid-choice-status");
 const selected=["exact-match","rounding-match"].includes(c.status);
 if(selected&&(!/^[A-D]$/.test(c.letter)||item.choices.filter(x=>x.letter===c.letter).length!==1))return review("invalid-choice-letter");
 const source_binding={method_id:route.plan.method,solver_method:"forward_sympy",target:route.plan.target,target_unit:route.plan.targetUnit,bound_inputs:Object.fromEntries(Object.entries(route.plan.givens).map(([name,g])=>[name,{raw_value:g.value,unit:g.unit,role:name,evidence_status:"independently-source-matched"}]))};
 return {id,status:selected?"verified":c.status,letter:selected?c.letter:null,pythonVerified:true,result,source_binding};
 }catch(error){
 const reason=String(error?.message||"");
 return review(/^(?:python-timeout|python-http-\d{3}|python-calculation-rejected|invalid-python-response)$/.test(reason)?reason:"item-processing-failed");
 }
 }));
}
