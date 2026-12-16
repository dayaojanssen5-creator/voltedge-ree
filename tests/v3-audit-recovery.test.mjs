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
