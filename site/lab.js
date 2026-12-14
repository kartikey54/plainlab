// Turn an HL7 v2 lab result (ORU) into plain-language result cards. Runs in the page or in
// Node; nothing leaves the device.

import H from "./lib/vendor/hl7.js";
import { explain } from "./glossary.js";

/**
 * Work out whether a value sits inside its range.
 *
 * :param value: The result text.
 * :param range: The reference range text, such as "3.5-5.1", "<5.7" or ">40".
 * :param flag: The lab's own abnormal flag (OBX-8), if any.
 * :return: "high", "low", "normal" or "unknown".
 */
export function statusOf(value, range, flag) {
  const f = String(flag || "").toUpperCase();
  if (f === "H" || f === "HH" || f === ">") return "high";
  if (f === "L" || f === "LL" || f === "<") return "low";
  if (f === "N") return "normal";
  const v = Number.parseFloat(value);
  if (Number.isNaN(v)) return "unknown";
  const r = String(range || "").trim();
  let m = /^(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$/.exec(r);
  if (m) return v < +m[1] ? "low" : v > +m[2] ? "high" : "normal";
  m = /^<\s*=?\s*(-?\d+(?:\.\d+)?)$/.exec(r);
  if (m) return v > +m[1] ? "high" : "normal";
  m = /^>\s*=?\s*(-?\d+(?:\.\d+)?)$/.exec(r);
  if (m) return v < +m[1] ? "low" : "normal";
  return "unknown";
}

/**
 * Build result cards from a lab message.
 *
 * :param text: The raw HL7 v2 message.
 * :return: {ok, reason?, cards: [{name, value, unit, range, status, about, note, known}]}.
 */
export function labCards(text) {
  const msg = H.parse(String(text || ""));
  const obx = msg.segments.filter((s) => s.id === "OBX");
  if (!obx.length) {
    return { ok: false, reason: "No lab results (OBX lines) found. Paste an HL7 v2 lab result message.", cards: [] };
  }
  const cards = obx.map((s) => {
    const code = H.val(msg, s, 3, 1);
    const label = H.val(msg, s, 3, 2) || code || "Test";
    const value = H.val(msg, s, 5);
    const unit = H.val(msg, s, 6, 1);
    const range = H.val(msg, s, 7);
    const status = statusOf(value, range, H.val(msg, s, 8));
    const g = explain(code, label);
    const note = !g ? "No plain-language note for this test yet. Ask your clinician what it means."
      : status === "high" ? g.high : status === "low" ? g.low
        : status === "normal" ? "Inside the lab's usual range." : "The lab did not give a range to compare with.";
    return { name: g ? g.name : label, value, unit, range, status, about: g ? g.about : "", note, known: !!g };
  });
  return { ok: true, cards };
}

/**
 * Plain-text handout for printing or sharing, without any identifier.
 *
 * :param cards: The cards from labCards.
 * :return: Text.
 */
export function handout(cards) {
  const lines = ["Your lab results, in plain words", ""];
  for (const c of cards) {
    lines.push(`${c.name}: ${c.value} ${c.unit}`.trim() + (c.range ? ` (usual range ${c.range})` : ""));
    lines.push(`  ${c.status === "normal" ? "In range." : c.status === "unknown" ? "" : c.status === "high" ? "Above range." : "Below range."} ${c.note}`.trim());
  }
  lines.push("", "This is general information, not medical advice. Please talk to your clinician about your results.");
  return lines.join("\n");
}
