#!/usr/bin/env node
/**
 * 把 miniprogram/ 下的 TypeScript 与静态资源编译到 build/miniprogram/。
 * 微信开发者工具直接打开仓库根目录即可（project.config.json 的 miniprogramRoot 指向构建产物）。
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = path.join(root, "miniprogram");
const out = path.join(root, "build", "miniprogram");

const copyExts = new Set([".wxml", ".wxss", ".json", ".wxs"]);

// 先清理产物目录，避免 tsc 失败时残留旧 .js 造成「模块未定义」的假象
if (fs.existsSync(out)) fs.rmSync(out, { recursive: true, force: true });

function walk(dir, visit) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, visit);
    else visit(full);
  }
}

const tsc = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["tsc", "-p", "tsconfig.mp.json"],
  { cwd: root, stdio: "inherit", shell: process.platform === "win32" }
);
if (tsc.status !== 0) {
  console.error("[build] tsc failed with status " + tsc.status);
  process.exit(tsc.status ?? 1);
}

walk(src, (file) => {
  if (!copyExts.has(path.extname(file))) return;
  const rel = path.relative(src, file);
  const target = path.join(out, rel);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(file, target);
});

console.log("[build] miniprogram built to " + path.relative(root, out));
