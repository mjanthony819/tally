import { extractOutline } from './extract.js';
import { audit } from './checks.js';
import { settings } from './model.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

let runs = [];
let current = null;

function badge(html) {
  const b = $('source-badge');
  if (!html) { b.hidden = true; return; }
  b.hidden = false; b.innerHTML = html;
}

function renderVerdict(run) {
  const v = $('verdict');
  const defects = (run.findings || []).length;
  v.dataset.state = defects ? 'defects' : 'clean';
  $('verdict-label').textContent = defects ? `${defects} defect${defects === 1 ? '' : 's'} found` : 'Clean';
  $('verdict-time').textContent = run.seconds ? run.seconds + 's' : '';
  $('total-number').textContent = run.total == null ? '-' : run.total;
  $('verdict-line').textContent = defects
    ? 'The outline does not hold together as written. Every point below names the line it came from.'
    : 'The weights add up and nothing contradicts itself. A clean result means the arithmetic and the dates held.';
  const pct = Math.max(0, Math.min(100, run.total || 0));
  $('bar-fill').style.width = pct + '%';
}

function renderFindings(run) {
  const box = $('findings');
  box.innerHTML = '';
  const fs = run.findings || [];
  if (!fs.length) {
    const n = el('div', 'clean-note');
    n.append(el('strong', null, 'Nothing to flag.'), el('span', null, `All ${(run.components || []).length} components carry a weight and they sum to ${run.total}%.`));
    box.append(n);
    return;
  }
  for (const f of fs) {
    const d = el('div', 'finding');
    d.append(el('div', 'kind', f.kind.replace(/_/g, ' ')));
    d.append(el('p', 'msg', f.message));
    if (f.detail) d.append(el('p', 'detail', f.detail));
    for (const q of (f.quotes || [])) d.append(el('blockquote', null, q));
    box.append(d);
  }
}

function renderComponents(run) {
  const tb = $('components').querySelector('tbody');
  tb.innerHTML = '';
  const cs = run.components || [];
  if (!cs.length) {
    const tr = document.createElement('tr'); const td = el('td', 'empty', 'No components read.'); td.colSpan = 4; tr.append(td); tb.append(tr); return;
  }
  for (const c of cs) {
    const tr = document.createElement('tr');
    tr.append(el('td', null, c.name));
    tr.append(el('td', 'w', c.weight == null ? 'unread' : String(c.weight)));
    tr.append(el('td', null, c.due || ''));
    tr.append(el('td', 'quote', c.quote || ''));
    tb.append(tr);
  }
}

function renderTrace(trace) {
  const list = $('trace');
  list.innerHTML = '';
  if (!trace || !trace.length) { list.append(el('li', 'empty', 'No run yet.')); return; }
  for (const s of trace) {
    const li = document.createElement('li');
    li.append(el('span', 'kind ' + s.kind, s.kind.replace(/_/g, ' ')));
    li.append(el('span', null, s.message || ''));
    list.append(li);
  }
}

function showRun(run, meta) {
  current = run;
  renderVerdict(run);
  renderFindings(run);
  renderComponents(run);
  renderTrace(run.trace);
  badge(meta);
  if (run.source) $('outline').value = run.source;
}

async function loadRuns() {
  try { runs = await (await fetch('runs.json', { cache: 'no-store' })).json(); } catch { runs = []; }
  const picker = $('sample-picker');
  picker.innerHTML = '';
  runs.forEach((r, i) => {
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = 'Recorded: ' + (r.label || r.source.split('\n')[0]).slice(0, 46);
    picker.append(o);
  });
  const live = document.createElement('option');
  live.value = 'live';
  live.textContent = 'Live audit (your own outline)';
  picker.append(live);
  const wanted = new URLSearchParams(location.search).get('run');
  const idx = wanted != null && runs[Number(wanted)] ? Number(wanted) : 0;
  if (runs.length) {
    picker.value = String(idx);
    const r = runs[idx];
    showRun(r, `<b>recorded audit</b> · ${r.recorded_at} · ${r.model || 'model'}`);
  }
}

$('sample-picker').addEventListener('change', e => {
  if (e.target.value === 'live') { badge('live audit · your model settings'); $('outline').value = ''; $('outline').focus(); return; }
  const r = runs[Number(e.target.value)];
  if (r) showRun(r, `<b>recorded audit</b> · ${r.recorded_at} · ${r.model || 'model'}`);
});

$('settings-toggle').addEventListener('click', () => {
  const s = $('settings'); s.hidden = !s.hidden;
  const cfg = settings();
  $('s-endpoint').value = cfg.endpoint; $('s-model').value = cfg.model; $('s-key').value = cfg.key;
});

$('s-save').addEventListener('click', () => {
  localStorage.setItem('tally.settings', JSON.stringify({ endpoint: $('s-endpoint').value.trim(), model: $('s-model').value.trim(), key: $('s-key').value.trim() }));
  $('s-status').textContent = 'Saved in this browser.';
});

$('run').addEventListener('click', async () => {
  const src = $('outline').value.trim();
  if (!src) { $('outline').focus(); return; }
  const btn = $('run');
  btn.disabled = true; btn.textContent = 'Reading…';
  const trace = [{ kind: 'read', message: `${src.length} characters pasted` }];
  renderTrace(trace);
  const t0 = Date.now();
  try {
    const outline = await extractOutline(src);
    trace.push({ kind: 'extract', message: `${(outline.components || []).length} graded component(s) read from the outline` });
    renderTrace(trace);
    const result = audit(outline, src);
    trace.push({ kind: 'check', message: `${result.findings.length} defect(s); weights sum to ${result.total}%` });
    const run = { ...result, source: src, trace, seconds: Math.round((Date.now() - t0) / 1000), recorded_at: new Date().toLocaleString(), model: settings().model };
    showRun(run, `live audit · ${run.seconds}s · ${settings().model}`);
  } catch (err) {
    $('verdict-label').textContent = 'The run failed';
    $('verdict-line').textContent = String(err.message || err);
  } finally {
    btn.disabled = false; btn.textContent = 'Audit the outline';
  }
});

loadRuns();
