// Records real audits into runs.json, one sample per invocation.
//   node record_runs.mjs samples/mit-6006.txt "MIT 6.006 - Introduction to Algorithms (Spring 2020)"
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { extractOutline } = await import('./extract.js');
const { audit } = await import('./checks.js');
const { settings } = await import('./model.js');

const file = process.argv[2];
const label = process.argv[3] || file;
if (!file) { console.error('usage: node record_runs.mjs <sample.txt> [label]'); process.exit(1); }
const src = readFileSync(file, 'utf8');
const t0 = Date.now();
const outline = await extractOutline(src);
const result = audit(outline, src);
const trace = [
  { kind: 'read', message: `${src.length} characters of a real published outline` },
  { kind: 'extract', message: `${(outline.components || []).length} graded component(s) read` },
  { kind: 'check', message: `${result.findings.length} defect(s); weights sum to ${result.total}%` },
];
const entry = {
  label, source: src, total: result.total, clean: result.clean,
  components: result.components, findings: result.findings, trace,
  seconds: Math.round((Date.now() - t0) / 1000),
  recorded_at: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' }) + ' IST',
  model: settings().model,
};
const path = './runs.json';
const runs = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
const i = runs.findIndex(r => r.label === label);
if (i >= 0) runs[i] = entry; else runs.push(entry);
writeFileSync(path, JSON.stringify(runs, null, 2));
console.log(label, '->', entry.total + '%', entry.findings.length, 'finding(s)', entry.seconds + 's', '| runs.json now', runs.length);
