import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

const root = path.resolve("out");
const port = Number(process.env.PORT ?? 4173);
const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const trimmedBasePath = rawBasePath.trim();
const basePath =
  trimmedBasePath === "" || trimmedBasePath === "/"
    ? ""
    : `/${trimmedBasePath.replace(/^\/+|\/+$/g, "")}`;

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webmanifest", "application/manifest+json"],
  [".woff2", "font/woff2"],
]);

async function resolveFile(requestPath) {
  let relativePath = requestPath;

  if (basePath !== "") {
    if (relativePath !== basePath && !relativePath.startsWith(`${basePath}/`)) {
      return null;
    }
    relativePath = relativePath.slice(basePath.length);
  }

  const decodedPath = decodeURIComponent(relativePath.split("?")[0] ?? "");
  const candidate = path.resolve(root, `.${decodedPath}`);

  if (candidate !== root && !candidate.startsWith(`${root}${path.sep}`)) {
    return null;
  }

  const attempts = decodedPath.endsWith("/")
    ? [path.join(candidate, "index.html")]
    : [candidate, path.join(candidate, "index.html")];

  for (const attempt of attempts) {
    try {
      const fileStats = await stat(attempt);
      if (fileStats.isFile()) {
        return attempt;
      }
    } catch {
      // Try the next static-export path form.
    }
  }

  return null;
}

const server = createServer(async (request, response) => {
  const file = await resolveFile(request.url ?? "/");

  if (!file) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  const extension = path.extname(file);
  response.writeHead(200, {
    "Content-Type": contentTypes.get(extension) ?? "application/octet-stream",
    "Cache-Control":
      extension === ".html" ? "no-cache" : "public, max-age=31536000, immutable",
  });
  createReadStream(file).pipe(response);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Serving out at http://127.0.0.1:${port}${basePath || "/"}`);
});
