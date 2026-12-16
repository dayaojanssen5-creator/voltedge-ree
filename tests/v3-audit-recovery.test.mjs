import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {sourceFallbackPlan} from '../api/_knowledge/v3-source-fallback.mjs';
import {pythonRequests} from '../api/_knowledge/python-v3-bridge.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const cases=[
  [
    "center_tap_rectifier_piv",
    "Each half of an ideal center-tap rectifier secondary provides 28 V RMS, sinusoidal and unfiltered. Determine the diode peak inverse voltage.",
    79.19595949289332,
    "V"
  ],
  [
    "rectangle_area",
    "The width of a rectangle is 8 cm and its length is 17 cm. Determine area.",
    136,
    "cm²"
  ],
  [
    "inductor_energy",
    "A 75 mH linear inductor carries 4 A of instantaneous current. What magnetic energy is stored in J?",
    0.6,
    "J"
  ],
  [
    "per_unit_base_conversion",
    "Convert a 0.24 pu impedance magnitude from 13.8 kV and 20 MVA bases to 6.9 kV and 10 MVA bases on the same winding side. Find the new per-unit impedance magnitude.",
    0.48,
    "pu"
  ],
  [
    "hyperbola_focal_distance",
    "For a hyperbola, the semitransverse and semiconjugate axes are 8 cm and 15 cm respectively. Determine the center-to-focus distance in cm.",
    17,
    "cm"
  ],
  [
    "conditional_probability",
    "If P(B) = 60% and P(A and B) = 15%, determine P(A given B) in percent.",
    25,
    "%"
  ],
  [
    "carnot_efficiency",
    "A reversible Carnot heat engine uses reservoirs at 750 K hot and 300 K cold. What is the thermal efficiency in percent?",
    60,
    "%"
  ],
  [
    "shaft_power",
    "A shaft turns at 900 rpm while transmitting a constant torque of 150 N·m. Determine the mechanical power in kW.",
    14.137166941154069,
    "kW"
  ],
  [
    "series_lc_resonance",
    "An ideal series RLC circuit contains a 25 mH inductor and a 4 µF capacitor. Determine its resonant frequency in Hz.",
    503.2921210448704,
    "Hz"
  ],
  [
    "ellipse_focal_distance",
    "The semimajor and semiminor axes of an ellipse are 17 cm and 8 cm, respectively. Find center-to-focus distance in cm.",
    15,
    "cm"
  ],
  [
    "hydrostatic_gauge_pressure",
    "A static liquid of density 850 kg/m³ has a depth of 3 m below an atmospheric free surface. With gravity of 9.8 m/s², find gauge pressure in kPa.",
    24.99,
    "kPa"
  ],
  [
    "two_wire_loop",
    "A two-wire DC supply has each conductor 75 m in one-way length, conductor area 2.5 mm² and resistivity 0.0000000175 Ω·m. Find total loop resistance.",
    1.05,
    "Ω"
  ],
  [
    "boost_ideal",
    "An ideal boost converter in continuous conduction mode supplies output voltage of 60 V from input voltage of 24 V. Find duty cycle.",
    60,
    "%"
  ],
  [
    "rotary_adjacent_voltage_ratio",
    "An ideal six-phase rotary converter has six equally spaced slip rings. Find ratio of AC voltage between adjacent rings to DC voltage.",
    0.3535533905932737,
    "1"
  ],
  [
    "inductor_energy",
    "A linear inductor of 120 mH carries an instantaneous current of 5 A. Determine stored magnetic energy in J.",
    1.5,
    "J"
  ],
  [
    "hyperbola_focal_distance",
    "A hyperbola has semiconjugate axis 12 cm and semitransverse axis 5 cm. Find center-to-focus distance in cm.",
    13,
    "cm"
  ],
  [
    "carnot_efficiency",
    "A reversible Carnot heat engine receives heat at 800 K and rejects heat at 320 K. Calculate thermal efficiency in percent.",
    60,
    "%"
  ],
  [
    "hydrostatic_gauge_pressure",
    "In a static liquid of density 900 kg/m³, a point is 4 m below the atmospheric free surface. Using gravity of 9.8 m/s², find gauge pressure in kPa.",
    35.28,
    "kPa"
  ],
  [
    "series_lc_resonance",
    "An ideal series RLC circuit uses a capacitor of 16 µF and an inductor of 40 mH. Find resonant frequency in Hz.",
    198.94367886486918,
    "Hz"
  ]
];
const negatives=[[0,"each half","entire"],[0,"unfiltered","filtered"],[2,"instantaneous","RMS"],[3,"same winding side","different winding side"],[4,"hyperbola","ellipse"],[5,"15%","75%"],[6,"750 K","250 K"],[7,"torque","force"],[8,"series","parallel"],[9,"17 cm","7 cm"],[10,"gauge pressure","absolute pressure"],[11,"one-way length","total length"],[12,"60 V","12 V"],[12,"continuous","discontinuous"],[13,"six equally","twelve equally"]];
const rows=cases.map(([id,stem,value,unit],i)=>{
 const opts=[value*.61,value,value*1.47,value*2.1].map((x,j)=>({letter:'ABCD'[j],text:x.toFixed(7)+(unit==='1'?'':' '+unit)}));
 return {id,value,unit,opts,q:{id:'retest'+i,needsImage:false,question:stem+'\n'+opts.map(c=>c.letter+'. '+c.text).join('\n')}};
});
test('all 14 audit failures and five additional variants reach Python with source evidence',()=>{
 const records=rows.map(r=>{
  const p=sourceFallbackPlan(r.q);
  assert.equal(p?.relations?.[0]??p?.model,r.id,r.q.question);
  assert.equal(p.output_unit,r.unit);
  const req=pythonRequests([{batchId:r.q.id,itemType:'FORMULA',pythonPlan:p}],[r.q],()=>r.opts);
  assert.equal(req.length,1,r.q.question);
  assert.equal(checkPlanEvidence(req[0].plan,r.q.question).status,'source-matched');
  const fake=structuredClone(p);fake.givens[Object.keys(fake.givens)[0]].value*=2;
  assert.equal(checkPlanEvidence(fake,r.q.question).status,'source-unconfirmed');
  assert.equal(sourceFallbackPlan({...r.q,needsImage:true}),null);
  return req[0];
 });
 const script="import json,sys\nfrom api._knowledge.v3_engine import calculate,match_choices\nout=[]\nfor r in json.load(sys.stdin):\n a=calculate(r['plan']);a.update(match_choices(a,r['choices']));out.append(a)\nprint(json.dumps(out))";
 const proc=spawnSync('python',['-c',script],{input:JSON.stringify(records),encoding:'utf8',timeout:30000});
 assert.equal(proc.status,0,proc.stderr);
 const results=JSON.parse(proc.stdout);assert.equal(results.length,rows.length);
 for(const [i,r] of results.entries()){
  assert.ok(Math.abs(r.value-rows[i].value)<=1e-7*Math.max(1,rows[i].value),JSON.stringify(r));
  assert.equal(r.unit,rows[i].unit);assert.equal(r.status,'unique-match');assert.equal(r.letter,'B');
 }
});
test('reject incompatible or ambiguous changes',()=>{
 for(const [i,a,z] of negatives){
  const r=rows[i],bad=r.q.question.replace(new RegExp(a,'i'),z);
  assert.notEqual(bad,r.q.question);
  assert.equal(sourceFallbackPlan({...r.q,question:bad}),null,bad);
 }
});

const requestVerbs=["Compute","Evaluate","Obtain","Work out","Solve for","What is","CALCULATE"];
const labeledCases=[
  [
    "A linear inductor. Instantaneous current = 6 A; Inductance = 80 mH. Work out stored magnetic energy in J.",
    1.44,
    "J",
    "inductor_energy"
  ],
  [
    "An ideal series RLC circuit. Capacitance = 10 µF; Inductance = 40 mH. Compute resonant frequency in Hz.",
    251.6460605224352,
    "Hz",
    "series_lc_resonance"
  ],
  [
    "An ellipse. Semiminor axis = 8 cm; Semimajor axis = 17 cm. Evaluate center-to-focus distance in cm.",
    15,
    "cm",
    "ellipse_focal_distance"
  ],
  [
    "A hyperbola. Semiconjugate axis = 12 cm; Semitransverse axis = 5 cm. Obtain center-to-focus distance in cm.",
    13,
    "cm",
    "hyperbola_focal_distance"
  ],
  [
    "A reversible Carnot heat engine. Cold reservoir temperature = 300 K; Hot reservoir temperature = 750 K. Solve for thermal efficiency in percent.",
    60,
    "%",
    "carnot_efficiency"
  ],
  [
    "A static liquid with an atmospheric free surface. Gravity = 9.8 m/s²; Depth below the free surface = 2.5 m; Density = 800 kg/m³. Compute gauge pressure in kPa.",
    19.6,
    "kPa",
    "hydrostatic_gauge_pressure"
  ],
  [
    "A rotating shaft transmitting steady torque. Torque = 100 N·m; Shaft speed = 1200 rpm. Evaluate mechanical power in kW.",
    12.566370614359172,
    "kW",
    "shaft_power"
  ],
  [
    "A per-unit impedance magnitude on the same winding side. New power base = 60 MVA; Old impedance magnitude = 0.2 pu; New voltage base = 20 kV; Old power base = 30 MVA; Old voltage base = 10 kV. Obtain new per-unit impedance magnitude in pu.",
    0.1,
    "pu",
    "per_unit_base_conversion"
  ],
  [
    "Two events A and B. P(A and B) = 18%; P(B) = 60%. Work out P(A given B) in percent.",
    30,
    "%",
    "conditional_probability"
  ],
  [
    "A rectangle. Width = 9 cm; Length = 21 cm. Compute area in cm².",
    189,
    "cm²",
    "rectangle_area"
  ],
  [
    "An ideal boost converter in continuous conduction mode. Output voltage = 75 V; Input voltage = 30 V. Compute duty cycle in percent.",
    60,
    "%",
    "boost_ideal"
  ],
  [
    "A two-wire DC circuit with identical conductors. Resistivity = 0.000000018 Ω·m; Conductor cross-sectional area = 3 mm²; Length of each conductor = 50 m. Obtain total loop resistance in Ω.",
    0.6,
    "Ω",
    "two_wire_loop"
  ]
];
const invalidLabeled=["A linear inductor. RMS current = 6 A; Inductance = 80 mH. Work out stored magnetic energy in J.","A linear inductor. Instantaneous current = 6 A; Instantaneous current = 80 mH. Work out stored magnetic energy in J.","An ideal parallel RLC circuit. Capacitance = 10 µF; Inductance = 40 mH. Compute resonant frequency in Hz.","An ideal series RLC circuit. Capacitance = 10 µF; Inductance = 40 MH. Compute resonant frequency in Hz.","An ellipse. Semiminor axis = 8 cm; Semimajor axis = 7 cm. Evaluate center-to-focus distance in cm.","A reversible Carnot heat engine. Cold reservoir temperature = 300 K; Hot reservoir temperature = 250 K. Solve for thermal efficiency in percent.","A static liquid with an pressurized free surface. Gravity = 9.8 m/s²; Depth below the free surface = 2.5 m; Density = 800 kg/m³. Compute gauge pressure in kPa.","Two events A and B. P(A and B) = 90%; P(B) = 60%. Work out P(A given B) in percent.","An ideal boost converter in continuous conduction mode. Output voltage = 20 V; Input voltage = 30 V. Compute duty cycle in percent.","A two-wire DC circuit with identical conductors. Resistivity = 0.000000018 Ω·m; Conductor cross-sectional area = 3 mm²; Total length = 50 m. Obtain total loop resistance in Ω.","A rotating shaft transmitting steady torque. Force = 100 N·m; Shaft speed = 1200 rpm. Evaluate mechanical power in kW.","A linear inductor. Instantaneous current = 6 A; Inductance = 80 mH. Do not compute stored magnetic energy in J."];
test('shared instruction grammar accepts equivalent commands across all recovered routes',()=>{
 for(const [id,stem,value,unit] of cases)for(const verb of requestVerbs){
  const text=stem.replace(/\b(?:What magnetic energy is stored|Find|Determine|Calculate|What is)\b/i,m=>/^what magnetic/i.test(m)?verb+' the stored magnetic energy':verb);
  const choices=['A','B','C','D'].map((letter,i)=>({letter,text:String(i+1)}));
  const q={id:'command',needsImage:false,question:text+'\nA. 1\nB. 2\nC. 3\nD. 4'};
  const p=sourceFallbackPlan(q);assert.equal(p?.relations?.[0]??p?.model,id,text);
  const req=pythonRequests([{batchId:q.id,itemType:'FORMULA',pythonPlan:p}],[q],()=>choices);
  assert.equal(req.length,1,text);assert.equal(checkPlanEvidence(req[0].plan,q.question).status,'source-matched');
 }
});
test('independent labelled quantities route to real Python with shuffled values',()=>{
 const records=labeledCases.map(([stem,value,unit,id],i)=>{
  const index=i%4,vals=[value*.55,value*1.42,value*2];vals.splice(index,0,value);
  const choices=vals.map((x,j)=>({letter:'ABCD'[j],text:x.toFixed(7)+' '+unit}));
  const q={id:'label'+i,needsImage:false,question:stem+'\n'+choices.map(x=>x.letter+'. '+x.text).join('\n')};
  const p=sourceFallbackPlan(q);assert.equal(p?.relations?.[0],id,stem);
  const req=pythonRequests([{batchId:q.id,itemType:'FORMULA',pythonPlan:p}],[q],()=>choices);
  assert.equal(req.length,1);assert.equal(checkPlanEvidence(req[0].plan,q.question).status,'source-matched');
  return req[0];
 });
 const script="import json,sys\nfrom api._knowledge.v3_engine import calculate,match_choices\nout=[]\nfor r in json.load(sys.stdin):\n a=calculate(r['plan']);a.update(match_choices(a,r['choices']));out.append(a)\nprint(json.dumps(out))";
 const proc=spawnSync('python',['-c',script],{input:JSON.stringify(records),encoding:'utf8',timeout:30000});
 assert.equal(proc.status,0,proc.stderr);
 const results=JSON.parse(proc.stdout);
 assert.equal(results.length,labeledCases.length);
 for(const [i,r] of results.entries()){const [,value,unit]=labeledCases[i];assert.ok(Math.abs(r.value-value)<=1e-7*Math.max(1,value));assert.equal(r.unit,unit);assert.equal(r.status,'unique-match');assert.equal(r.letter,'ABCD'[i%4]);}
});
test('labelled clauses reject missing, repeated or incompatible roles',()=>{
 for(const stem of invalidLabeled)assert.equal(sourceFallbackPlan({needsImage:false,question:stem+'\nA. 1\nB. 2\nC. 3\nD. 4'}),null,stem);
});
