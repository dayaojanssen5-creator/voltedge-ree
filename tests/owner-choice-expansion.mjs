import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const s=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8');
const a=s.indexOf('// OWNER CHOICE EXPANSION START'),b=s.indexOf('// OWNER CHOICE EXPANSION END');assert.ok(a>=0&&b>a);const ctx=vm.createContext({});vm.runInContext(s.slice(a,b),ctx);
const fixtures=[
  [
    {
      "answer": "A"
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "16.17 Hz"
      }
    ],
    "A. 1.5 Hz",
    false
  ],
  [
    {
      "answer": "B."
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "16.17 Hz"
      }
    ],
    "B. 3.0 Hz",
    false
  ],
  [
    {
      "answer": "d)"
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "16.17 Hz"
      }
    ],
    "D. 16.17 Hz",
    false
  ],
  [
    {
      "answer": "A",
      "reviewRequired": true
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "16.17 Hz"
      }
    ],
    "A. 1.5 Hz",
    true
  ],
  [
    {
      "answer": "No correct option (2.4 V)"
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "16.17 Hz"
      }
    ],
    "No correct option (2.4 V)",
    false
  ],
  [
    {
      "answer": "B. 4 Hz"
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "16.17 Hz"
      }
    ],
    "B. 4 Hz",
    false
  ],
  [
    {
      "answer": "A"
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      }
    ],
    "A",
    true
  ],
  [
    {
      "answer": "A"
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "1.5 Hz"
      }
    ],
    "A",
    true
  ],
  [
    {
      "answer": "E"
    },
    [
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "16.17 Hz"
      }
    ],
    "E",
    false
  ],
  [
    {
      "answer": "A"
    },
    [
      {
        "letter": "B",
        "text": "3.0 Hz"
      },
      {
        "letter": "A",
        "text": "1.5 Hz"
      },
      {
        "letter": "C",
        "text": "48.5 Hz"
      },
      {
        "letter": "D",
        "text": "16.17 Hz"
      }
    ],
    "A",
    true
  ]
];
for(const [p,c,a,r] of fixtures){const out=ctx.ownerCanonicalChoice(p,c);assert.equal(out.answer,a);assert.equal(!!out.reviewRequired,r);}console.log(`${fixtures.length}/${fixtures.length} choice expansion checks passed`);
