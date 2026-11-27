// Simple Student Portal - local web server
// Uses only Node.js built-in modules (no npm install needed).
// Run:  node server.js   then open http://localhost:3000

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const HOST = "127.0.0.1"; // only reachable from this computer
const PUBLIC_DIR = path.join(__dirname, "public");

// Only these file types are served
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

// Security headers sent with every response
const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; " +
    "style-src 'self' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; " +
    "img-src 'self' data:; " +
    "object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store"
};

function send(res, status, body, type) {
  res.writeHead(status, Object.assign({ "Content-Type": type || "text/plain; charset=utf-8" }, SECURITY_HEADERS));
  res.end(body);
}

const server = http.createServer(function (req, res) {
  // Static site: only GET and HEAD are allowed
  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, "Method not allowed");
  }

  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch (err) {
    return send(res, 400, "Bad request");
  }
  if (urlPath === "/") urlPath = "/index.html";

  // Block path traversal (e.g. /../server.js): the file must stay inside /public
  const filePath = path.resolve(PUBLIC_DIR, "." + urlPath);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    return send(res, 403, "Forbidden");
  }

  const type = CONTENT_TYPES[path.extname(filePath).toLowerCase()];
  if (!type) {
    return send(res, 404, "Not found");
  }

  fs.readFile(filePath, function (err, data) {
    if (err) {
      return send(res, 404, "Not found"); // generic error, no internal details
    }
    send(res, 200, req.method === "HEAD" ? undefined : data, type);
  });
});

server.listen(PORT, HOST, function () {
  console.log("Student Portal running at http://localhost:" + PORT);
  console.log("Press Ctrl + C to stop.");
});
