function extractJsonObject(raw = '') {
  const withoutFences = String(raw)
    .replace(/^[\s\S]*?```(?:json)?\s*/i, '')
    .replace(/\s*```[\s\S]*\$/i, '')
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server missing GEMINI_API_KEY environment variable.' });
  }

  try {
    const body = typeof req.body === 'string'
      ? JSON.parse(req.body || '{}')
      : (req.body || {});

    const {
      mode,
      difficulty,
      includeConceptual,
      excludeQuestions,
      imageBase64,
      mimeType,
      textPrompt
    } = body;

    const isDailyMode = mode === 'generate_daily';

    if (!isDailyMode && !imageBase64 && !textPrompt) {
      return res.status(400).json({ error: 'Please provide an image or problem text.' });
    }

    const parts = [];

    if (isDailyMode) {
      const level = ['EASY', 'MEDIUM', 'HARD'].includes(String(difficulty || '').toUpperCase())
        ? String(difficulty).toUpperCase()
        : 'MEDIUM';
      const excluded = Array.isArray(excludeQuestions)
        ? excludeQuestions.slice(0, 15).join(' | ')
        : '';

      const dailyPrompt = `You are an expert Philippine Registered Electrical Engineer (REE) board exam mentor.
Generate exactly 10 PRC-style REE board exam multiple-choice practice questions at ${level} difficulty.
Mix calculation/solving problems and conceptual/theory/Philippine Electrical Code (PEC) items (${includeConceptual !== false ? 'include conceptual & PEC items' : 'focus on solving'}).
Subjects must be one of "EE", "ESAS", or "MATH".
Do NOT repeat or closely paraphrase these questions: ${excluded || 'none'}.
In JSON strings, properly escape backslashes (use \\\\ for LaTeX commands) and use \\n for line breaks.

Return ONLY raw JSON (no markdown fences, no extra commentary) with this exact top-level structure:
{
  "questions": [
    {
      "subject": "EE",
      "question": "Clear PRC REE board exam question text",
      "keypoints": "Concise bullet points separated by \\n explaining key concepts, PEC rules, given values, or traps",
      "formula": "Governing LaTeX formula wrapped in $$...$$, or empty string \\"\\" if purely conceptual",
      "calculator": "Exact scientific calculator steps separated by \\n (Casio fx-991EX / Canon F-789SGA), or empty string \\"\\" if not applicable",
      "steps": "Numbered steps (1., 2., 3., ...) each on its own line separated by \\n",
      "answer": "Concise right answer (with units if numerical)",
      "distractors": ["Plausible wrong option 1", "Plausible wrong option 2", "Plausible wrong option 3"]
    }
  ]
}`;
      parts.push({ text: dailyPrompt });
    } else {
      const promptInstruction = `You are an expert Philippine Registered Electrical Engineer (REE) board exam mentor helping students easily understand both calculation and conceptual/code (PEC/ESAS/EE) problems.
Analyze ALL problems present in the given image or text and return ONLY raw JSON (no markdown fences, no extra commentary) with this exact top-level structure:
{
  "problems": [
    {
      "subject": "EE" | "ESAS" | "MATH",
      "question": "clean, accurate transcription of this single problem statement",
      "keypoints": "concise bullet points separated by \\n explaining the core concept, PEC rule, given values, or common board exam traps",
      "formula": "governing formula(s) in clean LaTeX wrapped in $$...$$ separated by \\n — OR empty string \\"\\" if the question is purely conceptual/theoretical with no formula",
      "calculator": "exact scientific calculator steps separated by \\n (mode and keystrokes for Casio fx-991EX / Canon F-789SGA) — OR empty string \\"\\" if no calculation is needed",
      "steps": "numbered steps (1., 2., 3., ...) each on its own separate line explaining either the step-by-step math (with $$...$$) OR the clear conceptual reasoning/PEC rule behind the correct answer",
      "answer": "clear final answer (with engineering units if numerical, or the exact correct option/term if conceptual)",
      "distractors": ["wrong choice 1", "wrong choice 2", "wrong choice 3"]
    }
  ]
}
If there is only 1 problem, return a 1-element "problems" array. If there are multiple problems, return a separate object in "problems" for each one in order.`;

      parts.push({ text: promptInstruction });
      if (imageBase64) {
        parts.push({
          inlineData: {
            mimeType: mimeType || 'image/jpeg',
            data: imageBase64
          }
        });
        parts.push({ text: 'Read every problem visible in this photo and provide the complete student study breakdown for each one.' });
      } else {
        parts.push({ text: `Solve and explain every problem in the text below:\n${textPrompt}` });
      }
    }

    const models = [
      process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite'
    ];

    let response;
    let lastErrorText = '';

    for (const model of models) {
      const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: isDailyMode ? 0.45 : 0.2
          }
        })
      });

      if (response.ok) break;
      lastErrorText = await response.text();
      if (![503, 429, 404].includes(response.status)) break;
      await new Promise(r => setTimeout(r, 800));
    }

    if (!response || !response.ok) {
      return res.status(response?.status || 503).json({
        error: `Gemini API error: ${lastErrorText || 'All models temporarily busy. Please try again.'}`
      });
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

    if (isDailyMode) {
      const parsedDaily = parseJsonLoose(rawText);
      const rawQuestions = Array.isArray(parsedDaily.questions)
        ? parsedDaily.questions
        : Array.isArray(parsedDaily.problems)
          ? parsedDaily.problems
          : Array.isArray(parsedDaily)
            ? parsedDaily
            : [];

      const normalizedQuestions = rawQuestions
        .map(q => ({
          subject: ['EE', 'ESAS', 'MATH'].includes(q?.subject) ? q.subject : 'EE',
          question: String(q?.question || '').trim(),
          keypoints: String(q?.keypoints || '').trim(),
          formula: String(q?.formula || '').trim(),
          calculator: String(q?.calculator || '').trim(),
          steps: String(q?.steps || '').trim(),
          answer: String(q?.answer || '').trim(),
          distractors: Array.isArray(q?.distractors)
            ? q.distractors.map(d => String(d || '').trim()).filter(Boolean).slice(0, 3)
            : []
        }))
        .filter(q => q.question && q.answer);

      if (!normalizedQuestions.length) {
        return res.status(502).json({ error: 'Gemini returned an empty daily question list.' });
      }

      return res.status(200).json({ questions: normalizedQuestions });
    }

    let parsed = {};
    try {
      parsed = parseJsonLoose(rawText);
    } catch {
      const readableFallback = rawText
        .replace(/```(?:json)?/gi, '')
        .replace(/^\s*\{\s*"problems"\s*:\s*\[\s*\{/i, '')
        .trim();
      parsed = {
        problems: [
          {
            subject: 'EE',
            question: textPrompt || 'Scanned Problem',
            keypoints: 'See explanation breakdown below.',
            formula: '',
            calculator: '',
            steps: readableFallback,
            answer: 'See explanation above',
            distractors: []
          }
        ]
      };
    }

    const rawList = Array.isArray(parsed.problems)
      ? parsed.problems
      : Array.isArray(parsed)
        ? parsed
        : [parsed];

    const normalized = rawList.map((item, idx) => ({
      subject: ['EE', 'ESAS', 'MATH'].includes(item?.subject) ? item.subject : 'EE',
      question: item?.question || (rawList.length === 1 ? (textPrompt || 'Scanned Problem') : `Problem ${idx + 1}`),
      keypoints: item?.keypoints || '',
      formula: item?.formula || '',
      calculator: item?.calculator || '',
      steps: item?.steps || '',
      answer: item?.answer || 'See steps above',
      distractors: Array.isArray(item?.distractors) ? item.distractors : []
    }));

    return res.status(200).json({
      problems: normalized,
      ...normalized[0]
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Unable to process problem right now.' });
  }
}
