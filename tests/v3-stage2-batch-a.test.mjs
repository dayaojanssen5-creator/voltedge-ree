// Offline manually supplied interpretation plans; not live AI accuracy.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
import {pythonRequests} from '../api/_knowledge/python-v3-bridge.mjs';
const rows=[
  [
    2,
    "A balanced three-phase load draws 32 A line current from a 415 V line-to-line supply at 0.86 lagging power factor. Determine total real power.",
    [
      "23.00163 kW",
      "19.78141 kW",
      "11.4208 kW",
      "34.2624 kW"
    ],
    {
      "model": "symbolic",
      "relations": [
        "three_phase_va",
        "ac_real_power"
      ],
      "target": "real_power",
      "givens": {
        "line_current": {
          "value": 32,
          "unit": "A"
        },
        "line_voltage": {
          "value": 415,
          "unit": "V"
        },
        "power_factor": {
          "value": 0.86,
          "unit": "1"
        }
      },
      "output_unit": "kW"
    },
    19.781405863082632,
    "B"
  ],
  [
    4,
    "A 40 kVA transformer operates at 75% rated load and 0.8 power factor. Core loss is 240 W and full-load copper loss is 640 W. Determine efficiency.",
    [
      "96.46302 %",
      "97.08738 %",
      "97.56098 %",
      "98.03922 %"
    ],
    {
      "model": "symbolic",
      "relations": [
        "transformer_output",
        "transformer_copper_loss",
        "transformer_efficiency"
      ],
      "target": "efficiency",
      "givens": {
        "rated_va": {
          "value": 40,
          "unit": "kVA"
        },
        "load_fraction": {
          "value": 75,
          "unit": "%"
        },
        "power_factor": {
          "value": 0.8,
          "unit": "1"
        },
        "core_loss": {
          "value": 240,
          "unit": "W"
        },
        "full_load_copper_loss": {
          "value": 640,
          "unit": "W"
        }
      },
      "output_unit": "%"
    },
    97.5609756097561,
    "C"
  ],
  [
    5,
    "A 6-pole, 60 Hz induction motor operates at 1164 rpm. Calculate the rotor electrical frequency.",
    [
      "36 Hz",
      "3.6 Hz",
      "58.2 Hz",
      "1.8 Hz"
    ],
    {
      "model": "symbolic",
      "relations": [
        "synchronous_speed",
        "motor_slip",
        "rotor_frequency"
      ],
      "target": "rotor_frequency",
      "givens": {
        "poles": {
          "value": 6,
          "unit": "poles"
        },
        "frequency": {
          "value": 60,
          "unit": "Hz"
        },
        "rotor_rpm": {
          "value": 1164,
          "unit": "rpm"
        }
      },
      "output_unit": "Hz"
    },
    1.8,
    "D"
  ],
  [
    9,
    "A 47 microfarad capacitor is initially charged to 90 V. Find its stored energy in millijoules.",
    [
      "190350 mJ",
      "2.115 mJ",
      "380.7 mJ",
      "190.35 mJ"
    ],
    {
      "model": "symbolic",
      "relations": [
        "capacitor_energy"
      ],
      "target": "energy",
      "givens": {
        "capacitance": {
          "value": 47,
          "unit": "µF"
        },
        "voltage": {
          "value": 90,
          "unit": "V"
        }
      },
      "output_unit": "mJ"
    },
    190.35,
    "D"
  ],
  [
    12,
    "A BJT in forward-active operation has beta 85 and base current 42 microamperes. Determine emitter current.",
    [
      "0.042 mA",
      "3.57 mA",
      "3.612 mA",
      "3612 mA"
    ],
    {
      "model": "symbolic",
      "relations": [
        "bjt_gain",
        "bjt_kcl"
      ],
      "target": "emitter_current",
      "givens": {
        "beta_gain": {
          "value": 85,
          "unit": "1"
        },
        "base_current": {
          "value": 42,
          "unit": "µA"
        }
      },
      "output_unit": "mA"
    },
    3.612,
    "C"
  ],
  [
    25,
    "An ideal heat engine operates between reservoirs at 520 K and 310 K. Find its maximum thermal efficiency.",
    [
      "40.38462 %",
      "67.74194 %",
      "59.61538 %",
      "100 %"
    ],
    {
      "model": "symbolic",
      "relations": [
        "carnot_efficiency"
      ],
      "target": "carnot_efficiency",
      "givens": {
        "hot_temperature": {
          "value": 520,
          "unit": "K"
        },
        "cold_temperature": {
          "value": 310,
          "unit": "K"
        }
      },
      "output_unit": "%"
    },
    40.38461538461539,
    "A"
  ],
  [
    30,
    "A 0.35 kg object moves at 12 m/s. Find kinetic energy.",
    [
      "4.2 J",
      "50.4 J",
      "25.2 J",
      "2.1 J"
    ],
    {
      "model": "symbolic",
      "relations": [
        "kinetic_energy"
      ],
      "target": "energy",
      "givens": {
        "mass": {
          "value": 0.35,
          "unit": "kg"
        },
        "speed": {
          "value": 12,
          "unit": "m/s"
        }
      },
      "output_unit": "J"
    },
    25.2,
    "C"
  ]
];
test('Stage 2 Batch A seven independently interpreted calculations through evidence, bridge, Python and choice matching',()=>{
 const requests=rows.map(([id,stem,opts,plan])=>{
  const choices=opts.map((text,i)=>({letter:'ABCD'[i],text}));
  const q={id:String(id),question:stem+'\n'+choices.map(c=>c.letter+'. '+c.text).join('\n'),needsImage:false};
  assert.equal(checkPlanEvidence(plan,q.question).status,'source-matched',q.question);
  const req=pythonRequests([{batchId:q.id,itemType:'FORMULA',pythonPlan:plan}],[q],()=>choices);
  assert.equal(req.length,1,q.question);return req[0];
 });
 const script="import json,sys\nfrom api._knowledge.v3_engine import calculate,match_choices\nout=[]\nfor r in json.load(sys.stdin):\n a=calculate(r['plan']);a.update(match_choices(a,r['choices']));out.append(a)\nprint(json.dumps(out))";
 const run=spawnSync('python',['-c',script],{input:JSON.stringify(requests),encoding:'utf8',timeout:60000});
 assert.equal(run.status,0,run.stderr);
 const result=JSON.parse(run.stdout);assert.equal(result.length,rows.length);
 result.forEach((r,i)=>{const [id,stem,opts,plan,expected,letter]=rows[i];
 assert.ok(Math.abs(r.value-expected)<=1e-7*Math.max(1,expected),JSON.stringify({id,r,expected}));
 assert.equal(r.unit,plan.output_unit);assert.equal(r.status,'unique-match',JSON.stringify({id,r}));assert.equal(r.letter,letter);
 });
});
