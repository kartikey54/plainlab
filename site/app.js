import { Desk } from "./lib/desk.js";
import { labCards, handout, readingGrade } from "./lab.js";

const $ = (id) => document.getElementById(id);
const desk = new Desk();
const LABELS = { high: "Above range", low: "Below range", normal: "In range", unknown: "No range" };
let lastHandout = "";

function render() {
  const text = $("msg").value;
  const r = labCards(text);
  $("status").textContent = r.ok ? "" : r.reason;
  $("results").hidden = !r.ok;
  if (!r.ok) return;
  const typed = r.source === "printout";
  if (!typed) desk.setMessage(text);
  const a = typed ? null : desk.analysis();
  $("phi").textContent = typed
    ? `Only lines with a known test name were used. ${r.skipped} other line${r.skipped === 1 ? " was" : "s were"} left out.`
    : `Found ${a.shielded.spans.length} identifying detail${a.shielded.spans.length === 1 ? "" : "s"} (names, dates, numbers) and left them out of the handout and the copy below.`;
  const box = $("cards");
  box.replaceChildren();
  for (const c of r.cards) {
    const el = document.createElement("article");
    el.className = `card ${c.status}`;
    const h = document.createElement("h3");
    h.textContent = c.name;
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.textContent = LABELS[c.status];
    h.append(pill);
    const v = document.createElement("p");
    v.innerHTML = '<span class="val"></span> <span class="fine"></span>';
    v.firstChild.textContent = `${c.value} ${c.unit}`.trim();
    v.lastChild.textContent = c.range ? `usual range ${c.range}` : "";
    const about = document.createElement("p");
    about.className = "about";
    about.textContent = c.about;
    const note = document.createElement("p");
    note.textContent = c.note;
    el.append(h, v, about, note);
    box.append(el);
  }
  lastHandout = handout(r.cards);
  $("handout").textContent = lastHandout;
  const known = r.cards.filter((c) => c.known).length;
  $("grade").textContent = `Plain-language notes for ${known} of ${r.cards.length} tests. Handout reading level: about grade ${Math.round(readingGrade(lastHandout))} (health literacy guides ask for grade 8 or lower).`;
  $("deid").textContent = typed
    ? r.cards.map((c) => `${c.name} ${c.value} ${c.unit} ${c.range}`.replace(/\s+/g, " ").trim()).join("\n")
    : a.shielded.text.replace(/\r/g, "\n");
}

$("go").onclick = render;
$("clear").onclick = () => { $("msg").value = ""; $("results").hidden = true; $("status").textContent = ""; $("phi").textContent = ""; };
$("sample").onclick = () => { desk.loadSample("bw-oru-faulty"); $("msg").value = desk.text.replace(/\r/g, "\n"); render(); };
$("copy").onclick = async () => { await navigator.clipboard.writeText(lastHandout); $("status").textContent = "Handout copied."; };
$("print").onclick = () => window.print();
