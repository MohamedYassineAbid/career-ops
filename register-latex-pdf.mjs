#!/usr/bin/env node

/**
 * register-latex-pdf.mjs — put a LaTeX-compiled CV into data/pdf-index.tsv.
 *
 * Why this exists: the web dashboard resolves a row's résumé through
 * data/pdf-index.tsv (report number -> PDF path), not through the tracker's PDF
 * column. generate-pdf.mjs writes that manifest on the HTML path, but
 * `generate-latex.mjs --compile-only` (the house-rule LaTeX path) compiles
 * straight into output/ and never touches it, so the PDF exists, the tracker
 * says ✅, and the dashboard still shows "—".
 *
 * This is a manifest writer only. It never edits applications.md: flipping the
 * tracker's PDF cell stays the job of mark-pdf-ready.mjs (one canonical writer
 * per column), which this script runs for you unless --no-tracker is passed.
 *
 * Usage:
 *   node register-latex-pdf.mjs <report#> [--pdf <path>] [--dry-run] [--json] [--no-tracker]
 *   node register-latex-pdf.mjs --all [--dry-run] [--json] [--no-tracker]
 *
 *   <report#>   The NNN from reports/NNN-{slug}-{date}.md
 *   --pdf       Explicit PDF path (default: the report's **PDF:** header)
 *   --all       Scan reports/ and register every CV whose header points at an
 *               existing file under output/ (idempotent backfill)
 *
 * Exit codes: 0 success · 1 usage error / no PDF found · 2 report not found ·
 *             3 PDF outside output/ or missing.
 */

import { readFileSync, writeFileSync, existsSync, renameSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { getCareerOpsRoot } from './path-resolver.mjs';
import { resolveTrackerPath, resolvePdfIndexPath, resolveWorkspaceRoot } from './tracker-utils.mjs';

const ROOT = getCareerOpsRoot();
const TRACKER = resolveTrackerPath(ROOT);
const WORKSPACE = resolveWorkspaceRoot(TRACKER);
const INDEX = resolvePdfIndexPath(TRACKER);
const HEADER = '# report\tpdf\thtml\tformat\tdate\tkind - written by generate-pdf.mjs, do not edit';

const argv = process.argv.slice(2);
const flags = { all: false, dryRun: false, json: false, noTracker: false, pdf: null };
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--all') flags.all = true;
  else if (a === '--dry-run') flags.dryRun = true;
  else if (a === '--json') flags.json = true;
  else if (a === '--no-tracker') flags.noTracker = true;
  else if (a === '--pdf') flags.pdf = argv[++i] ?? null;
  else if (a.startsWith('--')) fail(`Unknown flag: ${a}`);
  else positional.push(a);
}
if (!flags.all && positional.length !== 1) fail('Expected one <report#> (or --all)');

function fail(msg) {
  console.error(msg);
  console.error('Usage: node register-latex-pdf.mjs <report#> [--pdf <path>] [--dry-run] [--json] [--no-tracker]\n       node register-latex-pdf.mjs --all [--dry-run] [--json] [--no-tracker]');
  process.exit(1);
}

/** Every report file, keyed by its padded number. */
function reportFiles() {
  const dir = join(WORKSPACE, 'reports');
  if (!existsSync(dir)) return new Map();
  const map = new Map();
  for (const f of readdirSync(dir)) {
    const m = /^(\d+)-.*\.md$/.exec(f);
    if (m) map.set(m[1], join(dir, f));
  }
  return map;
}

/** The **PDF:** header value of a report, or null. */
function pdfFromReport(file) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { return null; }
  const m = /^\*\*PDF:\*\*\s*(.+)$/m.exec(text);
  if (!m) return null;
  const value = m[1].trim();
  if (!value || value.startsWith('—') || /^not generated/i.test(value) || /^pending/i.test(value)) return null;
  return value;
}

/** Resolve a header value to a PDF that exists inside output/. */
function resolvePdf(value) {
  if (!value) return { error: 'no PDF path in the report header' };
  const abs = resolve(WORKSPACE, value.replace(/^`|`$/g, ''));
  const outDir = resolve(WORKSPACE, 'output');
  if (!abs.startsWith(outDir + '/')) return { error: `${value} is outside output/` };
  if (!existsSync(abs)) return { error: `${value} does not exist` };
  return { abs, rel: abs.slice(WORKSPACE.length + 1) };
}

function readIndex() {
  if (!existsSync(INDEX)) return [];
  return readFileSync(INDEX, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
}

function upsertLine(rows, report, rel) {
  const key = String(Number(report));
  const kept = rows.filter((l) => String(Number(l.split('\t')[0])) !== key);
  kept.push([report, rel, '', 'a4', new Date().toISOString().slice(0, 10), 'cv'].join('\t'));
  return kept;
}

function writeIndex(rows) {
  const body = [HEADER, ...rows].join('\n') + '\n';
  const tmp = INDEX + '.tmp';
  writeFileSync(tmp, body, 'utf8');
  renameSync(tmp, INDEX);
}

/** Flip the tracker cell through its canonical writer. */
function markTracker(report) {
  const r = spawnSync(process.execPath, [join(WORKSPACE, 'mark-pdf-ready.mjs'), report],
    { cwd: WORKSPACE, encoding: 'utf8' });
  return r.status === 0;
}

const reports = reportFiles();
const targets = flags.all
  ? [...reports.keys()].sort()
  : [String(Number(positional[0])).padStart(3, '0')];

const rows = readIndex();
const results = [];
let registered = 0;

for (const report of targets) {
  const file = reports.get(report);
  if (!file) { results.push({ report, status: 'report-not-found' }); continue; }
  const resolvedPdf = resolvePdf(flags.pdf && !flags.all ? flags.pdf : pdfFromReport(file));
  if (resolvedPdf.error) { results.push({ report, status: 'no-pdf', detail: resolvedPdf.error }); continue; }

  const key = String(Number(report));
  const existing = rows.find((l) => String(Number(l.split('\t')[0])) === key);
  const alreadyIndexed = existing && existing.split('\t')[1] === resolvedPdf.rel;

  if (!alreadyIndexed) {
    const next = upsertLine(rows, report, resolvedPdf.rel);
    rows.length = 0;
    rows.push(...next);
    registered++;
  }
  const trackerOk = flags.dryRun || flags.noTracker ? null : markTracker(report);
  results.push({ report, status: alreadyIndexed ? 'already-indexed' : 'registered', pdf: resolvedPdf.rel, tracker: trackerOk });
}

if (!flags.dryRun && registered > 0) writeIndex(rows);

if (flags.json) {
  console.log(JSON.stringify({ index: INDEX, dryRun: flags.dryRun, registered, results }, null, 2));
} else {
  for (const r of results) {
    if (r.status === 'registered') console.log(`✅ ${r.report}: ${r.pdf}${r.tracker === false ? ' (tracker NOT updated)' : ''}`);
    else if (r.status === 'already-indexed') console.log(`↩️  ${r.report}: already indexed (${r.pdf})`);
    else if (r.status === 'no-pdf') console.log(`⏭️  ${r.report}: ${r.detail}`);
    else console.log(`⚠️  ${r.report}: ${r.status}`);
  }
  console.log(`\n📊 ${registered} registered, ${results.length - registered} unchanged/skipped${flags.dryRun ? ' (dry run)' : ''}`);
}

process.exit(results.some((r) => r.status === 'no-pdf' && !flags.all) ? 1 : 0);
