import {planItem} from "./planner.mjs";
import {independentEvidence} from "./evidence.mjs";
export async function solveItems(items,{calculate,sourceConfirmed=false}={}){
 if(!Array.isArray(items)||items.length>20)throw new Error("invalid-batch");
 const counts=new Map();for(const item of items)counts.set(item?.id,(counts.get(item?.id)||0)+1);
 return Promise.all(items.map(async item=>{
 const id=item?.id??null;
 const review=(reason)=>({id,status:"review",reason,letter:null,pythonVerified:false});
 try{
 if(!id||counts.get(id)!==1)return review("invalid-or-duplicate-id");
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
 return {id,status:selected?"verified":c.status,letter:selected?c.letter:null,pythonVerified:true,result};
 }catch{return review("item-processing-failed");}
 }));
}
