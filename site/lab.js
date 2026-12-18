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
    const rows = printoutRows(text);
    if (!rows.length) {
      return { ok: false, reason: "No lab results found. Paste an HL7 v2 lab result message, or lines from a printout such as \"K 5.8 H\" or \"Potassium 5.8 mmol/L 3.5-5.1\".", cards: [] };
    }
    return { ok: true, source: "printout", cards: rows.map((r) => card(r.name, r.name, r.value, r.unit, r.range, r.flag)) };
  }
  const cards = obx.map((s) => {
    const code = H.val(msg, s, 3, 1);
    const label = H.val(msg, s, 3, 2) || code || "Test";
    const value = H.val(msg, s, 5);
    const unit = H.val(msg, s, 6, 1);
    const range = H.val(msg, s, 7);
    return card(code, label, value, unit, range, H.val(msg, s, 8));
  });
  return { ok: true, source: "hl7", cards };
}

function card(code, label, value, unit, range, flag) {
  const status = statusOf(value, range, flag);
  const g = explain(code, label);
  const note = !g ? "No plain-language note for this test yet. Ask your clinician what it means."
    : status === "high" ? g.high : status === "low" ? g.low
      : status === "normal" ? "Inside the lab's usual range." : "The lab did not give a range to compare with.";
  return { name: g ? g.name : String(label).replace(/\s*\[.*?\].*$/, "").trim() || label, value, unit, range, status, about: g ? g.about : "", note, known: !!g };
}

const ROW = /^\s*([A-Za-z][A-Za-z0-9 ,()'\/-]*?)\s*[:=]?\s+(-?\d+(?:\.\d+)?)\s*([A-Za-z%µ/][A-Za-z0-9%µ/.^]*)?\s*(?:\(?\s*((?:-?\d+(?:\.\d+)?\s*-\s*-?\d+(?:\.\d+)?)|(?:[<>]=?\s*-?\d+(?:\.\d+)?))\s*\)?)?\s*\b(HH|LL|H|L|N|High|Low|Normal)?\s*$/i;

/**
 * Read result lines typed or copied from a printed lab report, such as "K 5.8 H",
 * "Potassium 5.8 mmol/L 3.5-5.1" or "HbA1c: 6.9 % (4.0-5.6) High".
 *
 * :param text: Lines of text.
 * :return: [{name, value, unit, range, flag}] for every line that looks like a result.
 */
export function printoutRows(text) {
  const out = [];
  for (const line of String(text || "").split(/\r?\n|\r/)) {
    const m = ROW.exec(line);
    if (!m) continue;
    let unit = m[3] || "";
    let flag = (m[5] || "").toUpperCase();
    if (!flag && /^(HH|LL|H|L|N|HIGH|LOW|NORMAL)$/i.test(unit)) { flag = unit.toUpperCase(); unit = ""; }
    // Keep only lines that are clearly a test: a known test name, or a value with a unit or range.
    // This keeps lines like "Avery Lee 1986" out of the cards and the handout.
    if (!explain("", m[1].trim()) && !unit && !m[4]) continue;
    out.push({ name: m[1].trim(), value: m[2], unit, range: (m[4] || "").replace(/\s+/g, ""), flag: flag === "HIGH" ? "H" : flag === "LOW" ? "L" : flag === "NORMAL" ? "N" : flag });
  }
  return out;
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

/**
 * Estimate the school grade needed to read a text (Flesch-Kincaid grade level).
 * Health literacy guidance asks for patient material at about grade 6 to 8.
 *
 * :param text: Plain text.
 * :return: Grade level rounded to one decimal, or 0 for empty text.
 */
export function readingGrade(text) {
  const words = String(text || "").match(/[A-Za-z]+(?:'[a-z]+)?/g) || [];
  if (!words.length) return 0;
  const sentences = Math.max(1, (String(text).match(/[.!?](\s|$)/g) || []).length);
  const syllables = words.reduce((n, w) => n + syllablesOf(w), 0);
  const g = 0.39 * (words.length / sentences) + 11.8 * (syllables / words.length) - 15.59;
  return Math.max(0, Math.round(g * 10) / 10);
}

function syllablesOf(word) {
  const w = word.toLowerCase().replace(/'[a-z]+$/, "");
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}
