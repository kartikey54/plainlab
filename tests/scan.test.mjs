import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { reviewScan, tidyScanLine, labCards, handout } from "../site/lab.js";

const site = new URL("../site/ocr/", import.meta.url);
const L = (text, numberConfidence = 95) => ({ text, numberConfidence });

test("OCR misreads of a flag and a flag after the value are tidied", () => {
  assert.equal(tidyScanLine("Potassium   5.8  H  mmol/L 3.5–5.1"), "Potassium 5.8 mmol/L 3.5-5.1 H");
  assert.equal(tidyScanLine("Hemoglobin 11.2 g/dL 12.0-15.5 IL"), "Hemoglobin 11.2 g/dL 12.0-15.5 L");
  assert.equal(tidyScanLine("Sodium 139 mmol/L 136-145"), "Sodium 139 mmol/L 136-145");
});

test("doubtful numbers from a photo are marked on the right card", () => {
  const r = reviewScan([
    L("Patient: Avery Samplepatient DOB: 1986-04-12"),
    L("Glucose 126 mg/dL 70-99 H"),
    L("HbA1c 6.9 % 4.0-56 H"), // decimal point lost in the range
    L("HbA1c 6.9 % 40-56 H"), // lost in both ends: value is far below the range
    L("Potassium 5.8 mmol/L 3.5-5.1 H", 44), // the model was unsure
    L("Sodium l39 mmol/L 136-145"), // a known test that cannot be read
    L("Creatinine 0.9 mg/dL 0.6-1.2"),
  ]);
  assert.equal(r.rows, 5);
  assert.deepEqual(r.checks.map((c) => c.row), [1, 2, 3, null]);
  assert.match(r.checks[0].why, /different decimals/);
  assert.match(r.checks[1].why, /far outside/);
  assert.match(r.checks[2].why, /unsure/);
  assert.match(r.checks[3].why, /could not be read/);
  const cards = labCards(r.text).cards;
  assert.equal(cards.length, 5);
  assert.ok(!handout(cards).includes("Samplepatient"));
});

test("the on-device model reads the made-up printout photo", async () => {
  // Load the same WebAssembly build and model the browser worker loads.
  const dir = mkdtempSync(join(tmpdir(), "plainlab-"));
  writeFileSync(join(dir, "core.cjs"), readFileSync(new URL("tesseract-core-simd-lstm.wasm.js", site)));
  const Core = createRequire(import.meta.url)(join(dir, "core.cjs"));
  const ctx = { Buffer, Blob, Response, DecompressionStream };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL("eng-best-int.js", site), "utf8"), ctx);
  vm.runInContext(readFileSync(new URL("engine.js", site), "utf8"), ctx);
  const engine = await ctx.PlainlabOCR.start(Core, ctx.PLAINLAB_ENG_GZ);
  // The fixture is the sample photo after the page's own clean-up: 2x and contrast stretched.
  const res = engine.recognize(readFileSync(new URL("./fixtures/printout-prepared.png", import.meta.url)));
  const r = reviewScan(res.lines);
  const cards = labCards(r.text).cards;
  assert.deepEqual(cards.map((c) => [c.name.split(" (")[0], c.value, c.status]), [
    ["Glucose", "126", "high"], ["Potassium", "5.8", "high"], ["Sodium", "139", "normal"], ["Creatinine", "0.9", "normal"],
    ["Hemoglobin", "11.2", "low"], ["Hemoglobin A1c", "6.9", "high"], ["HDL cholesterol", "52", "normal"],
  ]);
  assert.ok(!handout(cards).includes("Samplepatient"));
});

test("the hosting CSP and the page's meta CSP both keep connect-src 'none'", () => {
  const hosted = /Content-Security-Policy'\s+value: "([^"]+)"/.exec(readFileSync(new URL("../customHttp.yml", import.meta.url), "utf8"))[1];
  const meta = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(readFileSync(new URL("../site/index.html", import.meta.url), "utf8"))[1];
  for (const csp of [hosted, meta]) {
    assert.match(csp, /connect-src 'none'/);
    assert.match(csp, /script-src 'self' 'wasm-unsafe-eval';/);
    assert.doesNotMatch(csp, /unsafe-inline|'unsafe-eval'|https?:/);
  }
});
