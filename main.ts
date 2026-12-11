// Boost-X entry validator.
//
// Reads POSTS.json from $MAKEFUN_BOT_DIR, validates that it lists at most
// four X status URLs, and copies the file verbatim to
// $MAKEFUN_OUTPUT_DIR/POSTS.json. Exits 0 on valid input, 1 otherwise.
// Standard library only; no network access; deterministic output.

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_POSTS = 4;

// A valid post URL is an https X (or legacy Twitter) status link:
//   https://x.com/<handle>/status/<digits>
//   https://x.com/i/web/status/<digits>
// Handles are 1-15 letters, digits, or underscores. Query strings and
// fragments are allowed and ignored for validation.
const STATUS_URL =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:[A-Za-z0-9_]{1,15}|i\/web)\/status\/\d+(?:[?#].*)?$/;

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function isValidStatusUrl(value: unknown): value is string {
  return typeof value === "string" && STATUS_URL.test(value);
}

function main(): void {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const botDir = process.env.MAKEFUN_BOT_DIR
    ? resolve(process.env.MAKEFUN_BOT_DIR)
    : scriptDir;
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR
    ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
    : resolve("./output");

  const inputPath = join(botDir, "POSTS.json");
  if (!existsSync(inputPath)) {
    fail(`POSTS.json not found in ${botDir}`);
  }

  let raw: string;
  try {
    raw = readFileSync(inputPath, "utf8");
  } catch (err) {
    fail(`could not read ${inputPath}: ${(err as Error).message}`);
  }

  let data: unknown;
  try {
    data = JSON.parse(raw!);
  } catch (err) {
    fail(`POSTS.json is not valid JSON: ${(err as Error).message}`);
  }

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    fail('POSTS.json must be a JSON object like {"posts":[...]}');
  }

  const posts = (data as Record<string, unknown>).posts;
  if (!Array.isArray(posts)) {
    fail('POSTS.json must have a "posts" array');
  }
  if (posts.length > MAX_POSTS) {
    fail(`"posts" has ${posts.length} entries; at most ${MAX_POSTS} allowed`);
  }
  for (let i = 0; i < posts.length; i++) {
    if (!isValidStatusUrl(posts[i])) {
      fail(
        `posts[${i}] is not a valid X status URL: ${JSON.stringify(posts[i])} ` +
          `(expected https://x.com/<handle>/status/<digits>)`,
      );
    }
  }

  mkdirSync(outputDir, { recursive: true });
  copyFileSync(inputPath, join(outputDir, "POSTS.json"));
}

main();
