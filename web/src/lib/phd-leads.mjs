// Study leads (PhD on /phd, master's on /masters). Defaults point at the PhD files;
// pass another file/dir for a different section. Plain .mjs so node --test can import it.
//
// Source: {DATA_ROOT}/data/phd-leads.tsv, a user-layer file with a header row.
// Columns are resolved by name, so their order carries no meaning. The page only
// reads the file; a missing file is "missing", any other failure "error".

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export const PHD_LEADS_FILE = "data/phd-leads.tsv";

const FIELDS = [
  "n", "institution", "programme", "field", "type", "country",
  "eligibility", "deadline", "start", "fit", "status", "url", "notes",
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse the TSV text into lead objects (unknown columns ignored, missing ones ""). */
export function parsePhdLeads(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length === 0) return [];
  const header = lines[0].split("\t").map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const cells = line.split("\t");
    const row = {};
    for (const f of FIELDS) {
      const i = header.indexOf(f);
      row[f] = i >= 0 ? (cells[i] ?? "").trim() : "";
    }
    return row;
  });
}

/** Whole days from `today` to an ISO deadline, or null when the deadline is not a date. */
export function daysUntil(deadline, today = new Date()) {
  if (!ISO_DATE.test(deadline)) return null;
  const d = Date.UTC(+deadline.slice(0, 4), +deadline.slice(5, 7) - 1, +deadline.slice(8, 10));
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86_400_000);
}

/**
 * Sort: open dated deadlines first (soonest first), then undated, then passed
 * deadlines, then skipped/not-eligible rows. Stable within each group by `n`.
 */
export function sortPhdLeads(leads, today = new Date()) {
  const rank = (l) => {
    if (/^(skip)$/i.test(l.status) || /not eligible/i.test(l.eligibility)) return 3;
    const days = daysUntil(l.deadline, today);
    if (days === null) return 1;
    return days < 0 ? 2 : 0;
  };
  return [...leads].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra === 0) return daysUntil(a.deadline, today) - daysUntil(b.deadline, today);
    return (Number(a.n) || 0) - (Number(b.n) || 0);
  });
}

export const PHD_GUIDES_DIR = "data/phd-apply";

/** File name of lead `n`'s guide among `files` ("01-epfl.md" for n "1"), or null. */
export function guideFileFor(n, files) {
  const num = Number(n);
  if (!Number.isInteger(num) || num <= 0) return null;
  const prefix = `${String(num).padStart(2, "0")}-`;
  return files.find((f) => f.startsWith(prefix) && f.endsWith(".md")) ?? null;
}

/** List the guide files present (empty when the folder is missing). */
export async function listPhdGuides(root, dir = PHD_GUIDES_DIR) {
  try {
    return (await readdir(path.join(root, dir))).sort();
  } catch {
    return [];
  }
}

/**
 * Read lead `n`'s how-to-apply guide.
 * @returns {Promise<{status: "ok", file: string, content: string} | {status: "missing"} | {status: "error", message: string}>}
 */
export async function readPhdGuide(root, n, dir = PHD_GUIDES_DIR) {
  const file = guideFileFor(n, await listPhdGuides(root, dir));
  if (!file) return { status: "missing" };
  try {
    const content = await readFile(path.join(root, dir, file), "utf8");
    return { status: "ok", file: `${dir}/${file}`, content };
  } catch (err) {
    return { status: "error", message: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Read the leads file from the data root.
 * @returns {Promise<{status: "ok", leads: object[]} | {status: "missing"} | {status: "error", message: string}>}
 */
export async function readPhdLeads(root, file = PHD_LEADS_FILE) {
  try {
    const text = await readFile(path.join(root, file), "utf8");
    return { status: "ok", leads: parsePhdLeads(text) };
  } catch (err) {
    if (err && err.code === "ENOENT") return { status: "missing" };
    return { status: "error", message: err instanceof Error ? err.message : String(err) };
  }
}
