// Owner-only structured equation planner. Inputs are normalized SI quantities,
// never executable expressions or answer choices. Each model has explicit assumptions.
const eq=(id,vars,derive,residual)=>({id,vars,derive,residual});
const product=(id,z,x,y)=>eq(id,[z,x,y],{[z]:v=>v[x]*v[y],[x]:v=>v[z]/v[y],[y]:v=>v[z]/v[x]},v=>v[z]-v[x]*v[y]);
const models={
 induction:{assumption:'steady-motoring',valid:{f:x=>x>0,p:x=>Number.isInteger(x)&&x>0&&x%2===0,ns:x=>x>0,nr:x=>x>=0,s:x=>x>0&&x<1,pg:x=>x>0,pc:x=>x>0,pm:x=>x>0},equations:[
 eq('synchronous speed',['ns','f','p'],{ns:v=>120*v.f/v.p,f:v=>v.ns*v.p/120,p:v=>120*v.f/v.ns},v=>v.ns-120*v.f/v.p),
 eq('slip',['s','ns','nr'],{s:v=>1-v.nr/v.ns,ns:v=>v.nr/(1-v.s),nr:v=>v.ns*(1-v.s)},v=>v.s-(1-v.nr/v.ns)),
 product('rotor copper loss','pc','pg','s'),
 eq('rotor power balance',['pg','pc','pm'],{pg:v=>v.pc+v.pm,pc:v=>v.pg-v.pm,pm:v=>v.pg-v.pc},v=>v.pg-v.pc-v.pm),
 eq('developed mechanical power',['pm','pg','s'],{pm:v=>v.pg*(1-v.s),pg:v=>v.pm/(1-v.s),s:v=>1-v.pm/v.pg},v=>v.pm-v.pg*(1-v.s))]},
 dc:{assumption:'single-ohmic-resistor',valid:{v:x=>x>0,i:x=>x>0,r:x=>x>0,p:x=>x>0},equations:[product('Ohm law','v','i','r'),product('electrical power','p','v','i'),eq('resistor power',['p','i','r'],{p:v=>v.i**2*v.r,i:v=>Math.sqrt(v.p/v.r),r:v=>v.p/v.i**2},v=>v.p-v.i**2*v.r),eq('voltage squared power',['p','v','r'],{p:v=>v.v**2/v.r,v:v=>Math.sqrt(v.p*v.r),r:v=>v.v**2/v.p},v=>v.p-v.v**2/v.r)]},
 threePhase:{assumption:'balanced-rms-lagging-load',valid:{v:x=>x>0,i:x=>x>0,s:x=>x>0,p:x=>x>0,pf:x=>x>0&&x<=1,q:x=>x>=0},equations:[
 eq('three phase apparent power',['s','v','i'],{s:v=>Math.sqrt(3)*v.v*v.i,v:v=>v.s/(Math.sqrt(3)*v.i),i:v=>v.s/(Math.sqrt(3)*v.v)},v=>v.s-Math.sqrt(3)*v.v*v.i),
 product('real power','p','s','pf'),
 eq('power triangle',['s','p','q'],{s:v=>Math.hypot(v.p,v.q),p:v=>Math.sqrt(v.s**2-v.q**2),q:v=>Math.sqrt(v.s**2-v.p**2)},v=>v.s-Math.hypot(v.p,v.q))]}
};

// Reviewed scalar relationships; no evaluation of registry strings.
models.battery={assumption:'constant-current-nominal-voltage',valid:{current:x=>x>0,hours:x=>x>0,charge:x=>x>0,voltage:x=>x>0,energy:x=>x>0},equations:[product('battery charge','charge','current','hours'),product('nominal battery energy','energy','voltage','charge')]};
models.solar={assumption:'steady-pv-operating-point',valid:{v:x=>x>0,i:x=>x>0,p:x=>x>0,irradiance:x=>x>0,area:x=>x>0,incident:x=>x>0,eta:x=>x>0&&x<=1},equations:[product('PV output','p','v','i'),product('incident solar power','incident','irradiance','area'),product('PV efficiency','p','incident','eta')]};
models.clock={assumption:'constant-clock',valid:{f:x=>x>0,period:x=>x>0,cycles:x=>Number.isInteger(x)&&x>0,time:x=>x>0},equations:[eq('clock period',['period','f'],{period:v=>1/v.f,f:v=>1/v.period},v=>v.period-1/v.f),product('instruction duration','time','cycles','period')]};

export function planOwnerEquations({model,assumption,given,target}={}){
 const m=Object.hasOwn(models,model)?models[model]:null;
 if(!m||assumption!==m.assumption||!given||!Object.hasOwn(m.valid,target))return {status:'unsupported'};
 const values=Object.create(null),steps=[];
 const valid=(k,x)=>Object.hasOwn(m.valid,k)&&typeof x==='number'&&Number.isFinite(x)&&m.valid[k](x);
 for(const [k,x] of Object.entries(given)){if(!valid(k,x))return {status:'invalid-input',variable:k};values[k]=x;}
 const has=k=>Object.hasOwn(values,k);
 for(let round=0;round<Object.keys(m.valid).length;round++){
 let changed=false;
 for(const e of m.equations){
 const missing=e.vars.filter(k=>!has(k));
 if(missing.length===0){
 const error=e.residual(values),k=e.vars[0],predicted=e.derive[k](values),scale=Math.max(Math.abs(values[k]),Math.abs(predicted),Number.MIN_VALUE);
 if(!Number.isFinite(error)||!Number.isFinite(predicted)||Math.abs(error)>1e-8*scale)return {status:'inconsistent',equation:e.id};
 }else if(missing.length===1){
 const k=missing[0];let x=e.derive[k](values);
 if(model==='clock'&&k==='cycles'&&Number.isFinite(x)){const n=Math.round(x);if(Number.isSafeInteger(n)&&Math.abs(x-n)<=8*Number.EPSILON*Math.abs(x))x=n;}
 if(!valid(k,x))return {status:'invalid-derived',variable:k,equation:e.id};
 values[k]=x;steps.push({equation:e.id,inputs:e.vars.filter(a=>a!==k),output:k,value:x});changed=true;
 }}
 if(!changed)break;
 }
 if(!has(target))return {status:'insufficient-data',known:Object.keys(values)};
 // Keep only the dependency chain needed for the requested result.
 const needed=new Set([target]),path=[];
 for(const step of [...steps].reverse())if(needed.has(step.output)){path.unshift(step);step.inputs.forEach(k=>needed.add(k));}
 return {status:'solved',value:values[target],target,steps:path,values};
}

// Conservative text adapter: explicit named quantities only, no inferred assumptions.
export function solveOwnerEquationText(problem){
 const carnot=solveCarnotText(problem);if(carnot)return carnot;
 const additional=solveAdditionalEquationText(problem);if(additional)return additional;
 const q=String(problem.question||'');
 const opts=[...q.matchAll(/(?:^|\n)\s*([A-D])[.)]\s*([^\n]+)/g)];
 if(opts.map(x=>x[1]).join('')!=='ABCD')return null;
 const stem=q.slice(0,opts[0].index).replace(/^\s*\d+[.)]\s+/, '');
 if(!/\binduction motor\b/i.test(stem)||!/\b(?:motoring|motor operates|motor runs)\b/i.test(stem)||/diagram|figure|unreadable|unclear|except|not|generator|braking|shaft|output power|efficiency|mechanical losses|no.load|starting/i.test(stem))return null;
 const req=stem.match(/\b(?:find|calculate|determine|compute|what is)\b([^?]*)/i);
 if(!req)return null;
 const targetText=req[1],targets=[['pm',/developed mechanical power/i],['nr',/rotor speed/i],['pg',/air.gap power/i],['pc',/rotor copper loss/i],['s',/\bslip\b/i],['ns',/synchronous speed/i]].filter(x=>x[1].test(targetText));
 if(targets.length!==1)return null;
 const target=targets[0][0],given={};
 const prefix=stem.slice(0,req.index);
 const fields=[['ns','synchronous speed','rpm'],['nr','rotor speed','rpm'],['pc','rotor copper loss','W|kW'],['pm','developed mechanical power','W|kW'],['pg','air.gap power','W|kW'],['f','(?:supply )?frequency','Hz'],['p','(?:number of )?poles',''],['s','slip','%']];
 for(const [k,label,unit] of fields){
 const re=new RegExp('\\b'+label+'\\s*(?:is|of|=|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*('+unit+')'+(unit&&unit!=='%'?'\\b':''),'gi');
 const hits=[...prefix.matchAll(re)];if(hits.length>1)return null;
 if(hits.length){const m=hits[0];given[k]=+m[1]*(m[2].toLowerCase()==='kw'?1000:m[2]==='%'?.01:1);}
 }
 if(Object.hasOwn(given,target))return null;
 // Reject extra numeric data that the adapter did not interpret.
 const numberCount=(prefix.match(/\d+(?:\.\d+)?/g)||[]).length;
 if(numberCount!==Object.keys(given).length)return null;
 const result=planOwnerEquations({model:'induction',assumption:'steady-motoring',given,target});
 if(result.status!=='solved'||!result.steps.length)return null;
 const unit=target==='s'?'%':target==='nr'||target==='ns'?'rpm':/\bkW\b/i.test(targetText)?'kW':/\bW\b/i.test(targetText)?'W':null;
 if(!unit)return null;
 const value=result.value*(unit==='%'?100:unit==='kW'?.001:1);
 const parsed=opts.map(m=>{const a=m[2].trim().match(/^(\d+(?:\.\d+)?)\s*(kW|W|rpm|%)$/i);return a&&a[2].toLowerCase()===unit.toLowerCase()?{letter:m[1],text:m[2].trim(),n:+a[1],tol:.5*10**(-(a[1].split('.')[1]||'').length)}:null;});
 if(parsed.some(x=>!x))return null;
 const hits=parsed.filter(x=>Math.abs(x.n-value)<=x.tol+1e-9);if(hits.length!==1)return null;
 const trace=result.steps.map(x=>x.equation+': '+x.output+' = '+x.value.toPrecision(8)).join('\n');
 return {...problem,subject:'EE',itemType:'FORMULA',scanStatus:'OK',answer:hits[0].letter+'. '+hits[0].text,calculationChecked:true,reviewRequired:false,reasoningTopic:'Induction motor equation network',formula:result.steps.map(x=>x.equation).join(' → '),steps:'Given: '+JSON.stringify(given)+'\n'+trace+'\nResult: '+value.toPrecision(8)+' '+unit,calculator:'Use the displayed equation chain.',shortcut:'N/A',keypoints:'Steady motoring; rotor power balance checked.',distractors:[]};
}

function solveAdditionalEquationText(problem){
 const q=String(problem.question||'');
 const opts=[...q.matchAll(/(?:^|\n)\s*([A-D])[.)]\s*([^\n]+)/g)];
 if(opts.map(x=>x[1]).join('')!=='ABCD')return null;
 const stem=q.slice(0,opts[0].index).replace(/^\s*\d+[.)]\s+/,'');
 if(/diagram|figure|except|unreadable|not|losses|variable current|multiple/i.test(stem))return null;
 const intent=interpretEngineeringRequest(stem);if(!intent||intent.negative||/\d/.test(intent.request.replace(/\b(?:W\/m2|m2)\b/gi,'unit')))return null;
 const req={index:intent.prefix.length,1:intent.request};
 const configs=[
 ['battery','constant-current-nominal-voltage',/\bbattery\b/i,/\bconstant current\b/i,[['current','(?:constant )?current','A'],['hours','(?:charging )?duration','h|hours'],['voltage','nominal voltage','V'],['charge','charge','Ah'],['energy','(?:stored )?energy','Wh']]],
 ['solar','steady-pv-operating-point',/\b(?:solar cell|PV panel)\b/i,/\bsteady\b/i,[['v','(?:output )?voltage','V'],['i','(?:output )?current','A'],['irradiance','irradiance','W/m²|W/m2'],['area','area','m²|m2'],['p','output power','W'],['eta','efficiency','%']]],
 ['clock','constant-clock',/\b(?:processor|CPU)\b/i,/\bconstant clock\b/i,[['f','(?:clock )?frequency','MHz|kHz|Hz'],['cycles','(?:number of )?cycles',''],['time','(?:execution )?time','ms|us|µs|s'],['period','clock period','ms|us|µs|s']]]
 ];
 const matches=configs.filter(c=>c[2].test(stem)&&c[3].test(stem));if(matches.length!==1)return null;
 const [model,assumption,,,fields]=matches[0],prefix=stem.slice(0,req.index),given={};
 const targets=fields.filter(([k,label])=>new RegExp('\\b'+label+'\\b','i').test(req[1]));if(targets.length!==1)return null;
 const [target,,units]=targets[0];
 const factor=u=>({'mhz':1e6,'khz':1e3,'ms':.001,'us':.000001,'µs':.000001,'%':.01}[u.toLowerCase()]||1);
 for(const [k,label,unit] of fields){
 const hits=[...prefix.matchAll(new RegExp('\\b'+label+'\\s*(?:is|of|=|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*('+unit+')(?=\\s|[.,;]|$)','gi'))];
 if(hits.length>1)return null;if(hits.length)given[k]=+hits[0][1]*factor(hits[0][2]);
 }
 if(Object.hasOwn(given,target)||(prefix.replace(/\b(?:W\/m2|m2)\b/gi,'unit').match(/\d+(?:\.\d+)?/g)||[]).length!==Object.keys(given).length)return null;
 const result=planOwnerEquations({model,assumption,given,target});if(result.status!=='solved'||!result.steps.length)return null;
 const parsed=opts.map(m=>{const a=m[2].trim().match(new RegExp('^(\\d+(?:\\.\\d+)?)\\s*('+units+')$','i'));return a?{letter:m[1],text:m[2].trim(),value:+a[1]*factor(a[2]),tol:.5*10**(-(a[1].split('.')[1]||'').length)*factor(a[2])}:null;});
 if(parsed.some(x=>!x))return null;
 const hits=parsed.filter(x=>Math.abs(x.value-result.value)<=x.tol+1e-12);if(hits.length!==1)return null;
 return {...problem,subject:model==='clock'?'ESAS':'EE',itemType:'FORMULA',scanStatus:'OK',answer:hits[0].letter+'. '+hits[0].text,calculationChecked:true,reviewRequired:false,reasoningTopic:model+' equation network',formula:result.steps.map(x=>x.equation).join(' → '),steps:'Given: '+JSON.stringify(given)+'\n'+result.steps.map(x=>x.output+' = '+x.value).join('\n'),calculator:'Use the equation chain.',shortcut:'N/A',keypoints:assumption,distractors:[]};
}


 // Semantic input contract: explicit roles and units, never executable expressions.
 const semanticModels={
 dc:{assumption:'single-ohmic-resistor',roles:{voltage:['v',{V:1,kV:1000,mV:.001}],current:['i',{A:1,mA:.001}],resistance:['r',{ohm:1,'Ω':1,kohm:1000}],power:['p',{W:1,kW:1000}]}},
 clock:{assumption:'constant-clock',roles:{frequency:['f',{Hz:1,kHz:1000,MHz:1e6}],execution_time:['time',{s:1,ms:.001,us:1e-6}],clock_period:['period',{s:1,ms:.001,us:1e-6}],cycle_count:['cycles',{'1':1}]}},
 solar:{assumption:'steady-pv-operating-point',roles:{output_voltage:['v',{V:1}],output_current:['i',{A:1}],irradiance:['irradiance',{'W/m2':1}],area:['area',{'m2':1,cm2:.0001}],output_power:['p',{W:1,kW:1000}],efficiency:['eta',{'%':.01,'1':1}]}}
 };
 export function solveOwnerSemantic(input){
 if(!input||!Object.hasOwn(semanticModels,input.model))return {status:'unsupported'};
 const m=semanticModels[input.model];
 if(input.assumption!==m.assumption||!Array.isArray(input.givens)||!Object.hasOwn(m.roles,input.target?.role))return {status:'unsupported'};
 const given=Object.create(null);
 for(const g of input.givens){
 if(!g||!Object.hasOwn(m.roles,g.role))return {status:'invalid-role'};
 const [k,units]=m.roles[g.role];
 if(Object.hasOwn(given,k)||!Object.hasOwn(units,g.unit)||typeof g.value!=='number'||!Number.isFinite(g.value))return {status:'invalid-input'};
 given[k]=g.value*units[g.unit];
 }
 const [target,units]=m.roles[input.target.role];
 if(Object.hasOwn(given,target)||!Object.hasOwn(units,input.target.unit))return {status:'invalid-target'};
 const result=planOwnerEquations({model:input.model,assumption:m.assumption,given,target});
 return result.status==='solved'?{...result,normalizedValue:result.value,value:result.value/units[input.target.unit],unit:input.target.unit}:result;
 }

 // ESAS thermodynamics: reversible heat engine, absolute temperatures in kelvin.
 models.carnot={assumption:'reversible-heat-engine',valid:{hot:x=>x>0,cold:x=>x>0,eta:x=>x>0&&x<1},equations:[eq('Carnot efficiency',['eta','cold','hot'],{eta:v=>1-v.cold/v.hot,cold:v=>v.hot*(1-v.eta),hot:v=>v.cold/(1-v.eta)},v=>v.eta-(1-v.cold/v.hot))]};
 semanticModels.carnot={assumption:'reversible-heat-engine',roles:{hot_temperature:['hot',{K:1}],cold_temperature:['cold',{K:1}],efficiency:['eta',{'%':.01,'1':1}]}};

models.pump={assumption:'steady-incompressible-pump',valid:{density:x=>x>0,g:x=>x>0,flow:x=>x>0,head:x=>x>0,weight:x=>x>0,hydraulic:x=>x>0,shaft:x=>x>0,eta:x=>x>0&&x<=1},equations:[product('specific weight','weight','density','g'),eq('hydraulic power',['hydraulic','weight','flow','head'],{hydraulic:v=>v.weight*v.flow*v.head,weight:v=>v.hydraulic/(v.flow*v.head),flow:v=>v.hydraulic/(v.weight*v.head),head:v=>v.hydraulic/(v.weight*v.flow)},v=>v.hydraulic-v.weight*v.flow*v.head),product('pump efficiency','hydraulic','shaft','eta')]};
semanticModels.pump={assumption:'steady-incompressible-pump',roles:{density:['density',{'kg/m3':1}],gravity:['g',{'m/s2':1}],flow_rate:['flow',{'m3/s':1,'L/s':.001}],head:['head',{m:1}],hydraulic_power:['hydraulic',{W:1,kW:1000}],shaft_power:['shaft',{W:1,kW:1000}],efficiency:['eta',{'%':.01,'1':1}]}};

function solveCarnotText(problem){
 const q=String(problem.question||'');
 const opts=[...q.matchAll(/(?:^|\n)\s*([A-D])[.)]\s*([^\n]+)/g)];
 if(opts.map(x=>x[1]).join('')!=='ABCD')return null;
 const stem=q.slice(0,opts[0].index).replace(/^\s*\d+[.)]\s+/,'');
 if(!/\breversible heat engine\b/i.test(stem)||!/maximum thermal efficiency|Carnot efficiency/i.test(stem)||/\b(?:not|except|diagram|figure|actual efficiency)\b/i.test(stem))return null;
 const m=stem.match(/between(?:\s+(?:two|thermal|heat|reservoirs|at))*\s+(-?\d+(?:\.\d+)?)\s*(°C|K)\s+and\s+(-?\d+(?:\.\d+)?)\s*(°C|K)/i);
 if(!m||(stem.match(/\d+(?:\.\d+)?/g)||[]).length!==2)return null;
 const kelvin=(n,u)=>Number(n)+(u.toUpperCase()==='°C'?273.15:0);
 const a=kelvin(m[1],m[2]),b=kelvin(m[3],m[4]);
 const result=solveOwnerSemantic({model:'carnot',assumption:'reversible-heat-engine',givens:[{role:'hot_temperature',value:Math.max(a,b),unit:'K'},{role:'cold_temperature',value:Math.min(a,b),unit:'K'}],target:{role:'efficiency',unit:'%'}});
 if(result.status!=='solved')return null;
 const parsed=opts.map(x=>{const m=x[2].trim().match(/^(\d+(?:\.\d+)?)\s*%$/);return m?{letter:x[1],text:x[2].trim(),value:+m[1],tol:.5*10**(-(m[1].split('.')[1]||'').length)}:null;});
 if(parsed.some(x=>!x))return null;
 const hits=parsed.filter(x=>Math.abs(x.value-result.value)<=x.tol+1e-9);
 if(hits.length!==1)return null;
 return {...problem,subject:'ESAS',itemType:'FORMULA',scanStatus:'OK',answer:hits[0].letter+'. '+hits[0].text,calculationChecked:true,reviewRequired:false,reasoningTopic:'Carnot heat engine',formula:'η = 1 − TL/TH',steps:'Absolute temperatures: '+Math.max(a,b)+' K and '+Math.min(a,b)+' K\nEfficiency = '+result.value+'%',calculator:'Use absolute temperatures.',shortcut:'N/A',keypoints:'Reversible heat engine only.',distractors:[]};
}

export function interpretEngineeringRequest(stem){
 const s=String(stem||'').trim();
 const requests=[...s.matchAll(/\b(?:find|calculate|determine|compute|evaluate|obtain|what\s+(?:is|are)|how\s+(?:much|many)|which\s+statement)\b/gi)];
 if(requests.length!==1)return null;
 const request=s.slice(requests[0].index),prefix=s.slice(0,requests[0].index);
 return {request,prefix,negative:/\b(?:not|except|incorrect|false)\b/i.test(request),stem:s};
}

models.rigidGas={assumption:'sealed-rigid-ideal-gas',valid:{p1:x=>x>0,p2:x=>x>0,g1:x=>Number.isFinite(x),g2:x=>Number.isFinite(x),atm:x=>x>0,t1:x=>x>0,t2:x=>x>0,ratio:x=>x>0},equations:[
eq('initial absolute pressure',['p1','g1','atm'],{p1:v=>v.g1+v.atm,g1:v=>v.p1-v.atm,atm:v=>v.p1-v.g1},v=>v.p1-v.g1-v.atm),
eq('final absolute pressure',['p2','g2','atm'],{p2:v=>v.g2+v.atm,g2:v=>v.p2-v.atm,atm:v=>v.p2-v.g2},v=>v.p2-v.g2-v.atm),
product('initial pressure temperature relation','p1','ratio','t1'),product('final pressure temperature relation','p2','ratio','t2')]};
semanticModels.rigidGas={assumption:'sealed-rigid-ideal-gas',roles:{initial_gauge_pressure:['g1',{Pa:1,kPa:1000}],final_gauge_pressure:['g2',{Pa:1,kPa:1000}],initial_absolute_pressure:['p1',{Pa:1,kPa:1000}],final_absolute_pressure:['p2',{Pa:1,kPa:1000}],atmospheric_pressure:['atm',{Pa:1,kPa:1000}],initial_temperature:['t1',{K:1}],final_temperature:['t2',{K:1}]}};

export function ownerSemanticCatalog(){
 return Object.entries(semanticModels).map(([model,m])=>({model,assumption:m.assumption,roles:Object.fromEntries(Object.entries(m.roles).map(([role,entry])=>[role,Object.keys(entry[1])]))}));
}
export function validateOwnerSemanticEvidence(input,question){
 if(!input||!Array.isArray(input.givens)||typeof question!=='string')return {status:'invalid-evidence'};
 const stem=question.split(/\n\s*A[.)]\s/)[0];
 const seen=new Set();
 for(const g of input.givens){
  if(!g||typeof g.evidence!=='string'||!g.evidence.trim()||!stem.includes(g.evidence)||seen.has(g.evidence)||typeof g.value!=='number'||!Number.isFinite(g.value)||typeof g.unit!=='string')return {status:'invalid-evidence'};
  const normalized=g.evidence.trim();
  const occurrences=[];
  for(let i=stem.indexOf(normalized);i!==-1;i=stem.indexOf(normalized,i+1)){
   const before=stem[i-1]||'',after=stem[i+normalized.length]||'',following=stem[i+normalized.length+1]||'';
   if(/[\p{L}\p{N}_.+\-−]/u.test(before)||/[\p{L}\p{N}_]/u.test(after)||(after==='.'&&/\d/.test(following)))continue;
   occurrences.push(i);
  }
  if(occurrences.length!==1)return {status:'invalid-evidence'};
  const m=normalized.match(/^([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*(.+)$/);
  if(!m||Number(m[1])!==g.value||m[2].trim()!==g.unit)return {status:'invalid-evidence'};
  seen.add(g.evidence);
 }
 return {status:'evidence-present',candidate:solveOwnerSemantic(input)};
}
