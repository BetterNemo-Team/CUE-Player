/**
 * API URL 补丁脚本
 * 
 * 将 main.b25e1c31.js 中的硬编码 API URL 替换为代理端点，
 * 使请求通过 Cloudflare Pages Functions 代理，解决 CORS 问题。
 * 
 * 代理路由:
 *   /codemao/*  -> https://api.codemao.cn/*
 *   /creation/* -> https://api-creation.codemao.cn/*
 *   /proxy/*    -> https://*
 * 
 * 使用方法: node patch-api-urls.js
 */

const fs = require('fs');
const path = require('path');

const jsFile = path.join(__dirname, 'kn', 'static', 'js', 'main.b25e1c31.js');

if (!fs.existsSync(jsFile)) {
  console.error(`Error: ${jsFile} not found`);
  process.exit(1);
}

console.log('Reading JS file...');
let content = fs.readFileSync(jsFile, 'utf8');
const originalLength = content.length;

// Replace API URLs with proxy paths
const replacements = [
  // api.codemao.cn -> /codemao
  { from: /https:\/\/api\.codemao\.cn\//g, to: '/codemao/' },
  // api-creation.codemao.cn -> /creation
  { from: /https:\/\/api-creation\.codemao\.cn\//g, to: '/creation/' },
];

let totalReplacements = 0;
for (const { from, to } of replacements) {
  const matches = content.match(from);
  if (matches) {
    content = content.replace(from, to);
    console.log(`Replaced ${matches.length} occurrences: ${from} -> ${to}`);
    totalReplacements += matches.length;
  } else {
    console.log(`No matches found for: ${from}`);
  }
}

if (totalReplacements > 0) {
  fs.writeFileSync(jsFile, content, 'utf8');
  console.log(`\nDone! ${totalReplacements} URLs replaced.`);
  console.log(`Original size: ${originalLength} bytes`);
  console.log(`New size: ${content.length} bytes`);
} else {
  console.log('\nNo URLs were replaced. The file may already be patched or uses different URL patterns.');
}
