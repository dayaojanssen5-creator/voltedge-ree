import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const cases=[
  [
    "rotor electrical frequency",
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
    "A 6-pole, 60 Hz induction motor operates at 1164 rpm. Calculate the rotor electrical frequency.",
    true
  ],
  [
    "microfarad",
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
    "A 47 microfarad capacitor is initially charged to 90 V. Find its stored energy in millijoules.",
    true
  ],
  [
    "microampere",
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
    "A BJT in forward-active operation has beta 85 and base current 42 microamperes. Determine emitter current.",
    true
  ],
  [
    "wrong prefix",
    {
      "model": "symbolic",
      "relations": [
        "capacitor_energy"
      ],
      "target": "energy",
      "givens": {
        "capacitance": {
          "value": 47,
          "unit": "nF"
        },
        "voltage": {
          "value": 90,
          "unit": "V"
        }
      },
      "output_unit": "mJ"
    },
    "A 47 microfarad capacitor is initially charged to 90 V. Find its stored energy in millijoules.",
    false
  ],
  [
    "Carnot maximum",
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
    "An ideal heat engine operates between reservoirs at 520 K and 310 K. Find its maximum thermal efficiency.",
    true
  ],
  [
    "actual heat engine not ideal",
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
    "A heat engine operates between reservoirs at 520 K and 310 K. Find its thermal efficiency.",
    false
  ]
];
for(const [name,plan,stem,want] of cases)test(name,()=>assert.equal(checkPlanEvidence(plan,stem).status==='source-matched',want));
