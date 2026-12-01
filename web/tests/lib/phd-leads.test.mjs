import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parsePhdLeads, daysUntil, sortPhdLeads, readPhdLeads, guideFileFor, readPhdGuide } from "../../src/lib/phd-leads.mjs";

test("guideFileFor matches the zero-padded prefix only", () => {
  const files = ["01-epfl.md", "10-toronto.md", "11-waterloo.md"];
  assert.equal(guideFileFor("1", files), "01-epfl.md");
  assert.equal(guideFileFor("10", files), "10-toronto.md");
  assert.equal(guideFileFor("2", files), null);
  assert.equal(guideFileFor("../x", files), null);
});

test("readPhdGuide reads the guide or reports missing", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "phd-guide-"));
  assert.deepEqual(await readPhdGuide(root, "1"), { status: "missing" });
  await mkdir(path.join(root, "data/phd-apply"), { recursive: true });
  await writeFile(path.join(root, "data/phd-apply/01-epfl.md"), "# EPFL");
  const res = await readPhdGuide(root, "1");
  assert.equal(res.status, "ok");
  assert.equal(res.content, "# EPFL");
});

const TODAY = new Date(2026, 10, 26); // 2026-11-26 local

test("parses by header name, so column order does not matter", () => {
  const rows = parsePhdLeads("institution\tn\tdeadline\nEPFL\t1\t2026-12-01\n");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].institution, "EPFL");
  assert.equal(rows[0].n, "1");
  assert.equal(rows[0].deadline, "2026-12-01");
  assert.equal(rows[0].programme, ""); // missing column → empty
});

test("daysUntil handles dates and non-dates", () => {
  assert.equal(daysUntil("2026-12-01", TODAY), 5);
  assert.equal(daysUntil("2026-11-20", TODAY), -6);
  assert.equal(daysUntil("", TODAY), null);
  assert.equal(daysUntil("Jan 2027", TODAY), null);
});

test("sorts open deadlines first, then undated, then passed, then skipped", () => {
  const leads = [
    { n: "1", deadline: "", status: "Verify", eligibility: "Direct" },
    { n: "2", deadline: "2027-01-06", status: "To apply", eligibility: "Direct" },
    { n: "3", deadline: "2026-12-01", status: "To apply", eligibility: "Direct" },
    { n: "4", deadline: "2026-11-01", status: "To apply", eligibility: "Direct" },
    { n: "5", deadline: "2026-12-02", status: "Skip", eligibility: "Direct" },
    { n: "6", deadline: "", status: "Skip", eligibility: "Not eligible" },
  ];
  assert.deepEqual(sortPhdLeads(leads, TODAY).map((l) => l.n), ["3", "2", "1", "4", "5", "6"]);
});

test("readPhdLeads reports a missing file as missing", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "phd-leads-"));
  assert.deepEqual(await readPhdLeads(root), { status: "missing" });
  await mkdir(path.join(root, "data"));
  await writeFile(path.join(root, "data/phd-leads.tsv"), "n\tinstitution\n1\tEPFL\n");
  const res = await readPhdLeads(root);
  assert.equal(res.status, "ok");
  assert.equal(res.leads[0].institution, "EPFL");
});
