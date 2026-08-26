"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = __dirname;
const PUZZLES_DIR = path.join(ROOT, "puzzles");
const PORT = Number(process.env.PORT) || 3000;
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]);
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml"
};

function listPuzzles() {
  fs.mkdirSync(PUZZLES_DIR, { recursive: true });
  return fs.readdirSync(PUZZLES_DIR, { withFileTypes: true })
    .filter(entry => entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map(filename => ({
      filename,
      url: `/puzzles/${encodeURIComponent(filename)}`
    }));
}

function send(response, status, body, contentType) {
  response.writeHead(status, {
    "Content-Type": contentType,
    "Cache-Control": contentType.startsWith("image/") ? "public, max-age=60" : "no-cache"
  });
  response.end(body);
}

const server = http.createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    send(response, 405, "Method not allowed", "text/plain; charset=utf-8");
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, `http://${request.headers.host || "localhost"}`).pathname);
  } catch {
    send(response, 400, "Bad request", "text/plain; charset=utf-8");
    return;
  }

  if (pathname === "/api/puzzles") {
    send(response, 200, JSON.stringify(listPuzzles()), MIME_TYPES[".json"]);
    return;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT, relativePath);
  const rootPrefix = `${path.resolve(ROOT)}${path.sep}`;
  if (filePath !== path.join(ROOT, "index.html") && !filePath.startsWith(rootPrefix)) {
    send(response, 403, "Forbidden", "text/plain; charset=utf-8");
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      send(response, 404, "Not found", "text/plain; charset=utf-8");
      return;
    }
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    if (request.method === "HEAD") response.end();
    else fs.createReadStream(filePath).pipe(response);
  });
});

server.listen(PORT, () => {
  console.log(`Hidden in Plain Sight is running at http://localhost:${PORT}`);
  console.log(`Puzzles are loaded from ${PUZZLES_DIR}`);
});
