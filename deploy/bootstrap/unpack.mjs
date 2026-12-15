// CareCompass bootstrap: fetches the gzipped source bundle from public storage,
// verifies its SHA-256, and restores the Next.js project files before build.
import { writeFileSync, mkdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { dirname } from "node:path";

const URL = "https://guqgxiwuhojnoxzgstjt.supabase.co/storage/v1/object/public/cc-deploy/carecompass-src.b64";
const EXPECTED_SHA256 = "a5a14d3acc0e998f71df5b1038d7c126f22a812012a100f6930a7cc57c267c85"; // of the base64 bundle

const res = await fetch(URL, { cache: "no-store" });
if (!res.ok) { console.error("bundle fetch failed", res.status); process.exit(1); }
const b64 = await res.text();
const sha = createHash("sha256").update(b64).digest("hex");
if (sha !== EXPECTED_SHA256) { console.error("bundle checksum mismatch", sha); process.exit(1); }

const files = JSON.parse(gunzipSync(Buffer.from(b64, "base64")).toString("utf8"));
let n = 0;
for (const [rel, data] of Object.entries(files)) {
  if (rel.includes("..") || rel.startsWith("/")) throw new Error("bad path " + rel);
  mkdirSync(dirname(rel), { recursive: true });
  writeFileSync(rel, data);
  n++;
}
console.log("CareCompass: restored", n, "source files");
