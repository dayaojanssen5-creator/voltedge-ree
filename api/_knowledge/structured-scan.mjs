const engine=(function createStructuredEngine(){
 const units={kV:['V',1e3],V:['V',1],mV:['V',.001],A:['A',1],mA:['A',.001],'Ω':['ohm',1],'kΩ':['ohm',1e3],ohm:['ohm',1],ohms:['ohm',1],W:['W',1],kW:['W',1e3],MW:['W',1e6],VA:['VA',1],kVA:['VA',1e3],var:['var',1],kvar:['var',1e3],rpm:['rpm',1],h:['h',1],hours:['h',1],Wh:['Wh',1],kWh:['Wh',1e3],K:['K',1],J:['J',1],kJ:['J',1e3],'%':['ratio',.01],m:['m',1],mm:['m',.001],cm:['m',.01],m2:['area',1],'m²':['area',1],'W/m2':['irradiance',1],'W/m²':['irradiance',1],'N·m':['torque',1],Pa:['Pa',1],kPa:['Pa',1e3],MPa:['Pa',1e6],pesos:['money',1],PHP:['money',1]};
 const N='[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][+-]?\\d+)?',ur=Object.keys(units).sort((a,b)=>b.length-a.length).join('|');
 const positive=(...v)=>v.every(x=>Number.isFinite(x)&&x>0);
 const oneMatch=(s,re)=>{const a=[...s.matchAll(re)];return a.length===1?a[0]:null;};
 const qty=s=>[...s.matchAll(new RegExp('(?<![\\p{L}\\p{N}.])('+N+')\\s*('+ur+')(?![\\p{L}\\p{N}²³/])','gu'))].map(m=>({at:m.index,end:m.index+m[0].length,evidence:m[0],unit:m[2],kind:units[m[2]][0],si:+m[1]*units[m[2]][1]}));
 function input(model,target,subject,unit,fields){return {model,target,subject,unit,given:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.si])),evidence:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.evidence]))};}
 function interpret(stem){
 const s=String(stem||'').trim().replace(/^\d+[.)]\s+/,'').replace(/[−–]/g,'-');
 if(s.length>1200||/\b(?:diagram|figure|shown below|shown above|unreadable|unclear|except|not|incorrect|false|unknown)\b/i.test(s))return null;
 const requests=[...s.matchAll(/\b(?:find|determine|calculate|compute|what (?:is|are|percentage|capacitor)|how much)\b/gi)];
 if(requests.length!==1)return null;
 const data=s.slice(0,requests[0].index),ask=s.slice(requests[0].index),q=qty(data);
 if(qty(ask).length)return null;
 const kind=k=>q.filter(x=>x.kind===k);
 const one=k=>kind(k).length===1?kind(k)[0]:null;
 const used=f=>Object.values(f).every(Boolean)&&new Set(Object.values(f)).size===q.length;
 const labeled=(k,re)=>{const a=kind(k).filter(x=>re.test(data.slice(Math.max(0,x.at-70),x.at)));return a.length===1?a[0]:null;};
 const pfm=oneMatch(data,/(?:power factor|\bPF)\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)(?!\d|\.\d)/gi)||oneMatch(data,/(\d+(?:\.\d+)?)\s+(?:lagging|leading)\s*(?:PF|power factor)/gi);
 const pf=pfm?{si:+pfm[1],evidence:pfm[0]}:null;
 const noExtra=(extra=[])=>{let v=data;const spans=[...q.map(x=>[x.at,x.end]),...extra.map(x=>[x.index,x.index+x[0].length])].sort((a,b)=>b[0]-a[0]);for(const [a,b] of spans)v=v.slice(0,a)+' '.repeat(b-a)+v.slice(b);return !/\d/.test(v);};
 const target=a=>{const v=a.filter(x=>x[1].test(ask));return v.length===1?v[0]:null;};
 if(/\bresistor\b/i.test(data)&&/\b(?:single|ideal|ohmic|DC)\b/i.test(data)&&!/series|parallel|network|induct|capacit|\bAC\b|peak|temperature|dependent|nonlinear|other|second/i.test(data)){
 const t=target([['v',/\bvoltage\b/i,'V'],['i',/\bcurrent\b/i,'A'],['r',/\bresistance\b/i,'ohm'],['p',/\bpower\b/i,'W']]);if(!t||!noExtra()||q.length!==2)return null;
 const f={};for(const [k,u] of [['v','V'],['i','A'],['r','ohm'],['p','W']]){const v=one(u);if(v)f[k]=v;}
 if(Object.keys(f).length===2&&!f[t[0]]&&positive(...Object.values(f).map(x=>x.si)))return input('dc',t[0],'EE',t[2],f);
 }
 if(/\bseries RLC\b/i.test(data)&&/impedance/i.test(ask)&&/magnitude/i.test(ask)&&!/parallel|damped|frequency|quality factor|bandwidth/i.test(data)){
 const f={r:labeled('ohm',/(?:\bR|resistance)\s*(?:=|is|of|:)?\s*$/i),xl:labeled('ohm',/(?:\bX[_ ]?L|inductive reactance)\s*(?:=|is|of|:)?\s*$/i),xc:labeled('ohm',/(?:\bX[_ ]?C|capacitive reactance)\s*(?:=|is|of|:)?\s*$/i)};
 if(used(f)&&noExtra()&&positive(...Object.values(f).map(x=>x.si)))return input('rlc','z','EE','ohm',f);
 }
 if(/\bbalanced\b/i.test(data)&&/\bthree.phase\b/i.test(data)&&/\bline\s+(?:to.line\s+)?voltage\b/i.test(data)&&/\bline\s+current\b/i.test(data)&&/\bRMS\b/i.test(data)&&/lagging/i.test(data)&&!/leading|phase voltage|phase current|unbalanced|harmonic/i.test(data)&&pf&&pf.si>0&&pf.si<=1){
 const t=target([['p',/\b(?:real|active) power\b/i,'W'],['s',/\bapparent power\b/i,'VA'],['q',/\breactive power\b/i,'var']]),f={v:one('V'),i:one('A')};
 if(t&&used(f)&&noExtra([pfm])&&positive(f.v.si,f.i.si))return input('threePhase',t[0],'EE',t[2],{...f,pf});
 }
 if(/\bbattery\b/i.test(data)&&/constant\s+current/i.test(data)&&/nominal\s+voltage/i.test(data)&&!/variable|loss|efficiency|discharge curve/i.test(data)&&/energy/i.test(ask)){
 const f={i:one('A'),t:one('h'),v:one('V')};if(used(f)&&noExtra()&&positive(...Object.values(f).map(x=>x.si)))return input('battery','energy','EE','Wh',f);
 }
 if(/\b(?:induction machine|induction motor|steady motor)\b/i.test(data)&&!/shaft|efficiency|generator|braking|starting|mechanical losses/i.test(data)){
 const f={ns:labeled('rpm',/synchronous speed\s*(?:is|of|=|:)?\s*$/i),nr:labeled('rpm',/rotor speed\s*(?:is|of|=|:)?\s*$/i),pg:labeled('W',/air.gap power\s*(?:is|of|=|:)?\s*$/i)},t=target([['pc',/rotor (?:copper|I²R) loss/i,'W'],['pm',/developed mechanical power/i,'W']]);
 if(t&&used(f)&&noExtra()&&positive(...Object.values(f).map(x=>x.si))&&f.nr.si<f.ns.si)return input('induction',t[0],'EE',t[2],f);
 }
 if(/heat engine/i.test(data)&&/\b(?:reversible|reversibly|Carnot)\b/i.test(data)&&!/refrigerator|heat pump|irreversible/i.test(data)&&/efficiency|percentage of absorbed heat becomes work/i.test(ask)&&q.length===2&&kind('K').length===2&&noExtra()){
 const [a,b]=kind('K').sort((x,y)=>y.si-x.si);if(positive(a.si,b.si)&&a.si>b.si)return input('carnot','eta','ESAS','ratio',{th:a,tc:b});
 }
 if(/\b(?:PV panel|solar cell)\b/i.test(data)&&/\bsteady\b/i.test(data)&&/efficiency/i.test(ask)&&!/losses|varying|peak/i.test(data)){
 const f={g:one('irradiance'),a:one('area'),p:one('W')};if(used(f)&&noExtra()&&positive(...Object.values(f).map(x=>x.si))&&f.p.si<=f.g.si*f.a.si)return input('solar','eta','ESAS','ratio',f);
 }
 if(/\bsolid\b/i.test(data)&&/\b(?:round|circular)\b/i.test(data)&&/\bshaft\b/i.test(data)&&/torsional shear stress/i.test(ask)&&!/hollow|yield|combined|bending|keyway/i.test(data)){
 const f={d:labeled('m',/diameter\s*(?:of|is|=|:)?\s*$/i),t:one('torque')};if(used(f)&&noExtra()&&positive(...Object.values(f).map(x=>x.si)))return input('shaft','stress','ESAS','Pa',f);
 }
 if(/capacitor bank/i.test(data)&&/\b(?:unity|1(?:\.0+)?)\b/i.test(data)&&/lagging/i.test(data)&&/without changing real power/i.test(data)&&/capacitor rating/i.test(ask)&&pf&&pf.si>0&&pf.si<=1){
 const f={s:one('VA')};if(used(f)&&noExtra([pfm])&&positive(f.s.si))return input('correction','qc','EE','var',{...f,pf});
 }
 return null;
 }
 function calculate(x){
 if(!x||typeof x.given!=='object')return null;const g=x.given;let value,formula;
 switch(x.model){
 case 'dc':{const {v,i,r,p}=g;const keys=Object.keys(g).sort().join(',');const f={v:{'i,r':()=>i*r,'i,p':()=>p/i,'p,r':()=>Math.sqrt(p*r)},i:{'r,v':()=>v/r,'p,v':()=>p/v,'p,r':()=>Math.sqrt(p/r)},r:{'i,v':()=>v/i,'i,p':()=>p/(i*i),'p,v':()=>v*v/p},p:{'i,v':()=>v*i,'i,r':()=>i*i*r,'r,v':()=>v*v/r}};const fn=f[x.target]?.[keys];if(!fn||!positive(...Object.values(g)))return null;value=fn();formula='V=IR; P=VI; P=I²R; P=V²/R';break;}
 case 'rlc':if(x.target!=='z'||!positive(g.r,g.xl,g.xc))return null;value=Math.hypot(g.r,g.xl-g.xc);formula='|Z|=√(R²+(XL−XC)²)';break;
 case 'threePhase':if(!positive(g.v,g.i,g.pf)||g.pf>1)return null;{const a=Math.sqrt(3)*g.v*g.i;value={p:a*g.pf,s:a,q:a*Math.sqrt(1-g.pf*g.pf)}[x.target];formula='S=√3 VL IL; P=S·PF; Q=S√(1−PF²)';}break;
 case 'battery':if(x.target!=='energy'||!positive(g.i,g.t,g.v))return null;value=g.i*g.t*g.v;formula='E=VIt (Wh)';break;
 case 'induction':if(!positive(g.ns,g.nr,g.pg)||g.nr>=g.ns)return null;{const slip=1-g.nr/g.ns;value={pc:g.pg*slip,pm:g.pg*(1-slip)}[x.target];formula='s=(Ns−Nr)/Ns; Pcu=sPg; Pm=(1−s)Pg';}break;
 case 'carnot':if(x.target!=='eta'||!positive(g.th,g.tc)||g.th<=g.tc)return null;value=1-g.tc/g.th;formula='η=1−Tc/Th';break;
 case 'solar':if(x.target!=='eta'||!positive(g.g,g.a,g.p)||g.p>g.g*g.a)return null;value=g.p/(g.g*g.a);formula='η=Pout/(G·A)';break;
 case 'shaft':if(x.target!=='stress'||!positive(g.d,g.t))return null;value=16*g.t/(Math.PI*g.d**3);formula='τmax=16T/(πd³)';break;
 case 'correction':if(x.target!=='qc'||!positive(g.s,g.pf)||g.pf>1)return null;value=g.s*Math.sqrt(1-g.pf*g.pf);formula='Qc=S√(1−PF²) at unity final PF';break;
 default:return null;
 }
 return Number.isFinite(value)?{value,formula}:null;
 }
 function matchChoice(problem,x,result){
 const q=String(problem.question||''),opts=[...q.matchAll(/(?:^|\n)\s*([A-D])[.)]\s*([^\n]+)/g)];
 if(opts.map(m=>m[1]).join('')!=='ABCD'||!result)return null;
 const parsed=opts.map(m=>{const a=m[2].trim().match(new RegExp('^('+N+')\\s*('+ur+')$','u'));if(!a||units[a[2]][0]!==x.unit)return null;const [mant,exponent='0']=a[1].toLowerCase().split('e');const tol=.5*10**(+exponent-(mant.split('.')[1]||'').length)*units[a[2]][1];return {letter:m[1],text:m[2].trim(),value:+a[1]*units[a[2]][1],tol};});
 if(parsed.some(v=>!v))return null;
 const hits=parsed.filter(v=>Math.abs(v.value-result.value)<=v.tol+1e-10*Math.max(1,Math.abs(result.value)));
 const answer=hits.length===1?hits[0].letter+'. '+hits[0].text:'No unique correct option — calculated '+result.value.toPrecision(8)+' '+x.unit;
 return {...problem,subject:x.subject,itemType:'FORMULA',scanStatus:'OK',answer,calculationChecked:true,reviewRequired:hits.length!==1,reasoningTopic:x.model+' structured quantities',formula:result.formula,steps:'Given: '+JSON.stringify(x.evidence)+'\n'+result.formula+'\nCalculated: '+result.value.toPrecision(8)+' '+x.unit,calculator:result.formula,keypoints:'Unit-normalized values; exact source evidence retained.',shortcut:'N/A',distractors:[]};
 }
 function solve(problem){const q=String(problem.question||''),first=q.search(/(?:^|\n)\s*A[.)]\s+/);if(first<0)return null;const x=interpret(q.slice(0,first));return x?matchChoice(problem,x,calculate(x)):null;}
 return {interpret,calculate,matchChoice,solve};
})();
export const interpretStructuredScan=engine.interpret;
export const calculateStructuredScan=engine.calculate;
export const matchStructuredChoice=engine.matchChoice;
export const solveStructuredScan=engine.solve;
