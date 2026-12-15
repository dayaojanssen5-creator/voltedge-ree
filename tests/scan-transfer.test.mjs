import test from 'node:test';
import assert from 'node:assert/strict';
import {solveTransferQuestion as solve} from '../api/_knowledge/transfer-solver.mjs';
const cases=[
  [
    "A series RLC circuit has a resistance of 9 Ω, inductive reactance of 20 Ω and capacitive reactance of 8 Ω. Determine the magnitude of its impedance.",
    "12 Ω|15 Ω|21 Ω|37 Ω",
    "B"
  ],
  [
    "A series RLC circuit has a resistance of 12 Ω, inductive reactance of 25 Ω and capacitive reactance of 9 Ω. Determine the magnitude of its impedance.",
    "12 Ω|16 Ω|20 Ω|25 Ω",
    "C"
  ],
  [
    "An ideal 470 nF capacitor is connected to a 60 Hz source. Determine its capacitive reactance.",
    "5643.79 Ω|56.44 Ω|564.38 Ω|56437.90 Ω",
    "A"
  ],
  [
    "A resistor dissipates 450 W at 150 V DC. Determine its resistance.",
    "25 Ω|45 Ω|50 Ω|75 Ω",
    "C"
  ],
  [
    "A motor has synchronous speed 1800 rpm and rotor speed 1740 rpm. Rotor copper losses are 600 W. Find developed mechanical power.",
    "0.6 kW|17.4 kW|18 kW|10.2 kW",
    "B"
  ],
  [
    "A closed system absorbs 240 kJ of heat and delivers 90 kJ of work. Neglect kinetic and potential energy changes. Find the internal energy change.",
    "150 kJ|330 kJ|90 kJ|240 kJ",
    "A"
  ],
  [
    "A reversible heat engine operates between 800 K and 320 K. Determine its thermal efficiency.",
    "40%|60%|65%|80%",
    "B"
  ],
  [
    "Which logic gate gives a high output only when its two inputs are different?",
    "AND|OR|XOR|XNOR",
    "C"
  ],
  [
    "A steel rod is held immovably at both ends. E=210 GPa and alpha=12e-6/K. Temperature rises 25 K. Determine magnitude of compressive stress.",
    "63 MPa|630 MPa|6.3 MPa|25 MPa",
    "A"
  ],
  [
    "Calculate the determinant of the 2x2 matrix [[7,-3],[4,2]].",
    "2|14|26|38",
    "C"
  ],
  [
    "Find the magnitude of the complex number 9+j12.",
    "9|12|15|21",
    "C"
  ],
  [
    "Use one Newton iteration for x²−10=0 beginning at x=3.",
    "3.1667|3.3333|2.8333|4",
    "A"
  ],
  [
    "Each of 5 independent devices has failure probability 0.2. Find the probability exactly two fail.",
    "0.2048|0.0512|0.4096|0.1024",
    "A"
  ],
  [
    "A geometric progression has first term 3, common ratio 2, and 5 terms. Find the sum.",
    "48|93|96|31",
    "B"
  ],
  [
    "What is the derivative of sin x with respect to x in radians?",
    "−cos x|sin x|cos x|−sin x",
    "C"
  ],
  [
    "Calculate the determinant of the 2x2 matrix [[-1,2],[3,4]].",
    "-10|10|2|0",
    "A"
  ],
  [
    "A resistor dissipates 2 kW at 100 V DC. Determine its resistance.",
    "5 Ω|20 Ω|50 Ω|500 Ω",
    "A"
  ],
  [
    "A reversible heat engine operates between 300 K and 600 K. Determine its thermal efficiency with 150% efficiency.",
    "20%|30%|50%|150%",
    "REVIEW"
  ],
  [
    "A series RLC circuit has a resistance of 9 Ω, inductive reactance of 20 Ω and capacitive reactance of 8 Ω. Determine the magnitude of its impedance.",
    "15 Ω|0.015 kΩ|21 Ω|37 Ω",
    "REVIEW"
  ],
  [
    "A resistor dissipates 450 W at 150 V DC. Determine its resistance.",
    "25 Ω|45 Ω|55 Ω|75 Ω",
    "REVIEW"
  ],
  [
    "A resistor dissipates 450 W at 150 V DC. Determine its resistance.",
    "25 V|45 V|50 V|75 V",
    "REVIEW"
  ]
];
for(const [stem,options,expected] of cases)test(stem,()=>{const q=stem+'\n'+options.split('|').map((v,i)=>'ABCD'[i]+'. '+v).join('\n');const r=solve({question:q,answer:''});if(expected==='REVIEW'){assert.ok(!r||r.reviewRequired);return;}assert.equal(r?.answer,expected+'. '+options.split('|')['ABCD'.indexOf(expected)]);assert.equal(r.reviewRequired,false);});
