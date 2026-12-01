// PhD reference documents shown on /phd. Plain .mjs so node --test can import it.
//
// These are user-layer markdown files under {DATA_ROOT}/data/. The page only
// reads them; it never writes. A missing file (ENOENT) is reported as "missing",
// any other read failure as "error", so a broken file is never shown as empty.

import { readFile } from "node:fs/promises";
import path from "node:path";

export const PHD_DOCS = [
  {
    slug: "all-fields",
    title: "All fields & eligibility",
    description: "PhDs across every field your record supports, sorted by whether the diplôme d'ingénieur is enough, with live deadlines.",
    file: "data/phd-all-fields.md",
  },
  {
    slug: "no-test",
    title: "No-test routes",
    description: "Funded PhD and master's routes without an English or French test (Russia, Türkiye, Korea, China, Hungary, Italy, Switzerland).",
    file: "data/no-test-routes.md",
  },
  {
    slug: "industry",
    title: "Industry PhD",
    description: "Salaried PhDs inside a company (CIFRE, MSCA, Nordic schemes), strategy, timeline and live offers.",
    file: "data/industry-phd.md",
  },
  {
    slug: "research",
    title: "Research PFE & PhD eligibility",
    description: "Research-lab PFE options and whether the engineering degree alone opens a PhD, by country.",
    file: "data/research-pfe-and-phd.md",
  },
];

/** The doc matching `slug`, or the first doc when slug is absent/unknown. */
export function pickPhdDoc(slug) {
  return PHD_DOCS.find((d) => d.slug === slug) ?? PHD_DOCS[0];
}

/**
 * Read one PhD doc from the data root.
 * @returns {Promise<{status: "ok", content: string} | {status: "missing"} | {status: "error", message: string}>}
 */
export async function readPhdDoc(root, doc) {
  try {
    const content = await readFile(path.join(root, doc.file), "utf8");
    return { status: "ok", content };
  } catch (err) {
    if (err && err.code === "ENOENT") return { status: "missing" };
    return { status: "error", message: err instanceof Error ? err.message : String(err) };
  }
}
