// Small allowlist for explicitly ideal winding-voltage questions. Do not infer
// unstated context or feed numbers from the answer choices to the solver.
const ROLE=/^(?:the\s+)?(primary|secondary)(?:\s+winding)?\s+(?:has|contains)\s+((?:\d{1,3}(?:,\d{3})+|\d+))\s+turns?$/i;
const COUNT=/^((?:\d{1,3}(?:,\d{3})+|\d+))\s+(primary|secondary)\s+(?:winding\s+)?turns?$/i;
const OPEN=/^(?:an?|the)\s+ideal\s+(?:single[- ]phase\s+)?transformer\s+(?:has|with)\s+/i;
const VOLT=/^(?:the\s+)?(primary|secondary)\s+(?:(rms)\s+)?voltage\s+is\s+(\d+(?:\.\d+)?)\s*(kV|V)(?:\s+(RMS))?$/i;
const ASK=/^(?:what\s+is|find|calculate|determine|compute|obtain|evaluate)\s+(?:the\s+)?(primary|secondary)\s+(?:(rms)\s+)?voltage(?:\s+in\s+(kV|V))?$/i;
const volts=u=>/^kv$/i.test(u)?'kV':'V';
const trim=s=>s.trim().replace(/\s+/g,' ');
function winding(s){
 const count=s.match(COUNT),role=s.match(ROLE);
 const side=(count?.[2]??role?.[1])?.toLowerCase(),value=Number((count?.[1]??role?.[2]??'').replace(/,/g,''));
 return side&&Number.isSafeInteger(value)&&value>0 ? {side,value}:null;
}

export function directTransformerPlan(original, readChoices){
 if(original?.needsImage!==false||typeof original.question!=='string'||original.question.length>1600)return null;
 const raw=original.question.trim();
 const opts=readChoices(raw);
 const marker=raw.match(/(?:^|\n)\s*A[.)]\s+/)||raw.match(/\sA[.)]\s+/);
 if(marker&&opts.length!==4)return null;
 const stem=trim(raw.slice(0,marker?.index??raw.length).replace(/^\s*(?:Q(?:uestion)?\s*)?\d+[.)]\s*/i,''));
 const sentences=stem.replace(/[?.!]$/,'').split(/[.;]\s+/);
 if(sentences.length!==3||!OPEN.test(sentences[0]))return null;
 const descriptions=sentences[0].replace(OPEN,'').split(/\s+and\s+/i);
 if(descriptions.length!==2)return null;
 const pair=descriptions.map(winding);
 if(pair.some(x=>!x)||pair[0].side===pair[1].side)return null;
 const voltage=VOLT.exec(sentences[1]),ask=ASK.exec(sentences[2]);
 if(!voltage||!ask||voltage[1].toLowerCase()===ask[1].toLowerCase()||!(voltage[2]||voltage[5]))return null;
 const input=Number(voltage[3]);
 if(!Number.isFinite(input)||input<=0)return null;
 const values=Object.fromEntries(pair.map(({side,value})=>[side,value]));
 const from=voltage[1].toLowerCase(),to=ask[1].toLowerCase();
 const inputUnit=volts(voltage[4]),outputUnit=volts(ask[3]||voltage[4]);
 return {
  model:'symbolic',relations:['ideal_transformer_voltage'],target:to+'_voltage',output_unit:outputUnit,
  givens:{primary_turns:{value:values.primary,unit:'turns'},secondary_turns:{value:values.secondary,unit:'turns'},
    [from+'_voltage']:{value:input,unit:inputUnit}}
 };
}

export function directTransformerResult(q,record,evidence,computed){
 if(!computed||!Number.isFinite(computed.value))return null;
 const {target,givens}=record.plan,to=target.split('_')[0],from=to==='primary'?'secondary':'primary';
 const source=givens[from+'_voltage'],nt=givens[to+'_turns'].value,nf=givens[from+'_turns'].value;
 const shown=new Intl.NumberFormat('en-US',{useGrouping:false,maximumSignificantDigits:9}).format(computed.value)+' '+computed.unit;
 const choice=computed.status==='unique-match'?record.choices.find(c=>c.letter===computed.letter):null;
 const answer=choice?choice.letter+'. '+choice.text:shown+(record.choices.length?' (no unique matching choice)':'');
 const required=to+' RMS voltage';
 const given='Primary winding: '+givens.primary_turns.value+' turns. Secondary winding: '+givens.secondary_turns.value+' turns. '+from+' winding: '+source.value+' '+source.unit+' RMS.';
 const note='Python calculated from the recognized wording. Confirm the winding labels, units, and ideal assumption against the original.';
 const fromSymbol=from[0],toSymbol=to[0];
 const calculator=source.value+' × '+nt+' ÷ '+nf+(source.unit!==computed.unit?' (then convert '+source.unit+' to '+computed.unit+')':'');
 return {
  batchId:q.id,question:q.question,subject:'EE',itemType:'FORMULA',scanStatus:'OK',scanVersion:'v3',answer,required,givens:given,
  formula:'$V_s/V_p = N_s/N_p$',steps:'Given: '+given+'\nRequired: '+required+'\nCalculation: $V_'+toSymbol+' = V_'+fromSymbol+' N_'+toSymbol+'/N_'+fromSymbol+'$\nSubstitution: '+calculator+'\nFinal answer: '+shown+'\nVerification: '+note,
  keypoints:note,calculator,shortcut:'N/A',distractors:[],
  pythonCheck:computed,pythonInputEvidence:evidence,pythonDirect:true,calculationChecked:false,reviewRequired:true,
  verificationStatus:record.choices.length&&!choice?'python-'+computed.status:'python-direct-source-conditional'
 };
}
