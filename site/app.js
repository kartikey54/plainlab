import { Desk } from "./lib/desk.js";
import { labCards, handout, readingGrade, reviewScan } from "./lab.js";
import { readPhoto } from "./scan.js";

const $ = (id) => document.getElementById(id);
const desk = new Desk();
const LABELS = { high: "Above range", low: "Below range", normal: "In range", unknown: "No range" };
let lastHandout = "";
let scanChecks = new Map(); // card index -> why, for the text last read from a photo
let scanText = null;

function render() {
  const text = $("msg").value;
  const r = labCards(text);
  $("status").textContent = r.ok ? "" : r.reason;
  $("results").hidden = !r.ok;
  if (!r.ok) return;
  const typed = r.source === "printout";
  const checks = text === scanText ? scanChecks : new Map();
  if (!typed) desk.setMessage(text);
  const a = typed ? null : desk.analysis();
  $("phi").textContent = typed
    ? `Only lines with a known test name were used. ${r.skipped} other line${r.skipped === 1 ? " was" : "s were"} left out.`
    : `Found ${a.shielded.spans.length} identifying detail${a.shielded.spans.length === 1 ? "" : "s"} (names, dates, numbers) and left them out of the handout and the copy below.`;
  const box = $("cards");
  box.replaceChildren();
  for (const [i, c] of r.cards.entries()) {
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
    if (checks.has(i)) {
      const chk = document.createElement("p");
      chk.className = "check";
      chk.textContent = `Check this number on the paper: ${checks.get(i)}.`;
      el.append(chk);
    }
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
$("clear").onclick = () => { $("msg").value = ""; $("results").hidden = true; $("status").textContent = ""; $("phi").textContent = ""; $("scan").hidden = true; scanText = null; };
$("sample").onclick = () => { $("scan").hidden = true; scanText = null; desk.loadSample("bw-oru-faulty"); $("msg").value = desk.text.replace(/\r/g, "\n"); render(); };
$("copy").onclick = async () => { await navigator.clipboard.writeText(lastHandout); $("status").textContent = "Handout copied."; };
$("print").onclick = () => window.print();

async function scan(source) {
  $("scan").hidden = false;
  const t = $("thumb");
  t.width = 280;
  t.height = Math.round((280 * source.height) / source.width);
  t.getContext("2d").drawImage(source, 0, 0, t.width, t.height);
  $("checks").replaceChildren();
  $("checkhead").textContent = "";
  $("scanstatus").textContent = "Reading the photo on this device. The first time takes a few seconds while the model starts.";
  try {
    const res = await readPhoto(source, (p) => { $("scanstatus").textContent = `Reading the photo on this device: ${Math.round(p)}%`; });
    const rev = reviewScan(res.lines);
    $("msg").value = scanText = rev.text;
    scanChecks = new Map(rev.checks.filter((c) => c.row != null).map((c) => [c.row, c.why]));
    $("scanstatus").textContent = `Read on this device in ${(res.ms / 1000).toFixed(1)} s. Nothing was sent anywhere. Found ${rev.rows} result line${rev.rows === 1 ? "" : "s"}. The text is in the box above: compare it with the paper and fix any mistake, then press "Read it in plain words" again.`;
    for (const c of rev.checks) {
      const li = document.createElement("li");
      li.innerHTML = "<code></code><span></span>";
      li.firstChild.textContent = c.line;
      li.lastChild.textContent = ` ${c.why}.`;
      $("checks").append(li);
    }
    $("checkhead").textContent = rev.checks.length ? `Please check ${rev.checks.length} line${rev.checks.length === 1 ? "" : "s"} on the paper:` : "";
    render();
  } catch (e) {
    $("scanstatus").textContent = `Could not read the photo: ${e.message} You can still type the lines.`;
  }
}

$("photo").onclick = () => $("photofile").click();
$("photofile").onchange = async () => {
  const f = $("photofile").files[0];
  $("photofile").value = "";
  if (f) scan(await createImageBitmap(f, { imageOrientation: "from-image" }));
};
$("samplephoto").onclick = async () => {
  const img = new Image();
  img.src = "ocr/sample-printout.jpg";
  await img.decode();
  scan(img);
};
