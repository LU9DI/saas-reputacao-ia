#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadReleaseFiles, publishRelease } from "./lib/sitemap-release-publisher.mjs";

const args = new Map(process.argv.slice(2).filter((arg) => arg.startsWith("--")).map((arg) => {
  const [key, ...rest] = arg.slice(2).split("=");
  return [key, rest.length ? rest.join("=") : true];
}));
const releaseId = args.get("release-id");
const artifactRoot = path.resolve(String(args.get("artifact-root") ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".static-sitemaps")));
const publish = args.has("publish");
const expectEmpty = args.has("expect-empty");
const expectedActiveReleaseId = args.get("expected-active") ?? null;

if (typeof releaseId !== "string") {
  console.error("Uso: node scripts/publish-static-sitemap-release.mjs --release-id=ID [--artifact-root=DIR] [--publish (--expect-empty | --expected-active=ID)]");
  process.exit(2);
}
if (publish && expectEmpty === (expectedActiveReleaseId !== null)) {
  console.error("Publicação exige exatamente um: --expect-empty ou --expected-active=ID.");
  process.exit(2);
}
if (!publish && (expectEmpty || expectedActiveReleaseId !== null)) {
  console.error("--expect-empty/--expected-active só podem ser usados com --publish.");
  process.exit(2);
}

try {
  const files = await loadReleaseFiles(releaseId, artifactRoot);
  const result = await publishRelease({
    releaseId,
    files,
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    namespaceId: process.env.CLOUDFLARE_KV_SITEMAPS_ID,
    token: process.env.CLOUDFLARE_API_TOKEN,
    expectEmpty,
    expectedActiveReleaseId,
    dryRun: !publish,
  });
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(`[sitemap-release-publisher] ${error.message}`);
  process.exit(1);
}
