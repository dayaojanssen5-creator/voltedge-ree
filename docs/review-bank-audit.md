# Review bank audit — 2026-12-15

Source snapshot: main 28d32ead2a2c53b9ab6ff37641f1a08fb0ef30bc. PRC reference: https://www.prc.gov.ph/sites/default/files/2024-40%20Annex%20A.pdf (REE ESAS, Electrical Engineering, Mathematics tables).

- Legacy Regular Quiz: 66 records; 22 per subject. All 66 have questions, answers, distractors and solutions; four distinct option strings per question and no duplicate IDs. 47 numeric answers independently recomputed; keyed choice closest in all 47, including explicit 2-decimal rounding. The symbolic derivative and 18 theory items still require full option-by-option semantic audit.
- Pilot extension: 90 parameterized calculations, 30 per subject, with arithmetic consistency checks; not full curriculum coverage and not a substitute for independent review of every question.
- Mock Exam (Supabase): 1,000 rows, EE 400, ESAS 300, Math 300. No missing required fields or malformed option arrays in initial aggregate check; correct index range 0–3. Independent answer verification outstanding. No database updates performed.
- Vault: 200 formulas and 148 theory entries; independent verification outstanding.
- Release targets: 500 then 1,000 original verified practice questions per subject. Keep separate mock and practice inventories. None-of-the-choices only in mock; never publish a question with no valid option.
- The PRC 30/50/20 allocation concerns cognitive skills, not theory/solving classification. Do not treat as a mandated theory proportion. Existing topic aliases are provisional.

## Mock numeric audit
750 solving records compared using independent formula implementations across 87 normalized stem patterns. All keyed options were uniquely closest and within 2% relative error, or matched the exact derived text for interval/eigenvalue cases. This is an initial numerical pass, not full semantic, unit, precision or ambiguity certification. For example, question 1 should explicitly state whether 400 V is line-to-line. All 250 theory records still require option-by-option semantic audit. The live database was not modified.

## Expanded practice bank
New calculation families and 158 original theory items are stored separately by subject. Deterministic generation checks the arithmetic twice and requires distinct options. It does not establish full editorial review, exact TOS item balance, legal/PEC content sufficiency, or complete difficulty coverage for every topic. The expansion is a development preview only. Theoretical entries need independent semantic review. No live DB changes.
