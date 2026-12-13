// Owner experimental rules. Exact supported configurations only; never infer missing values.
const N='(\\d+(?:\\.\\d+)?)';
const num=(s,re)=>{const m=s.match(re);return m?Number(m[1]):NaN;};
const rx=(suffix)=>new RegExp(N+'\\s*'+suffix,'i');
const complex=(s)=>[...s.matchAll(/(\d+(?:\.\d+)?)\s*([+−-])\s*j\s*(\d+(?:\.\d+)?)/gi)].map(m=>[+m[1],(m[2]==='+'?1:-1)*+m[3]]);
const pf=(s)=>[...s.matchAll(/(?:\b0?\.\d+|\b1\.0+)\s*(?:lagging|leading)/gi)].map(m=>({v:parseFloat(m[0]),sign:/leading/i.test(m[0])?-1:1}));
function choicesOf(q){const m=[...q.matchAll(/(?:^|\s)([A-D])[.)]\s+/g)].slice(-4);if(m.map(x=>x[1]).join('')!=='ABCD')return [];return m.map((x,i)=>({letter:x[1],start:x.index,text:q.slice(x.index+x[0].length,m[i+1]?.index??q.length).trim()}));}
const rules=[

{topic:'Transformer approximate regulation',match:s=>/transformer/i.test(s)&&/voltage regulation/i.test(s)&&/approximate/i.test(s)&&/single.phase/i.test(s)&&/full.load/i.test(s)&&/referred to (?:the )?high.voltage/i.test(s),solve:s=>{
 const kva=num(s,rx('[- ]?kVA\\b')),v=s.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*[- ]?V\b/i),z=complex(s),p=pf(s);
 if(!(kva>0)||!v||!(+v[1]>+v[2]&&+v[2]>0)||z.length!==1||p.length!==1||!(p[0].v>0&&p[0].v<=1))return;
 const i=kva*1000/+v[1], [r,x]=z[0],cos=p[0].v,sin=p[0].sign*Math.sqrt(1-cos*cos);
 return {value:100*i*(r*cos+x*sin)/+v[1],unit:'%',formula:'VR%=100 I(R cosθ + X sinθ)/V',given:'S = '+kva+' kVA; V_H = '+v[1]+' V; R = '+r+' Ω; X = '+x+' Ω; PF = '+cos,steps:'Rated HV current = '+i.toFixed(6)+' A. Use signed sinθ = '+sin.toFixed(6)+' for the specified PF; calculate approximate voltage drop on HV side.',check:'All quantities are on the same reference winding.'};}},
{topic:'Balanced delta real power',match:s=>/balanced/i.test(s)&&/delta/i.test(s)&&/total real power/i.test(s)&&/impedance/i.test(s)&&!/unbalanced|source impedance|parallel|series/i.test(s),solve:s=>{
 const z=complex(s),v=num(s,rx('[- ]?V\\b'));if(z.length!==1||!(v>0)||!/each branch|per branch|per phase/i.test(s))return;
 const [r,x]=z[0];if(!(r>0))return;const i=v/Math.hypot(r,x);
 return {value:3*i*i*r/1e6,unit:'MW',formula:'P=3V_L²R/(R²+X²)',given:'V_L = '+v+' V; R = '+r+' Ω; X = '+x+' Ω',steps:'Branch current = '+i.toFixed(6)+' A; multiply branch I²R by three and convert W to MW.',check:'Cross-check with √3 V_L I_L cosθ; delta phase voltage equals line voltage.'};}},
{topic:'Transposed line inductance',match:s=>/transposed/i.test(s)&&/inductance/i.test(s)&&/per phase/i.test(s)&&/GMR/i.test(s)&&/spacing/i.test(s)&&!/bundle|double.circuit/i.test(s),solve:s=>{
 const d=s.match(/(?:spacing|spacings|distances)\s*(?:of|are|=|:)?\s*(\d+(?:\.\d+)?)\s*(?:m\s*)?,\s*(\d+(?:\.\d+)?)\s*(?:m\s*)?(?:,?\s*and|,)\s*(\d+(?:\.\d+)?)\s*m\b/i),g=num(s,/\bGMR\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)\s*m\b/i);
 if(!d||!(g>0)||d.slice(1).some(x=>!(+x>g)))return;
 const gm=Math.cbrt(+d[1]*+d[2]*+d[3]);return {value:.2*Math.log(gm/g),unit:'mH/km',formula:'L=0.2 ln(GMD/GMR) mH/km',given:'Spacings = '+d.slice(1).join(', ')+' m; GMR = '+g+' m',steps:'GMD = '+gm.toFixed(8)+' m; use natural logarithm of GMD/GMR.',check:'GMR is already the effective radius; do not multiply it by 0.7788 again.'};}},
{topic:'Ordinary sinking fund deposit',match:s=>/annual deposit/i.test(s)&&/end of each year/i.test(s)&&/accumulate/i.test(s)&&/compounded annually/i.test(s)&&!/initial deposit|beginning|monthly|withdraw/i.test(s),solve:s=>{
 const f=s.match(/accumulate\s*(?:₱|PHP|P)\s*([\d,]+(?:\.\d+)?)/i),n=num(s,rx('years?\\b')),p=num(s,rx('%'));
 if(!f||!(n>0&&Number.isInteger(n)&&p>0))return;const F=Number(f[1].replace(/,/g,'')),i=p/100;
 return {subject:'ESAS',value:F*i/Math.expm1(n*Math.log1p(i)),unit:'PHP',formula:'A=Fi/((1+i)^n−1)',given:'F = ₱'+F+'; i = '+p+'%; n = '+n+' years',steps:'Use ordinary annuity future-worth relation F=A((1+i)^n−1)/i; rearrange for A.',check:'Deposits occur at the end of each year; substitute A back into future-worth relation.'};}},

{topic:'Balanced delta line current',match:s=>/balanced/i.test(s)&&/delta/i.test(s)&&/line current/i.test(s)&&/impedance/i.test(s)&&!/unbalanced|parallel|series|source impedance|phase current and/i.test(s),solve:s=>{
 const z=complex(s),v=num(s,rx('(?:-\\s*)?V\\b'));if(z.length!==1||!(v>0)||! /(?:per branch|per phase|each branch)/i.test(s))return;
 const [r,x]=z[0],mag=Math.hypot(r,x),i=v/mag;
 return {value:Math.sqrt(3)*i,unit:'A',formula:'I_L=√3 V_L/|Z_φ|',given:'V_L = '+v+' V; Z_φ = '+r+' + j('+x+') Ω',steps:'Balanced delta: V_phase = V_line. |Z| = '+mag+' Ω; phase current = '+i.toFixed(6)+' A; multiply by √3.',check:'Line current is √3 times branch current; do not use the wye relationship.'};}},
{topic:'Parallel AC current',match:s=>/parallel/i.test(s)&&/total (?:supply |line )?current/i.test(s)&&/impedance|Z\s*_?\s*[12]/i.test(s)&&!/three.phase|delta|wye|series|source impedance/i.test(s),solve:s=>{
 const z=complex(s),v=num(s,rx('V\\b'));if(z.length!==2||!(v>0)||z.some(([r,x])=>r*r+x*x===0))return;
 const currents=z.map(([r,x])=>[v*r/(r*r+x*x),-v*x/(r*r+x*x)]),a=currents[0][0]+currents[1][0],b=currents[0][1]+currents[1][1];
 return {value:Math.hypot(a,b),unit:'A',formula:'I=V/Z₁+V/Z₂',given:'V = '+v+' V; Z₁ = '+z[0].join(', ')+' Ω; Z₂ = '+z[1].join(', ')+' Ω (real, imaginary)',steps:'Compute each branch current as a complex number; sum real and imaginary parts: '+a.toFixed(6)+' + j('+b.toFixed(6)+') A. Take magnitude.',check:'Parallel branch currents must be added as phasors, not magnitudes.'};}},
{topic:'Y-connected alternator internal voltage',match:s=>/alternator|synchronous generator/i.test(s)&&/Y.connected|wye.connected|star.connected/i.test(s)&&/internal generated line voltage/i.test(s)&&/armature resistance (?:is )?negligible|neglect armature resistance/i.test(s),solve:s=>{
 const v=num(s,rx('(?:-\\s*)?V\\b')),i=num(s,rx('A\\b')),x=num(s,rx('(?:Ω|ohms?)')),p=pf(s);if(!(v>0&&i>0&&x>0)||p.length!==1||!(p[0].v>0&&p[0].v<=1))return;
 const c=p[0].v,si=p[0].sign*Math.sqrt(1-c*c),a=v/Math.sqrt(3)+x*i*si,b=x*i*c;
 return {value:Math.sqrt(3)*Math.hypot(a,b),unit:'V',formula:'E_φ=V_L/√3+jX_s I_a; E_L=√3|E_φ|',given:'V_L = '+v+' V; I_a = '+i+' A; X_s = '+x+' Ω; PF = '+c,steps:'Generator phasor relation: E_phase = '+a.toFixed(6)+' + j'+b.toFixed(6)+' V. Convert its magnitude to line voltage.',check:'Generator adds jXsI; lagging current has negative phase angle. Convert phase to line only at the end.'};}},
{topic:'Inverse-time overcurrent relay',match:s=>/overcurrent relay/i.test(s)&&/pickup/i.test(s)&&/TMS/i.test(s)&&/0?\.14/.test(s)&&/0?\.02/.test(s),solve:s=>{
 const ct=s.match(/(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)/),pick=num(s,/pickup(?:\s+current)?(?:\s+of|\s+is|\s*=)?\s*(\d+(?:\.\d+)?)\s*A/i),tms=num(s,/\bTMS\s*(?:=|of|is)?\s*(\d*\.?\d+)/i),fault=num(s,/(?:primary fault(?:\s+current)?|fault current)(?:\s+of|\s+is|\s*=)?\s*(\d+(?:\.\d+)?)\s*A/i);
 if(!ct||!(+ct[1]>0&&+ct[2]>0&&pick>0&&tms>0&&fault>0)||!/primary fault/i.test(s)||!/0?\.14\s*(?:[×*]\s*)?\(?\s*TMS/i.test(s)||!/M\s*(?:\^|\*\*)\s*\{?0?\.02\}?\s*[-−]\s*1/i.test(s))return;
 const sec=fault*+ct[2]/+ct[1],m=sec/pick;if(!(m>1))return;
 return {value:.14*tms/(Math.pow(m,.02)-1),unit:'s',formula:'t=0.14 TMS/(M^0.02−1)',given:'CT = '+ct[1]+':'+ct[2]+'; pickup = '+pick+' A; TMS = '+tms+'; primary fault = '+fault+' A',steps:'Secondary fault current = '+sec+' A; M = '+m+'; substitute in the explicitly supplied curve.',check:'Pickup and fault current must be referred to the same CT secondary.'};}},
{topic:'Lagging power factor correction',match:s=>/power factor|\bPF\b|\blagging\b/i.test(s)&&/capacitor[- ]bank|reactive power|compensation/i.test(s)&&!/leading|capacitance|current required/i.test(s),solve:s=>{
 const m=s.match(/(\d+(?:\.\d+)?)\s*[- ]?\s*(MW|kW)\b/i),f=pf(s);if(!m||!(+m[1]>0)||f.length!==2||!(f[0].v>0&&f[1].v>f[0].v&&f[1].v<=1))return;
 const p=+m[1],unit=m[2].toLowerCase()==='mw'?'Mvar':'kvar',t=c=>Math.sqrt(1-c*c)/c;
 return {value:p*(t(f[0].v)-t(f[1].v)),unit,formula:'Q_c=P(tan θ₁−tan θ₂)',given:'P = '+p+' '+m[2]+'; PF₁ = '+f[0].v+'; PF₂ = '+f[1].v,steps:'Compute tan θ = √(1−PF²)/PF for each condition; subtract final reactive demand from initial reactive demand.',check:'Fixed real power and lagging PF correction; voltage is not needed for reactive power.'};}},
{topic:'Ideal supply transformer terminal fault',match:s=>/three[- ]phase/i.test(s)&&/transformer/i.test(s)&&/fault current/i.test(s)&&/secondary terminal/i.test(s)&&/ideal primary supply/i.test(s)&&/symmetrical/i.test(s)&&!/ground|line.to.line fault|additional impedance/i.test(s),solve:s=>{
 const kva=num(s,rx('[- ]?kVA\\b')),v=num(s,rx('[- ]?V\\b')),z=num(s,/(\d+(?:\.\d+)?)\s*%\s*impedance/i);
 if(!(kva>0&&v>0&&z>0)||!/line.to.line/i.test(s)||!/RMS/i.test(s)||/asymmetrical|unsymmetrical/i.test(s))return;
 const i=kva*1000/(Math.sqrt(3)*v);
 return {value:i/(z/100)/1000,unit:'kA',formula:'I_fault=S/(√3 V_LL Z_pu)',given:'S = '+kva+' kVA; V_LL = '+v+' V; Z = '+z+'%',steps:'Rated current = '+i.toFixed(6)+' A; divide by per-unit transformer impedance and convert to kA.',check:'Balanced terminal fault with ideal primary supply; use RMS line quantities.'};}}
];

/* Reusable, explicit-input numerical methods. Select using the requested quantity,
   topology and required givens, never choice text or previously seen answers. */
const quantity=(s,re)=>{const m=[...s.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))];return m.length===1?Number(m[0][1]):NaN;};
const positive=(...v)=>v.every(x=>Number.isFinite(x)&&x>0);
const requested=(s,re)=>{const m=[...s.matchAll(/\b(?:find|calculate|determine|compute|what is|what are|evaluate|obtain)\b/gi)];return m.length===1&&re.test(s.slice(m[0].index));};
const result=(value,unit,formula,given,steps,check,subject='EE')=>({value,unit,formula,given,steps,check,subject});
const wordsToNumber=s=>{const names=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];return /^\d+$/.test(s)?Number(s):names.indexOf(s.toLowerCase());};
const frequency=(s)=>quantity(s,/(\d+(?:\.\d+)?)\s*[- ]?\s*Hz\b/gi);
const volts=(s)=>quantity(s,/(\d+(?:\.\d+)?)\s*[- ]?\s*V\b/gi);
const extraRules=[
{topic:'Resistive electrical power',match:s=>/\bresistor\b/i.test(s)&&/\bacross (?:it|the resistor)\b/i.test(s)&&requested(s,/\b(?:power (?:dissipated|consumed)|dissipated power|resistor power)\b/i)&&!/parallel|series|temperature|reactance|other resistor|peak|puls/i.test(s),solve:s=>{
 const v=volts(s),r=quantity(s,/(\d+(?:\.\d+)?)\s*(?:Ω|ohms?\b)/gi);
 if(!positive(v,r))return;
 return result(v*v/r,'W','P=V²/R','V = '+v+' V; R = '+r+' Ω','I=V/R='+v/r+' A; P=VI.','Use voltage across the resistor, not supply voltage of a different network.');}},
{topic:'Induction motor slip',match:s=>/induction motor/i.test(s)&&requested(s,/\b(?:slip(?:\s+in percent|\s+percentage)?|percentage slip|percent slip)\b/i)&&!/rotor frequency|synchronous speed and|generator|plugging|braking/i.test(s),solve:s=>{
 const f=frequency(s),p=quantity(s,/(\d+)\s*[- ]?\s*poles?\b/gi),n=quantity(s,/(\d+(?:\.\d+)?)\s*rpm\b/gi);
 if(!positive(f,p,n)||p%2!==0||p<2||n>=120*f/p)return;
 if(!/\bpercent(?:age)?\b|%/.test(s))return;
 const ns=120*f/p;return result(100*(ns-n)/ns,'%','s%=(N_s−N_r)/N_s×100','f = '+f+' Hz; poles = '+p+'; Nr = '+n+' rpm','Ns=120f/p='+ns+' rpm; calculate speed difference divided by Ns.','Use pole count, not pole pairs; slip as fraction before percent conversion.');}},
{topic:'Induction rotor frequency',match:s=>/induction motor/i.test(s)&&requested(s,/\b(?:rotor frequency|rotor current frequency|frequency of rotor current)\b/i)&&!/generator|plugging|braking/i.test(s),solve:s=>{
 const f=frequency(s),p=quantity(s,/\bslip\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)\s*%/gi);
 if(!positive(f,p)||p>100)return;
 return result(f*p/100,'Hz','f_r=sf','f = '+f+' Hz; s = '+p+'%','Convert percent slip to '+p/100+' then multiply by supply frequency.','Rotor electrical frequency is not mechanical shaft frequency.');}},
{topic:'Ideal series RLC resonant frequency',match:s=>/\bseries RLC\b/i.test(s)&&requested(s,/\bresonan(?:t|ce) frequency\b/i)&&!/parallel|damped|nonideal|parasitic|bandwidth|quality factor/i.test(s),solve:s=>{
 const l=[...s.matchAll(/(\d+(?:\.\d+)?)\s*(mH|µH|μH|uH|H)\b/g)],c=[...s.matchAll(/(\d+(?:\.\d+)?)\s*(µF|μF|uF|mF|nF|pF|F)\b/g)];
 if(l.length!==1||c.length!==1)return;const L=+l[0][1]*({H:1,mH:1e-3,'µH':1e-6,'μH':1e-6,uH:1e-6}[l[0][2]]),C=+c[0][1]*({F:1,mF:1e-3,'µF':1e-6,'μF':1e-6,uF:1e-6,nF:1e-9,pF:1e-12}[c[0][2]]);
 if(!positive(L,C))return;return result(1/(2*Math.PI*Math.sqrt(L*C)),'Hz','f_r=1/(2π√LC)','L = '+L+' H; C = '+C+' F','Convert to H and F, then use ideal series resonance.','Reactances cancel at resonance; angular frequency differs by 2π.');}},
{topic:'Hydroelectric net output power',match:s=>/hydroelectric|hydropower/i.test(s)&&/net head/i.test(s)&&requested(s,/\b(?:output power|power output|electrical power output|electrical output power)\b/i)&&!/gross head|pump|multiple turbines/i.test(s),solve:s=>{
 const h=quantity(s,/net head\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)\s*m\b/gi),q=quantity(s,/(?:flow(?: rate)?|discharge)\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)\s*m(?:³|\^3|3)\/s\b/gi),e=quantity(s,/efficiency\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)\s*%/gi),rho=quantity(s,/(?:water )?density\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)\s*kg\/m(?:³|\^3|3)/gi),g=quantity(s,/\bg\s*(?:=|is)\s*(\d+(?:\.\d+)?)\s*m\/s(?:²|\^2|2)/gi);
 if(!positive(h,q,e,rho,g)||e>100)return;
 return result(rho*g*q*h*e/100/1000,'kW','P=ρgQH_netη','ρ='+rho+' kg/m³; g='+g+' m/s²; Q='+q+' m³/s; H='+h+' m; η='+e/100,'Compute hydraulic watts, multiply efficiency, divide by 1000.','Net head already excludes hydraulic head loss; no additional assumed loss.');}},
{topic:'Per-unit impedance base conversion',match:s=>/\bimpedance\b/i.test(s)&&/\bpu\b/i.test(s)&&requested(s,/\b(?:new impedance|impedance on (?:the )?new base|new per.unit impedance)\b/i)&&!/actual ohms|different winding|transformer ratio/i.test(s),solve:s=>{
 const z=quantity(s,/(\d+(?:\.\d+)?)\s*pu\b/gi),mv=[...s.matchAll(/(\d+(?:\.\d+)?)\s*MVA\b/gi)],kv=[...s.matchAll(/(\d+(?:\.\d+)?)\s*kV\b/gi)];
 const req=s.search(/\b(?:find|calculate|determine|compute|what is|obtain)\b/i);
 if(!positive(z)||mv.length!==2||kv.length!==2||req<0||!(mv[0].index<req&&kv[0].index<req&&mv[1].index>req&&kv[1].index>req))return;
 const [m1,m2]=mv.map(x=>+x[1]),[v1,v2]=kv.map(x=>+x[1]);if(!positive(m1,m2,v1,v2))return;
 return result(z*(m2/m1)*(v1/v2)**2,'pu','Z_new=Z_old(S_new/S_old)(V_old/V_new)²','Z='+z+' pu; old='+m1+' MVA, '+v1+' kV; new='+m2+' MVA, '+v2+' kV','Convert the existing per-unit impedance using the old-to-new voltage ratio squared.','MVA ratio is new/old; voltage ratio is old/new.');}},
{topic:'Stored capacitor energy',match:s=>/\bcapacitor\b/i.test(s)&&requested(s,/\b(?:stored energy|energy stored|energy in the capacitor)\b/i)&&!/bank|parallel|series|discharg|dielectric insertion|voltage change/i.test(s),solve:s=>{
 const v=volts(s),c=[...s.matchAll(/(\d+(?:\.\d+)?)\s*(µF|μF|uF|mF|nF|pF|F)\b/g)];if(c.length!==1)return;
 const C=+c[0][1]*({F:1,mF:1e-3,'µF':1e-6,'μF':1e-6,uF:1e-6,nF:1e-9,pF:1e-12}[c[0][2]]);
 if(!positive(v,C))return;return result(.5*C*v*v,'J','W=½CV²','C='+C+' F; V='+v+' V','Convert capacitance to farads, square voltage, multiply by C/2.','Do not use power or charge formula in place of energy.');}},
{topic:'Ideal transformer turns ratio voltage',match:s=>/\btransformer\b/i.test(s)&&requested(s,/\b(?:ideal secondary voltage|secondary voltage of (?:an |the )?ideal transformer|secondary voltage)\b/i)&&/\bideal\b/i.test(s)&&!/three.phase|autotransformer|regulation|loaded|loss|taps/i.test(s),solve:s=>{
 const n1=quantity(s,/(\d+)\s*primary turns\b/gi),n2=quantity(s,/(\d+)\s*secondary turns\b/gi),v=quantity(s,/primary voltage\s*(?:is|of|=|:)?\s*(\d+(?:\.\d+)?)\s*V\b/gi);
 if(!positive(n1,n2,v))return;return result(v*n2/n1,'V','V₂=V₁N₂/N₁','N1='+n1+'; N2='+n2+'; V1='+v+' V','Multiply primary voltage by secondary/primary turns ratio.','Same ideal winding ratio; current ratio is inverse.');}},
{topic:'Series AC current magnitude',match:s=>/\bseries circuit\b/i.test(s)&&/\bimpedance\b/i.test(s)&&/\bRMS\b/i.test(s)&&requested(s,/\b(?:magnitude of (?:the )?current|current magnitude|RMS current)\b/i)&&!/three.phase|parallel|delta|wye|source impedance|additional|another|\bpeak\b|peak.to.peak/i.test(s),solve:s=>{
 const z=complex(s),v=volts(s);if(z.length!==1||!positive(v,Math.hypot(...z[0])))return;
 return result(v/Math.hypot(...z[0]),'A','|I|=V_rms/√(R²+X²)','Z='+z[0].join(', ')+' Ω; V='+v+' V RMS','Calculate complex impedance magnitude then divide RMS voltage.','Do not add resistance and reactance magnitudes directly.');}},
{topic:'Fair coin binomial probability',match:s=>/\bfair coin\b/i.test(s)&&requested(s,/\bprobability of exactly\b/i)&&!/at least|at most|conditional|given that|biased|different coin/i.test(s),solve:s=>{
 const n=s.match(/\b(?:tossed|flipped)\s+(\d+|[a-z]+)\s+times\b/i),k=s.match(/\bexactly\s+(\d+|[a-z]+)\s+(?:heads|tails)\b/i);if(!n||!k)return;const N=wordsToNumber(n[1]),K=wordsToNumber(k[1]);if(!(N>=1&&N<=100&&K>=0&&K<=N))return;
 let bin=1;for(let j=1;j<=K;j++)bin*= (N-j+1)/j;
 return result(bin*0.5**N,'','P(X=k)=C(n,k)(0.5)^n','n='+N+'; k='+K+'; p=0.5','Count arrangements using the binomial coefficient, multiply by probability of each sequence.','Exactly k is not a cumulative probability; assume independent fair tosses.','MATH');}},
{topic:'Single principal compound future value',match:s=>/\b(?:investment|principal|deposit)\b/i.test(s)&&/compounded annually/i.test(s)&&requested(s,/\b(?:future value|future worth|accumulated amount)\b/i)&&!/annual deposit|each year|monthly|beginning|withdraw|additional|annuity|payment|simple interest/i.test(s),solve:s=>{
 const p=[...s.matchAll(/(?:₱|PHP\s*|P(?=\d))\s*([\d,]+(?:\.\d+)?)/gi)],i=quantity(s,/(\d+(?:\.\d+)?)\s*%/gi),n=quantity(s,/(\d+(?:\.\d+)?)\s*years?\b/gi);if(p.length!==1)return;const P=Number(p[0][1].replace(/,/g,''));if(!positive(P,i,n)||!Number.isInteger(n))return;
 return result(P*(1+i/100)**n,'PHP','F=P(1+i)^n','P='+P+' PHP; i='+i+'%; n='+n,'Convert annual interest to a fraction and compound for n annual periods.','Single initial amount only; use annuity method for repeated deposits.','ESAS');}},
{topic:'Average speed for two equal distances',match:s=>/\b(?:equal distances|equal.distance legs|same distance)\b/i.test(s)&&requested(s,/\baverage speed\b/i)&&!/equal times|stop|rest|third|three legs|acceleration/i.test(s),solve:s=>{
 const v=[...s.matchAll(/(\d+(?:\.\d+)?)\s*km\/h\b/gi)];if(v.length!==2||!positive(+v[0][1],+v[1][1]))return;const [a,b]=v.map(x=>+x[1]);
 return result(2*a*b/(a+b),'km/h','v_avg=2v₁v₂/(v₁+v₂)','v1='+a+' km/h; v2='+b+' km/h; equal distances','Total distance 2d divided by elapsed time d/v1+d/v2.','Arithmetic mean is valid for equal times, not equal distances.','MATH');}}
];


// Owner ESAS and mathematics: select by named givens, target and applicability.
const named=(s,label,unit='')=>quantity(s,new RegExp(label+'\\s*(?:is|of|=|:)?\\s*([+-]?\\d+(?:\\.\\d+)?)\\s*'+unit,'gi'));
const money=(s,label)=>quantity(s,new RegExp(label+'\\s*(?:is|of|=|:)?\\s*(?:₱|PHP\\s*|P(?=\\d))\\s*(\\d+(?:\\.\\d+)?)','gi'));
const finite=(...v)=>v.every(Number.isFinite);
const sr=(subject,value,unit,formula,given,steps,check)=>({...result(value,unit,formula,given,steps,check,subject),signed:true});
const es=(...v)=>sr('ESAS',...v), ma=(...v)=>sr('MATH',...v);
const points2=s=>{const p=[...s.matchAll(/\(\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\)/g)];return p.length===2?p.map(x=>[+x[1],+x[2]]):null;};
const subjectRules=[
{topic:'Straight-line annual depreciation',match:s=>requested(s,/\b(?:annual straight.line depreciation|straight.line annual depreciation)\b/i)&&!/declining.balance|sum.of.years|partial year/i.test(s),solve:s=>{
 const p=money(s,'first cost'),v=money(s,'salvage value'),n=named(s,'useful life','years?\\b');if(!positive(p,n)||!finite(v)||v<0||v>p)return;return es((p-v)/n,'PHP','D=(FC−SV)/n','FC='+p+'; SV='+v+'; n='+n,'Subtract salvage value and divide by useful life.','Annual expense, not book value or declining balance.');}},
{topic:'Break-even quantity',match:s=>requested(s,/\bbreak.even (?:quantity|units|output)\b/i)&&!/multiple products|target profit|sales revenue/i.test(s),solve:s=>{
 const f=money(s,'fixed cost'),p=money(s,'selling price'),v=money(s,'variable cost');if(!positive(f,p)||!finite(v)||v<0||p<=v||!/selling price[^,;.]*?per unit/i.test(s)||!/variable cost[^,;.]*?per unit/i.test(s))return;return es(f/(p-v),'','Q=FC/(p−v)','FC='+f+'; p='+p+'; v='+v,'Divide fixed cost by positive unit contribution.','Mathematical break-even; indivisible units may require rounding up.');}},
{topic:'Carnot engine efficiency',match:s=>/\bCarnot (?:heat )?engine\b/i.test(s)&&requested(s,/\b(?:thermal efficiency|efficiency)\s+in percent\b/i)&&!/refrigerator|heat pump|Celsius|°C|°F/i.test(s),solve:s=>{
 const h=named(s,'hot reservoir','K\\b'),l=named(s,'cold reservoir','K\\b');if(!positive(h,l)||h<=l)return;return es(100*(1-l/h),'%','η=(1−T_L/T_H)×100','T_H='+h+' K; T_L='+l+' K','Divide absolute cold temperature by hot temperature and subtract from unity.','Use Kelvin; COP is not engine efficiency.');}},
{topic:'Translational kinetic energy',match:s=>requested(s,/\b(?:translational )?kinetic energy\b/i)&&!/rotation|rotating|angular|relativistic|change in|initial and final|potential energy/i.test(s),solve:s=>{
 const m=named(s,'mass','kg\\b'),v=named(s,'speed','m/s\\b');if(!positive(m)||!finite(v)||v<0)return;return es(.5*m*v*v,'J','KE=½mv²','m='+m+' kg; v='+v+' m/s','Square speed and multiply by half the mass.','Translational energy only; mass is not weight.');}},
{topic:'Linear spring potential energy',match:s=>/\blinear spring\b/i.test(s)&&requested(s,/\b(?:stored elastic energy|elastic potential energy|spring potential energy)\b/i)&&!/nonlinear|variable stiffness|initial extension|preload/i.test(s),solve:s=>{
 const k=named(s,'spring constant','N/m\\b'),x=named(s,'(?:compression|extension|displacement)','m\\b');if(!positive(k)||!finite(x))return;return es(.5*k*x*x,'J','U=½kx²','k='+k+' N/m; x='+x+' m','Square displacement from natural length and multiply by k/2.','kx is force, not energy; requires linear spring.');}},
{topic:'Freely floating submerged fraction',match:s=>/\bfreely floating\b/i.test(s)&&requested(s,/\b(?:submerged percentage|percentage submerged|percent submerged)\b/i)&&!/tethered|fully submerged|additional load|accelerat/i.test(s),solve:s=>{
 const a=named(s,'body density','kg/m(?:³|\\^3|3)'),b=named(s,'fluid density','kg/m(?:³|\\^3|3)');if(!positive(a,b)||a>b)return;return es(100*a/b,'%','V_sub/V=ρ_body/ρ_fluid','ρ_body='+a+'; ρ_fluid='+b,'Equate buoyancy and weight; convert density ratio to percent.','Free floating static equilibrium only.');}},
{topic:'Ideal inverting op-amp gain',match:s=>/\bideal inverting op.amp\b/i.test(s)&&/negative feedback/i.test(s)&&requested(s,/\bvoltage gain\b/i)&&!/non.inverting|saturation|open.loop|finite gain|positive feedback/i.test(s),solve:s=>{
 const a=named(s,'input resistance','k(?:Ω|ohms?\\b)'),b=named(s,'feedback resistance','k(?:Ω|ohms?\\b)');if(!positive(a,b))return;return es(-b/a,'','A_v=−R_f/R_in','R_in='+a+' kΩ; R_f='+b+' kΩ','Divide feedback resistance by input resistance and retain minus sign.','Inverting gain, not 1+Rf/Rin.');}},
{topic:'Ideal ADC quantization step',match:s=>/\bideal\b/i.test(s)&&/\bADC\b/i.test(s)&&requested(s,/\bquantization step in mV\b/i)&&!/endpoint|2\^n\s*[-−]\s*1|differential nonlinearity/i.test(s),solve:s=>{
 const n=quantity(s,/(\d+)[- ]bit\b/gi),v=named(s,'input voltage span','V\\b');if(!positive(n,v)||n>32)return;return es(1000*v/2**n,'mV','q=V_span/2^n','n='+n+'; V_span='+v+' V','Divide voltage span by number of codes and convert to mV.','Uniform ADC step; endpoint convention may differ.');}},
{topic:'Molarity of a solution',match:s=>requested(s,/\bmolarity\b/i)&&!/molality|dilution|mixed solutions|reaction consumes/i.test(s),solve:s=>{
 const n=quantity(s,/(\d+(?:\.\d+)?)\s*mol\s+of solute\b/gi),v=named(s,'solution volume','L\\b');if(!finite(n)||n<0||!positive(v))return;return es(n/v,'mol/L','M=n_solute/V_solution','n='+n+' mol; V='+v+' L','Divide moles of solute by final solution volume in liters.','Not solvent mass or volume.');}},
{topic:'Uniform axial normal stress',match:s=>/uniform axial tension/i.test(s)&&requested(s,/\btensile stress in MPa\b/i)&&!/bending|torsion|shear|stress concentration|buckling/i.test(s),solve:s=>{
 const f=named(s,'axial force','kN\\b'),a=named(s,'cross.sectional area','mm(?:²|\\^2|2)');if(!positive(f,a))return;return es(1000*f/a,'MPa','σ=F/A','F='+f+' kN; A='+a+' mm²','Convert kN to N and divide by area in mm².','N/mm² equals MPa; uniform axial stress only.');}},
{topic:'Arithmetic progression nth term',match:s=>/\barithmetic (?:progression|sequence)\b/i.test(s)&&requested(s,/\b\d+(?:st|nd|rd|th)\s+term\b/i)&&!/sum|average|geometric/i.test(s),solve:s=>{
 const a=named(s,'first term'),d=named(s,'common difference'),n=quantity(s,/(\d+)(?:st|nd|rd|th)\s+term\b/gi);if(!finite(a,d)||!positive(n))return;return ma(a+(n-1)*d,'','a_n=a_1+(n−1)d','a1='+a+'; d='+d+'; n='+n,'Count n−1 equal increments from first term.','Nth term is not the sum.');}},
{topic:'Finite geometric series sum',match:s=>/\bgeometric (?:series|progression)\b/i.test(s)&&requested(s,/\bfinite sum\b/i)&&!/infinite|arithmetic/i.test(s),solve:s=>{
 const a=named(s,'first term'),r=named(s,'common ratio'),n=quantity(s,/(\d+)\s+terms\b/gi);if(!finite(a,r)||!positive(n)||n>1000)return;return ma(r===1?a*n:a*(1-r**n)/(1-r),'','S_n=a(1−r^n)/(1−r); r=1: na','a='+a+'; r='+r+'; n='+n,'Apply finite sum; ratio one requires na.','Infinite sum has different conditions; no division by zero.');}},
{topic:'Combinations without replacement',match:s=>/distinct objects/i.test(s)&&/without replacement/i.test(s)&&/order does not matter/i.test(s)&&requested(s,/\bnumber of combinations\b/i)&&!/order matters|ordered arrangements/i.test(s),solve:s=>{
 const n=quantity(s,/(\d+)\s+distinct objects\b/gi),k=quantity(s,/\bchoose\s+(\d+)\b/gi);if(!positive(n)||!finite(k)||k<0||k>n||n>1000)return;let v=1;for(let j=1;j<=Math.min(k,n-k);j++)v*=(n-j+1)/j;return ma(v,'','C(n,k)=n!/[k!(n−k)!]','n='+n+'; k='+k,'Count selections using the binomial coefficient.','Order is irrelevant; permutations count arrangements.');}},
{topic:'Cartesian distance between points',match:s=>requested(s,/\bdistance between points\b/i)&&!/point.to.line|manhattan|geodesic|three.dimensional/i.test(s),solve:s=>{
 const p=points2(s);if(!p)return;const [[a,b],[c,d]]=p;return ma(Math.hypot(c-a,d-b),'','d=√[(x₂−x₁)²+(y₂−y₁)²]',JSON.stringify(p),'Square coordinate differences, add, and take square root.','Distance is nonnegative; not slope.');}},
{topic:'Slope of a line through two points',match:s=>requested(s,/\bslope of the line through points\b/i)&&!/tangent|normal|perpendicular|parallel to/i.test(s),solve:s=>{
 const p=points2(s);if(!p)return;const [[a,b],[c,d]]=p;if(c===a)return;return ma((d-b)/(c-a),'','m=(y₂−y₁)/(x₂−x₁)',JSON.stringify(p),'Use the same point order in both differences.','Vertical slope undefined; horizontal slope zero.');}},
{topic:'Quadratic roots sum',match:s=>/\bquadratic equation\b/i.test(s)&&requested(s,/\bsum of the roots\b/i)&&!/sum of squares|positive roots only|real roots only/i.test(s),solve:s=>{
 const m=s.match(/([+-]?\d+(?:\.\d+)?)\s*x\s*(?:\^2|²)\s*([+-])\s*(\d+(?:\.\d+)?)\s*x\s*([+-])\s*(\d+(?:\.\d+)?)\s*=\s*0\b/i);if(!m)return;const a=+m[1],b=(m[2]==='-'?-1:1)*+m[3];if(a===0)return;return ma(-b/a,'','x₁+x₂=−b/a','a='+a+'; b='+b,'Apply Vieta’s relation.','Leading coefficient nonzero; retain sign of b.');}},
{topic:'Two by two matrix determinant',match:s=>requested(s,/\bdeterminant of the 2[x×]2 matrix\b/i)&&!/inverse|eigenvalue|product of matrices/i.test(s),solve:s=>{
 const m=s.match(/\[\s*\[\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]\s*,\s*\[\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]\s*\]/);if(!m)return;const [a,b,c,d]=m.slice(1).map(Number);return ma(a*d-b*c,'','det(A)=ad−bc','a='+a+'; b='+b+'; c='+c+'; d='+d,'Subtract off-diagonal product from main diagonal product.','Determinants can be negative or zero.');}},
{topic:'Population z-score',match:s=>/\bpopulation mean\b/i.test(s)&&/\bpopulation standard deviation\b/i.test(s)&&requested(s,/\bz.score\b/i)&&!/sample mean|sample standard deviation|standard error/i.test(s),solve:s=>{
 const m=named(s,'population mean'),sd=named(s,'population standard deviation'),x=named(s,'observation');if(!finite(m,x)||!positive(sd))return;return ma((x-m)/sd,'','z=(x−μ)/σ','x='+x+'; μ='+m+'; σ='+sd,'Subtract population mean and divide by population standard deviation.','Below-mean observation yields negative z.');}},
{topic:'Conditional probability from intersection',match:s=>requested(s,/\bP\(A\|B\)/i)&&!/independent|complement/i.test(s),solve:s=>{
 const a=quantity(s,/P\(A\s+and\s+B\)\s*=\s*(\d+(?:\.\d+)?)/gi),b=quantity(s,/P\(B\)\s*=\s*(\d+(?:\.\d+)?)/gi);if(!finite(a)||!positive(b)||a<0||a>b||b>1)return;return ma(a/b,'','P(A|B)=P(A∩B)/P(B)','P(A∩B)='+a+'; P(B)='+b,'Divide joint probability by conditioning event probability.','P(B)>0; do not reverse A and B.');}},
{topic:'Poisson exact count probability',match:s=>/\bPoisson distribution\b/i.test(s)&&requested(s,/\bprobability of exactly\b/i)&&!/at least|at most|cumulative|per hour|per minute/i.test(s),solve:s=>{
 const l=named(s,'mean count'),k=quantity(s,/\bexactly\s+(\d+)\s+events?\b/gi);if(!finite(l,k)||l<0||k<0||k>170||l>700)return;let logFact=0;for(let j=2;j<=k;j++)logFact+=Math.log(j);const p=l===0?(k===0?1:0):Math.exp(-l+k*Math.log(l)-logFact);return ma(p,'','P(X=k)=e^(−λ)λ^k/k!','λ='+l+'; k='+k,'Evaluate the exact probability mass function, including 0!=1.','Mean count must correspond to requested interval; not cumulative.');}}
];
export function solveOwnerReasoning(problem){
 const q=String(problem.question||''),choices=choicesOf(q);if(choices.length!==4)return null;
 const stem=q.slice(0,choices[0].start);
 if(/figure|diagram|shown below|shown above|unreadable|\[unclear\]|\b(?:NOT|EXCEPT|incorrect|false statement)\b/i.test(stem.replace(/\border does not matter\b/gi,'order irrelevant')))return null;
 const matches=[...rules,...extraRules,...subjectRules].filter(r=>r.match(stem)).map(rule=>({rule,r:rule.solve(stem)})).filter(x=>x.r);if(matches.length!==1)return null;
 const {rule,r}=matches[0];if(!r||!Number.isFinite(r.value)||(!r.signed&&r.value<=0))return null;
 const unit=r.unit.toLowerCase();
 const parsed=choices.map(c=>{const normalized=c.text.replace(/,/g,'').replace(/^(?:₱|PHP\s*|P(?=\d))\s*/i,'');const m=normalized.replace(/−/g,'-').match(r.signed?/^([+-]?\d+(?:\.\d+)?)\s*([a-zA-Z%/]+)?\s*$/:/^(\d+(?:\.\d+)?)\s*([a-zA-Z%/]+)?\s*$/);if(!m||m[2]&&m[2].toLowerCase()!==unit)return null;const precision=(m[1].split('.')[1]||'').length;return {...c,number:+m[1],tolerance:0.5*10**(-precision)+1e-9};});
 if(parsed.some(x=>!x))return null;
 const hits=parsed.filter(c=>Math.abs(c.number-r.value)<=c.tolerance);if(hits.length>1)return null;
 const answer=hits.length?hits[0].letter+'. '+hits[0].text:'No matching option; calculated '+r.value.toPrecision(7)+' '+r.unit;
 return {...problem,subject:r.subject||'EE',itemType:'FORMULA',scanStatus:'OK',answer,calculationChecked:true,reviewRequired:!hits.length,reasoningTopic:rule.topic,formula:r.formula,steps:'Given:\n'+r.given+'\nRequired:\n'+rule.topic+'\nCalculation:\n'+r.steps+'\nResult: '+r.value.toPrecision(7)+' '+r.unit+'\nVerification: '+r.check,calculator:'Use direct arithmetic or complex mode as applicable; result '+r.value.toPrecision(7)+' '+r.unit,shortcut:'N/A',keypoints:r.check,distractors:[]};
}
