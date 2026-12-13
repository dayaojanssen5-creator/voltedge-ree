import assert from 'node:assert/strict';
import {ownerQuantityGuard} from '../api/_knowledge/owner-quantity-guard.mjs';
const cases=[
  {
    "question": "1. Three of ten components are defective. Two components are drawn without replacement. Find the probability that at least one is defective?\nA. 7/15\nB. 1/15\nC. 8/15\nD. 3/10",
    "expected": "C"
  },
  {
    "question": "1. Two of five components are defective. Two components are drawn without replacement. Find the probability that at least one is defective?\nA. 3/10\nB. 7/10\nC. 1/5\nD. 1/2",
    "expected": "B"
  },
  {
    "question": "1. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current?\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "expected": "C"
  },
  {
    "question": "1. A 30-kW inductive load at 0.80 lagging power factor is compensated until the supply power factor becomes 0.95 leading. Real power is unchanged. Find the capacitor reactive-power rating?\nA. 12.64 kvar\nB. 22.50 kvar\nC. 9.86 kvar\nD. 32.36 kvar",
    "expected": "D"
  },
  {
    "question": "1. A 200-µF capacitor starts at +15 V. A switch connects it through a 5-kΩ resistor to a DC source that sets its final voltage to −5 V. What is the capacitor voltage at 0.6931 s?\nA. −10.00 V\nB. 10.00 V\nC. −5.00 V\nD. 5.00 V",
    "expected": "D"
  },
  {
    "question": "1. A balanced wye load has 8 + j6 Ω per phase. The three-phase supply voltage is 415 V line-to-line. Find the total real power absorbed by the load?\nA. 41.33 kW\nB. 13.78 kW\nC. 17.22 kW\nD. 4.59 kW",
    "expected": "B"
  },
  {
    "question": "1. A 25-kVA transformer has 160 W constant core loss and 640 W full-load copper loss. Find efficiency at maximum efficiency loading with a 0.90 power factor?\nA. 98.60%\nB. 94.60%\nC. 97.23%\nD. 96.84%",
    "expected": "C"
  },
  {
    "question": "1. An ideal single-phase full-wave diode bridge supplies a purely resistive load from a 110 V RMS sinusoidal source. No smoothing capacitor is connected. Find the average DC output voltage?\nA. 99.03 V\nB. 155.56 V\nC. 70.03 V\nD. 110.00 V",
    "expected": "A"
  },
  {
    "question": "1. Water is lifted at 0.040 m³/s through a total head of 25 m. The pump converts 80% of its shaft input into hydraulic power. Use ρ = 1,000 kg/m³ and g = 9.81 m/s². How much mechanical power must the shaft supply?\nA. 9.81 kW\nB. 7.85 kW\nC. 12.26 kW\nD. 15.70 kW",
    "expected": "C"
  },
  {
    "question": "1. A sealed rigid vessel contains an ideal gas at 180 kPa gauge and 127°C. It cools to 47°C while atmospheric pressure remains 95 kPa absolute. What gauge pressure will the vessel indicate?\nA. 220.02 kPa\nB. 125.02 kPa\nC. 142.01 kPa\nD. 95.00 kPa",
    "expected": "B"
  },
  {
    "question": "1. A reversible heat engine operates between reservoirs at 500°C and 25°C. What is its maximum thermal efficiency?\nA. 95.00%\nB. 38.56%\nC. 47.50%\nD. 61.44%",
    "expected": "D"
  },
  {
    "question": "1. An investment earns a nominal annual interest rate of 12%, compounded monthly. What is the effective annual interest rate?\nA. 12.68%\nB. 12.00%\nC. 1.00%\nD. 13.20%",
    "expected": "A"
  },
  {
    "question": "1. A six-pole induction motor on a 50-Hz supply runs at 970 rpm. At this operating point, what is the electrical frequency of the rotor current?\nA. 1.5 Hz\nB. 3.0 Hz\nC. 48.5 Hz\nD. 16.17 Hz",
    "expected": "A"
  }
];
for(const c of cases)assert.ok(ownerQuantityGuard(c)?.answer.startsWith(c.expected+'.'),c.question);
console.log(`${cases.length}/${cases.length} passed`);
