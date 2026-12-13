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
function normalizeOwnerQuantityText(q){return String(q||'').replace(/\$\\text\{\s*([^{}]+?)\s*\}\$/g,'$1').replace(/\\text\{\s*([^{}]+?)\s*\}/g,'$1').replace(/\\rho\b/g,'ρ').replace(/\^\{?\\circ\}?/g,'°').replace(/(?<=\d)\s*\^o\s*C\b/g,'°C').replace(/(?<=\d)\s*°\s*C\b/g,'°C').replace(/\\,/g,' ').replace(/\$/g,'').replace(/³/g,'^3').replace(/²/g,'^2').replace(/m\^\{3\}/g,'m^3').replace(/m\^\{2\}/g,'m^2').replace(/(?<=\d),(?=\d{3}\b)/g,'');}
function solveOwnerMore(problem){
 const q=String(problem.question||'').replace(/[−–—]/g,'-');
 const a=[...q.matchAll(/(?:^|\n)[ \t]*([A-D])[.)][ \t]*/g)];
 if(a.length!==4||a.map(x=>x[1]).join('')!=='ABCD')return null;
 const opts=a.map((x,i)=>({letter:x[1],text:q.slice(x.index+x[0].length,a[i+1]?.index??q.length).trim()}));
 const stem=q.slice(0,a[0].index).replace(/^\s*\d+[.)]\s*/,'').replace(/\s+/g,' ').trim();
 const n='(\\d{1,8}(?:\\.\\d{1,8})?)',z='([+-]?\\d{1,8}(?:\\.\\d{1,8})?)',match=p=>stem.match(new RegExp('^'+p+'[.?]?$','i')),num=m=>m.slice(1).map(Number);
 let m,v,u,formula,topic,subject='EE';
 const hold=reason=>({...problem,answer:'Review required — '+reason,reviewRequired:true,calculationChecked:false,calculationSource:'owner-quantity-guard'});
 const names={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
 const count='(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\d{1,6})',toNum=x=>names[x.toLowerCase()]??Number(x);
 if((m=match(count+' of '+count+' components are defective\\. '+count+' components are drawn without replacement\\. Find the probability that at least one is defective'))){
  topic='Complement probability';subject='MATH';const [d,N,k]=m.slice(1).map(toNum);if(!(N>0&&d>=0&&d<=N&&k>0&&k<=N&&k<=10000))return hold('Invalid sample or population');let p=1;for(let i=0;i<k;i++){if(N-d<=i){p=0;break;}p*=(N-d-i)/(N-i);}v=1-p;u='';formula='P=1−C(N−D,k)/C(N,k)';
 }else if((m=match('An? '+n+'[- ]kVA, '+n+'[- ]V \\(line[- ]to[- ]line\\), three[- ]phase transformer has '+n+'% impedance\\. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current'))){
  topic='Three-phase terminal fault';const [s,V,Z]=num(m);if(!(s>0&&V>0&&Z>0))return hold('Invalid transformer conditions');v=s/(Math.sqrt(3)*V*Z/100);u='kA';formula='Isc=S/(√3 VL Zpu)';
 }else if((m=match('A '+n+'[- ]kW inductive load at '+n+' lagging power factor is compensated (?:until|so that) the supply power factor becomes '+n+' (leading|lagging)\\. Real power is unchanged\\. Find the capacitor reactive[- ]power rating'))){
  topic='Signed power factor correction';const [p,a,b]=m.slice(1,4).map(Number);if(!(p>0&&a>0&&a<=1&&b>0&&b<=1))return hold('Invalid power factor');v=p*(Math.sqrt(1-a*a)/a+(m[4].toLowerCase()==='leading'?1:-1)*Math.sqrt(1-b*b)/b);if(v<0)return hold('Inductive compensation required');u='kvar';formula='Qc=P(tan φ1−tan φ2), leading φ2 negative';
 }else if((m=match('A '+n+'[- ](?:µ|μ|u)F capacitor starts at '+z+' V\\. A switch connects it through a '+n+'[- ]kΩ resistor to a DC source that sets its final voltage to '+z+' V\\. What is the capacitor voltage at '+n+' s'))){
  topic='RC transient';const [C,V0,R,Vf,t]=num(m);if(!(C>0&&R>0&&t>=0))return hold('Invalid RC parameters');v=Vf+(V0-Vf)*Math.exp(-t/(R*C/1000));u='V';formula='Vc=Vf+(V0−Vf)e^(−t/RC)';
 }else if((m=match('A balanced wye load has '+n+'\\s*\\+\\s*j'+n+' Ω per phase\\. The three[- ]phase supply voltage is '+n+' V line[- ]to[- ]line\\. Find the total real power absorbed by the load'))){
  topic='Balanced wye real power';const [R,X,V]=num(m);if(!(R>0&&V>0))return hold('Invalid load');v=V*V*R/(R*R+X*X)/1000;u='kW';formula='P=VL²R/(R²+X²)';
 }else if((m=match('A '+n+'[- ]kVA transformer has '+n+' W (?:constant core|core|no[- ]load) loss and '+n+' W full[- ]load copper loss\\. Find efficiency at maximum efficiency loading with a '+n+' power factor'))){
  topic='Transformer maximum efficiency';const [s,c,l,p]=num(m);if(!(s>0&&c>0&&l>=c&&p>0&&p<=1))return hold('Unsupported rated-load conditions');const o=s*1000*Math.sqrt(c/l)*p;v=100*o/(o+2*c);u='%';formula='x=√(Pcore/Pcu); η=Pout/(Pout+2Pcore)';
 }else if((m=match('A sealed rigid vessel contains an ideal gas at '+z+' kPa gauge and '+z+'°C\\. It (?:cools|heats) to '+z+'°C while atmospheric pressure remains '+n+' kPa absolute\\. What gauge pressure will the vessel indicate'))){
  topic='Constant-volume gauge pressure';subject='ESAS';const [p,t,T,a]=num(m);if(!(a>0&&p+a>0&&t> -273.15&&T> -273.15))return hold('Invalid absolute conditions');v=(p+a)*(T+273.15)/(t+273.15)-a;u='kPa';formula='Pg2=(Pg1+Patm)T2/T1−Patm';
 }else if((m=match('Water is lifted at '+n+' m\\^3/s through a total head of '+n+' m\\. The pump converts '+n+'% of its shaft input into hydraulic power\\. Use ρ = '+n+' kg/m\\^3 and g = '+n+' m/s\\^2\\. How much mechanical power must the shaft supply'))){
  topic='Pump shaft input';subject='ESAS';const [Q,H,e,r,g]=num(m);if(!(Q>0&&H>0&&e>0&&e<=100&&r>0&&g>0))return hold('Invalid hydraulic conditions');v=r*g*Q*H/(e/100)/1000;u='kW';formula='Pshaft=ρgQH/η';
 }else if((m=match('An investment earns a nominal(?: annual)? interest rate of '+n+'%,? compounded monthly\\. What is the effective annual interest rate'))){
  topic='Effective annual interest';subject='ESAS';v=100*Math.expm1(12*Math.log1p(+m[1]/1200));u='%';formula='ieff=(1+j/12)^12−1';
 }else if((m=match('A reversible heat engine operates between reservoirs at '+z+'°C and '+z+'°C\\. What is its maximum thermal efficiency'))){
  topic='Carnot efficiency';subject='ESAS';const [h,c]=num(m);if(!(h>c&&c> -273.15))return hold('Invalid reservoir temperatures');v=100*(1-(c+273.15)/(h+273.15));u='%';formula='η=1−Tc/Th (kelvin)';
 }else if((m=match('A '+count+'[- ]pole induction motor on a '+n+'[- ]Hz supply runs at '+n+' rpm\\. At (?:this|that) operating point, what is the electrical frequency of the rotor current'))){
  topic='Rotor electrical frequency';const p=toNum(m[1]),f=+m[2],r=+m[3],ns=120*f/p;if(!(p>=2&&p%2===0&&f>0&&r>=0&&r<=ns))return hold('Invalid motoring conditions');v=f*(1-r/ns);u='Hz';formula='fr=sf; Ns=120f/P';
 }else if((m=match('An ideal single[- ]phase full[- ]wave diode bridge supplies a purely resistive load from a '+n+'[- ]V RMS sinusoidal source\\. No smoothing capacitor is connected\\. Find the average DC output voltage'))){
  topic='Full wave rectifier';v=2*Math.SQRT2*+m[1]/Math.PI;u='V';formula='Vavg=2√2 Vrms/π';
 }else return null;
 if(!Number.isFinite(v))return hold('Nonfinite result');
 const scales={kA:1000,A:1,kW:1000,W:1,kvar:1000,var:1,kPa:1000,Pa:1,V:1,Hz:1,'%':1},family={kA:'A',A:'A',kW:'W',W:'W',kvar:'var',var:'var',kPa:'Pa',Pa:'Pa',V:'V',Hz:'Hz','%':'%'};
 const parsed=opts.map(o=>{if(u===''){const m=o.text.match(/^(\d+)\s*\/\s*(\d+)$/);return m&&+m[2]>0?{...o,val:+m[1]/+m[2],tol:1e-10}:null;}const m=o.text.match(/^([+-]?\d+(?:\.\d+)?)\s*([A-Za-z%]+)$/);if(!m||family[m[2]]!==family[u])return null;const k=scales[m[2]]/scales[u];return {...o,val:+m[1]*k,tol:.5*10**(-(m[1].split('.')[1]||'').length)*k};});
 if(parsed.some(x=>!x))return hold('Unsupported printed choice format');
 const hits=parsed.filter(x=>Math.abs(x.val-v)<=x.tol+1e-10),result=Number(v.toPrecision(10))+(u?' '+u:'');
 return {...problem,subject,itemType:'FORMULA',scanStatus:'OK',answer:hits.length===1?hits[0].letter+'. '+hits[0].text:'No matching unique option — calculated '+result,calculationChecked:true,reviewRequired:hits.length!==1,reasoningTopic:topic,formula,steps:'Required: '+topic+'\nFormula: '+formula+'\nCalculated: '+result,calculator:result,keypoints:'Independent calculation from supplied text.',shortcut:'N/A',distractors:[],calculationSource:'owner-quantity-guard'};
}
export function ownerQuantityGuard(problem){const original=problem.question;const input={...problem,question:normalizeOwnerQuantityText(original)};const r=solveOwnerQuantity(input)||solveOwnerMore(input);if(!r)return null;const marks=[...String(original).matchAll(/(?:^|\n)\s*([A-D])[.)]\s+/g)];const letter=r.answer.match(/^([A-D])\./)?.[1];if(letter&&marks.length===4){const i=marks.findIndex(m=>m[1]===letter);r.answer=letter+'. '+String(original).slice(marks[i].index+marks[i][0].length,marks[i+1]?.index??String(original).length).trim();}return {...r,question:original};}
