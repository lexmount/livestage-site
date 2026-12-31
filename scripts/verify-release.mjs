import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import { siteRequest, verifyEntries, waitForRelease } from "../web/shared/release/verify.mjs";
import {fileURLToPath} from "node:url";

export function checkTag(tag) {
  assert.match(tag, /^v(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/, "Expected vMAJOR.MINOR.PATCH");
}

export async function verify(origin, expected, request = fetch) {
  const get = siteRequest(origin, request);
  const [dashboard] = await Promise.all([
    get("/results/dashboard.json"),
    verifyEntries(get, expected, ["/", "/zh", "/?benchmark=miniwob", "/zh?benchmark=miniwob"]),
  ]);
  assert.equal(dashboard.status, 200, "/results/dashboard.json");
  assert.equal((await dashboard.json()).release, expected.release);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "--tag") {
    checkTag(process.env.RELEASE_TAG);
  } else {
    const expected = JSON.parse(await readFile("web/out/release.json"));
    await waitForRelease(6, () => verify(process.env.SITE_ORIGIN, expected));
    console.log(`Verified public dashboard and release ${expected.release}.`);
  }
}
