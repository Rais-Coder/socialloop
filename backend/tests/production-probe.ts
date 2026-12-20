import "dotenv/config";
import { performance } from "node:perf_hooks";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const frontend = "https://socialloop-demo.vercel.app";
const backend = "https://socialloop-api.onrender.com";
const uri = new URL(process.env.MONGODB_URI!);
const cloud = new URL(process.env.CLOUDINARY_URL!);
const sensitive = [
  process.env.MONGODB_URI,
  process.env.CLOUDINARY_URL,
  process.env.JWT_SECRET,
  uri.password,
  cloud.password,
  cloud.username,
].filter((value): value is string => Boolean(value) && value!.length >= 8);
const containsCredentials = (body: string) =>
  sensitive.some((value) => body.includes(value)) ||
  /mongodb\+srv:\/\/|cloudinary:\/\/|"passwordHash"\s*:/.test(body);
const results: Record<string, unknown>[] = [];
async function probe(label: string, url: string, options?: RequestInit) {
  const start = performance.now();
  try {
    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(120000),
    });
    const body = await response.text();
    const h = response.headers;
    const result = {
      label,
      status: response.status,
      ms: Math.round(performance.now() - start),
      https: response.url.startsWith("https://"),
      origin: h.get("access-control-allow-origin"),
      allowMethods: h.get("access-control-allow-methods"),
      allowHeaders: h.get("access-control-allow-headers"),
      security: {
        nosniff: h.get("x-content-type-options"),
        frame: h.get("x-frame-options"),
        hsts: !!h.get("strict-transport-security"),
        csp: !!h.get("content-security-policy"),
        referrer: h.get("referrer-policy"),
      },
      credentialMatch: containsCredentials(body),
    };
    results.push(result);
    console.log(JSON.stringify(result));
    return { response, body };
  } catch (error) {
    results.push({
      label,
      status: "FAIL",
      error: error instanceof Error ? error.name : "Error",
    });
    console.log(JSON.stringify(results.at(-1)));
    return undefined;
  }
}
await probe("initial observed health", backend + "/health");
await probe("warm health", backend + "/health");
const page = await probe("frontend", frontend);
await probe("anonymous feed", backend + "/api/v1/posts?limit=1", {
  headers: { Origin: frontend },
});
await probe("allowed preflight", backend + "/api/v1/posts", {
  method: "OPTIONS",
  headers: {
    Origin: frontend,
    "Access-Control-Request-Method": "POST",
    "Access-Control-Request-Headers": "authorization,content-type",
  },
});
await probe("unauthorized origin", backend + "/api/v1/posts?limit=1", {
  headers: { Origin: "https://untrusted.example" },
});
await probe("unauthorized preflight", backend + "/api/v1/posts", {
  method: "OPTIONS",
  headers: {
    Origin: "https://untrusted.example",
    "Access-Control-Request-Method": "POST",
    "Access-Control-Request-Headers": "authorization,content-type",
  },
});
await probe("anonymous GitHub", "https://github.com/Rais-Coder/socialloop");
const assets = new Set<string>();
for (const match of page?.body.matchAll(
  /(?:src|href)="([^"]+\.(?:js|css))"/g,
) ?? []) {
  const asset = new URL(match[1], frontend);
  if (asset.origin === frontend) assets.add(asset.href);
}
const downloaded = new Set<string>();
for (const asset of assets) {
  if (downloaded.has(asset) || downloaded.size >= 30) continue;
  downloaded.add(asset);
  const response = await fetch(asset, { signal: AbortSignal.timeout(20000) });
  const body = await response.text();
  const result = {
    label: "frontend asset",
    status: response.status,
    credentialMatch: containsCredentials(body),
  };
  results.push(result);
  // Vite chunks referenced through relative module imports are scanned too.
  for (const match of body.matchAll(/["'](\.\/[^"'\s]+\.js)["']/g)) {
    const child = new URL(match[1], asset);
    if (child.origin === frontend) assets.add(child.href);
  }
}
const summary = {
  assetsScanned: downloaded.size,
  credentialFindings: results.filter(
    (result) => result.credentialMatch === true,
  ).length,
};
console.log(JSON.stringify(summary));
await mkdir(path.resolve("../.dist"), { recursive: true });
await writeFile(
  path.resolve("../.dist/production-infrastructure.json"),
  JSON.stringify({ results, summary }, null, 2),
);
