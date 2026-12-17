import test from "node:test";
import assert from "node:assert/strict";
import { Desk } from "../site/lib/desk.js";
import { labCards, statusOf, handout, readingGrade } from "../site/lab.js";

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
  assert.equal(r.cards.length, 3);
  assert.equal(r.cards[1].name, "Potassium");
  assert.equal(r.cards[1].status, "high");
  assert.ok(r.cards.every((c) => c.known));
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
