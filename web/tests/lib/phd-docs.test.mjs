import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PHD_DOCS, pickPhdDoc, readPhdDoc } from "../../src/lib/phd-docs.mjs";

test("pickPhdDoc falls back to the first doc", () => {
  assert.equal(pickPhdDoc(undefined), PHD_DOCS[0]);
  assert.equal(pickPhdDoc("nope"), PHD_DOCS[0]);
  assert.equal(pickPhdDoc("research").slug, "research");
});

test("readPhdDoc distinguishes ok, missing and error", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "phd-"));
  const doc = PHD_DOCS[0];
  assert.deepEqual(await readPhdDoc(root, doc), { status: "missing" });
  await mkdir(path.join(root, "data"), { recursive: true });
  await writeFile(path.join(root, doc.file), "# hi\n");
  assert.deepEqual(await readPhdDoc(root, doc), { status: "ok", content: "# hi\n" });
  const dirDoc = { ...doc, file: "data" };
  assert.equal((await readPhdDoc(root, dirDoc)).status, "error");
});
