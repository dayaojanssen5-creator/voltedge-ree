// Owner preview quantity verification. No provider requests or answer-key lookup.
function solveOwnerQuantity(problem){
 const q=String(problem.question||'');
 const marks=[...q.matchAll(/(?:^|\n)\s*([A-D])[.)]\s+/g)];
 if(marks.length!==4||marks.map(x=>x[1]).join('')!=='ABCD')return null;
 const choices=marks.map((m,i)=>({letter:m[1],text:q.slice(m.index+m[0].length,marks[i+1]?.index??q.length).trim()}));
 const stem=q.slice(0,marks[0].index).replace(/^\s*\d+[.)]\s*/,'').replace(/[−–]/g,'-').replace(/\s+/g,' ').trim();
 const n='(\\d{1,9}(?:\\.\\d{1,9})?)', match=p=>stem.match(new RegExp('^'+p+'[.?]?$','i'));
 let m,v,u,formula,subject='EE',given,topic;
 const hold=reason=>({...problem,answer:'Review required — '+reason,reviewRequired:true,calculationChecked:false,reasoningTopic:topic});
 if((m=match('A '+n+'[- ]kW load operates at '+n+' lagging power factor\\. (?:What capacitor[- ]bank rating raises|Find the capacitor[- ]bank rating required to raise) the power factor to '+n+' lagging'))){
  topic='Lagging power factor correction';const [p,a,b]=m.slice(1).map(Number);
  if(!(p>0&&a>0&&b>a&&b<=1))return hold('Invalid power factor or real power.');
  v=p*(Math.sqrt(1-a*a)/a-Math.sqrt(1-b*b)/b);u='kvar';formula='Qc = P(tan acos(PF1) − tan acos(PF2))';given=`P=${p} kW; PF1=${a}; PF2=${b}; constant real power, both lagging.`;
 }else if((m=match('A '+n+'[- ]kVA, '+n+'[- ]V \\(line[- ]to[- ]line\\), three[- ]phase transformer has '+n+'% impedance\\. With an ideal primary supply, (?:find|determine|calculate) the symmetrical RMS secondary terminal fault current'))){
  topic='Three-phase secondary terminal fault current';const [s,volts,z]=m.slice(1).map(Number);
  if(!(s>0&&volts>0&&z>0))return hold('Invalid transformer rating or impedance.');
  v=s*1000/(Math.sqrt(3)*volts)/(z/100)/1000;u='kA';formula='Isc = S/(√3 VL Zpu)';given=`S=${s} kVA; VL=${volts} V; Zpu=${z/100}; ideal source; balanced three-phase bolted terminal fault.`;
 }else if((m=match('A pump delivers water at '+n+'\\s*m\\^?3/s against a total head of '+n+' m\\. Pump efficiency is '+n+'%\\. Use (?:ρ|rho)\\s*=\\s*'+n+'\\s*kg/m\\^?3 and g\\s*=\\s*'+n+'\\s*m/s\\^?2\\. (?:Find|Determine|Calculate) shaft input power'))){
  topic='Pump shaft input power';subject='ESAS';const [q,h,eta,rho,g]=m.slice(1).map(Number);
  if(!(q>0&&h>0&&eta>0&&eta<=100&&rho>0&&g>0))return hold('Invalid hydraulic conditions or efficiency.');
  v=rho*g*q*h/(eta/100)/1000;u='kW';formula='Pshaft = ρgQH/η';given=`Q=${q} m³/s; H=${h} m; η=${eta/100}; ρ=${rho} kg/m³; g=${g} m/s². Shaft input is hydraulic output divided by efficiency.`;
 }else if((m=match('An ideal gas in a rigid vessel is initially at '+n+' kPa gauge and '+n+'\\s*°C\\. It is heated to '+n+'\\s*°C\\. Ambient pressure stays at '+n+' kPa absolute\\. (?:Find|Determine|Calculate) final gauge pressure'))){
  topic='Constant volume final gauge pressure';subject='ESAS';const [p,t1,t2,amb]=m.slice(1).map(Number);
  if(!(amb>0&&p+amb>0&&t1+273.15>0&&t2>t1))return hold('Invalid pressure or heating conditions.');
  v=(p+amb)*(t2+273.15)/(t1+273.15)-amb;u='kPa';formula='Pg2 = (Pg1 + Patm)(T2K/T1K) − Patm';given=`Pg1=${p} kPa; ambient=${amb} kPa; T1=${t1+273.15} K; T2=${t2+273.15} K. Fixed volume and fixed gas mass.`;
 }else return null;
 if(!Number.isFinite(v))return hold('Nonfinite calculation.');
 const unitMap={kvar:['var',1000],kVAR:['var',1000],Mvar:['var',1000000],var:['var',1],A:['amp',1],kA:['amp',1000],W:['power',1],kW:['power',1000],Pa:['pressure',1],kPa:['pressure',1000],MPa:['pressure',1000000]};
 const target=unitMap[u];
 const parsed=choices.map(c=>{const a=c.text.match(/^([+-]?\d+(?:\.\d+)?)\s*([A-Za-z]+)$/);if(!a||!unitMap[a[2]]||unitMap[a[2]][0]!==target[0])return null;const scale=unitMap[a[2]][1]/target[1];return {...c,val:+a[1]*scale,tol:0.5*10**(-(a[1].split('.')[1]||'').length)*scale};});
 if(parsed.some(x=>!x))return hold('Unsupported or incompatible printed choice units.');
 const hits=parsed.filter(x=>Math.abs(x.val-v)<=x.tol+1e-9);
 const answer=hits.length===1?hits[0].letter+'. '+hits[0].text:'No matching unique option — calculated '+v.toPrecision(8)+' '+u;
 return {...problem,subject,itemType:'FORMULA',scanStatus:'OK',answer,calculationChecked:true,reviewRequired:hits.length!==1,reasoningTopic:topic,formula,steps:'Given: '+given+'\nRequired: '+topic+'\nFormula: '+formula+'\nCalculated: '+v.toPrecision(8)+' '+u,calculator:v.toPrecision(8)+' '+u,keypoints:'Independent calculation from transcribed text; image evidence is not certified.',shortcut:'N/A',distractors:[],calculationSource:'owner-quantity-guard'};
}
function normalizeOwnerQuantityText(q){return String(q||'').replace(/\$\\text\{\s*([^{}]+?)\s*\}\$/g,'$1').replace(/\\text\{\s*([^{}]+?)\s*\}/g,'$1').replace(/\\rho\b/g,'ρ').replace(/\^\{?\\circ\}?/g,'°').replace(/\\,/g,' ').replace(/\$/g,'').replace(/³/g,'^3').replace(/²/g,'^2').replace(/m\^\{3\}/g,'m^3').replace(/m\^\{2\}/g,'m^2').replace(/(?<=\d),(?=\d{3}\b)/g,'');}
export function ownerQuantityGuard(problem){const original=problem.question;const r=solveOwnerQuantity({...problem,question:normalizeOwnerQuantityText(original)});if(!r)return null;const marks=[...String(original).matchAll(/(?:^|\n)\s*([A-D])[.)]\s+/g)];const letter=r.answer.match(/^([A-D])\./)?.[1];if(letter&&marks.length===4){const i=marks.findIndex(m=>m[1]===letter);r.answer=letter+'. '+String(original).slice(marks[i].index+marks[i][0].length,marks[i+1]?.index??String(original).length).trim();}return {...r,question:original};}
