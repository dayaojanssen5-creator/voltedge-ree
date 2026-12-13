import test from 'node:test';
import assert from 'node:assert/strict';
import {planOwnerEquations as solve} from '../api/_knowledge/equation-planner.mjs';
const cases=[
  [
    {
      "model": "induction",
      "assumption": "steady-motoring",
      "given": {
        "f": 50,
        "p": 4,
        "nr": 1440,
        "pc": 800
      },
      "target": "pm"
    },
    19200
  ],
  [
    {
      "model": "induction",
      "assumption": "steady-motoring",
      "given": {
        "ns": 1500,
        "pm": 19200,
        "pc": 800
      },
      "target": "nr"
    },
    1440
  ],
  [
    {
      "model": "dc",
      "assumption": "single-ohmic-resistor",
      "given": {
        "p": 100,
        "r": 25
      },
      "target": "v"
    },
    50
  ],
  [
    {
      "model": "dc",
      "assumption": "single-ohmic-resistor",
      "given": {
        "v": 120,
        "p": 600
      },
      "target": "r"
    },
    24
  ],
  [
    {
      "model": "threePhase",
      "assumption": "balanced-rms-lagging-load",
      "given": {
        "v": 400,
        "i": 20,
        "pf": 0.8
      },
      "target": "q"
    },
    8313.84387633061
  ],
  [
    {
      "model": "threePhase",
      "assumption": "balanced-rms-lagging-load",
      "given": {
        "p": 8000,
        "q": 6000,
        "v": 400
      },
      "target": "i"
    },
    14.433756729740644
  ]
];
const guards=[
  [
    {
      "model": "dc",
      "assumption": "single-ohmic-resistor",
      "given": {
        "v": 10,
        "i": 2,
        "r": 8
      },
      "target": "p"
    },
    "inconsistent"
  ],
  [
    {
      "model": "induction",
      "assumption": "steady-motoring",
      "given": {
        "ns": 1500,
        "nr": 1500,
        "pc": 800
      },
      "target": "pm"
    },
    "invalid-derived"
  ],
  [
    {
      "model": "dc",
      "assumption": "single-ohmic-resistor",
      "given": {
        "v": 10
      },
      "target": "p"
    },
    "insufficient-data"
  ],
  [
    {
      "model": "threePhase",
      "given": {
        "v": 400,
        "i": 20
      },
      "target": "s"
    },
    "unsupported"
  ]
];
for(const [q,e] of cases)test(q.model+' '+q.target,()=>{const r=solve(q);assert.equal(r.status,'solved');assert.ok(Math.abs(r.value-e)<1e-7*Math.max(1,e));});
for(const [q,e] of guards)test(e,()=>assert.equal(solve(q).status,e));
