import test from "node:test";
import assert from "node:assert/strict";
import { Desk } from "../site/lib/desk.js";
import { labCards, statusOf, handout, readingGrade, printoutRows } from "../site/lab.js";

test("statusOf uses flag, then range", () => {
  assert.equal(statusOf("10", "3.9-5.5", ""), "high");
  assert.equal(statusOf("3", "3.9-5.5", ""), "low");
  assert.equal(statusOf("4.5", "3.9-5.5", ""), "normal");
  assert.equal(statusOf("6", "<5.7", ""), "high");
  assert.equal(statusOf("30", ">40", ""), "low");
  assert.equal(statusOf("4.5", "3.9-5.5", "H"), "high");
  assert.equal(statusOf("x", "", ""), "unknown");
});

test("sample lab message becomes cards", () => {
  const d = new Desk();
  d.loadSample("bw-oru-faulty");
  const r = labCards(d.text);
  assert.ok(r.ok);
  assert.equal(r.cards.length, 7);
  assert.equal(r.cards[1].name, "Potassium");
  assert.equal(r.cards[1].status, "high");
  assert.deepEqual(r.cards.map((c) => c.status), ["high", "high", "high", "normal", "low", "normal", "low"]);
  assert.equal(r.cards.filter((c) => c.known).length, 6);
  assert.match(r.cards[6].note, /No plain-language note/);
});

test("lines from a printed report become cards too", () => {
  const r = labCards("Avery Samplepatient 1986\nK 5.8 H\nHbA1c: 6.9 % (4.0-5.6) High\nSodium 139 mmol/L 136-145\nHgb 11.2 g/dL 12.0-15.5");
  assert.ok(r.ok);
  assert.equal(r.source, "printout");
  assert.deepEqual(r.cards.map((c) => [c.name, c.status]), [
    ["Potassium", "high"], ["Hemoglobin A1c", "high"], ["Sodium", "normal"], ["Hemoglobin", "low"],
  ]);
  assert.ok(!handout(r.cards).includes("Samplepatient"));
  assert.equal(printoutRows("hello there").length, 0);
});

test("typed names, ages and look-alike tests never become cards", () => {
  const r = labCards("Avery Lee 45 M\nAvery Lee 45 years\nRoom 12 mg/dL\nNon-HDL Cholesterol 190 mg/dL <130 H\nVLDL 40 mg/dL\nK 5.8 H");
  assert.deepEqual(r.cards.map((c) => c.name), ["Potassium"]);
  assert.equal(r.skipped, 5);
  assert.ok(!handout(r.cards).includes("Avery"));
});

test("common printout flag, range and unit formats are read", () => {
  const rows = printoutRows("K 5.8 (H)\nK 5.8*\nSodium 139 mmol/L 136–145\nWBC 12.1 10^3/uL 4.0-11.0 H");
  assert.equal(rows.length, 4);
  assert.equal(rows[2].range, "136-145");
});

test("free-text results such as comments never reach the handout", () => {
  const r = labCards("MSH|^~\\&|A|B|C|D|20260101||ORU^R01|1|P|2.5.1\rOBX|1|TX|NOTE^Comment||Called Jane Doe at 555-555-0144||||||F\rOBX|2|NM|2823-3^Potassium^LN||5.8|mmol/L|3.5-5.1|H|||F");
  assert.deepEqual(r.cards.map((c) => c.name), ["Potassium"]);
  assert.ok(!handout(r.cards).includes("Jane"));
});

test("handout and redacted copy carry no identifiers", () => {
  const d = new Desk();
  d.loadSample("bw-oru-faulty");
  const h = handout(labCards(d.text).cards);
  const shielded = d.analysis().shielded.text;
  for (const bad of ["Samplepatient", "Avery", "800441", "Orchard", "555-0144"]) {
    assert.ok(!h.includes(bad), `handout leaks ${bad}`);
    assert.ok(!shielded.includes(bad), `redacted copy leaks ${bad}`);
  }
});

test("non-lab text is refused politely", () => {
  assert.equal(labCards("hello").ok, false);
});

test("handout reads at or below grade 8", () => {
  const d = new Desk();
  d.loadSample("bw-oru-faulty");
  const g = readingGrade(handout(labCards(d.text).cards));
  assert.ok(g > 0 && g <= 8, `handout grade ${g}`);
  assert.equal(readingGrade(""), 0);
});
