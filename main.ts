// SPDX-License-Identifier: MIT
import { copyFile, mkdir, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const botDir = process.env.MAKEFUN_BOT_DIR
  ? path.resolve(process.env.MAKEFUN_BOT_DIR)
  : here;
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? path.resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : path.join(botDir, "output");

const sourcePath = path.join(botDir, "POSTS.json");
const raw = await readFile(sourcePath, "utf8");
const data: unknown = JSON.parse(raw);

if (
  typeof data !== "object" ||
  data === null ||
  !("posts" in data) ||
  !Array.isArray((data as { posts: unknown }).posts)
) {
  throw new Error("POSTS.json must contain a posts array");
}

const posts = (data as { posts: unknown[] }).posts;
if (posts.length !== 4) {
  throw new Error(`POSTS.json must contain exactly 4 posts, found ${posts.length}`);
}

const statusPattern = /^https:\/\/x\.com\/([A-Za-z0-9_]+)\/status\/([0-9]+)$/;
const handles = new Set<string>();
const statusIds = new Set<string>();

for (const post of posts) {
  const match = typeof post === "string" ? statusPattern.exec(post) : null;
  if (!match) {
    throw new Error(`Invalid X status URL: ${String(post)}`);
  }
  handles.add(match[1].toLowerCase());
  statusIds.add(match[2]);
}

if (handles.size !== 1) {
  throw new Error("All posts in POSTS.json must come from the same X account");
}

if (statusIds.size !== posts.length) {
  throw new Error("POSTS.json contains a duplicate post URL");
}

await mkdir(outputDir, { recursive: true });
const destinationPath = path.join(outputDir, "POSTS.json");
const temporaryPath = `${destinationPath}.tmp-${process.pid}`;

try {
  await copyFile(sourcePath, temporaryPath);
  await rename(temporaryPath, destinationPath);
} catch (error) {
  await rm(temporaryPath, { force: true });
  throw error;
}

console.log(`Wrote ${posts.length} post URLs to ${destinationPath}`);
