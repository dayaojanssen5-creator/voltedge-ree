import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {veV3OcrSignature} from '../api/_knowledge/v3-ocr-symbols.mjs';
import {sourceFallbackPlan} from '../api/_knowledge/v3-source-fallback.mjs';
import {pythonRequests} from '../api/_knowledge/python-v3-bridge.mjs';
import {screenPythonPlans} from '../api/_knowledge/python-v3-evidence.mjs';
const f=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const seg=(a,b)=>f.slice(f.indexOf(a),f.indexOf(b,f.indexOf(a)));
const F=new Function(seg('function veScanChoices(','function veAnswerIdentity(')+seg('    function getScannedQuestionNumber(','    function sortScannedProblemsByQuestionNumber(')+seg('    function veV3LocalBlocks(','    function veShowV3TextDiagnostics(')+'return {veV3CompareOcrPart,veV3OcrSignature,veScanChoices};')();
const cases=[
  [
    "40 μA",
    "40 µA",
    "agree"
  ],
  [
    "40 uA",
    "40 µA",
    "agree"
  ],
  [
    "40 pA",
    "40 µA",
    "conflict"
  ],
  [
    "40 nA",
    "40 µA",
    "conflict"
  ],
  [
    "40 mA",
    "40 MA",
    "conflict"
  ],
  [
    "4.7 kΩ",
    "4.7 MΩ",
    "conflict"
  ],
  [
    "4.7 kΩ",
    "4.7 kohm",
    "agree"
  ],
  [
    "12 Ω",
    "12 Ω",
    "agree"
  ],
  [
    "12 Q",
    "12 Ω",
    "incomplete"
  ],
  [
    "120 ν",
    "120 V",
    "incomplete"
  ],
  [
    "120 v",
    "120 V",
    "incomplete"
  ],
  [
    "5 volts",
    "5 V",
    "agree"
  ],
  [
    "2 amperes",
    "2 A",
    "agree"
  ],
  [
    "9.81 m/s²",
    "9.81 m/s^2",
    "agree"
  ],
  [
    "9.81 m/s2",
    "9.81 m/s²",
    "agree"
  ],
  [
    "200 mm²",
    "200 mm³",
    "conflict"
  ],
  [
    "100 N·m",
    "100 N*m",
    "agree"
  ],
  [
    "0.5 kg/m³",
    "0.5 kg/m^3",
    "agree"
  ],
  [
    "1.2×10⁻³ A",
    "1.2e-3 A",
    "agree"
  ],
  [
    "1.2 X 10 ^ -3 A",
    "0.0012 A",
    "agree"
  ],
  [
    "1.2×10⁻³ A",
    "1.2e3 A",
    "conflict"
  ],
  [
    "1e-999 A",
    "0 A",
    "conflict"
  ],
  [
    "1e+ A",
    "1 A",
    "conflict"
  ],
  [
    "−5 A",
    "5 A",
    "conflict"
  ],
  [
    "−5 A",
    "-5 A",
    "agree"
  ],
  [
    "− 5 A",
    "5 A",
    "conflict"
  ],
  [
    "- 5 A",
    "-5 A",
    "agree"
  ],
  [
    "5.0 A",
    "5 A",
    "agree"
  ],
  [
    "1,200 V",
    "1200 V",
    "agree"
  ],
  [
    "0.85 power factor",
    "85% power factor",
    "agree"
  ],
  [
    "40 kvar",
    "40 kW",
    "conflict"
  ],
  [
    "10 kVA",
    "10 kW",
    "conflict"
  ],
  [
    "45°",
    "45 rad",
    "conflict"
  ],
  [
    "25 °C",
    "25 °F",
    "conflict"
  ],
  [
    "100 Ω",
    "100 S",
    "conflict"
  ],
  [
    "β = 125",
    "β = 125",
    "agree"
  ],
  [
    "β = 125",
    "α = 125",
    "conflict"
  ],
  [
    "β = 125",
    "B = 125",
    "conflict"
  ],
  [
    "X_L = 25 Ω",
    "X_C = 25 Ω",
    "conflict"
  ],
  [
    "Xₗ = 25 Ω",
    "X_L = 25 Ω",
    "agree"
  ],
  [
    "X_L = 25 Ω",
    "XL = 25 Ω",
    "agree"
  ],
  [
    "XL = 25 Ω",
    "XC = 25 Ω",
    "conflict"
  ],
  [
    "V₁ = 120 V",
    "V₂ = 120 V",
    "conflict"
  ],
  [
    "I_P = 5 A",
    "I_S = 5 A",
    "conflict"
  ],
  [
    "x² = 9",
    "x³ = 9",
    "conflict"
  ],
  [
    "√25",
    "∛25",
    "conflict"
  ],
  [
    "±5 V",
    "+5 V",
    "incomplete"
  ],
  [
    "100 V ∠−30°",
    "100 V ∠30°",
    "conflict"
  ],
  [
    "x ≤ 4",
    "x ≥ 4",
    "conflict"
  ],
  [
    "R = 5 Ω",
    "L = 5 Ω",
    "conflict"
  ],
  [
    "0.8 leading",
    "0.8 lagging",
    "conflict"
  ],
  [
    "primary voltage 120 V",
    "secondary voltage 120 V",
    "conflict"
  ],
  [
    "5 V except",
    "5 V",
    "incomplete"
  ],
  [
    "5 V increase",
    "5 V decrease",
    "conflict"
  ],
  [
    "5 V DC",
    "5 V AC",
    "conflict"
  ],
  [
    "120 V RMS",
    "120 V peak",
    "conflict"
  ],
  [
    "400 V line voltage",
    "400 V phase voltage",
    "conflict"
  ],
  [
    "2.5 µF",
    "2.5 pF",
    "conflict"
  ],
  [
    "50 Hz",
    "50 kHz",
    "conflict"
  ],
  [
    "5 mH",
    "5 µH",
    "conflict"
  ],
  [
    "10 dB",
    "10 dBm",
    "conflict"
  ],
  [
    "1 Wb",
    "1 T",
    "conflict"
  ],
  [
    "3 m/s",
    "3 m/s²",
    "conflict"
  ],
  [
    "12 V",
    "12 A",
    "conflict"
  ],
  [
    "1 MΩ",
    "1 mΩ",
    "conflict"
  ],
  [
    "1 mA",
    "1 A",
    "conflict"
  ],
  [
    "40 µA",
    "40µA",
    "agree"
  ],
  [
    "12.5 Ω",
    "125 Ω",
    "conflict"
  ],
  [
    "0.005 A",
    "0.05 A",
    "conflict"
  ],
  [
    "1/2",
    "1/3",
    "conflict"
  ],
  [
    "3 + 2",
    "3 − 2",
    "conflict"
  ],
  [
    "3 × 2",
    "3 ÷ 2",
    "conflict"
  ],
  [
    "5 V + 2 V",
    "5 V − 2 V",
    "conflict"
  ],
  [
    "normally open",
    "normally closed",
    "conflict"
  ],
  [
    "in phase",
    "out of phase",
    "conflict"
  ],
  [
    "3+2",
    "3-2",
    "conflict"
  ],
  [
    "5 W",
    "5 watts",
    "agree"
  ],
  [
    "60 Hz",
    "60 hertz",
    "agree"
  ],
  [
    "3 F",
    "3 farads",
    "agree"
  ],
  [
    "4 J",
    "4 joules",
    "agree"
  ],
  [
    "1 H",
    "1 henry",
    "agree"
  ],
  [
    "12 N",
    "12 newtons",
    "agree"
  ],
  [
    "0.85 power factor",
    "80% power factor",
    "conflict"
  ],
  [
    "0.85 A",
    "85%",
    "conflict"
  ],
  [
    "X_l = 25 Ω",
    "X_L = 25 Ω",
    "agree"
  ],
  [
    "120 V peak-to-peak",
    "120 V peak",
    "conflict"
  ]
];
for(const [a,b,want] of cases)test('symbol '+a+' vs '+b,()=>{assert.equal(F.veV3CompareOcrPart(a,b),want);assert.equal(F.veV3OcrSignature(a),veV3OcrSignature(a));assert.equal(F.veV3OcrSignature(b),veV3OcrSignature(b));});
const base="1. A series RLC circuit has R = 12 Ω, XL = 25 Ω, and XC = 16 Ω. Determine the impedance magnitude.\nA. 9 Ω\nB. 12 Ω\nC. 15 Ω\nD. 21 Ω";
for(const [l,c,want] of [["XL","XC",true],["X_L","X_C",true],["Xₗ","X_c",true],["X_l","X_C",true],["XC","XL",false],["X_Q","X_C",false],["X_L","X_L",false]])test('RLC labels '+l+'/'+c,()=>{const question=base.replace(/XL|XC/g,m=>m==='XL'?l:c),row={id:'q1',question,needsImage:false},plan=sourceFallbackPlan(row);assert.equal(!!plan,want);if(plan){const accepted=screenPythonPlans(pythonRequests([{batchId:'q1',itemType:'FORMULA',pythonPlan:plan}],[row],F.veScanChoices),[row]).accepted;assert.equal(accepted.length,1);assert.equal(plan.givens.inductive_reactance.value,25);assert.equal(plan.givens.capacitive_reactance.value,16);}});
