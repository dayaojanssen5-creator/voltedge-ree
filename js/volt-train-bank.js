/* Original parameterized learning drills. No external AI or assessment-bank access. */
(function(root){
'use strict';
const methods=[
 ['ohm','EE','Electric Circuits 1',['Circuits',"Ohm's law and basic DC power"],'Current in an ohmic resistor','I = V / R',['I = V × R','I = R / V','I = V² / R'], n=>{let r=3+n,v=r*(2+n);return [`A ${r} Ω resistor has ${v} V across it. Find current.`,2+n,'A',`I = ${v} / ${r} = ${2+n} A`]}],
 ['power','EE','Electric Circuits 1',['Circuits','DC power','Ohm\'s law and basic DC power'],'Power dissipated using current and resistance','P = I²R',['P = I/R','P = IR','P = R/I²'], n=>{let i=2+n,r=4+n;return [`A ${r} Ω resistor carries ${i} A. Find power.`,i*i*r,'W',`P = ${i}² × ${r} = ${i*i*r} W`]}],
 ['transformer','EE','Transformers',['Transformer EMF Equation & Turns Ratio'],'Ideal transformer secondary voltage','V₂ = V₁N₂/N₁',['V₂ = V₁N₁/N₂','V₂ = V₁ + N₂','V₂ = V₁N₁N₂'],n=>{let v=120+12*n;return [`An ideal transformer with 600 primary turns and 150 secondary turns receives ${v} V. Find secondary voltage.`,v/4,'V',`V₂ = ${v} × 150/600 = ${v/4} V`]}],
 ['speed','EE','AC Machines',['Induction motors','Synchronous Speed & Induction Motor Slip'],'Synchronous machine speed','Nₛ = 120f/p',['Nₛ = 60f/p','Nₛ = 120p/f','Nₛ = fp/120'],n=>{let p=2*(2+n%3),f=60;return [`Find synchronous speed of a ${p}-pole, ${f} Hz machine.`,120*f/p,'rpm',`Nₛ = 120 × ${f}/${p} = ${120*f/p} rpm`]}],
 ['force','ESAS','Mechanics',['Net force','Engineering Mechanics'],'Net force from mass and acceleration','F = ma',['F = m/a','F = a/m','F = mv'],n=>{let m=5+n,a=2+n;return [`A ${m} kg cart accelerates at ${a} m/s². Find net force.`,m*a,'N',`F = ${m} × ${a} = ${m*a} N`]}],
 ['heat','ESAS','Thermodynamics',['Heat transfer without phase change','Sensible heat'],'Sensible heat without phase change','Q = mcΔT',['Q = mc/ΔT','Q = mΔT/c','Q = cΔT/m'],n=>{let m=2+n,t=10+5*n;return [`Raise ${m} kg of liquid through ${t} °C. Specific heat is 4 kJ/(kg·°C). Find heat added.`,m*4*t,'kJ',`Q = ${m} × 4 × ${t} = ${m*4*t} kJ`]}],
 ['interest','ESAS','Engineering Economics',['Economics','Compound Interest & Future/Present Worth'],'Future worth at annual compound interest','F = P(1+i)ⁿ',['F = P(1+in)','F = P/(1+i)ⁿ','F = Piⁿ'],n=>{let p=1000*(n+1),v=p*1.1**2;return [`₱${p} is invested at 10% compounded annually for 2 years. Find future worth.`,v,'PHP',`F = ${p}(1.10)² = ${Math.round(v*100)/100} PHP`]}],
 ['pressure','ESAS','Fluid Mechanics',['Fluids','Gauge pressure at fluid depth'],'Gauge pressure at depth below an open free surface','p = ρgh',['p = ρg/h','p = gh/ρ','p = ρh/g'], n=>{let h=2+n;return [`Find gauge pressure at ${h} m depth in water (ρ = 1000 kg/m³, g = 9.81 m/s²), in kPa.`,9.81*h,'kPa',`p = 1000 × 9.81 × ${h}/1000 = ${Math.round(981*h)/100} kPa`]}],
 ['ap','MATH','Sequences and Series',['Series','Arithmetic & Geometric Progressions (AP & GP)'],'Nth term of an arithmetic sequence','aₙ = a₁ + (n−1)d',['aₙ = a₁ + nd','aₙ = a₁dⁿ','aₙ = n(a₁+d)'],n=>{let a=3+n,d=2+n,k=5+n,v=a+(k-1)*d;return [`An arithmetic sequence starts at ${a} with difference ${d}. Find term ${k}.`,v,'',`aₙ = ${a} + (${k}−1)×${d} = ${v}`]}],
 ['det','MATH','Linear Algebra',['Matrices: 2×2 Determinant, Inverse & Cramer\'s Rule','Matrices'],'2×2 determinant for rows (a,b), (c,d)','ad − bc',['ad + bc','ab − cd','ac − bd'],n=>{let a=6+n,b=2,c=3,d=4+n,v=a*d-b*c;return [`Find determinant of rows (${a}, 2) and (3, ${d}).`,v,'',`${a}×${d} − 2×3 = ${v}`]}],
 ['derivative','MATH','Differential Calculus',['Calculus','Derivatives of Common Functions & Chain Rule'],'Derivative of axᵏ for constant a','akxᵏ⁻¹',['axᵏ⁻¹','akxᵏ','axᵏ⁺¹/(k+1)'],n=>{let a=2+n,x=2+n,v=3*a*x*x;return [`For f(x) = ${a}x³, find f′(${x}).`,v,'',`f′(x) = ${3*a}x²; f′(${x}) = ${v}`]}],
 ['distance','MATH','Analytic Geometry',['Analytic geometry','Distance Between Two Points & Point-to-Line'],'Distance between Cartesian points','√((x₂−x₁)²+(y₂−y₁)²)',['|x₂−x₁|+|y₂−y₁|','(x₂−x₁)²+(y₂−y₁)²','√(x₂−x₁+y₂−y₁)'], n=>{let k=n+1;return [`Find distance from (1, 2) to (${1+3*k}, ${2+4*k}).`,5*k,'',`d = √((${3*k})² + (${4*k})²) = ${5*k}`]}]
].map(([id,subject,topic,aliases,recall,formula,distractors,calc])=>({id,subject,topic,aliases,recall,formula,distractors,calc}));
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const match=(m,r)=>m.subject===r.subject&&[m.topic,...m.aliases].some(t=>norm(t)===norm(r.topic));
function make(m,kind,variant=0){
 const n=Math.max(0,Math.floor(variant)%9),[prompt,value,unit,explanation]=m.calc(n);
 const fmt=x=>String(Math.round(x*100)/100)+(unit?' '+unit:'');
 const answer=kind==='recall'||kind==='setup'?m.formula:fmt(value);
 const wrong=kind==='recall'||kind==='setup'?m.distractors:[fmt(value*2),fmt(value/2),fmt(value+Math.max(1,Math.abs(value)*.2))];
 const choices=[answer,...wrong];const shift=n%4;choices.push(...choices.splice(0,shift));
 return {id:m.id,subject:m.subject,topic:m.topic,prompt:kind==='recall'?'Recall the formula: '+m.recall+'.':kind==='setup'?prompt+' Choose the correct starting equation (do not calculate yet).':prompt,choices,answer,explanation:kind==='recall'?m.recall+': '+m.formula+'.':kind==='setup'?'Start with '+m.formula+'. '+explanation:explanation};
}
root.veTrainBank={methods,match,make};
})(globalThis);
