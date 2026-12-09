/**
 * 校验 cuel.min.js 与 cuel.version.json 里的指纹是否一致。
 *
 * 为什么需要：cuel.min.js 是 BetterNemo 的构建产物，本仓库只是分发点。
 * 一旦有人手改了它、或者同步只拷了一半（拷了文件忘了清单），线上就会
 * 静默跑一份「来源不明」的引擎。这里把它变成一个显式的失败。
 *
 *   node scripts/check-cuel.mjs            # 不一致则退出码 1
 *   node scripts/check-cuel.mjs --quiet
 *
 * 真正的同步在 BetterNemo 仓库：npm run sync:player（会同时写文件与清单）。
 */

import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";

const root = process.cwd();
const quiet = process.argv.includes("--quiet");

const FILE = "cuel.min.js";
const MANIFEST = "cuel.version.json";

function fail(message) {
    console.error("[check-cuel] " + message);
    process.exit(1);
}

const filePath = path.join(root, FILE);
const manifestPath = path.join(root, MANIFEST);

if (!fs.existsSync(filePath)) fail(FILE + " 不存在");
if (!fs.existsSync(manifestPath)) fail(MANIFEST + " 不存在（用 BetterNemo 的 npm run sync:player 生成）");

const buffer = fs.readFileSync(filePath);
const actual = crypto.createHash("sha256").update(buffer).digest("hex");

let manifest;
try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
} catch (err) {
    fail(MANIFEST + " 不是合法 JSON：" + err.message);
}

const expected = String(manifest.sha256 || "").toLowerCase();
if (!/^[0-9a-f]{64}$/.test(expected)) fail(MANIFEST + " 里的 sha256 字段不合法");

if (actual !== expected) {
    console.error("[check-cuel] " + FILE + " 与清单指纹不一致");
    console.error("  清单：" + expected + "（syncedAt=" + (manifest.syncedAt || "?") + "，sourceCommit=" + (manifest.sourceCommit || "?") + "）");
    console.error("  实际：" + actual);
    console.error("  处理：回到 BetterNemo 执行 npm run sync:player，再把 cuel.min.js / cuel.version.json 一起提交");
    process.exit(1);
}

if (buffer.length !== manifest.bytes) {
    console.warn("[check-cuel] 警告：大小与清单不符（清单 " + manifest.bytes + "，实际 " + buffer.length + "）");
}

if (!quiet) {
    console.log("[check-cuel] OK  " + FILE + "  " + (buffer.length / 1024).toFixed(1) + " KB  sha256=" + actual.slice(0, 12) + "…");
    console.log("           source: " + (manifest.source || "BetterNemo/dist/CUELoader.user.min.js"));
    console.log("           syncedAt: " + (manifest.syncedAt || "unknown") + "  sourceCommit: " + (manifest.sourceCommit || "unknown"));
}
