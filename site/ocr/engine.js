// On-device text recognition for printout photos. A classic script shared by the browser
// worker (ocr/worker.js) and the Node tests. Tesseract's LSTM neural network runs as
// WebAssembly; the model ships with the page, so nothing is fetched and nothing leaves.
(function (root) {
  "use strict";

  function base64ToBytes(b64) {
    if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(b64, "base64"));
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function gunzip(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  // Tesseract's TSV: level page block par line word left top width height conf text.
  function parseTsv(tsv) {
    const words = [];
    for (const row of String(tsv).split("\n")) {
      const f = row.split("\t");
      if (f[0] !== "5" || !f[11] || !f[11].trim()) continue;
      words.push({ line: `${f[2]}.${f[3]}.${f[4]}`, text: f[11].trim(), conf: Number(f[10]) });
    }
    return words;
  }

  /**
   * Group recognised words into lines. Each line keeps the lowest confidence among its
   * words that contain a digit, so a doubtful number can be shown to the person to check.
   */
  function toLines(words) {
    const lines = [];
    let cur = null;
    for (const w of words) {
      if (!cur || cur.key !== w.line) lines.push((cur = { key: w.line, words: [] }));
      cur.words.push(w);
    }
    return lines.map((l) => {
      const nums = l.words.filter((w) => /\d/.test(w.text)).map((w) => w.conf);
      return { text: l.words.map((w) => w.text).join(" "), numberConfidence: nums.length ? Math.round(Math.min(...nums)) : null };
    });
  }

  /**
   * Start Tesseract with the English model.
   *
   * :param Core: The TesseractCore factory from tesseract-core-*.wasm.js.
   * :param engGzB64: The gzip'd English traineddata, base64.
   * :param onProgress: Called with recognition progress 0-100.
   * :return: An engine with recognize(imageBytes) -> {text, confidence}.
   */
  async function start(Core, engGzB64, onProgress) {
    const mod = await Core({ TesseractProgress: (p) => onProgress && onProgress(p) });
    mod.FS.writeFile("eng.traineddata", await gunzip(base64ToBytes(engGzB64)));
    const api = new mod.TessBaseAPI();
    if (api.Init(null, "eng", 1) !== 0) throw new Error("Could not start text recognition.");
    api.SetVariable("tessedit_pageseg_mode", "6"); // one uniform block: rows of a table
    api.SetVariable("preserve_interword_spaces", "1");
    api.SetVariable("user_defined_dpi", "300");
    return {
      recognize(imageBytes) {
        mod.FS.writeFile("/input", imageBytes);
        if (api.SetImageFile(1, 0) === 1) throw new Error("Could not read that image.");
        api.Recognize(null);
        const words = parseTsv(api.GetTSVText(0));
        const confidence = api.MeanTextConf();
        api.Clear();
        return { lines: toLines(words), confidence };
      },
    };
  }

  root.PlainlabOCR = { start, toLines, parseTsv };
})(typeof self !== "undefined" ? self : globalThis);
