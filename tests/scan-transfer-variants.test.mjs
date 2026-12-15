import test from 'node:test';
import assert from 'node:assert/strict';
import {solveTransferQuestion as solve} from '../api/_knowledge/transfer-solver.mjs';
const cases=[
  [
    "A reserve must reach 2420 pesos in two years. At 10% effective annual interest, what constant payment at each year end is needed?",
    "1000|1100|1152.38|1210",
    "C"
  ],
  [
    "A fund receives 1500 pesos at each year-end for three years. Interest is 5% effective annually. Determine the amount at the third year-end.",
    "4500|4728.75|4880|5000",
    "B"
  ],
  [
    "A 125-kVA industrial installation draws current at 0.8 lagging PF. A shunt capacitor is installed so the supply kVA becomes 125 without changing useful power, and the final power factor is leading. Determine capacitor reactive rating.",
    "75 kvar|125 kvar|150 kvar|50 kvar",
    "C"
  ],
  [
    "A 100-kVA industrial installation draws current at 0.6 lagging PF. A shunt capacitor is installed so the supply kVA becomes 75 without changing useful power, and the final power factor remains lagging. Determine capacitor reactive rating.",
    "35 kvar|45 kvar|60 kvar|80 kvar",
    "A"
  ],
  [
    "A 100-kVA industrial installation draws current at 0.6 lagging PF. A shunt capacitor is installed so the supply kVA becomes 75 without changing useful power. Determine capacitor reactive rating.",
    "35 kvar|45 kvar|60 kvar|80 kvar",
    "REVIEW"
  ],
  [
    "In a balanced three-wire system one wattmeter indicates 22 kW while the other must be reversed to indicate 7 kW. Determine total active input.",
    "29 kW|15 kW|22 kW|7 kW",
    "B"
  ],
  [
    "A four-pole 60 Hz induction machine develops 24 kW mechanical power internally at 1728 rpm. Determine rotor I²R loss.",
    "0.96 kW|1.00 kW|1.20 kW|2.4 kW",
    "B"
  ],
  [
    "A machine reactance is 0.15 pu on 30 MVA and 10 kV bases. Express on 60 MVA and 20 kV bases.",
    "0.075|0.15|0.3|0.6",
    "A"
  ],
  [
    "A linear network seen at its output has open circuit RMS voltage 60 V and driving-point impedance 5-j4 ohms. Determine greatest average power deliverable to an adjustable complex load.",
    "90 W|120 W|180 W|360 W",
    "C"
  ],
  [
    "A short feeder delivers 80 V at unity power factor to a 5 A load. Its series impedance is 2-j2 ohms. Determine magnitude of source voltage.",
    "80 V|90.55 V|100 V|110 V",
    "B"
  ],
  [
    "A horizontal 80 m pipe of 0.4 m bore carries water at 2 m/s. Darcy friction factor is 0.025. Determine loss of total head, g=9.81 m/s².",
    "0.51 m|1.019 m|2.038 m|4.076 m",
    "B"
  ],
  [
    "A solid 50 mm diameter drive shaft transmits 20 kW at 1200 rpm. Determine maximum elastic torsional shear stress.",
    "6.48 MPa|12.97 MPa|25.94 MPa|51.88 MPa",
    "A"
  ],
  [
    "Four equally weighted measurements are -3, 3, -4 and 4. Determine the square root of their mean squared magnitude.",
    "3|3.5355|4|5",
    "B"
  ],
  [
    "Of all components, 10% fail a test and 3% both fail and have a visible defect. Among failed components, what fraction have a visible defect?",
    "0.03|0.1|0.3|0.7",
    "C"
  ],
  [
    "Find the total bounded area enclosed by the parabola y=x² and the straight line y=6x.",
    "6|18|36|72",
    "C"
  ],
  [
    "Starting with approximation 3 to the positive zero of x³−20, take one tangent-line root correction.",
    "2.7407|2.7037|2.5|3.2593",
    "A"
  ],
  [
    "A sample of 16 has mean 50 and sample SD 8. With Student critical value 2.131, determine the upper confidence endpoint.",
    "52.131|54.262|58|60",
    "B"
  ],
  [
    "A system obeys y''+6y'+25y=0. Determine the magnitude of the imaginary part of its characteristic exponents.",
    "2|3|4|5",
    "C"
  ],
  [
    "An ideal gas expands isothermally from initial volume 0.5 m³ to final volume 1 m³ at initial absolute pressure 200 kPa. Find work done by the gas.",
    "34.66 kJ|69.31 kJ|100 kJ|138.63 kJ",
    "B"
  ],
  [
    "Among 200 tested units, 40 are defective and 10 of those have cracked cases. Given a defective unit, find probability its case is cracked.",
    "0.05|0.2|0.25|0.4",
    "C"
  ],
  [
    "A series RLC circuit has a resistance of 9 Ω, inductive reactance of 20 Ω and capacitive reactance of 8 Ω. Determine the magnitude of its impedance.",
    "15 Ω|0.015 kΩ|21 Ω|37 Ω",
    "REVIEW"
  ]
];
for(const [stem,options,expected] of cases)test(stem,()=>{const q=stem+'\n'+options.split('|').map((v,i)=>'ABCD'[i]+'. '+v).join('\n');const r=solve({question:q,answer:''});if(expected==='REVIEW'){assert.ok(!r||r.reviewRequired);return;}assert.equal(r?.answer,expected+'. '+options.split('|')['ABCD'.indexOf(expected)]);assert.equal(r.reviewRequired,false);});
