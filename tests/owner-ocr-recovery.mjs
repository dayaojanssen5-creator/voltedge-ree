import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const s=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const a=s.indexOf('// OWNER OCR INTEGRITY START'),b=s.indexOf('// OWNER CROP RECOVERY END');assert.ok(a>=0&&b>a);const ctx=vm.createContext({});vm.runInContext(s.slice(a,b),ctx);
const cases=[
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": false
    },
    90,
    2,
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA"
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": false
    },
    90,
    2,
    null
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "2. Transformer has 6% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": false
    },
    90,
    2,
    null
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "3. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": false
    },
    90,
    2,
    null
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": true
    },
    90,
    2,
    null
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "UNREADABLE",
      "needsImage": false
    },
    90,
    2,
    null
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": false
    },
    74,
    2,
    null
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "",
    {
      "question": "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": false
    },
    90,
    2,
    null
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 28.87 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": false
    },
    90,
    2,
    null
  ],
  [
    "2. Transformer has 5% impedance.\nA. 28.87 kA\nB. 48.5 kA\nC. 14.43 kA\nD. 1.155 kA",
    "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
    {
      "question": "2. Transformer has 8% impedance.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA",
      "scanStatus": "OK",
      "needsImage": false
    },
    90,
    3,
    null
  ]
];
for(const c of cases)assert.equal(ctx.veRecoveryCandidate(...c.slice(0,5)),c[5]);console.log(`${cases.length}/${cases.length} recovery checks passed`);
