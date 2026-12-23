// Runs text recognition off the main thread so the page stays responsive.
"use strict";
function simd() {
  // Smallest module using a v128 instruction; valid only where WebAssembly SIMD is supported.
  return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
}
// The reader never needs the network. Inside this worker, fetch only decodes the data: URL that
// holds the WebAssembly bytes (the CSP would refuse even that) and refuses everything else.
self.fetch = (url) => {
  const m = /^data:[^,]*;base64,(.*)$/.exec(String(url));
  if (!m) return Promise.reject(new TypeError("The photo reader has no network access."));
  return Promise.resolve(new Response(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))));
};
importScripts(simd() ? "tesseract-core-simd-lstm.wasm.js" : "tesseract-core-lstm.wasm.js", "eng-best-int.js", "engine.js");

let ready = null;
self.onmessage = async ({ data }) => {
  try {
    ready = ready || self.PlainlabOCR.start(self.TesseractCore, self.PLAINLAB_ENG_GZ, (p) => self.postMessage({ progress: p }));
    const engine = await ready;
    self.postMessage({ result: engine.recognize(new Uint8Array(data.image)) });
  } catch (e) {
    self.postMessage({ error: String((e && e.message) || e) });
  }
};
