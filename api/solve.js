export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server missing GEMINI_API_KEY environment variable.' });
  }

  try {
    const { imageBase64, mimeType, textPrompt } = req.body || {};
    if (!imageBase64 && !textPrompt) {
      return res.status(400).json({ error: 'Please provide an image or problem text.' });
    }

    const promptInstruction = `You are an expert Philippine Registered Electrical Engineer (REE) board exam mentor helping students easily understand engineering and math problems.
Analyze the given problem (from image or text) and return ONLY valid JSON with these exact keys:
- "subject": strictly "EE", "ESAS", or "MATH"
- "question": clean, accurate transcription of the problem statement
- "keypoints": concise bullet points separated by \\n explaining how to recognize this problem type, given values, unit conversions, and board exam traps
- "formula": governing formula(s) in clean LaTeX wrapped in $$...$$ separated by \\n
- "calculator": exact scientific calculator steps separated by \\n, specifying mode (COMP, CMPLX, DEG, or RAD), keystrokes for Casio fx-991EX and Canon F-789SGA, and parentheses tips
- "steps": numbered steps (1., 2., 3., ...) each on its own separate line (no commas joining steps), using clean LaTeX equations in $$...$$ for substitutions and calculations so any student can follow easily
- "answer": clear final answer with proper engineering units`;

    const parts = [{ text: promptInstruction }];
    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: imageBase64
        }
      });
      parts.push({ text: 'Read the main problem from this photo and provide the complete student study breakdown.' });
    } else {
      parts.push({ text: `Solve and explain this problem:\n${textPrompt}` });
    }

    const models = [
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-3.6-flash',
      'gemini-4-neon'
    ];

    let response;
    let lastErrorText = '';

    for (const model of models) {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      response = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json' }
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

    let parsed = {};
    try {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = {
        subject: 'EE',
        question: textPrompt || 'Scanned Problem',
        keypoints: 'See solution breakdown below.',
        formula: '',
        calculator: '',
        steps: rawText,
        answer: 'See steps above'
      };
    }

    return res.status(200).json({
      subject: ['EE', 'ESAS', 'MATH'].includes(parsed.subject) ? parsed.subject : 'EE',
      question: parsed.question || textPrompt || 'Scanned Problem',
      keypoints: parsed.keypoints || '',
      formula: parsed.formula || '',
      calculator: parsed.calculator || '',
      steps: parsed.steps || '',
      answer: parsed.answer || 'See steps above'
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Unable to process problem right now.' });
  }
}
