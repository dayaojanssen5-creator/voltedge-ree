import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const start=code.indexOf('// OWNER OCR INTEGRITY START');const end=code.indexOf('// OWNER OCR INTEGRITY END');assert.ok(start>=0&&end>start);
const context=vm.createContext({});vm.runInContext(code.slice(start,end),context);
const cases=[
  {
    "name": "original Q2",
    "primary": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "local": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q2",
    "primary": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 5% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "local": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  },
  {
    "name": "original Q4",
    "primary": "4. A 200 µF capacitor starts at +15 V. A switch connects it through a 5 kΩ resistor to a DC source that sets its final voltage to −5 V. What is the capacitor voltage at 0.6931 s?\nA. −10.00 V\nB. 10.00 V\nC. −5.00 V\nD. 5.00 V",
    "local": "4. A 200 µF capacitor starts at +15 V. A switch connects it through a 5 kΩ resistor to a DC source that sets its final voltage to −5 V. What is the capacitor voltage at 0.6931 s?\nA. −10.00 V\nB. 10.00 V\nC. −5.00 V\nD. 5.00 V",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q4",
    "primary": "4. A 200 µF capacitor starts at +15 V. A switch connects it through a 5 kΩ resistor to a DC source that sets its final voltage to −5 V. What is the capacitor voltage at 0.9931 s?\nA. −10.00 V\nB. 10.00 V\nC. −5.00 V\nD. 5.00 V",
    "local": "4. A 200 µF capacitor starts at +15 V. A switch connects it through a 5 kΩ resistor to a DC source that sets its final voltage to −5 V. What is the capacitor voltage at 0.6931 s?\nA. −10.00 V\nB. 10.00 V\nC. −5.00 V\nD. 5.00 V",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  },
  {
    "name": "original Q6",
    "primary": "6. A 25-kVA transformer has 160 W constant core loss and 640 W full-load copper loss. Find efficiency at maximum efficiency loading with a 0.90 power factor.\nA. 98.60%\nB. 94.60%\nC. 97.23%\nD. 96.84%",
    "local": "6. A 25-kVA transformer has 160 W constant core loss and 640 W full-load copper loss. Find efficiency at maximum efficiency loading with a 0.90 power factor.\nA. 98.60%\nB. 94.60%\nC. 97.23%\nD. 96.84%",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q6",
    "primary": "6. A 25-kVA transformer has 160 W constant core loss and 640 W full-load copper loss. Find efficiency at maximum efficiency loading with a 0.90 power factor.\nA. 98.60%\nB. 94.60%\nC. 97.20%\nD. 96.84%",
    "local": "6. A 25-kVA transformer has 160 W constant core loss and 640 W full-load copper loss. Find efficiency at maximum efficiency loading with a 0.90 power factor.\nA. 98.60%\nB. 94.60%\nC. 97.23%\nD. 96.84%",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  },
  {
    "name": "original Q8",
    "primary": "8. A 30-kW inductive load at 0.80 lagging power factor is compensated until the supply power factor becomes 0.95 leading. Real power is unchanged. Find the capacitor reactive-power rating.\nA. 12.64 kvar\nB. 22.50 kvar\nC. 9.86 kvar\nD. 32.36 kvar",
    "local": "8. A 30-kW inductive load at 0.80 lagging power factor is compensated until the supply power factor becomes 0.95 leading. Real power is unchanged. Find the capacitor reactive-power rating.\nA. 12.64 kvar\nB. 22.50 kvar\nC. 9.86 kvar\nD. 32.36 kvar",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q8",
    "primary": "8. A 30-kW inductive load at 0.80 lagging power factor is compensated until the supply power factor becomes 0.95 lagging. Real power is unchanged. Find the capacitor reactive-power rating.\nA. 12.64 kvar\nB. 22.50 kvar\nC. 9.86 kvar\nD. 32.36 kvar",
    "local": "8. A 30-kW inductive load at 0.80 lagging power factor is compensated until the supply power factor becomes 0.95 leading. Real power is unchanged. Find the capacitor reactive-power rating.\nA. 12.64 kvar\nB. 22.50 kvar\nC. 9.86 kvar\nD. 32.36 kvar",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  },
  {
    "name": "original Q11",
    "primary": "11. Simplify (4 + 3j)/(2 − j), where j² = −1.\nA. 1 + 2j\nB. 2 + j\nC. 1 − 2j\nD. −1 + 2j",
    "local": "11. Simplify (4 + 3j)/(2 − j), where j² = −1.\nA. 1 + 2j\nB. 2 + j\nC. 1 − 2j\nD. −1 + 2j",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q11",
    "primary": "11. Simplify (4 + 3j)(2 − 1j), where j² = −1.\nA. 1 + 2j\nB. 2 + j\nC. 1 − 2j\nD. −1 + 2j",
    "local": "11. Simplify (4 + 3j)/(2 − j), where j² = −1.\nA. 1 + 2j\nB. 2 + j\nC. 1 − 2j\nD. −1 + 2j",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  },
  {
    "name": "original Q13",
    "primary": "13. Evaluate the definite integral of x e^(−x) with respect to x from 0 to 2.\nA. 1 − e^(−2)\nB. 1 − 3e^(−2)\nC. 3e^(−2)\nD. 1 + 3e^(−2)",
    "local": "13. Evaluate the definite integral of x e^(−x) with respect to x from 0 to 2.\nA. 1 − e^(−2)\nB. 1 − 3e^(−2)\nC. 3e^(−2)\nD. 1 + 3e^(−2)",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q13",
    "primary": "13. Evaluate the definite integral of x e^(−x) with respect to x from 0 to 2.\nA. 1 − e^(−2)\nB. 1 − 3e^(−2)\nC. 3e^(−2)\nD. 1 − 3e^(−2)",
    "local": "13. Evaluate the definite integral of x e^(−x) with respect to x from 0 to 2.\nA. 1 − e^(−2)\nB. 1 − 3e^(−2)\nC. 3e^(−2)\nD. 1 + 3e^(−2)",
    "confidence": 90,
    "expected": "invalid or duplicate choices"
  },
  {
    "name": "original Q17",
    "primary": "17. A sealed rigid vessel contains an ideal gas at 180 kPa gauge and 127°C. It cools to 47°C while atmospheric pressure remains 95 kPa absolute. What gauge pressure will the vessel indicate?\nA. 220.02 kPa\nB. 125.02 kPa\nC. 144.01 kPa\nD. 95.00 kPa",
    "local": "17. A sealed rigid vessel contains an ideal gas at 180 kPa gauge and 127°C. It cools to 47°C while atmospheric pressure remains 95 kPa absolute. What gauge pressure will the vessel indicate?\nA. 220.02 kPa\nB. 125.02 kPa\nC. 144.01 kPa\nD. 95.00 kPa",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q17",
    "primary": "17. A sealed rigid vessel contains an ideal gas at 180 kPa gauge and 127°C. It cools to 47°C while atmospheric pressure remains 95 kPa absolute. What gauge pressure will the vessel indicate?\nA. 220.02 kPa\nB. 126.02 kPa\nC. 144.01 kPa\nD. 95.00 kPa",
    "local": "17. A sealed rigid vessel contains an ideal gas at 180 kPa gauge and 127°C. It cools to 47°C while atmospheric pressure remains 95 kPa absolute. What gauge pressure will the vessel indicate?\nA. 220.02 kPa\nB. 125.02 kPa\nC. 144.01 kPa\nD. 95.00 kPa",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  },
  {
    "name": "original Q19",
    "primary": "19. An investment earns a nominal annual interest rate of 12%, compounded monthly. What is the effective annual interest rate?\nA. 12.68%\nB. 12.00%\nC. 1.00%\nD. 13.20%",
    "local": "19. An investment earns a nominal annual interest rate of 12%, compounded monthly. What is the effective annual interest rate?\nA. 12.68%\nB. 12.00%\nC. 1.00%\nD. 13.20%",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q19",
    "primary": "19. An investment earns a nominal annual interest rate of 10%, compounded monthly. What is the effective annual interest rate?\nA. 12.68%\nB. 12.00%\nC. 1.00%\nD. 13.20%",
    "local": "19. An investment earns a nominal annual interest rate of 12%, compounded monthly. What is the effective annual interest rate?\nA. 12.68%\nB. 12.00%\nC. 1.00%\nD. 13.20%",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  },
  {
    "name": "original Q20",
    "primary": "20. A straight steel bar is uniformly heated while both ends are free to move. Assume no external forces and a uniform temperature rise. Which statement is correct?\nA. The bar develops compressive thermal stress\nB. The bar expands with zero axial thermal stress\nC. The bar contracts\nD. The bar develops tensile thermal stress",
    "local": "20. A straight steel bar is uniformly heated while both ends are free to move. Assume no external forces and a uniform temperature rise. Which statement is correct?\nA. The bar develops compressive thermal stress\nB. The bar expands with zero axial thermal stress\nC. The bar contracts\nD. The bar develops tensile thermal stress",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "corrupted Q20",
    "primary": "20. A straight steel bar is uniformly heated while both ends are fixed to move. Assume no external forces and a uniform temperature rise. Which statement is correct?\nA. The bar develops compressive thermal stress\nB. The bar expands with zero axial thermal stress\nC. The bar contracts\nD. The bar develops tensile thermal stress",
    "local": "20. A straight steel bar is uniformly heated while both ends are free to move. Assume no external forces and a uniform temperature rise. Which statement is correct?\nA. The bar develops compressive thermal stress\nB. The bar expands with zero axial thermal stress\nC. The bar contracts\nD. The bar develops tensile thermal stress",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  },
  {
    "name": "missing independent OCR",
    "primary": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "local": "",
    "confidence": 0,
    "expected": "independent OCR unavailable"
  },
  {
    "name": "low confidence",
    "primary": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "local": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "confidence": 74,
    "expected": "independent OCR unavailable"
  },
  {
    "name": "missing D",
    "primary": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA",
    "local": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "confidence": 90,
    "expected": "invalid or duplicate choices"
  },
  {
    "name": "diagram",
    "primary": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "local": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "confidence": 90,
    "needsImage": true,
    "expected": "diagram requires source review"
  },
  {
    "name": "line wrap",
    "primary": "2. An 800-kVA, 400-V (line-to-line), three-phase\ntransformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "local": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "confidence": 90,
    "expected": "compared — full text agrees"
  },
  {
    "name": "unit case differs",
    "primary": "2. An 800-MVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "local": "2. An 800-kVA, 400-V (line-to-line), three-phase transformer has 8% impedance. With an ideal primary supply, find the symmetrical RMS secondary terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    "confidence": 90,
    "expected": "independent OCR disagreement"
  }
];
for(const c of cases)assert.equal(context.veIntegrityDecision(c.primary,c.local,c.confidence,c.needsImage),c.expected,c.name);
const q={question:cases[0].primary};assert.equal(context.veIntegrityLock(q,q.question,'compared'),true);assert.throws(()=>{q.question='modified';},TypeError);assert.equal(context.veIntegrityLock(q,'modified','manual'),false);
console.log(`${cases.length+1}/${cases.length+1} OCR integrity checks passed`);
