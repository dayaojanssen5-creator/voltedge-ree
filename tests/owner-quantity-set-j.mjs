import assert from 'node:assert/strict';
import {ownerQuantityGuard} from '../api/_knowledge/owner-quantity-guard.mjs';
const fixtures=[
  [
    "2. A 45-kW load operates at 0.60 lagging power factor. What capacitor-bank rating raises the power factor to 0.90 lagging?\nA. 60.00 kvar\nB. 21.79 kvar\nC. 38.21 kvar\nD. 81.79 kvar",
    "C."
  ],
  [
    "6. A 500-kVA, 480-V (line-to-line), three-phase transformer has 5% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 12.03 kA\nB. 0.601 kA\nC. 20.83 kA\nD. 7.22 kA",
    "A."
  ],
  [
    "16. A pump delivers water at $0.025 \\text{ m}^3/\\text{s}$ against a total head of 18 m. Pump efficiency is 72%. Use $\\rho = 1,000 \\text{ kg/m}^3$ and $g = 9.81 \\text{ m/s}^2$. Find shaft input power.\nA. 4.41 kW\nB. 3.18 kW\nC. 8.52 kW\nD. 6.13 kW",
    "D."
  ],
  [
    "18. An ideal gas in a rigid vessel is initially at 100 kPa gauge and $27^\\circ\\text{C}$. It is heated to $87^\\circ\\text{C}$. Ambient pressure stays at 100 kPa absolute. Find final gauge pressure.\nA. 240 kPa\nB. 120 kPa\nC. 140 kPa\nD. 322 kPa",
    "C."
  ],
  [
    "2. A 90-kW load operates at 0.60 lagging power factor. What capacitor-bank rating raises the power factor to 0.90 lagging?\nA. 60.00 kvar\nB. 21.79 kvar\nC. 76.41 kvar\nD. 81.79 kvar",
    "C."
  ],
  [
    "6. A 1000-kVA, 480-V (line-to-line), three-phase transformer has 5% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 24.06 kA\nB. 0.601 kA\nC. 20.83 kA\nD. 7.22 kA",
    "A."
  ],
  [
    "16. A pump delivers water at $0.050 \\text{ m}^3/\\text{s}$ against a total head of 18 m. Pump efficiency is 72%. Use $\\rho = 1,000 \\text{ kg/m}^3$ and $g = 9.81 \\text{ m/s}^2$. Find shaft input power.\nA. 4.41 kW\nB. 3.18 kW\nC. 8.52 kW\nD. 12.26 kW",
    "D."
  ],
  [
    "18. An ideal gas in a rigid vessel is initially at 200 kPa gauge and $27^\\circ\\text{C}$. It is heated to $87^\\circ\\text{C}$. Ambient pressure stays at 100 kPa absolute. Find final gauge pressure.\nA. 240 kPa\nB. 120 kPa\nC. 260 kPa\nD. 322 kPa",
    "C."
  ],
  [
    "2. A 45-kW load operates at 0.60 lagging power factor. What capacitor-bank rating raises the power factor to 0.90 leading?\nA. 60.00 kvar\nB. 21.79 kvar\nC. 38.21 kvar\nD. 81.79 kvar",
    null
  ],
  [
    "6. A 500-kVA, 480-V (line-to-line), single-phase transformer has 5% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 12.03 kA\nB. 0.601 kA\nC. 20.83 kA\nD. 7.22 kA",
    null
  ],
  [
    "16. A pump delivers water at $0.025 \\text{ m}^3/\\text{s}$ against a total head of 18 m. Pump efficiency is 72%. Use $\\rho = 1,000 \\text{ kg/m}^3$ and $g = 9.81 \\text{ m/s}^2$. Find hydraulic output power.\nA. 4.41 kW\nB. 3.18 kW\nC. 8.52 kW\nD. 6.13 kW",
    null
  ],
  [
    "18. An ideal gas in a rigid vessel is initially at 100 kPa gauge and $27^\\circ\\text{C}$. It is heated to $87^\\circ\\text{C}$. Ambient pressure stays at 100 kPa absolute. Find final absolute pressure.\nA. 240 kPa\nB. 120 kPa\nC. 140 kPa\nD. 322 kPa",
    null
  ],
  [
    "16. A pump delivers water at $0.025 \\text{ m}^3/\\text{s}$ against a total head of 18 m. Pump efficiency is 0%. Use $\\rho = 1,000 \\text{ kg/m}^3$ and $g = 9.81 \\text{ m/s}^2$. Find shaft input power.\nA. 4.41 kW\nB. 3.18 kW\nC. 8.52 kW\nD. 6.13 kW",
    "Review required"
  ],
  [
    "6. A 500-kVA, 480-V (line-to-line), three-phase transformer has 0% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 12.03 kA\nB. 0.601 kA\nC. 20.83 kA\nD. 7.22 kA",
    "Review required"
  ],
  [
    "2. A 45-kW load operates at 0.60 lagging power factor. What capacitor-bank rating raises the power factor to 0.90 lagging?\nA. 60.00 kvar\nB. 21.79 kvar\nC. 39.21 kvar\nD. 81.79 kvar",
    "No matching"
  ],
  [
    "2. A 45-kW load operates at 0.60 lagging power factor. What capacitor-bank rating raises the power factor to 0.90 lagging?\nA. 38.21 kvar\nB. 21.79 kvar\nC. 38.21 kvar\nD. 81.79 kvar",
    "No matching"
  ],
  [
    "2. A 45-kW load operates at 0.60 lagging power factor. What capacitor-bank rating raises the power factor to 0.90 lagging?\nA. 60.00 kvar\nB. 21.79 kvar\nC. 38206 var\nD. 81.79 kvar",
    "C."
  ]
];
for (const [question,expected] of fixtures){const r=ownerQuantityGuard({question,answer:'untrusted AI'});if(expected===null)assert.equal(r,null);else assert.ok(r?.answer.startsWith(expected),JSON.stringify({expected,actual:r?.answer}));}
console.log(`${fixtures.length}/${fixtures.length} owner quantity regression checks passed`);
