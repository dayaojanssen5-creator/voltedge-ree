import test from 'node:test';
import assert from 'node:assert/strict';
import {solveOwnerReasoning} from '../api/_knowledge/reasoning-engine.mjs';
// Text-only regression fixtures, never loaded by the runtime solver.
const fixtures=[
  [
    "ESAS",
    "Straight-line annual depreciation",
    "A machine has first cost ₱50000, salvage value ₱5000 and useful life 5 years. Find annual straight-line depreciation.",
    "8000 PHP|10000 PHP|9000 PHP|11000 PHP",
    "C"
  ],
  [
    "ESAS",
    "Straight-line annual depreciation",
    "Equipment has first cost PHP 96000, salvage value PHP 12000 and useful life 7 years. Determine annual straight-line depreciation.",
    "12000 PHP|14000 PHP|10000 PHP|16000 PHP",
    "A"
  ],
  [
    "ESAS",
    "Break-even quantity",
    "Fixed cost is ₱12000, selling price is ₱80 per unit and variable cost is ₱50 per unit. Calculate break-even quantity.",
    "150|240|400|600",
    "C"
  ],
  [
    "ESAS",
    "Break-even quantity",
    "Fixed cost is PHP 45000, selling price is PHP 150 per unit and variable cost is PHP 60 per unit. Determine break-even quantity.",
    "300|750|450|500",
    "D"
  ],
  [
    "ESAS",
    "Carnot engine efficiency",
    "A Carnot heat engine operates between hot reservoir 600 K and cold reservoir 300 K. Find thermal efficiency in percent.",
    "50%|40%|60%|100%",
    "A"
  ],
  [
    "ESAS",
    "Carnot engine efficiency",
    "A Carnot engine operates between hot reservoir 800 K and cold reservoir 320 K. Calculate thermal efficiency in percent.",
    "40%|60%|80%|160%",
    "B"
  ],
  [
    "ESAS",
    "Translational kinetic energy",
    "A particle has mass 4 kg and speed 6 m/s. Find translational kinetic energy.",
    "24 J|144 J|72 J|48 J",
    "C"
  ],
  [
    "ESAS",
    "Translational kinetic energy",
    "A body has mass 10 kg and speed 3 m/s. Calculate kinetic energy.",
    "90 J|30 J|15 J|45 J",
    "D"
  ],
  [
    "ESAS",
    "Linear spring potential energy",
    "An ideal linear spring has spring constant 300 N/m and compression 0.2 m. Find stored elastic energy.",
    "6 J|60 J|12 J|3 J",
    "A"
  ],
  [
    "ESAS",
    "Linear spring potential energy",
    "A linear spring has spring constant 800 N/m and extension 0.15 m. Calculate elastic potential energy.",
    "18 J|9 J|120 J|4.5 J",
    "B"
  ],
  [
    "ESAS",
    "Freely floating submerged fraction",
    "A freely floating block has body density 750 kg/m³ and fluid density 1000 kg/m³. Find submerged percentage.",
    "25%|75%|50%|100%",
    "B"
  ],
  [
    "ESAS",
    "Freely floating submerged fraction",
    "A freely floating object has body density 680 kg/m^3 and fluid density 850 kg/m^3. Determine percentage submerged.",
    "85%|68%|20%|80%",
    "D"
  ],
  [
    "ESAS",
    "Ideal inverting op-amp gain",
    "An ideal inverting op-amp with negative feedback has input resistance 2 kΩ and feedback resistance 18 kΩ. Find voltage gain.",
    "9|-9|10|-10",
    "B"
  ],
  [
    "ESAS",
    "Ideal inverting op-amp gain",
    "An ideal inverting op-amp with negative feedback has input resistance 5 kΩ and feedback resistance 12 kΩ. Determine voltage gain.",
    "-2.4|2.4|-3.4|3.4",
    "A"
  ],
  [
    "ESAS",
    "Ideal ADC quantization step",
    "An ideal 8-bit ADC has input voltage span 5.12 V. Find quantization step in mV.",
    "10 mV|40 mV|20 mV|5 mV",
    "C"
  ],
  [
    "ESAS",
    "Ideal ADC quantization step",
    "An ideal 10-bit ADC has input voltage span 4.096 V. Calculate quantization step in mV.",
    "8 mV|2 mV|16 mV|4 mV",
    "D"
  ],
  [
    "ESAS",
    "Molarity of a solution",
    "A solution contains 0.6 mol of solute and solution volume 0.2 L. Find molarity.",
    "0.12 mol/L|3 mol/L|0.3 mol/L|1.2 mol/L",
    "B"
  ],
  [
    "ESAS",
    "Molarity of a solution",
    "A solution contains 1.5 mol of solute and solution volume 0.75 L. Calculate molarity.",
    "0.5 mol/L|1.125 mol/L|2 mol/L|3 mol/L",
    "C"
  ],
  [
    "ESAS",
    "Uniform axial normal stress",
    "A bar under uniform axial tension has axial force 30 kN and cross-sectional area 600 mm². Find tensile stress in MPa.",
    "18 MPa|0.05 MPa|500 MPa|50 MPa",
    "D"
  ],
  [
    "ESAS",
    "Uniform axial normal stress",
    "A bar under uniform axial tension has axial force 24 kN and cross-sectional area 400 mm^2. Calculate tensile stress in MPa.",
    "60 MPa|96 MPa|6 MPa|600 MPa",
    "A"
  ],
  [
    "MATH",
    "Arithmetic progression nth term",
    "An arithmetic progression has first term 7 and common difference 4. Find the 12th term.",
    "55|51|48|44",
    "B"
  ],
  [
    "MATH",
    "Arithmetic progression nth term",
    "An arithmetic sequence has first term 18 and common difference -3. Calculate the 9th term.",
    "-6|-9|6|42",
    "A"
  ],
  [
    "MATH",
    "Finite geometric series sum",
    "A geometric series has first term 3, common ratio 2 and 5 terms. Find the finite sum.",
    "48|63|93|96",
    "C"
  ],
  [
    "MATH",
    "Finite geometric series sum",
    "A geometric series has first term 5, common ratio 1 and 8 terms. Calculate the finite sum.",
    "5|8|0|40",
    "D"
  ],
  [
    "MATH",
    "Combinations without replacement",
    "From 9 distinct objects choose 3 without replacement; order does not matter. Find the number of combinations.",
    "84|504|27|72",
    "A"
  ],
  [
    "MATH",
    "Combinations without replacement",
    "From 12 distinct objects choose 2 without replacement; order does not matter. Calculate the number of combinations.",
    "24|132|66|144",
    "C"
  ],
  [
    "MATH",
    "Cartesian distance between points",
    "Find the distance between points (-2, 1) and (4, 9).",
    "6|8|14|10",
    "D"
  ],
  [
    "MATH",
    "Cartesian distance between points",
    "Calculate the distance between points (1, -3) and (6, 9).",
    "12|13|17|7",
    "B"
  ],
  [
    "MATH",
    "Slope of a line through two points",
    "Find the slope of the line through points (2, 7) and (6, -1).",
    "-2|2|-0.5|0.5",
    "A"
  ],
  [
    "MATH",
    "Slope of a line through two points",
    "Calculate the slope of the line through points (-3, 4) and (1, 4).",
    "1|4|0|-1",
    "C"
  ],
  [
    "MATH",
    "Quadratic roots sum",
    "For the quadratic equation 2x^2 - 7x + 3 = 0, find the sum of the roots.",
    "-3.5|3.5|1.5|-1.5",
    "B"
  ],
  [
    "MATH",
    "Quadratic roots sum",
    "For the quadratic equation 3x^2 + 12x - 9 = 0, calculate the sum of the roots.",
    "4|-3|3|-4",
    "D"
  ],
  [
    "MATH",
    "Two by two matrix determinant",
    "Find the determinant of the 2x2 matrix [[4, 3], [2, 5]].",
    "14|26|10|20",
    "A"
  ],
  [
    "MATH",
    "Two by two matrix determinant",
    "Calculate the determinant of the 2x2 matrix [[1, 7], [3, 2]].",
    "19|23|-19|-23",
    "C"
  ],
  [
    "MATH",
    "Population z-score",
    "A normal distribution has population mean 70 and population standard deviation 8. Find z-score for observation 58.",
    "1.5|-1.5|0.67|-0.67",
    "B"
  ],
  [
    "MATH",
    "Population z-score",
    "A normal distribution has population mean 40 and population standard deviation 5. Calculate z-score for observation 55.",
    "3|-3|0.33|-0.33",
    "A"
  ],
  [
    "MATH",
    "Conditional probability from intersection",
    "Given P(A and B) = 0.18 and P(B) = 0.45, find P(A|B).",
    "0.081|0.63|0.40|0.27",
    "C"
  ],
  [
    "MATH",
    "Conditional probability from intersection",
    "Given P(A and B) = 0.12 and P(B) = 0.30, calculate P(A|B).",
    "0.036|0.18|0.42|0.40",
    "D"
  ],
  [
    "MATH",
    "Poisson exact count probability",
    "A Poisson distribution has mean count 3. Find probability of exactly 2 events.",
    "0.1494|0.2240|0.4232|0.0498",
    "B"
  ],
  [
    "MATH",
    "Poisson exact count probability",
    "A Poisson distribution has mean count 2. Find probability of exactly 0 events.",
    "0.1353|0.2707|0.4060|0.8647",
    "A"
  ]
];
const traps=[
  [
    "A machine has first cost ₱50000, salvage value ₱5000 and useful life 5 years. Find annual declining-balance depreciation.",
    "8000 PHP|10000 PHP|9000 PHP|11000 PHP"
  ],
  [
    "Fixed cost is ₱12000, selling price is ₱50 per unit and variable cost is ₱80 per unit. Calculate break-even quantity.",
    "150|240|400|600"
  ],
  [
    "A Carnot heat engine operates between hot reservoir 600 °C and cold reservoir 300 °C. Find thermal efficiency in percent.",
    "50%|40%|60%|100%"
  ],
  [
    "A particle has mass 4 kg and speed 6 m/s. Find potential energy.",
    "24 J|144 J|72 J|48 J"
  ],
  [
    "A nonlinear spring has spring constant 300 N/m and compression 0.2 m. Find stored elastic energy.",
    "6 J|60 J|12 J|3 J"
  ],
  [
    "A fully submerged block has body density 750 kg/m³ and fluid density 1000 kg/m³. Find submerged percentage.",
    "25%|75%|50%|100%"
  ],
  [
    "An ideal non-inverting op-amp with negative feedback has input resistance 2 kΩ and feedback resistance 18 kΩ. Find voltage gain.",
    "9|-9|10|-10"
  ],
  [
    "An ideal 8-bit ADC has input voltage span 5.12 V. Find number of codes.",
    "10 mV|40 mV|20 mV|5 mV"
  ],
  [
    "A solution contains 0.6 mol of solute and solvent mass 0.2 kg. Find molarity.",
    "0.12 mol/L|3 mol/L|0.3 mol/L|1.2 mol/L"
  ],
  [
    "A bar under bending has axial force 30 kN and cross-sectional area 600 mm². Find maximum bending stress in MPa.",
    "18 MPa|0.05 MPa|500 MPa|50 MPa"
  ],
  [
    "An arithmetic progression has first term 7 and common difference 4. Find the sum of the first 12 terms.",
    "55|51|48|44"
  ],
  [
    "A geometric series has first term 3, common ratio 2 and 5 terms. Find the infinite sum.",
    "48|63|93|96"
  ],
  [
    "From 9 distinct objects choose 3 without replacement; order matters. Find the number of arrangements.",
    "84|504|27|72"
  ],
  [
    "Find the distance between points (-2, 1) and (4, 9) as shown in the diagram.",
    "6|8|14|10"
  ],
  [
    "Find the slope of the line through points (2, 7) and (2, -1).",
    "-2|2|-0.5|0.5"
  ],
  [
    "For the quadratic equation 0x^2 - 7x + 3 = 0, find the sum of the roots.",
    "-3.5|3.5|1.5|-1.5"
  ],
  [
    "Find the inverse of the 2x2 matrix [[4, 3], [2, 5]].",
    "14|26|10|20"
  ],
  [
    "A normal distribution has sample mean 70 and sample standard deviation 8. Find z-score for observation 58.",
    "1.5|-1.5|0.67|-0.67"
  ],
  [
    "Given P(A and B) = 0.18 and P(B) = 0, find P(A|B).",
    "0.081|0.63|0.40|0.27"
  ],
  [
    "A Poisson distribution has mean count 3. Find probability of at least 2 events.",
    "0.1494|0.2240|0.4232|0.0498"
  ]
];
const q=(s,o)=>({question:s+'\n'+o.split('|').map((x,i)=>'ABCD'[i]+'. '+x).join('\n')});
for(const [cat,t,stem,opts,letter] of fixtures)test(cat+' '+t+' '+stem,()=>{const r=solveOwnerReasoning(q(stem,opts));assert.ok(r);assert.equal(r.subject,cat);assert.equal(r.reasoningTopic,t);assert.equal(r.answer,letter+'. '+opts.split('|')['ABCD'.indexOf(letter)]);assert.equal(r.calculationChecked,true);assert.equal(r.reviewRequired,false);});
for(const [i,[stem,opts]] of traps.entries())test('guard '+(i+1),()=>assert.equal(solveOwnerReasoning(q(stem,opts)),null));
