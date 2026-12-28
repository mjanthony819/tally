// Pure checks over an extracted course outline. No model here: these rules decide
// what counts as a defect, so they can be read and tested on their own.

export const TOLERANCE = 0.01;

export function norm(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

// Every finding must carry a quote that is actually in the outline. The model
// proposes the component and the quote; this gate decides whether the quote is real.
export function quoteIsReal(quote, source) {
  if (!quote || !source) return false;
  return norm(source).includes(norm(quote));
}

export function parseWeight(w) {
  if (typeof w === 'number') return w;
  if (typeof w !== 'string') return null;
  const m = w.replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

export function parseDate(d) {
  if (!d) return null;
  const s = String(d).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3]));
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t);
}

export function sumWeights(components) {
  return components.reduce((a, c) => {
    const w = parseWeight(c.weight);
    return a + (w === null ? 0 : w);
  }, 0);
}

export const round = n => Math.round(n * 100) / 100;

export function checkQuotes(components, source) {
  const out = [];
  for (const c of components) {
    if (c.quote && !quoteIsReal(c.quote, source)) {
      out.push({
        kind: 'quote_not_in_source',
        message: `The extractor attributed a line to "${c.name}" that is not in the outline.`,
        detail: `Quote offered: ${String(c.quote).slice(0, 120)}`,
        quotes: [],
      });
    }
  }
  return out;
}

// An outline can publish more than one grading scheme. Each scheme has to add up
// on its own; adding two schemes together and calling the result "140%" would be
// an arithmetic answer to a question nobody asked.
export function groupByScheme(components) {
  const groups = new Map();
  for (const c of components) {
    const key = (c.scheme && String(c.scheme).trim()) || '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  return groups;
}

export function checkWeights(components, source) {
  const out = [];
  const known = components.filter(c => parseWeight(c.weight) !== null);
  const total = sumWeights(known);
  if (known.length && Math.abs(total - 100) > TOLERANCE) {
    const names = known.map(c => norm(c.name));
    const repeats = names.length !== new Set(names).size;
    out.push({
      kind: 'weights_do_not_sum',
      message: `The graded components add up to ${round(total)}%, not 100%.`,
      detail: known.map(c => `${c.name} ${parseWeight(c.weight)}%`).join(' + ') + ` = ${round(total)}%` +
        (total > 100 && repeats ? '. The same component appears more than once, so this may be two grading schemes published together - a reader still has to be told which one applies.' : ''),
      quotes: known.map(c => c.quote).filter(q => quoteIsReal(q, source)),
    });
  }
  const missing = components.filter(c => parseWeight(c.weight) === null);
  if (missing.length) {
    out.push({
      kind: 'component_without_weight',
      message: `${missing.length} graded component(s) have no weight the extractor could read.`,
      detail: missing.map(c => c.name).join(', '),
      quotes: missing.map(c => c.quote).filter(q => quoteIsReal(q, source)),
    });
  }
  return out;
}

export function checkDates(components, term, source) {
  const out = [];
  const start = parseDate(term && term.start);
  const end = parseDate(term && term.end);
  if (!start || !end) return out;
  for (const c of components) {
    const d = parseDate(c.due);
    if (!d) continue;
    if (d < start || d > end) {
      out.push({
        kind: 'due_outside_term',
        message: `${c.name} is dated ${c.due}, outside the term (${term.start} to ${term.end}).`,
        detail: c.name,
        quotes: [c.quote].filter(q => quoteIsReal(q, source)),
      });
    }
  }
  return out;
}

export function checkDuplicates(components) {
  const seen = new Map();
  const out = [];
  for (const c of components) {
    const key = norm(c.name);
    if (!key) continue;
    if (seen.has(key)) {
      out.push({
        kind: 'duplicate_component',
        message: `"${c.name}" is listed twice.`,
        detail: 'Two rows share a name, so a reader cannot tell which weight applies.',
        quotes: [seen.get(key).quote, c.quote].filter(Boolean),
      });
    } else seen.set(key, c);
  }
  return out;
}

export function audit(outline, source) {
  const components = outline.components || [];
  const findings = [
    ...checkQuotes(components, source),
    ...checkWeights(components, source),
    ...checkDates(components, outline.term || {}, source),
    ...checkDuplicates(components),
  ];
  const total = round(sumWeights(components.filter(c => parseWeight(c.weight) !== null)));
  return { total, components, findings, clean: findings.length === 0 && Math.abs(total - 100) <= TOLERANCE };
}
