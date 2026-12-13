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
export function solveOwnerReasoning(problem){
 const q=String(problem.question||''),choices=choicesOf(q);if(choices.length!==4)return null;
 const stem=q.slice(0,choices[0].start);
 if(/figure|diagram|shown below|shown above|unreadable|\[unclear\]/i.test(stem))return null;
 const matches=rules.filter(r=>r.match(stem)).map(rule=>({rule,r:rule.solve(stem)})).filter(x=>x.r);if(matches.length!==1)return null;
 const {rule,r}=matches[0];if(!r||!Number.isFinite(r.value)||r.value<=0)return null;
 const unit=r.unit.toLowerCase();
 const parsed=choices.map(c=>{const normalized=c.text.replace(/,/g,'').replace(/^(?:₱|PHP\s*|P(?=\d))\s*/i,'');const m=normalized.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z%/]+)?\s*$/);if(!m||m[2]&&m[2].toLowerCase()!==unit)return null;const precision=(m[1].split('.')[1]||'').length;return {...c,number:+m[1],tolerance:0.5*10**(-precision)+1e-9};});
 if(parsed.some(x=>!x))return null;
 const hits=parsed.filter(c=>Math.abs(c.number-r.value)<=c.tolerance);if(hits.length>1)return null;
 const answer=hits.length?hits[0].letter+'. '+hits[0].text:'No matching option; calculated '+r.value.toPrecision(7)+' '+r.unit;
 return {...problem,subject:r.subject||'EE',itemType:'FORMULA',scanStatus:'OK',answer,calculationChecked:true,reviewRequired:!hits.length,reasoningTopic:rule.topic,formula:r.formula,steps:'Given:\n'+r.given+'\nRequired:\n'+rule.topic+'\nCalculation:\n'+r.steps+'\nResult: '+r.value.toPrecision(7)+' '+r.unit+'\nVerification: '+r.check,calculator:'Use direct arithmetic or complex mode as applicable; result '+r.value.toPrecision(7)+' '+r.unit,shortcut:'N/A',keypoints:r.check,distractors:[]};
}
