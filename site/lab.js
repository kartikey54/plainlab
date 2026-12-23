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

const RESULT = /^(?:[<>]=?\s*)?-?\d+(?:\.\d+)?$|^(?:positive|negative|detected|not detected|reactive|non-reactive|normal|abnormal)$/i;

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
    const skipped = String(text).split(/\r?\n|\r/).filter((l) => l.trim()).length - rows.length;
    return { ok: true, source: "printout", skipped, cards: rows.map((r) => card(r.code, r.name, r.value, r.unit, r.range, r.flag)) };
  }
  // A result is a number or a short standard word. Free text (comments, notes) can hold names
  // and phone numbers, so those lines never become cards.
  const cards = obx.filter((s) => RESULT.test(H.val(msg, s, 5).trim())).map((s) => {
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

// Printout mode accepts only these exact test names and units, so no other typed text (a name,
// an age, a record number) can reach a card or the handout.
const NAMES = {
  "2345-7": ["glucose", "blood glucose", "fasting glucose", "glu", "bg"],
  "2823-3": ["potassium", "k"],
  "2951-2": ["sodium", "na"],
  "38483-4": ["creatinine", "creat", "cr"],
  "3094-0": ["urea nitrogen", "bun"],
  "17856-6": ["hemoglobin a1c", "hba1c", "a1c"],
  "718-7": ["hemoglobin", "haemoglobin", "hgb", "hb"],
  "6690-2": ["white blood cell count", "white blood cells", "leukocytes", "wbc"],
  "777-3": ["platelet count", "platelets", "plt"],
  "2093-3": ["total cholesterol", "cholesterol total", "cholesterol"],
  "2085-9": ["hdl cholesterol", "hdl"],
  "13457-7": ["ldl cholesterol", "ldl"],
  "2571-8": ["triglycerides", "trig", "tg"],
  "3016-3": ["tsh", "thyrotropin"],
};
const CODES = new Map(Object.entries(NAMES).flatMap(([code, names]) => names.map((n) => [n, code])));

const NUM = String.raw`-?\d+(?:\.\d+)?`;
const UNIT = String.raw`(?:mmol\/mol|mmol\/L|[uµ]mol\/L|mg\/dL|g\/dL|g\/L|mEq\/L|mIU\/L|[uµ]IU\/mL|ng\/mL|(?:x\s?)?10\^[39]\/[uµ]?L|K\/[uµ]L|\/[uµ]L|%)`;
const ROW = new RegExp(String.raw`^\s*([A-Za-z][A-Za-z0-9 ]*?)\s*[:=]?\s+(${NUM})\s*(${UNIT})?\s*(?:[(\[]?\s*(${NUM}\s*[-–]\s*${NUM}|[<>]=?\s*${NUM})\s*[)\]]?)?\s*(\*|[(\[]?\s*(?:HH|LL|H|L|N|High|Low|Normal)\s*[)\]]?)?\s*$`, "i");
const FLAGS = { HIGH: "H", LOW: "L", NORMAL: "N" };

/**
 * Read result lines typed or copied from a printed lab report, such as "K 5.8 H",
 * "Potassium 5.8 mmol/L 3.5-5.1" or "HbA1c: 6.9 % (4.0-5.6) High". A line is used only when
 * its test name and unit are on the known lists; every other line is skipped.
 *
 * :param text: Lines of text.
 * :return: [{code, name, value, unit, range, flag}].
 */
export function printoutRows(text) {
  const out = [];
  for (const line of String(text || "").split(/\r?\n|\r/)) {
    const m = ROW.exec(line);
    const code = m && CODES.get(m[1].trim().toLowerCase().replace(/\s+/g, " "));
    if (!code) continue;
    const flag = (m[5] || "").replace(/[^A-Za-z]/g, "").toUpperCase(); // a bare "*" falls back to the range
    out.push({ code, name: m[1].trim(), value: m[2], unit: m[3] || "", range: (m[4] || "").replace(/\s+/g, "").replace("–", "-"), flag: FLAGS[flag] || flag });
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

const FLAG_WORD = String.raw`(?:HH|LL|H|L|High|Low)`;

/**
 * Tidy one line of text read from a printout photo so the printout reader can use it:
 * table gaps become single spaces, dashes become "-", common misreads of a flag
 * ("IL", "|H", "L.") become the flag, and a flag printed right after the value moves to the end.
 *
 * :param line: One line of recognised text.
 * :return: The tidied line.
 */
export function tidyScanLine(line) {
  let s = String(line || "").replace(/[–—−]/g, "-").replace(/\s+/g, " ").trim();
  s = s.replace(/\s[|I1l!]?(H|L)[.,]?$/, " $1");
  const m = new RegExp(String.raw`^(.+?\s${NUM})\s(${FLAG_WORD})\s(.+)$`, "i").exec(s);
  if (m && !new RegExp(String.raw`\s${FLAG_WORD}$`, "i").test(s)) s = `${m[1]} ${m[3]} ${m[2]}`;
  return s;
}

const decimals = (n) => (String(n).split(".")[1] || "").length;

/**
 * Review the lines read from a printout photo. Text recognition can drop a decimal point
 * ("5.6" read as "56"), so every number is checked before anyone relies on it: lines the
 * model was unsure about, ranges whose two ends disagree, values far outside their range,
 * and lines that start with a known test name but could not be read are all marked.
 *
 * :param lines: [{text, numberConfidence}] from the on-device reader.
 * :return: {text, rows, checks: [{line, row, why}]}; row is the card's index, null if no card.
 */
export function reviewScan(lines) {
  const kept = [];
  const checks = [];
  let rows = 0;
  for (const l of lines || []) {
    const text = tidyScanLine(l.text);
    if (!text) continue;
    kept.push(text);
    const [row] = printoutRows(text);
    if (!row) {
      const first = text.toLowerCase().split(/\s+/).slice(0, 3);
      const named = [3, 2, 1].some((k) => CODES.has(first.slice(0, k).join(" ")));
      if (named && /\d/.test(text)) checks.push({ line: text, row: null, why: "could not be read as a result; fix it in the box" });
      continue;
    }
    const why = [];
    if (l.numberConfidence != null && l.numberConfidence < 80) why.push("the reader was unsure of a number");
    const r = /^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/.exec(row.range);
    if (r) {
      const [lo, hi] = [Number(r[1]), Number(r[2])];
      if (lo >= hi) why.push("the range runs the wrong way");
      else if (decimals(r[1]) !== decimals(r[2])) why.push("the two ends of the range have different decimals, a point may be missing");
      else if (Number(row.value) > hi * 5 || Number(row.value) < lo / 5) why.push("the value is far outside its range, a point may be missing");
    }
    if (why.length) checks.push({ line: text, row: rows, why: why.join("; ") });
    rows++;
  }
  return { text: kept.join("\n"), rows, checks };
}
