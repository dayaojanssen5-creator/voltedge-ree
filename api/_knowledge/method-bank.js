import {selectAcApproach} from './ac-approaches.mjs';
// Owner experimental method retrieval: curated candidate methods, never answer keys.
const METHODS=[
{topic:'Power factor correction',match:/power factor|\bpf\b|capacitor bank|kvar|mvar/i,methods:'Use Qc=P(tan acos PF1−tan acos PF2) for lagging correction at fixed real power; alternative tan θ=√(1−PF²)/PF. For leading use signed Q. Voltage is not needed for var rating; for capacitance allocate Q per branch and use actual branch voltage.'},
{topic:'Transformer regulation and efficiency',match:/transformer|voltage regulation/i,methods:'Refer V, I, R, X to the same winding. Approx VR%=100 I(R cosθ±X sinθ)/rated V, plus lagging. Alternative per-unit Rpu cosθ±Xpu sinθ. Exact regulation requires phasor magnitude. Efficiency=output/(output+core+I²R loss); copper loss scales as load fraction squared; max efficiency when variable copper loss equals constant core loss.'},
{topic:'Balanced three-phase networks',match:/three.phase|3.phase|delta.connected|wye.connected|star.connected/i,methods:'Balanced delta: Vphase=VLL, Iline=√3 Iphase. Wye: Vphase=VLL/√3, Iline=Iphase. Compute branch complex current Vphase/Z, then convert. Cross-check S=√3 VLL Iline=3 Vphase Iphase.'},
{topic:'AC phasor networks',match:/impedance|phasor|alternator|synchronous generator|rlc/i,methods:'Use rectangular complex arithmetic; series Z adds, parallel admittance Y=Σ1/Z, total I=VY; never add current magnitudes unless in phase. Generator Ephase=Vphase+(Ra+jXs)Ia; motor sign reversed. Use lagging current angle negative relative to V. Convert line/phase at end. RLC series X=ωL−1/(ωC).'},
{topic:'Induction and DC machines',match:/induction motor|rotor copper|slip|dc shunt|dc motor|back emf/i,methods:'Ns=120f/poles; s=(Ns−Nr)/Ns; Pag=rotor copper loss/s, Pdev=(1−s)Pag. DC shunt Ia=Iline−If, If=V/Rf, Eb=V−IaRa; N2/N1=(Eb2/Eb1)(Φ1/Φ2).'},
{topic:'Protection and faults',match:/relay|pickup|plug setting|fault current|thevenin reactance|\bct\b/i,methods:'CT secondary current=primary current/CT ratio; PSM=secondary fault current/pickup current in secondary amperes; substitute in the stated relay curve and TMS, no assumed curve. Three-phase bolted fault Ipu=Vpu/Z1pu; Ibase=Sbase/(√3 VLLbase).'},
{topic:'Transmission lines',match:/transmission line|ab\s*cd|nominal\s*[πp]|gmr|gmd|phase spacing|inductance per phase/i,methods:'Nominal π: A=D=1+ZY/2, B=Z, C=Y(1+ZY/4); distinguish nominal T. Transposed line GMD=(Dab Dbc Dca)^(1/3); L=2e−7 ln(GMD/GMR) H/m; multiply by 1e6 for mH/km. Do not use physical radius in place of given GMR.'},
{topic:'Economy and probability',match:/present worth|net present|salvage|annuity|probability|at least|independent components/i,methods:'NPW=−initial+annual net cash flow(P/A,i,n)+salvage(P/F,i,n), end-of-period unless stated. For independent constant-p trials use binomial sum or complement. For sampling without replacement from N distinct items with D defective, use hypergeometric counting; P(at least one)=1−C(N−D,k)/C(N,k). Do not use independent-trial probabilities for dependent draws. Check bounds 0≤P≤1.'},
{topic:'Fluid and hydro',match:/pump|hydro|head|flow rate|bernoulli/i,methods:'Hydraulic power=ρgQH; pump electrical input divides by pump and motor efficiency; hydro generator output multiplies by efficiencies. Use net/total dynamic head as stated. Check dimensional result W.'},
{topic:'Laplace and eigenvalues',match:/laplace|eigenvalue|symmetric matrix/i,methods:'Complete square for inverse Laplace and split numerator into shifted s term and constant; verify by forward transform. Eigenvalues solve det(A−λI)=0; for symmetric matrices eigenvalues real, check trace and determinant; verify largest not merely first root.'},
{topic:'Lighting',match:/illuminance|luminous|candlepower|floodlight|luminaire/i,methods:'Point source E=I cosθ/d² with angle to surface normal; horizontal floor E=Ih/d³. Uniform flux E=Φ/A; lumen method divides required lumens by utilization, maintenance and lumens per fixture. Round fixture counts upward.'},
{topic:'Numerical analysis',match:/newton|bisection|secant|simpson|trapezoid|interpolation/i,methods:'Choose method explicitly requested. Bisection needs sign-changing continuous bracket; Newton requires nonzero derivative; secant distinct function values; Simpson 1/3 even equal subintervals. Verify residual or approximation error where possible.'}
];

// Curated trap checks are candidate guidance, not evidence that an answer is correct.
const TRAPS=[
 [/\b(?:gauge|absolute|atmospheric)\b/i,'Use absolute pressure and kelvin in ideal-gas ratios; subtract ambient pressure only after calculating the final absolute value.'],
 [/\b(?:free to move|fixed ends|restrained|thermal stress)\b/i,'Thermal expansion does not create axial stress in a freely expanding bar; distinguish restrained expansion.'],
 [/\b(?:without replacement|defective|at least one)\b/i,'For a finite population without replacement, calculate complement using combinations or sequential conditional probabilities.'],
 [/\b(?:compounded monthly|nominal annual|effective annual)\b/i,'Keep nominal and effective rates distinct; for monthly compounding use 12 periods, not a change to the stated nominal rate.'],
 [/\b(?:not|except|false|incorrect|least likely)\b/i,'Check requested polarity; evaluate every option before selecting the exception.'],
 [/\b(?:rms|peak|peak.to.peak|instantaneous)\b/i,'Distinguish RMS, peak and peak-to-peak; sqrt(2) conversion applies to sinusoidal waveforms only.'],
 [/\b(?:leading|lagging|capacitive|inductive)\b/i,'Keep signed reactive power and current angle; check generator versus motor convention.'],
 [/\b(?:line.to.line|line voltage|phase voltage|delta|wye|star)\b/i,'Identify line/phase and connection before converting; do not assume balanced operation.'],
 [/\b(?:kW|MW|kV|mA|mH|kHz|mm|cm)\b|[µμ]F/i,'Normalize units before arithmetic and convert back only at the end.'],
 [/\b(?:maximum|minimum|nearest|at least|at most|approximately)\b/i,'Check requested extremum, inequality or rounding; retain precision until final result.'],
 [/\b(?:efficiency|losses|input power|output power)\b/i,'Check direction of energy flow and whether losses are already included; efficiency is output/input.']
];
export function scanTrapHints(stem){
 return TRAPS.filter(([pattern])=>pattern.test(stem)).map(([,hint])=>hint);
}

function scanMethodStem(text){
 const raw=String(text||'');
 const lineStart=raw.search(/(?:^|\n)[ \t]*A[.)][ \t]+/);
 if(lineStart>=0)return raw.slice(0,lineStart);
 const marks=[...raw.matchAll(/(?:^|[ \t])([A-D])[.)][ \t]+/g)];
 const suffix=marks.slice(-4);
 return suffix.map(m=>m[1]).join('')==='ABCD'?raw.slice(0,suffix[0].index):raw;
}

export function retrieveOwnerMethods(questions){
 const output=['For every input: read the entire stem and all choices before declaring missing information. Identify the requested quantity; distinguish essential data from redundant or implicitly derivable data. Try alternative valid equations, cancellation, standard explicitly applicable relationships and logical elimination. Do not invent values or reconstruct unreadable text from guesses. If a unique result follows, answer and explain the derivation; if an assumption is necessary, label it and report conditional results; flag only unresolved essential ambiguity. Choices may check a derivation but must not manufacture missing givens.\n'];let remaining=4200-output[0].length;
 const items=questions.slice(0,20).map(q=>{
  // Keep units like 10 A. in the stem and exclude choices from routing.
  const stem=scanMethodStem(q).slice(0,12000);
  return {stem,ac:selectAcApproach(stem)};
 });
 // Give each item its most specific route before filling the remaining budget with broad hints.
 for(const [i,{ac}] of items.entries()){
  if(!ac)continue;
  const line='Input '+(i+1)+' | AC approach ['+ac.id+']: '+ac.hint+' Check these conditions against the source before applying.\n';
  if(line.length<=remaining){output.push(line);remaining-=line.length;}
 }
 for(const [i,{stem,ac}] of items.entries()){
  const traps=scanTrapHints(stem);
  if(traps.length){const line='Input '+(i+1)+' | Trap checks: '+traps.slice(0,3).join(' ')+'\n';if(line.length<=remaining){output.push(line);remaining-=line.length;}}
  const matches=METHODS.filter(m=>m.match.test(stem)&&(!ac||!['Power factor correction','AC phasor networks','Balanced three-phase networks'].includes(m.topic))).slice(0,3);
  for(const m of matches){const line='Input '+(i+1)+' | '+m.topic+': '+m.methods+'\n';if(line.length>remaining)continue;output.push(line);remaining-=line.length;}
 }
 return output.join('');
}
