// Read a photo of a printed lab report on this device. The image is cleaned up on a canvas,
// then Tesseract's LSTM model reads it in a Web Worker. No byte of the photo leaves the page.

let worker = null;

/**
 * Grey, enlarge (small photos) or shrink (big phone photos) to about 2,000-2,400 px wide,
 * and stretch the contrast. Returns PNG bytes for the reader.
 *
 * :param source: An ImageBitmap or loaded <img>.
 * :return: Promise of an ArrayBuffer with PNG bytes.
 */
export async function prepare(source) {
  const w = source.width, h = source.height;
  const scale = Math.min(2, 2400 / w);
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, c.width, c.height);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const y = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0;
    d[i] = y;
    hist[y]++;
  }
  // Ignore the darkest and lightest 2% of pixels, then stretch the rest to full range.
  const cut = (d.length / 4) * 0.02;
  let lo = 0, hi = 255;
  for (let n = 0; lo < 255 && (n += hist[lo]) <= cut; lo++);
  for (let n = 0; hi > 0 && (n += hist[hi]) <= cut; hi--);
  const k = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.max(0, Math.min(255, (d[i] - lo) * k));
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  g.putImageData(img, 0, 0);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
  return blob.arrayBuffer();
}

/**
 * Read the text in an image on this device.
 *
 * :param source: An ImageBitmap or loaded <img>.
 * :param onProgress: Called with 0-100 while the model reads.
 * :return: Promise of {lines: [{text, numberConfidence}], confidence, ms}.
 */
export async function readPhoto(source, onProgress) {
  const t0 = performance.now();
  const png = await prepare(source);
  worker = worker || new Worker("ocr/worker.js");
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.progress != null) onProgress && onProgress(data.progress);
      else if (data.error) reject(new Error(data.error));
      else resolve({ ...data.result, ms: Math.round(performance.now() - t0) });
    };
    worker.onerror = (e) => reject(new Error(e.message || "The reader could not start."));
    worker.postMessage({ image: png }, [png]);
  });
}
