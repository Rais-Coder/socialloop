import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

const origin = "https://socialloop-demo.vercel.app";
const dist = path.resolve("../frontend/dist");
const document = await fetch(origin, { signal: AbortSignal.timeout(30000) });
const deployedHtml = await document.text();
const localHtml = await readFile(path.join(dist, "index.html"), "utf8");
const config = JSON.parse(
  await readFile("../frontend/vercel.json", "utf8"),
) as {
  headers: { headers: { key: string; value: string }[] }[];
};
const headers = config.headers[0].headers.map(({ key, value }) => ({
  key,
  match: document.headers.get(key) === value,
}));
const sha256 = (buffer: Buffer) =>
  createHash("sha256").update(buffer).digest("hex");
const assets = [];
for (const match of localHtml.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
  const relative = match[1].replace(/^\//, "");
  const file = path.resolve(dist, relative);
  if (!file.startsWith(dist + path.sep))
    throw new Error("Unexpected asset path");
  const actual = await fetch(new URL(match[1], origin), {
    signal: AbortSignal.timeout(30000),
  });
  const bytes = Buffer.from(await actual.arrayBuffer());
  assets.push({
    asset: relative,
    status: actual.status,
    referenced: deployedHtml.includes(match[1]),
    match: sha256(await readFile(file)) === sha256(bytes),
    sha256: sha256(bytes),
  });
}
const passed =
  document.ok &&
  headers.every((header) => header.match) &&
  assets.length > 0 &&
  assets.every(
    (asset) => asset.status === 200 && asset.match && asset.referenced,
  );
const report = { passed, headers, assets };
console.log(JSON.stringify(report));
await mkdir("../.dist", { recursive: true });
await writeFile(
  "../.dist/release-artifact.json",
  JSON.stringify(report, null, 2),
);
if (!passed) process.exitCode = 1;
