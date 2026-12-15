'use strict';
// PRC Board Resolution 40 s. 2024, Annex A, REE tables (ESAS, EE and Mathematics).
const vePRCCoverage={
  "EE": {
    "weight": 45,
    "topics": [
      [
        "Electromagnetism",
        10,
        3,
        6,
        1
      ],
      [
        "Electric Circuits 1",
        10,
        3,
        5,
        2
      ],
      [
        "Electric Circuits 2",
        10,
        2,
        5,
        3
      ],
      [
        "Electronics and Communications",
        5,
        2,
        2,
        1
      ],
      [
        "Electrical Apparatus and Industrial Electronics",
        5,
        1,
        2,
        2
      ],
      [
        "Electrical Machinery 1",
        5,
        2,
        2,
        1
      ],
      [
        "Electrical Machinery 2",
        10,
        3,
        5,
        2
      ],
      [
        "Instrumentation, Control and Research",
        10,
        3,
        5,
        2
      ],
      [
        "Electrical Systems and Illumination",
        10,
        2,
        6,
        2
      ],
      [
        "Power Plants, Distribution and Substations",
        5,
        2,
        2,
        1
      ],
      [
        "Power System Analysis",
        20,
        7,
        10,
        3
      ]
    ]
  },
  "ESAS": {
    "weight": 30,
    "topics": [
      [
        "Chemistry for Engineers",
        5,
        2,
        2,
        1
      ],
      [
        "Physics for Engineers",
        15,
        5,
        6,
        4
      ],
      [
        "Programming, Microprocessors and Logic",
        15,
        4,
        7,
        4
      ],
      [
        "Materials and Environmental Science",
        5,
        2,
        2,
        1
      ],
      [
        "Fluid Mechanics",
        5,
        2,
        2,
        1
      ],
      [
        "Deformable Bodies",
        5,
        2,
        2,
        1
      ],
      [
        "Basic Thermodynamics",
        5,
        4,
        1,
        0
      ],
      [
        "EE Laws, Codes, Ethics and Safety",
        20,
        4,
        13,
        3
      ],
      [
        "Engineering Economics",
        15,
        3,
        9,
        3
      ],
      [
        "Technopreneurship and Project Management",
        10,
        2,
        6,
        2
      ]
    ]
  },
  "MATH": {
    "weight": 25,
    "topics": [
      [
        "Algebra and Complex Numbers",
        5,
        2,
        2,
        1
      ],
      [
        "Trigonometry",
        5,
        2,
        2,
        1
      ],
      [
        "Analytic Geometry",
        5,
        1,
        3,
        1
      ],
      [
        "Probability and Statistics",
        5,
        1,
        3,
        1
      ],
      [
        "Calculus 1",
        15,
        5,
        7,
        3
      ],
      [
        "Calculus 2",
        15,
        4,
        8,
        3
      ],
      [
        "Engineering Data Analysis",
        20,
        6,
        12,
        2
      ],
      [
        "Differential Equations",
        15,
        5,
        7,
        3
      ],
      [
        "Numerical Methods and Analysis",
        15,
        4,
        6,
        5
      ]
    ]
  }
};
const vePRCAliases={"EE":{"Electrical Machines 1":"Electrical Machinery 1","Electrical Machines 2":"Electrical Machinery 2","Electronics":"Electronics and Communications"},"ESAS":{"Engineering Mechanics":"Physics for Engineers","Fundamentals of Deformable Bodies":"Deformable Bodies"},"MATH":{"Calculus 1 — Differential":"Calculus 1","Calculus 2 — Integral":"Calculus 2"}};
function vePRCTopic(item){const s=String(item?.subject||'').toUpperCase(),t=String(item?.topic||'');const name=vePRCAliases[s]?.[t]||t;return vePRCCoverage[s]?.topics.find(row=>row[0]===name)||null;}
function vePRCWeight(item){return vePRCTopic(item)?.[1]||2;}
