import "dotenv/config";
import dns from "node:dns/promises";
import { v2 as cloudinary } from "cloudinary";
let uri: URL;
try {
  uri = new URL(process.env.MONGODB_URI ?? "");
} catch {
  console.log(JSON.stringify({ uri: "FAIL", reason: "Invalid URI format" }));
  process.exit(1);
}
console.log(
  JSON.stringify({
    scheme: uri.protocol,
    hasUsername: !!uri.username,
    hasPassword: !!uri.password,
    database: uri.pathname.slice(1),
    hostLooksLikeAtlas: uri.hostname.endsWith(".mongodb.net"),
    hostContainsPlaceholder: /<|>|your|example/i.test(uri.hostname),
  }),
);
for (const [label, resolve] of [
  ["SRV", () => dns.resolveSrv("_mongodb._tcp." + uri.hostname)],
  ["TXT", () => dns.resolveTxt(uri.hostname)],
] as const) {
  try {
    const result = await resolve();
    console.log(
      JSON.stringify({ dns: label, status: "PASS", records: result.length }),
    );
  } catch (e) {
    console.log(
      JSON.stringify({
        dns: label,
        status: "FAIL",
        code: (e as NodeJS.ErrnoException).code,
      }),
    );
  }
}
try {
  const result = await cloudinary.api.resources({
    type: "upload",
    prefix: "socialloop/connectivity-",
    max_results: 100,
  });
  console.log(
    JSON.stringify({
      diagnosticResources: result.resources.length,
      more: !!result.next_cursor,
    }),
  );
} catch (e) {
  const error = e as { http_code?: number; error?: { http_code?: number } };
  console.log(
    JSON.stringify({
      cloudinaryList: "FAIL",
      code: error.http_code ?? error.error?.http_code,
    }),
  );
}
