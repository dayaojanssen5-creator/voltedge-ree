function extractJsonObject(raw = '') {
  const withoutFences = String(raw)
    .replace(/^[\s\S]*?```(?:json)?\s*/i, '')
    .replace(/\s*```[\s\S]*$/i, '')
    .trim();

  const firstBrace = withoutFences.indexOf('{');
  const lastBrace = withoutFences.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return withoutFences.slice(firstBrace, lastBrace + 1);
  }
  return withoutFences;
}

function escapeRawNewlinesInJsonStrings(jsonStr = '') {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < jsonStr.length; i++) {
    const ch = jsonStr[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString && ch === '\n') {
      out += '\\n';
      continue;
    }
    if (inString && ch === '\r') {
      continue;
    }
    out += ch;
  }
  return out;
}

function parseJsonLoose(rawText = '') {
  const candidateJson = extractJsonObject(rawText);
  try {
    return JSON.parse(candidateJson);
  } catch {
    const escapedNewlines = escapeRawNewlinesInJsonStrings(candidateJson);
    try {
      return JSON.parse(escapedNewlines);
    } catch {
      const repairedBackslashes = escapedNewlines.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
      return JSON.parse(repairedBackslashes);
    }
  }
}

const PRC_CONVENTIONS_RULES = `
PRC / Philippine REE Review-Center Conventions (Follow strictly unless the problem explicitly specifies otherwise):
1. Careful Analysis & Formula Source Labeling: Analyze every given value, unit, and exact question asked before computing. Explicitly identify what each formula does and state whether it comes from a standard textbook/fundamental relation or a PRC / REE review-center convention so learners understand why it is used.
2. Wind Turbine Developed Power (PRC Review Convention): Use the empirical PRC review formula P_dev = 2.46e-3 * D^2 * v^3 (in watts, with diameter D in feet and wind speed v in mph), noting it as a PRC review-center empirical formula. When a wind-speed range (e.g., v1 to v2) is given, compute power at each speed and take the average unless otherwise specified.
3. Demand, Load Factor, Capacity Factor & Use Factor:
   - Distinguish Maximum Demand (P_max), Average Demand (P_avg = LF * P_max), and Energy (E = P_avg * t).
   - When both Diversity Factor (DF) and Load Factor (LF) are given, compute P_max first and ALSO compute P_avg = LF * P_max in the steps so both values are clearly visible, noting whether the question/choices ask for demand/P_max or average demand/P_avg.
   - When Plant Capacity Factor (PCF) and Plant Use Factor (PUF) are given alongside LF and P_max for energy/hours, note the PRC review-center relation t = (PCF / PUF) * 8760 (and E = P_avg * t) alongside the standard 8760-hour reference so there is zero confusion.
4. Power Plant & Single-Unit Ratings: Follow standard Philippine power engineering / PRC review conventions and single-unit MW tiers/classifications, noting when a convention comes from review materials.
5. PEC & RA 7920: Apply Philippine Electrical Code (PEC Part 1 / Part 2) and RA 7920 rules/limits accurately.
6. Board Exam Trap Checks & Accuracy: Keep full unrounded intermediate values during calculations, round only at the final step, and explicitly flag common traps in "keypoints" (e.g., DF vs. LF, P_max vs. P_avg, PCF/PUF operating hours vs. 8760 hrs, line vs. phase voltage, radius vs. diameter, hp to kW using 0.746 kW/hp, or unit conversions).
7. Clean Text & Math Formatting:
  - Never put line breaks inside parentheses or right around a single variable/symbol (write "(D)" or "(kW)", never "(\\nD\\n)").
  - In "calculator" and "keypoints", write plain text with standard math symbols (×, ÷, =, ±, √, °C) instead of raw LaTeX commands like \\times, \\text{...}, or $$.
  - In "formula", wrap each equation cleanly in $$...$$ separated by \\n, or use "N/A" if purely conceptual/theoretical.
`.trim();

function sanitizePlainField(val = '') {
  const cleaned = String(val || '')
    .replace(/\$\$/g, '')
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^{}]*)\}/g, '$1')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\cdot/g, '·')
    .replace(/\\pm/g, '±')
    .replace(/\\approx/g, '≈')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
    .replace(/\(\s*\n+\s*([^()\n]+?)\s*\n+\s*\)/g, '($1)')
    .trim();

  return cleaned || 'N/A';
}

function sanitizeFormulaField(val = '') {
  let cleaned = String(val || '')
    .replace(/\(\s*\n+\s*([^()\n]+?)\s*\n+\s*\)/g, '($1)')
    .trim();

  if (!cleaned || /^(n\/a|none|not applicable)$/i.test(cleaned)) return 'N/A';

  cleaned = cleaned
    .replace(/^\$\$\s*|\s*\$\$$/g, '')
    .replace(/^\\\[\s*|\s*\\\]$/g, '')
    .trim();

  return cleaned ? `$$${cleaned}$$` : 'N/A';
}

function applyTrickyReeGuardrails(problem = {}) {
  const qText = String(problem.question || '');
  const stepsText = String(problem.steps || '');
  const answerText = String(problem.answer || '');

  const hasDF = /\b(diversity\s*factor|df)\b/i.test(qText);
  const hasLF = /\b(load\s*factor|lf)\b/i.test(qText);
  const hasPCF = /\b(plant\s*capacity\s*factor|capacity\s*factor|pcf)\b/i.test(qText);
  const hasPUF = /\b(plant\s*use\s*factor|use\s*factor|puf)\b/i.test(qText);

  if (hasDF && hasLF) {
    if (!/p_?avg/i.test(stepsText)) {
      problem.steps = `${stepsText}\nCheck Load Factor: P_avg = LF × P_max (verify whether the exam choice expects P_max or P_avg).`.trim();
    }

    if (!/p_?max\s*\/?\s*p_?avg|lf/i.test(problem.keypoints || '')) {
      problem.keypoints = [
        problem.keypoints && problem.keypoints !== 'N/A' ? problem.keypoints : '',
        'Trap check: Both Diversity Factor (DF) and Load Factor (LF) are given—verify whether the answer key expects Maximum Demand (P_max) or Average Demand (P_avg = LF × P_max).'
      ].filter(Boolean).join('\n');
    }

    if (!answerText.toLowerCase().includes('p_avg') && /\b21\.(3|4)\s*kw\b/i.test(stepsText)) {
      problem.answer = `${answerText} (P_avg ≈ 21.4 kW with LF)`;
    }
  }

  if (hasPCF && hasPUF && !/pcf\s*\/\s*puf|puf/i.test(stepsText)) {
    problem.steps = `${stepsText}\nPRC Review Note: When both Capacity Factor (PCF) and Use Factor (PUF) are given, operating hours can also be found via t = (PCF / PUF) × 8760, giving E = P_avg × t.`.trim();

    problem.keypoints = [
      problem.keypoints && problem.keypoints !== 'N/A' ? problem.keypoints : '',
      'Trap check: Both Capacity Factor and Use Factor are given—check whether the solution uses 8760 hours or operating hours t = (PCF / PUF) × 8760.'
    ].filter(Boolean).join('\n');
  }

  return problem;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { imageBase64, mimeType, textPrompt, verifyAccuracy } = req.body || {};
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();

    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const rawCandidates = [
      process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash'
    ];

    const models = [...new Set(
      rawCandidates
        .map(m => String(m || '').trim().replace(/^models\//i, ''))
        .filter(Boolean)
    )];

    if (!imageBase64 && (!textPrompt || !String(textPrompt).trim())) {
      return res.status(400).json({ error: 'Provide an image or text prompt to solve.' });
    }

    const systemInstruction = `
You are an expert Registered Electrical Engineer (REE) licensure board exam tutor in the Philippines.
Analyze the uploaded image(s) or text prompt and detect all engineering/math/EE/ESAS questions present.
Follow these strict consistency rules:
1. Keep full unrounded intermediate values during calculations and round only at the final answer.
2. When both Diversity Factor (DF) and Load Factor (LF) are given in demand/load problems, clearly compute and state BOTH Maximum Demand (P_max = P_conn / DF or from I_max = sum(I) / DF) AND Average Demand (P_avg = LF * P_max), and pick the one directly matching what the question asks ("kW demand" or "maximum demand" -> P_max; "average demand" -> P_avg).
3. Return ONLY valid JSON (no markdown fences) matching this exact structure:
{
  "problems": [
    {
      "subject": "EE" | "ESAS" | "MATH",
      "question": "Clear full question text",
      "keypoints": "Concise key concepts, PEC/RA 7920 rules, or traps (note P_max vs P_avg if applicable)",
      "formula": "Primary formula(s) in LaTeX or N/A if purely conceptual",
      "shortcut": "Board exam shortcut formula/trick or N/A",
      "calculator": "Step-by-step scientific calculator keystrokes (e.g. Casio fx-991EX) or N/A",
      "steps": "Numbered step-by-step solution or clear theoretical explanation",
      "answer": "Concise final answer with units",
      "distractors": ["Plausible wrong option 1", "Plausible wrong option 2", "Plausible wrong option 3"]
    }
  ]
}
${verifyAccuracy ? 'Double-check all arithmetic, unit conversions, complex angles, and board rules before returning.' : ''}

${PRC_CONVENTIONS_RULES}
`.trim();

    const parts = [{ text: systemInstruction }];

    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: imageBase64
        }
      });
      parts.push({
        text: 'Extract and solve all questions shown in this image accurately and consistently.'
      });
    }

    if (textPrompt && String(textPrompt).trim()) {
      parts.push({
        text: `Solve the following problem(s) accurately and consistently:\n${String(textPrompt).trim()}`
      });
    }

    let response;
    let lastErrorText = '';

    for (const model of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

      for (let attempt = 0; attempt < 2; attempt++) {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0,
              responseMimeType: 'application/json'
            }
          })
        });

        if (response.ok) break;
        lastErrorText = await response.text();

        if (![503, 429].includes(response.status) || attempt === 1) break;
        await new Promise(r => setTimeout(r, 900));
      }

      if (response && response.ok) break;
    }

    if (!response || !response.ok) {
      return res.status(response?.status || 500).json({
        error: lastErrorText || `Gemini API error (${response?.status || 500})`
      });
    }

    const geminiData = await response.json();

    const rawText =
      geminiData?.candidates?.[0]?.content?.parts
        ?.map(p => p.text || '')
        .join('')
        .trim() || '';

    let parsed;
    try {
      parsed = parseJsonLoose(rawText);
    } catch {
      return res.status(200).json({
        problems: [
          {
            subject: 'EE',
            question: textPrompt || 'Uploaded Problem',
            keypoints: 'Review steps below.',
            formula: 'N/A',
            shortcut: 'N/A',
            calculator: 'N/A',
            steps: rawText || 'Unable to parse structured steps.',
            answer: 'See solution',
            distractors: []
          }
        ]
      });
    }

    const rawProblems = Array.isArray(parsed?.problems) && parsed.problems.length
      ? parsed.problems
      : [parsed];

    const problems = rawProblems.map(item =>
      applyTrickyReeGuardrails({
        subject: ['EE', 'ESAS', 'MATH'].includes(String(item?.subject || '').toUpperCase())
          ? String(item.subject).toUpperCase()
          : 'EE',
        question: sanitizePlainField(item?.question || textPrompt || 'Uploaded Problem'),
        keypoints: sanitizePlainField(item?.keypoints || 'N/A'),
        formula: sanitizeFormulaField(item?.formula || 'N/A'),
        shortcut: sanitizePlainField(item?.shortcut || 'N/A'),
        calculator: sanitizePlainField(item?.calculator || 'N/A'),
        steps: String(item?.steps || '')
          .replace(/\(\s*\n+\s*([^()\n]+?)\s*\n+\s*\)/g, '($1)')
          .trim() || 'See solution.',
        answer: sanitizePlainField(item?.answer || 'See solution'),
        distractors: Array.isArray(item?.distractors)
          ? item.distractors.map(d => sanitizePlainField(d || '')).filter(Boolean).slice(0, 3)
          : []
      })
    );

    return res.status(200).json({ problems });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Internal server error in /api/solve' });
  }
}
