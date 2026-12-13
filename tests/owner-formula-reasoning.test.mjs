import test from 'node:test';
import assert from 'node:assert/strict';
import {solveOwnerReasoning} from '../api/_knowledge/reasoning-engine.mjs';
// Offline text-only regression cases, not a live OCR benchmark or runtime answer bank.
const baseline = [
  [
    "A 72-kW load operates at 0.80 lagging power factor. What capacitor-bank rating raises the power factor to 0.96 lagging?",
    "21.00 kvar|33.00 kvar|54.00 kvar|75.00 kvar",
    "B",
    "Lagging power factor correction"
  ],
  [
    "An 800-kVA, 400-V (line-to-line), three-phase transformer has 5% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.",
    "28.87 kA|23.09 kA|20.00 kA|11.55 kA",
    "B",
    "Ideal supply transformer terminal fault"
  ],
  [
    "A 30 Ω resistor has 120 V across it. Find the power dissipated.",
    "480 W|240 W|360 W|4 W",
    "A",
    "Resistive electrical power"
  ],
  [
    "A 60 Hz 4-pole induction motor runs at 1746 rpm. Find slip in percent.",
    "2%|3%|4%|5%",
    "B",
    "Induction motor slip"
  ],
  [
    "A 60 Hz induction motor has slip 4%. Find rotor frequency.",
    "1.2 Hz|4 Hz|2.4 Hz|6 Hz",
    "C",
    "Induction rotor frequency"
  ],
  [
    "A series RLC circuit has L=0.1 H and C=100 µF. Find resonant frequency.",
    "50.33 Hz|60 Hz|31.83 Hz|100 Hz",
    "A",
    "Ideal series RLC resonant frequency"
  ],
  [
    "A balanced delta load has 400 V line voltage and impedance 8+j6 Ω per branch. Find line current.",
    "40.00 A|23.09 A|69.28 A|120.00 A",
    "C",
    "Balanced delta line current"
  ],
  [
    "A balanced delta load has 10000 V line voltage and impedance 8+j6 Ω per branch. Find total real power.",
    "8.00 MW|24.00 MW|18.00 MW|30.00 MW",
    "B",
    "Balanced delta real power"
  ],
  [
    "A transposed three-phase line has spacings 3 m, 4 m and 5 m and GMR of 0.01 m. Find inductance per phase.",
    "1.194 mH/km|0.778 mH/km|0.120 mH/km|2.388 mH/km",
    "A",
    "Transposed line inductance"
  ],
  [
    "Find the annual deposit at the end of each year to accumulate ₱21000 in 2 years at 10% compounded annually.",
    "11000 PHP|10000 PHP|10500 PHP|9000 PHP",
    "B",
    "Ordinary sinking fund deposit"
  ],
  [
    "Two parallel branches of impedance 6+j8 Ω and 6-j8 Ω are connected across 100 V. Find total supply current.",
    "20 A|16 A|12 A|10 A",
    "C",
    "Parallel AC current"
  ],
  [
    "A 2 MW load operates at 0.80 lagging power factor. Find capacitor bank reactive power needed to reach 0.96 lagging.",
    "1.500 Mvar|0.917 Mvar|0.583 Mvar|2.000 Mvar",
    "B",
    "Lagging power factor correction"
  ],
  [
    "A hydroelectric plant has net head 20 m, flow 2 m³/s and efficiency 80%. Use water density 1000 kg/m³ and g=9.81 m/s². Find output power.",
    "392.40 kW|313.92 kW|196.20 kW|251.14 kW",
    "B",
    "Hydroelectric net output power"
  ],
  [
    "An impedance is 0.20 pu on 50 MVA and 13.8 kV base. Find new impedance on 100 MVA and 13.8 kV base.",
    "0.10 pu|0.20 pu|0.40 pu|0.80 pu",
    "C",
    "Per-unit impedance base conversion"
  ],
  [
    "A 200 µF capacitor is charged to 100 V. Find stored energy.",
    "1 J|2 J|0.5 J|10 J",
    "A",
    "Stored capacitor energy"
  ],
  [
    "A transformer has 500 primary turns and 100 secondary turns. Primary voltage is 240 V. Find ideal secondary voltage.",
    "1200 V|48 V|120 V|24 V",
    "B",
    "Ideal transformer turns ratio voltage"
  ],
  [
    "A series circuit has impedance 3+j4 Ω and RMS source 100 V. Find magnitude of current.",
    "25 A|20 A|33.33 A|10 A",
    "B",
    "Series AC current magnitude"
  ],
  [
    "A fair coin is tossed three times. What is the probability of exactly two heads?",
    "0.125|0.500|0.375|0.750",
    "C",
    "Fair coin binomial probability"
  ],
  [
    "An investment of ₱10000 earns 10% compounded annually. Find future value after 2 years.",
    "12000 PHP|12100 PHP|11000 PHP|10000 PHP",
    "B",
    "Single principal compound future value"
  ],
  [
    "A vehicle travels equal distances at 30 km/h and 60 km/h. Find average speed.",
    "45 km/h|30 km/h|40 km/h|50 km/h",
    "C",
    "Average speed for two equal distances"
  ]
];
const variants = [
  [
    "A 96 kW load has 0.80 lagging power factor. Determine capacitor bank compensation to obtain 1.0 lagging power factor.",
    "96 kvar|24 kvar|48 kvar|72 kvar",
    "D",
    "Lagging power factor correction"
  ],
  [
    "A 1000-kVA, 480-V (line-to-line), three-phase transformer has 6% impedance. With an ideal primary supply, calculate the symmetrical RMS secondary terminal fault current.",
    "16.67 kA|20.05 kA|2.00 kA|22.00 kA",
    "B",
    "Ideal supply transformer terminal fault"
  ],
  [
    "A 12 Ω resistor has 48 V across the resistor. Calculate power dissipated.",
    "144 W|4 W|576 W|192 W",
    "D",
    "Resistive electrical power"
  ],
  [
    "A 50 Hz 6-pole induction motor runs at 960 rpm. Determine percentage slip.",
    "6%|2%|4%|8%",
    "C",
    "Induction motor slip"
  ],
  [
    "A 50 Hz induction motor has slip of 6%. Calculate frequency of rotor current.",
    "3 Hz|6 Hz|8.33 Hz|12 Hz",
    "A",
    "Induction rotor frequency"
  ],
  [
    "A series RLC network has L=25 mH and C=100 uF. Calculate resonance frequency.",
    "100.66 Hz|318.31 Hz|50.33 Hz|63.66 Hz",
    "A",
    "Ideal series RLC resonant frequency"
  ],
  [
    "A balanced delta load has 600 V line voltage and impedance 5+j12 Ω per branch. Calculate line current.",
    "46.15 A|138.46 A|79.94 A|120.00 A",
    "C",
    "Balanced delta line current"
  ],
  [
    "A balanced delta load has 20000 V line voltage and impedance 6+j8 Ω per branch. Determine total real power.",
    "36 MW|24 MW|48 MW|72 MW",
    "D",
    "Balanced delta real power"
  ],
  [
    "A transposed three-phase line has spacings 4 m, 4 m and 4 m and GMR of 0.02 m. Calculate inductance per phase.",
    "0.530 mH/km|0.200 mH/km|1.060 mH/km|2.120 mH/km",
    "C",
    "Transposed line inductance"
  ],
  [
    "Determine the annual deposit at the end of each year to accumulate ₱31500 in 2 years at 10% compounded annually.",
    "15000 PHP|15750 PHP|12000 PHP|16500 PHP",
    "A",
    "Ordinary sinking fund deposit"
  ],
  [
    "Two parallel branches of impedance 3+j4 Ω and 3-j4 Ω are connected across 50 V. Determine total supply current.",
    "10 A|20 A|15 A|12 A",
    "D",
    "Parallel AC current"
  ],
  [
    "A 3 MW load operates at 0.60 lagging power factor. Calculate capacitor bank reactive power to reach 0.80 lagging.",
    "1.250 Mvar|2.250 Mvar|1.750 Mvar|4.000 Mvar",
    "C",
    "Lagging power factor correction"
  ],
  [
    "A hydroelectric plant has net head 10 m, discharge 3 m^3/s and efficiency 80%. Use water density 1000 kg/m^3 and g=9.81 m/s^2. Calculate power output.",
    "235.44 kW|294.30 kW|23.54 kW|176.58 kW",
    "A",
    "Hydroelectric net output power"
  ],
  [
    "An impedance is 0.30 pu on 25 MVA and 11 kV base. Calculate new impedance on 50 MVA and 22 kV base.",
    "0.60 pu|0.15 pu|0.075 pu|1.20 pu",
    "B",
    "Per-unit impedance base conversion"
  ],
  [
    "A 50 μF capacitor is charged to 300 V. Calculate energy stored.",
    "4.50 J|0.75 J|2.25 J|7.50 J",
    "C",
    "Stored capacitor energy"
  ],
  [
    "A transformer has 800 primary turns and 200 secondary turns. Primary voltage is 480 V. Calculate ideal secondary voltage.",
    "1920 V|240 V|60 V|120 V",
    "D",
    "Ideal transformer turns ratio voltage"
  ],
  [
    "A series circuit has impedance 5+j12 Ω and RMS source 130 V. Calculate current magnitude.",
    "10 A|26 A|7.65 A|13 A",
    "A",
    "Series AC current magnitude"
  ],
  [
    "A fair coin is flipped 5 times. What is the probability of exactly 2 tails?",
    "0.6250|0.3125|0.1563|0.2500",
    "B",
    "Fair coin binomial probability"
  ],
  [
    "An investment of ₱20000 earns 5% compounded annually. Calculate future value after 3 years.",
    "23000.00 PHP|21000.00 PHP|23152.50 PHP|23300.00 PHP",
    "C",
    "Single principal compound future value"
  ],
  [
    "A vehicle travels equal-distance legs at 40 km/h and 80 km/h. Determine average speed.",
    "60 km/h|80 km/h|40 km/h|53.33 km/h",
    "D",
    "Average speed for two equal distances"
  ]
];
const traps = [
  [
    "A 12 Ω resistor has 48 V across it, but a second 24 Ω resistor has 96 V across it. Calculate power dissipated.",
    "192 W|384 W|576 W|4 W"
  ],
  [
    "A 60 Hz induction motor runs at 1746 rpm. Find slip in percent.",
    "2%|3%|4%|5%"
  ],
  [
    "A 60 Hz induction motor has slip 4%. Find shaft speed.",
    "1 rpm|2 rpm|3 rpm|4 rpm"
  ],
  [
    "A series RLC circuit has L=0.1 H. Find resonant frequency.",
    "50 Hz|60 Hz|32 Hz|100 Hz"
  ],
  [
    "A hydroelectric plant has gross head 10 m, discharge 3 m³/s and efficiency 80%. Calculate output power.",
    "235 kW|294 kW|23 kW|176 kW"
  ],
  [
    "An impedance is 0.30 pu on 25 MVA and 11 kV base. Calculate new impedance on 50 MVA base.",
    "0.6 pu|0.15 pu|0.075 pu|1.2 pu"
  ],
  [
    "A 50 µF capacitor is connected as shown in the diagram. Calculate stored energy.",
    "1 J|2 J|3 J|4 J"
  ],
  [
    "A transformer has 800 primary turns and 200 secondary turns. Primary voltage is 480 V. Calculate loaded secondary voltage.",
    "120 V|240 V|480 V|60 V"
  ],
  [
    "A series circuit has impedance 5+j12 Ω and peak source 130 V. Calculate RMS current.",
    "10 A|26 A|7.07 A|13 A"
  ],
  [
    "A fair coin is tossed five times. What is the probability of at least two heads?",
    "0.8125|0.3125|0.6250|0.25"
  ],
  [
    "An investment of ₱20000 earns 5% compounded annually, plus an additional payment each year. Find future value after 3 years.",
    "23000 PHP|21000 PHP|23152 PHP|23300 PHP"
  ],
  [
    "A vehicle travels equal times at 40 km/h and 80 km/h. Determine average speed.",
    "60 km/h|80 km/h|40 km/h|53.33 km/h"
  ],
  [
    "A 72 kW load operates at 0.80 leading power factor. Find capacitor bank to reach 0.96 lagging.",
    "21 kvar|33 kvar|54 kvar|75 kvar"
  ],
  [
    "An 800-kVA, 400-V (line-to-line), three-phase transformer has 5% impedance. Find symmetrical RMS secondary terminal fault current with unknown primary supply impedance.",
    "28.87 kA|23.09 kA|20.00 kA|11.55 kA"
  ],
  [
    "A 30 Ω resistor has 120 V across it. Which is NOT the power dissipated?",
    "480 W|240 W|360 W|4 W"
  ]
];
const make=([stem,options])=>({question:stem+'\n'+options.split('|').map((v,i)=>'ABCD'[i]+'. '+v).join('\n')});
for(const [label,cases] of [['baseline',baseline],['variant',variants]])for(const [i,c] of cases.entries())test(label+' '+(i+1)+' '+c[3],()=>{const r=solveOwnerReasoning(make(c));assert.ok(r);assert.equal(r.reasoningTopic,c[3]);assert.equal(r.calculationChecked,true);assert.equal(r.reviewRequired,false);assert.equal(r.answer,c[2]+'. '+c[1].split('|')['ABCD'.indexOf(c[2])]);});
for(const [i,c] of traps.entries())test('unsupported or ambiguous input '+(i+1),()=>assert.equal(solveOwnerReasoning(make(c)),null));
