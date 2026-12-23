// Local static server for ./site that sends the same headers as Amplify Hosting (customHttp.yml),
// so the Content-Security-Policy is tested locally exactly as it runs live.
import { createServer } from "node:http";
import { readFile, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const root = new URL("../site/", import.meta.url).pathname;
const headers = {};
for (const m of readFileSync(new URL("../customHttp.yml", import.meta.url), "utf8").matchAll(/key: '([^']+)'\s+value: (['"])(.*)\2/g)) headers[m[1]] = m[3];
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".txt": "text/plain" };
const port = Number(process.env.PORT || 8090);

createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  const file = join(root, path.endsWith("/") ? path + "index.html" : path);
  readFile(file, (err, body) => {
    if (err || !file.startsWith(root)) { res.writeHead(404, headers); return res.end("not found"); }
    res.writeHead(200, { ...headers, "Content-Type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  });
}).listen(port, () => console.log(`http://localhost:${port}`));
