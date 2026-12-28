// The model's job: read a course outline and return the graded components, the
// term window, and the exact line each component came from. It does not judge
// anything - checks.js does that, and it rejects quotes that are not in the text.

import { chat, parseJson } from './model.js';

const SYS = `You read course outlines and return structured data. You never invent a line.
You answer with the JSON object asked for and nothing else.`;

export async function extractOutline(source) {
  const text = source.length > 12000 ? source.slice(0, 12000) : source;
  const prompt = [
    { role: 'system', content: SYS },
    { role: 'user', content: `Read this course outline and list every graded component.

Rules:
- name: what the outline calls it, short.
- weight: the percentage as written, e.g. "40%". Use null if the outline gives no weight for it.
- due: a date in YYYY-MM-DD if the outline gives one, else null. If only a month and day are given, use the year from the term.
- quote: the exact words from the outline that state this component and its weight. Copy them character for character from the text. Do not paraphrase.
- scheme: if the outline publishes more than one grading scheme (for example "Scheme A" and "Scheme B", or a base table and a drop-the-lowest table), name the scheme this row belongs to, exactly as the outline names it. If there is only one scheme, use null.
- term.start and term.end: the teaching period in YYYY-MM-DD if the outline states it, else null.
- Only include components that carry marks. Do not include readings, attendance policies without marks, or office hours.

Outline:
"""
${text}
"""

Reply with JSON only:
{"term":{"start":null,"end":null},"components":[{"name":"...","weight":"...","due":null,"scheme":null,"quote":"..."}]}` },
  ];
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await chat(prompt, { maxTokens: 1400, temperature: attempt === 0 ? 0.1 : 0 });
    const parsed = parseJson(raw);
    if (parsed && Array.isArray(parsed.components)) return parsed;
  }
  return { term: {}, components: [], error: 'the model did not return a readable outline' };
}
