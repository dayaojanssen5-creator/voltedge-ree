// Owner experimental method retrieval: curated candidate methods, never answer keys.
const METHODS=[
{topic:'Power factor correction',match:/power factor|\bpf\b|capacitor bank|kvar|mvar/i,methods:'Use Qc=P(tan acos PF1−tan acos PF2) for lagging correction at fixed real power; alternative tan θ=√(1−PF²)/PF. For leading use signed Q. Voltage is not needed for var rating; for capacitance allocate Q per branch and use actual branch voltage.'},
{topic:'Transformer regulation and efficiency',match:/transformer|voltage regulation/i,methods:'Refer V, I, R, X to the same winding. Approx VR%=100 I(R cosθ±X sinθ)/rated V, plus lagging. Alternative per-unit Rpu cosθ±Xpu sinθ. Exact regulation requires phasor magnitude. Efficiency=output/(output+core+I²R loss); copper loss scales as load fraction squared; max efficiency when variable copper loss equals constant core loss.'},
{topic:'Balanced three-phase networks',match:/three.phase|3.phase|delta.connected|wye.connected|star.connected/i,methods:'Balanced delta: Vphase=VLL, Iline=√3 Iphase. Wye: Vphase=VLL/√3, Iline=Iphase. Compute branch complex current Vphase/Z, then convert. Cross-check S=√3 VLL Iline=3 Vphase Iphase.'},
{topic:'AC phasor networks',match:/impedance|phasor|alternator|synchronous generator|rlc/i,methods:'Use rectangular complex arithmetic; series Z adds, parallel admittance Y=Σ1/Z, total I=VY; never add current magnitudes unless in phase. Generator Ephase=Vphase+(Ra+jXs)Ia; motor sign reversed. Use lagging current angle negative relative to V. Convert line/phase at end. RLC series X=ωL−1/(ωC).'},
{topic:'Induction and DC machines',match:/induction motor|rotor copper|slip|dc shunt|dc motor|back emf/i,methods:'Ns=120f/poles; s=(Ns−Nr)/Ns; Pag=rotor copper loss/s, Pdev=(1−s)Pag. DC shunt Ia=Iline−If, If=V/Rf, Eb=V−IaRa; N2/N1=(Eb2/Eb1)(Φ1/Φ2).'},
{topic:'Protection and faults',match:/relay|pickup|plug setting|fault current|thevenin reactance|\bct\b/i,methods:'CT secondary current=primary current/CT ratio; PSM=secondary fault current/pickup current in secondary amperes; substitute in the stated relay curve and TMS, no assumed curve. Three-phase bolted fault Ipu=Vpu/Z1pu; Ibase=Sbase/(√3 VLLbase).'},
{topic:'Transmission lines',match:/transmission line|ab\s*cd|nominal\s*[πp]|gmr|gmd|phase spacing|inductance per phase/i,methods:'Nominal π: A=D=1+ZY/2, B=Z, C=Y(1+ZY/4); distinguish nominal T. Transposed line GMD=(Dab Dbc Dca)^(1/3); L=2e−7 ln(GMD/GMR) H/m; multiply by 1e6 for mH/km. Do not use physical radius in place of given GMR.'},
{topic:'Economy and probability',match:/present worth|net present|salvage|annuity|probability|at least|independent components/i,methods:'NPW=−initial+annual net cash flow(P/A,i,n)+salvage(P/F,i,n), end-of-period unless stated. At least k successes: use binomial sum or complement, with independent constant-p trials; check bounds 0≤P≤1.'},
{topic:'Fluid and hydro',match:/pump|hydro|head|flow rate|bernoulli/i,methods:'Hydraulic power=ρgQH; pump shaft input divides by pump efficiency; electrical input additionally divides by motor efficiency when applicable. Hydro turbine/generator output multiplies by efficiencies. Use net/total dynamic head as stated. Check dimensional result W.'},
{topic:'Laplace and eigenvalues',match:/laplace|eigenvalue|symmetric matrix/i,methods:'Complete square for inverse Laplace and split numerator into shifted s term and constant; verify by forward transform. Eigenvalues solve det(A−λI)=0; for symmetric matrices eigenvalues real, check trace and determinant; verify largest not merely first root.'},
{topic:'Lighting',match:/illuminance|luminous|candlepower|floodlight|luminaire/i,methods:'Point source E=I cosθ/d² with angle to surface normal; horizontal floor E=Ih/d³. Uniform flux E=Φ/A; lumen method divides required lumens by utilization, maintenance and lumens per fixture. Round fixture counts upward.'},
{topic:'Numerical analysis',match:/newton|bisection|secant|simpson|trapezoid|interpolation/i,methods:'Choose method explicitly requested. Bisection needs sign-changing continuous bracket; Newton requires nonzero derivative; secant distinct function values; Simpson 1/3 even equal subintervals. Verify residual or approximation error where possible.'}
];

// Curated trap checks are candidate guidance, not evidence that an answer is correct.
const TRAPS=[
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

// V3 only: return actual method content first, not a truncated generic preamble.
export function retrieveV3MethodGuidance(question){
 const stem=stemOf(question);
 const targeted=[];
 if(/\bseries RLC\b/i.test(stem)&&/\bimpedance\b/i.test(stem))targeted.push('Series RLC: magnitude = sqrt(R²+(XL−XC)²); keep reactance sign.');
 if(/\b(?:two.wire|loop resistance)\b/i.test(stem)&&/\bDC\b/i.test(stem))targeted.push('Equal two-wire DC loop: R=2ρℓ/A for one-way length; not for total conductor length.');
 if(/\bgeometric (?:progression|series|sequence)\b/i.test(stem))targeted.push('Finite GP: S=a(1−r^n)/(1−r), or na if r=1; distinguish finite and infinite sums.');
 if(/\b(?:series|parallel)\b/i.test(stem)&&/\bload resistor\b/i.test(stem))targeted.push('Loaded divider: reduce the parallel load combination first, then use voltage division across that equivalent resistance.');
 const methods=METHODS.filter(x=>x.match.test(stem)).slice(0,3).map(x=>x.topic+': '+x.methods);
 const traps=scanTrapHints(stem).slice(0,2);
 const output=[];let size=0;
 for(const entry of [...targeted,...methods,...traps])if(size+entry.length+1<=700){output.push(entry);size+=entry.length+1;}
 return output.join('\n')||'No curated method matched; derive from first principles and use only registered relationships.';
}
export function retrieveOwnerMethods(questions){
 const output=['For every input: read the entire stem and all choices before declaring missing information. Identify the requested quantity; distinguish essential data from redundant or implicitly derivable data. Try alternative valid equations, cancellation, standard explicitly applicable relationships and logical elimination. Do not invent values or reconstruct unreadable text from guesses. If a unique result follows, answer and explain the derivation; if an assumption is necessary, label it and report conditional results; flag only unresolved essential ambiguity. Choices may check a derivation but must not manufacture missing givens.\n'];let remaining=4200-output[0].length;
 for(const [i,q] of questions.slice(0,20).entries()){
  const stem=String(q||'').split(/(?:^|\s)A[.)]\s+/)[0].slice(0,12000);
  const traps=scanTrapHints(stem);
  if(traps.length){const line='Input '+(i+1)+' | Trap checks: '+traps.slice(0,3).join(' ')+'\n';if(line.length<=remaining){output.push(line);remaining-=line.length;}}
  const matches=METHODS.filter(m=>m.match.test(stem)).slice(0,3);
  for(const m of matches){const line='Input '+(i+1)+' | '+m.topic+': '+m.methods+'\n';if(line.length>remaining)continue;output.push(line);remaining-=line.length;}
 }
 return output.join('');
}


// Independent per-question method recognition. Maps reusable domain/target cues to
// canonical Vault entries. Do not read the answer options, stored worked answers,
// or previous final numbers. A candidate is a hypothesis, not a verified answer.
const CANDIDATES=[
[/\blossless transmission line\b/i,/\b(?:characteristic impedance|surge impedance)\b/i,['Surge Impedance & SIL (Surge Impedance Loading)']],
[/\b(?:dc shunt motor|dc motor)\b/i,/\b(?:back emf|armature current|field current)\b/i,['DC Generator EMF & Motor Back-EMF',"Kirchhoff's current and voltage laws"]],
[/\bsynchronous generator\b/i,/\b(?:poles|frequency|synchronous speed)\b/i,['Synchronous Speed & Induction Motor Slip']],
[/\b(?:two.wire|conductor|resistivity)\b/i,/\b(?:loop resistance|conductor resistance|resistivity)\b/i,['Conductor resistance and temperature']],
[/\b(?:resistor|resistance)\b/i,/\b(?:parallel|series)\b/i,['Series and parallel resistance']],
[/\b(?:capacitor|capacitance)\b/i,/\b(?:stores? .*energy|stored energy|energy stored|energy in)\b/i,['Energy Stored in Inductor & Capacitor']],

[/\b(?:power factor|pf)\b/i,/\b(?:capacitor|compensat|correct|improv)/i,['Power Factor Correction Capacitor kVAR']],
[/\btransformer\b/i,/\b(?:fault|short.circuit current)\b/i,['Symmetrical Three-Phase Fault Current','Three-phase distribution transformer rated current']],
[/\btransformer\b/i,/\b(?:turns|emf|voltage ratio)\b/i,['Transformer EMF Equation & Turns Ratio']],
[/\btransformer\b/i,/\b(?:regulation|efficiency|copper loss|iron loss|core loss)\b/i,['Transformer Voltage Regulation & Efficiency']],
[/\b(?:induction motor|rotor)\b/i,/\b(?:slip|synchronous speed|rotor frequency)\b/i,['Synchronous Speed & Induction Motor Slip']],
[/\b(?:induction motor|rotor)\b/i,/\b(?:torque|air.gap power|rotor loss)\b/i,['Induction Motor Power Flow & Torque']],
[/\b(?:delta|wye|star|three.phase|3.phase)\b/i,/\b(?:real power|reactive power|apparent power|line current|phase current|line voltage|branch current)\b/i,['Balanced Three-Phase Power (Line Values)','Complex AC power']],
[/\b(?:series RLC|series resonan)/i,/\b(?:frequency|quality factor|bandwidth)\b/i,['Series RLC Resonance & Quality Factor']],
[/\b(?:parallel RLC|parallel resonan)/i,/\b(?:frequency|quality factor|bandwidth)\b/i,['Parallel resonance quality factor']],
[/\b(?:inductor|capacitor)\b/i,/\b(?:stored energy|energy stored|energy in)\b/i,['Energy Stored in Inductor & Capacitor']],
[/\b(?:transmission|overhead|transposed|conductor|line)\b/i,/\b(?:GMR|GMD|inductance|inductive reactance)\b/i,['Geometric Mean Radius (GMR) & GMD','Line inductance and reactance']],
[/\b(?:transmission|overhead|transposed|line)\b/i,/\b(?:capacitance|charging current)\b/i,['Transmission Line Capacitance to Neutral']],
[/\b(?:per.unit|pu|p\.u\.)\b/i,/\b(?:base|impedance)\b/i,['Per-Unit Impedance Base Conversion']],
[/\b(?:hydro|hydroelectric|hydropower|turbine)\b/i,/\b(?:net head|discharge|flow)\b/i,['Hydroelectric power']],
[/\b(?:resistor|resistance|ohmic)\b/i,/\b(?:power|voltage|current)\b/i,["Ohm's law and basic DC power",'Series and parallel resistance']],
[/\b(?:illumination|illuminance|lux|lamp|candela)\b/i,/\b(?:distance|angle|height|surface)\b/i,['Illumination: Inverse Square & Cosine Law']],
[/\b(?:load factor|demand factor|diversity factor|coincident demand)\b/i,/./,['Load Factor, Demand Factor & Diversity Factor']],
[/\b(?:first cost|salvage|book value|depreciation)\b/i,/\b(?:depreciation|useful life|book value)\b/i,['Straight-Line & Declining Balance Depreciation']],
[/\b(?:fixed cost|variable cost|contribution margin|selling price)\b/i,/\b(?:break.even|profit|margin)\b/i,['Break-Even Point (Engineering Economy)','Contribution margin and operating profit']],
[/\b(?:interest|investment|principal|lump.sum|compounded)\b/i,/\b(?:future value|future worth|present value|present worth|effective annual|nominal annual)\b/i,['Compound Interest & Future/Present Worth']],
[/\b(?:deposit|deposits|payment|payments|annuity)\b/i,/\b(?:beginning of|first deposit today|annuity due)\b/i,['Annuity due present and future worth']],
[/\b(?:annual deposit|annual payment|loan|sinking fund|capital recovery)\b/i,/\b(?:accumulate|repay|annual payment|capital recovery|sinking fund)\b/i,['Capital recovery and sinking fund factors','Uniform Series (Annuity) Present & Future Worth']],
[/\b(?:perpetuity|forever|in perpetuity)\b/i,/\b(?:present worth|present value|payment|income)\b/i,['Perpetuity present worth']],
[/\b(?:Carnot|reversible heat engine|refrigerator|heat pump)\b/i,/\b(?:COP|efficiency|coefficient of performance)\b/i,['Carnot Heat Engine & Refrigerator COP']],
[/\b(?:ideal gas|gas constant)\b/i,/\b(?:isothermal|isothermally|adiabatic|polytropic|reversible compression|reversible expansion)\b/i,['Polytropic, Isothermal & Adiabatic Processes','Ideal Gas Law & First Law of Thermodynamics']],
[/\b(?:ideal gas|gas constant)\b/i,/\b(?:pressure|volume|temperature|mass|internal energy)\b/i,['Ideal Gas Law & First Law of Thermodynamics']],
[/\b(?:pipe|nozzle|fluid|flow)\b/i,/\b(?:Darcy|friction head|Reynolds|friction factor)\b/i,['Darcy-Weisbach Pipe Head Loss & Reynolds Number']],
[/\b(?:pipe|nozzle|fluid|flow)\b/i,/\b(?:continuity|outlet velocity|inlet velocity|incompressible|Bernoulli|pressure difference)\b/i,['Fluid Mechanics: Continuity & Bernoulli Equation']],
[/\b(?:bar|rod|steel|temperature)\b/i,/\b(?:thermal stress|expansion coefficient|thermal expansion|fully restrained|fully constrained)\b/i,['Thermal expansion and constrained stress']],
[/\b(?:bar|rod|axial|Young.s modulus|strain)\b/i,/\b(?:tensile stress|axial stress|elongation|strain|modulus)\b/i,["Strength of Materials: Axial Stress, Strain & Hooke's Law","Young's modulus in linear elasticity"]],
[/\b(?:shaft|beam|torsion|bending)\b/i,/\b(?:torque|torsional|bending stress|angle of twist|section modulus)\b/i,['Torsion in Circular Shafts & Beam Bending Stress']],
[/\b(?:beam|support|pivot)\b/i,/\b(?:reaction|equilibrium|moment)\b/i,['Static equilibrium']],
[/\b(?:projectile|launched|thrown)\b/i,/\b(?:range|height|flight time|time of flight)\b/i,['Projectile Motion (Range & Max Height)']],
[/\b(?:spring|spring constant)\b/i,/\b(?:compression|extension|elastic energy|potential energy|energy stored|stored energy)\b/i,['Linear spring energy']],
[/\b(?:spring|block|mass|particle|body|object)\b/i,/\b(?:kinetic energy|potential energy|vertical drop|maximum compression|momentum|impulse)\b/i,['Work, Kinetic Energy & Impulse-Momentum']],
[/\b(?:floating|buoyancy|buoyant|displaced fluid)\b/i,/\b(?:density|submerged|displaced|force)\b/i,['Buoyant force and floating fraction']],
[/\b(?:circular motion|centripetal|banking|banked curve)\b/i,/\b(?:speed|radius|acceleration|force|angle)\b/i,['Circular motion and frictionless banking']],
[/\b(?:molarity|molality|diluted|dilution|solute|solution)\b/i,/\b(?:molarity|molality|concentration|pH|solute)\b/i,['Chemistry: Molarity, Molality & Dilution']],
[/\b(?:op.amp|operational amplifier)\b/i,/\b(?:gain|output voltage|input resistance|feedback)\b/i,['Operational Amplifier Gain (Inverting & Non-Inverting)']],
[/\b(?:BJT|transistor)\b/i,/\b(?:collector current|base current|emitter current|current gain|beta|alpha)\b/i,['BJT Transistor Bias & Current Gain']],
[/\b(?:ADC|analog.to.digital)\b/i,/\b(?:quantization|codes|resolution|step size)\b/i,['Ideal ADC quantization step']],
[/\b(?:binary|base.two)\b/i,/\b(?:decimal|unsigned|positional|maximum value)\b/i,['Unsigned binary positional value']],
[/\b(?:clock|processor|CPU|instruction)\b/i,/\b(?:clock period|cycles|execution time|frequency)\b/i,['Clock period and instruction execution time']],
[/\b(?:battery|cell)\b/i,/\b(?:ampere.hours|Ah|charge capacity|stored energy|Wh|capacity)\b/i,['Battery charge and stored energy estimate']],
[/\b(?:solar cell|photovoltaic|PV module|solar panel)\b/i,/\b(?:irradiance|conversion efficiency|output power)\b/i,['Solar cell conversion efficiency']],
[/\b(?:lens|thin lens|focal length)\b/i,/\b(?:image distance|object distance|magnification|focal length)\b/i,['Thin lens equation and signed magnification']],
[/\b(?:Shannon|channel|bandwidth)\b/i,/\b(?:capacity|signal.to.noise|SNR|decibel)\b/i,['Shannon-Hartley Channel Capacity & Decibels']],
[/\b(?:PERT|optimistic time|pessimistic time)\b/i,/\b(?:duration|variance|expected time|standard deviation)\b/i,['PERT expected activity duration and variance']],
[/\b(?:critical path|activity|schedule)\b/i,/\b(?:total float|early start|late start|slack)\b/i,['Critical path total float']],
[/\b(?:arithmetic progression|arithmetic sequence|geometric progression|geometric series|geometric sequence)\b/i,/\b(?:term|sum|ratio|difference)\b/i,['Arithmetic & Geometric Progressions (AP & GP)']],
[/\b(?:complex number|rectangular form|polar form)\b/i,/\b(?:modulus|magnitude|argument|angle|convert)\b/i,['Complex Number Polar & Rectangular Conversion']],
[/\b(?:complex number|polar form|De Moivre)\b/i,/\b(?:power|root|Euler)\b/i,["De Moivre's Theorem & Euler's Formula"]],
[/\b(?:quadratic equation|quadratic polynomial)\b/i,/\b(?:roots?|discriminant)\b/i,['Quadratic Formula & Discriminant']],
[/\b(?:right triangle|opposite side|adjacent side)\b/i,/\b(?:sin|cos|tan|hypotenuse|angle)\b/i,['Right Triangle and Fundamental Trigonometric Identities']],
[/\b(?:slope|line through points)\b/i,/\b(?:point|line|slope)\b/i,['Straight Lines and Slope']],
[/\b(?:distance)\b/i,/\b(?:points|point|line)\b/i,['Distance Between Two Points & Point-to-Line']],
[/\b(?:derivative|differentiate)\b/i,/\b(?:at x|polynomial|function|chain rule|f\(x\))/i,['Derivatives of Common Functions & Chain Rule','Differentiation Product and Quotient Rules']],
[/\b(?:maximum|minimum|extremum|extrema)\b/i,/\b(?:area|perimeter|volume|stationary|optimization|function)\b/i,['Critical Points, Extrema and Inflection Points']],
[/\b(?:integral|integrate)\b/i,/\b(?:product|parts|e\^x|x\s+e\^x)/i,['Standard Integration Formulas & Integration by Parts']],
[/\b(?:integral|integrate|antiderivative)\b/i,/\b(?:from|definite|substitution|polynomial)\b/i,['Basic Antiderivatives and U-Substitution']],
[/\b(?:area)\b/i,/\b(?:between curves|average function value|bounded by)\b/i,['Area Between Curves and Average Function Value']],
[/\b(?:rotate|rotating|revolution)\b/i,/\b(?:volume|disk|washer|shell)\b/i,['Volumes of Revolution: Disk, Washer and Shell']],
[/\b(?:vector|vectors)\b/i,/\b(?:dot product|cross product|angle between)\b/i,['Vector Dot Product & Cross Product']],
[/\b(?:gradient|directional derivative)\b/i,/./,['Gradient and directional derivative']],
[/\b(?:divergence|curl)\b/i,/./,['Divergence and curl of a vector field']],
[/\b(?:matrix|matrices)\b/i,/\b(?:determinant|inverse|Cramer|invertible|nonsingular)\b/i,["Matrices: 2×2 Determinant, Inverse & Cramer's Rule"]],
[/\b(?:matrix|matrices)\b/i,/\b(?:eigenvalue|eigenvalues|eigenvector)\b/i,['Eigenvalues of a square matrix']],
[/\b(?:choose|select|arrange|combinations|permutations|independent trials|success probability|fair coin|binomial)\b/i,/\b(?:probability|combinations|arrangements|selections|ways|successes|heads|tails)\b/i,['Permutations, Combinations & Binomial Probability']],
[/\b(?:conditional probability|given that)\b|P\(A\|B\)/i,/\bprobability\b|P\(/i,['Conditional probability and multiplication rule']],
[/\b(?:Poisson|mean count|events per)\b/i,/\b(?:probability|events|mean count)\b/i,['Poisson distribution']],
[/\b(?:sample variance|z.score|normal distribution|population standard deviation)\b/i,/\b(?:variance|z.score|normal|observation)\b/i,['Normal Distribution Z-Score & Sample Variance']],
[/\b(?:one.sample|sample mean|hypothesized mean)\b/i,/\b(?:t.statistic|t score|t test)\b/i,['One-sample t statistic']],
[/\b(?:linear regression|least.squares|regression line)\b/i,/\b(?:slope|intercept|predict|regression)\b/i,['Simple least-squares linear regression']],
[/\b(?:correlation coefficient|Pearson)\b/i,/./,['Pearson correlation coefficient']],
[/\b(?:dy\/dx|differential equation|initial condition)\b/i,/\b(?:first.order|initial condition|solve|y at)\b/i,['First-Order Linear Differential Equation']],
[/\b(?:second.order|y''|characteristic equation)\b/i,/\b(?:differential equation|homogeneous|roots|characteristic)\b/i,['Second-Order Homogeneous Linear ODE (Constant Coeff.)']],
[/\b(?:Laplace)\b/i,/\b(?:transform|inverse)\b/i,['Laplace Transform Table (Board Exam Essentials)']],
[/\b(?:Fourier)\b/i,/\b(?:odd|even|symmetry|sine|cosine|coefficients)\b/i,['Fourier symmetry']],
[/\b(?:Newton.Raphson)\b/i,/\b(?:iterate|iteration|root|guess)\b/i,['Newton-Raphson iteration']],
[/\b(?:Simpson)\b/i,/\b(?:rule|integral|quadrature)\b/i,['Composite Simpson one-third quadrature']],
[/\b(?:trapezoidal)\b/i,/\b(?:rule|integral|quadrature)\b/i,['Composite trapezoidal quadrature']],
[/\b(?:interpolation|interpolate)\b/i,/./,['Linear interpolation']],
[/\b(?:curvature|radius of curvature)\b/i,/./,['Radius of curvature of a graph']],
[/\b(?:cooling|ambient temperature)\b/i,/\b(?:temperature|minutes|cooling)\b/i,["Newton's law of cooling"]],
[/\b(?:quadratic mean|root mean square|RMS)\b/i,/\b(?:values|data|numbers|sample|mean)\b/i,['Quadratic mean (root mean square)']],
[/\b(?:material|material property|property)\b/i,/\b(?:absorb|absorption|absorbs|fracture|energy)\b/i,['Material toughness']],
[/\b(?:cyclic|alternating|repeated)\b/i,/\b(?:stress|loading|failure|crack)\b/i,['Fatigue']],
[/\b(?:engineer|engineering)\b/i,/\b(?:public safety|endanger|hazard|ethical|responsible action)\b/i,['Public safety and engineering responsibility']]
];
const stopWords=new Set('a an the of in to on at by with for from and or it is are be was were has have given find calculate determine compute what which how much many value using use required answer quantity total actual ideal method condition where when step units one two three item'.split(' '));
const tokens=s=>[...new Set(String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>=3&&!stopWords.has(w)&&!/^\d+$/.test(w)).map(w=>w.length>5&&w.endsWith('s')?w.slice(0,-1):w))];
const stemOf=q=>String(q||'').split(/(?:^|\n)\s*A[.)]\s+/)[0].slice(0,12000);
const specialMethods={
 'Material toughness':{title:'Material toughness',formula:'Concept: energy absorbed per unit volume to fracture',usage:'Distinguish toughness from elastic resilience, hardness and stiffness.',trap:'Do not confuse toughness with ductility or strength.',verification:'general-concept'},
 'Public safety and engineering responsibility':{title:'Public safety and engineering responsibility',formula:'Concept: prioritize protection of the public',usage:'Report material hazards through responsible channels and seek corrective action; escalate protective action if necessary.',trap:'Do not claim a specific legal duty without the applicable authority.',verification:'general-concept'}
};

// Keep legal/code material separate from ordinary physical or mathematical laws.
// In particular, substring matching "PEC" must not discard "expected duration".
export function isOwnerStudyReference(e){
 const topic=String(e.topic||'').trim(),title=String(e.title||'');
 return !/^(?:PEC formulas|engineering law|EE laws|Philippine EE laws|electrical safety|electrical wiring design)$/i.test(topic)
   && !/\b(?:PEC|NEC|Philippine Electrical Code|National Electrical Code|RA\s*\d+|Republic Act\s*\d+)\b/i.test(title);
}
const TARGET_PRIORITY=[
[/\b(?:op.amp|operational amplifier)\b/i,/\b(?:voltage gain|output voltage)\b/i,['Operational Amplifier Gain (Inverting & Non-Inverting)']],
[/\b(?:fixed cost|variable cost|contribution margin)\b/i,/\b(?:operating profit|contribution margin)\b/i,['Contribution margin and operating profit']],
[/\b(?:loan|capital recovery|repay|sinking fund|annual deposit)\b/i,/\b(?:annual payment|annual deposit|accumulate|capital recovery|sinking fund)\b/i,['Capital recovery and sinking fund factors']],
[/\b(?:linear regression|least.squares|regression line)\b/i,/\b(?:slope|intercept|predict)\b/i,['Simple least-squares linear regression']],
[/\b(?:deposit|deposits|payments|annuity)\b/i,/\b(?:beginning of|first deposit today|annuity due)\b/i,['Annuity due present and future worth']]
];

const additionalTopicCues=[["Per-Unit Impedance Base Conversion","\\bpu\\b.*MVA.*kV.*bases"],["Maximum Power Transfer Theorem (AC & DC)","(?:driving.point impedance|Thevenin|Thévenin).*greatest average power"],["Transmission Line ABCD Parameters","(?:short feeder|short line).*series impedance.*source voltage"],["Uniform Series (Annuity) Present & Future Worth","(?:each year.end|equal annual deposits).*amount"],["Ideal Gas Law & First Law of Thermodynamics","(?:rigid vessel|closed system).*internal energy"],["Thermal expansion and constrained stress","(?:held immovably|restrained|fixed at both ends).*stress"],["Capital recovery and sinking fund factors","(?:replacement|future sum).*equal deposits"],["Conditional probability and multiplication rule","\\bboth\\b.*\\bamong\\b.*fraction"],["Area Between Curves and Average Function Value","(?:bounded area|area enclosed).*parabola"],["Newton-Raphson iteration","tangent.line root correction"],["Second-Order Homogeneous Linear ODE (Constant Coeff.)","y''.*characteristic exponents"],["Two-Wattmeter Method (Power & Angle)","two wattmeters"],["Symmetrical Three-Phase Fault Current","bolted.*(?:balanced|three.phase).*fault"],["Induction Motor Power Flow & Torque","air.gap.*(?:slip|rotor copper)"],["Synchronous Generator Real & Reactive Power","synchronous generator.*(?:power angle|synchronous reactance)"],["Transmission Line ABCD Parameters","receiving.end.*sending.end|sending.end.*receiving.end"],["Illumination: Inverse Square & Cosine Law","(?:luminaire|point light).*\\bcd\\b.*illuminance"],["Lumen Method (Indoor Lighting Design)","room.*(?:CU|LLF).*luminaires"],["Uniform Series (Annuity) Present & Future Worth","end of each year.*(?:accumulated|final deposit)"],["Ideal Gas Law & First Law of Thermodynamics","(?:piston.cylinder|closed system).*heat.*work.*internal.energy"],["Work, Kinetic Energy & Impulse-Momentum","accelerated.*(?:seconds|time).*force"],["Complex Number Polar & Rectangular Conversion","(?:impedance|complex).*polar form"],["De Moivre's Theorem & Euler's Formula","complex number.*(?:cube|power|root)"],["Quadratic Formula & Discriminant","(?:height|quadratic).*positive time.*ground"],["Arithmetic & Geometric Progressions (AP & GP)","increases by.*each day.*first.*days"],["Law of Sines, Law of Cosines & Triangle Area","included angle.*distance.*endpoints"],["Trigonometric Double-Angle & Half-Angle Identities","sin\\s*2\\s*θ|cos\\s*2\\s*θ"],["Conic Sections: Circle, Parabola, Ellipse & Hyperbola","center.*radius.*equation"],["Distance Between Two Points & Point-to-Line","coordinates.*straight.line separation"],["Derivatives of Common Functions & Chain Rule","instantaneous rate of change"],["L'Hôpital's Rule for Indeterminate Limits","limiting value.*approaches"],["Standard Integration Formulas & Integration by Parts","antiderivative.*(?:energy|interval)"],["First-Order Linear Differential Equation","dy/dt.*y\\(0\\)"],["Second-Order Homogeneous Linear ODE (Constant Coeff.)","y″.*y′.*general solution"],["Vector Dot Product & Cross Product","force.*displacement.*work"],["Permutations, Combinations & Binomial Probability","groups.*selected.*order"],["Luminous flux and solid angle","spherical candlepower"],["Vertical surface illuminance","wall point.*illuminance"],["Lamp displacement for changed illumination","closer.*double illuminance"],["Spacing and maintenance factors","lumen depreciation.*maintenance factor"],["Grouped demand and current","load group.*demand\\s+current|load group.*demand.*current"],["Travelling wave reflection","incident voltage wave.*reflected voltage"],["Two-part and three-part tariffs","fixed fee.*demand charge.*energy charge"],["Joule heating and electrolysis","resistor.*(?:minute|seconds).*energy.*heat"],["Waveform RMS and average","peak sinusoid.*(?:RMS|average)"],["Synchronous impedance test","open.circuit phase voltage.*short.circuit phase current"],["Wye-delta starting ratios","delta.rated.*wye starting"],["Blocked-rotor equivalent impedance","blocked.rotor test"],["Magnetic field of wire, coil and solenoid","solenoid.*flux density"],["Potential gradient and Poisson equation","electrostatic potential.*electric field"],["Maxwell field equations","electric flux density.*volume charge density"],["Wave propagation and skin depth","phase constant.*wavelength"],["Exponent, Radical and Logarithm Laws","simplify.*log"],["Factoring and Inequality Rules","factor.*solve.*[<≤>]"],["Straight Lines and Slope","line through.*\\("],["Sum and Difference Identities","angle.sum identity"],["Critical Points, Extrema and Inflection Points","classify.*stationary point"],["Basic Antiderivatives and U-Substitution","integrate.*\\([^)]*x[^)]*\\).*dx"],["Improper Integrals","integral.*infinity"],["Kirchhoff's current and voltage laws","node receives.*outgoing"],["Millman's theorem (parallel voltage-source branches)","parallel branches.*sources.*common.node voltage"],["Magnetic flux and flux density","field passes normally.*area.*flux"],["DC motor starting resistance","starting current.*starting resistance"],["Circular motion and frictionless banking","around a circle.*acceleration"],["Maximum transverse shear stress in solid beams","rectangular beam.*transverse shear"],["Annuity due present and future worth","beginning.of.year payments"],["Capital recovery and sinking fund factors","end.year deposits.*accumulate"],["Quadratic mean (root mean square)","find RMS of\\s+\\d"],["Newton's law of cooling","cools.*room.*temperature after"],["Multinomial distribution","category probabilities.*each category"],["Thevenin and Norton source equivalence","open.circuit voltage.*short.circuit current.*equivalent resistance"],["Ideal full-wave bridge rectifier average voltage","bridge.*sinusoid.*mean output"],["Circuit breaker three-phase apparent interrupting power","fault.*fault MVA"],["Current transformer ratio (ideal)","\\bCT\\b.*secondary current"],["Second-order damping ratio and natural frequency","denominator.*ωn.*ζ"],["Three-phase distribution transformer rated current","three.phase transformer.*rated line current"],["Solar cell conversion efficiency","irradiance.*yields.*efficiency"],["Boolean identities and De Morgan laws","NOT\\s*\\(.*AND"],["Thermal expansion and constrained stress","free.*bar.*heated.*elongation"],["Pearson correlation coefficient","x=\\(.*y=\\(.*find r"],["Simple least-squares linear regression","data.*fitted line"],["Confidence interval for population mean (unknown variance)","t critical.*margin of error"],["One-sample t statistic","sample mean.*null mean.*find t"],["One-way ANOVA F statistic","SSB.*SSW"],["Bisection root iteration","midpoint.*next bracket"],["Newton-Raphson iteration","start at x0.*next estimate"],["Secant method iteration","x0=.*x1=.*find x2"],["Composite trapezoidal quadrature","approximate integral.*using n="],["Composite Simpson one-third quadrature","integrate.*with n="],["Euler method for ordinary differential equations","y′=.*use h=.*estimate y"],["Linear interpolation","values at x=.*estimate at x="]];
const codeTopicCues=[["PEC Voltage Drop (Single-Phase & Three-Phase)","classroom.*voltage.drop"],["PEC Motor Branch Circuit Conductor & OCPD","motor FLC.*breaker upper bound"],["PEC Continuous vs. Non-Continuous Load Sizing","continuous load.*noncontinuous load"],["Corrected conductor ampacity","base ampacity.*derating"],["Hermetic motor-compressor disconnect","branch.selection current.*disconnect"],["Multiple motor feeder minimum ampacity","three motors.*FLC.*feeder minimum"],["Multiple motor feeder non-time-delay fuse study method","branch protective device.*feeder protection"],["Generator conductor minimum ampacity","generator nameplate current.*conductor minimum"],["Supervised transformer protection classroom case","classroom.*transformer.*line currents only"],["Capacitor circuit conductor minimum ampacity","rated capacitor current.*conductor minimum"],["Solar photovoltaic conductor sizing study rule","classroom factor.*adjusted current"],["Grouped demand and current","load group.*demand current"]];
export function identifyOwnerMethodCandidates(question,references=[]){
 const stem=stemOf(question);
 const codeTopics=codeTopicCues.filter(([,p])=>new RegExp(p,'i').test(stem)).map(([title])=>title);
 if(codeTopics.length)return {state:'reference-required',candidates:[],recognizedTopics:codeTopics,guidance:'Verify applicable code conditions and supplied classroom assumptions; do not infer missing multipliers.'};
 if(/\b(?:PEC|Philippine Electrical Code|RA\s*7920)\b/i.test(stem))return {state:'reference-required',candidates:[],guidance:'Identify the official applicable code edition, article/table and installation conditions. Use no guessed code values.'};
 if(/\b(?:diagram|figure|shown below|shown above)\b/i.test(stem))return {state:'image-required',candidates:[],guidance:'Inspect the original figure before selecting a method.'};
 const byTitle=new Map(references.map(e=>[e.title,e]));for(const e of Object.values(specialMethods))if(!byTitle.has(e.title))byTitle.set(e.title,e);
 const found=new Map();
 for(const [title,p] of additionalTopicCues)if(new RegExp(p,'i').test(stem)&&byTitle.has(title))found.set(title,byTitle.get(title));
 for(const [domain,target,titles] of [...TARGET_PRIORITY,...CANDIDATES])if(domain.test(stem)&&target.test(stem))for(const title of titles){const e=byTitle.get(title);if(e&&!found.has(title))found.set(title,e);}
 if(found.size)return {state:'candidate',candidates:[...found.values()].slice(0,6),guidance:'Check the requested quantity, conditions and units; use only compatible candidates. Combine methods if required.'};
 const q=tokens(stem),rank=references.map(e=>{
  const title=new Set(tokens(e.title)),body=new Set(tokens([e.topic,e.usage,e.condition,e.trap].join(' ')));
  const a=q.filter(w=>title.has(w)).length,b=q.filter(w=>body.has(w)).length;
  return {e,a,b,score:5*a+Math.min(b,5)};
 }).filter(x=>x.a>=2||(x.a>=1&&x.b>=3)).sort((a,b)=>b.score-a.score);
 if(rank.length)return {state:'tentative',candidates:rank.slice(0,3).map(x=>x.e),guidance:'Vocabulary similarity only; independently establish applicability.'};
 return {state:'unmatched',candidates:[],guidance:'No reliable Vault match. Derive from first principles or request the specific missing data; never force a formula.'};
}
export function ownerMethodCandidateContext(records,references=[]){
 const input=records.slice(0,20),rows=[];
 // Allocate each question its own share, so the last ID cannot be truncated
 // simply because earlier questions had several lengthy formula references.
 const budget=Math.floor(14000/Math.max(1,input.length))-1;
 const clean=(v,n)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,n);
 for(const [i,record] of input.entries()){
  const id=String(record.id??i+1).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,48)||String(i+1);
  const found=identifyOwnerMethodCandidates(record.question,references);
  const head='Question '+id+' ['+found.state+']: '+clean(found.guidance,165);
  const titles=(found.recognizedTopics||found.candidates.slice(0,4).map(e=>e.title)).join('; ');
  const first=found.candidates[0];
  const detail=first?'\nPrimary candidate: '+clean(first.formula||'Concept',300)+(first.usage?' | Use: '+clean(first.usage,180):'')+(first.trap?' | Trap: '+clean(first.trap,160):'')+(first.verification?' | Review: '+clean(first.verification,60):''):'';
  rows.push((head+(titles?'\nCandidate titles: '+clean(titles,240):'')+detail).slice(0,budget));
 }
 return rows.join('\n');
}
