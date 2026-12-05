// 基础库官方包 API 表面扫描：不解包执行业务代码，只解析 .wxvpkg 索引并统计关键符号出现次数。
// 用途：在没有可用 appservice 的老版本（本机 2.9.4 无法启动）上，仍能对「官方真实包」取证。
// 用法：node tools/scan-lib-surface.mjs <包目录> [输出json]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const SYMBOLS = [
  'requestSubscribeMessage',
  'uploadFile',
  'getPhoneNumber',
  'moveAlong',
  'page-container',
  'getUserProfile',
  'chooseMedia',
];

function readPackage(file) {
  const buf = readFileSync(file);
  if (buf.length < 18) throw new Error('包过短：' + file);
  const count = buf.readUInt32BE(14);
  const files = {};
  let off = 18;
  for (let i = 0; i < count; i += 1) {
    const nameLen = buf.readUInt32BE(off);
    off += 4;
    const name = buf.slice(off, off + nameLen).toString('utf8');
    off += nameLen;
    const start = buf.readUInt32BE(off);
    off += 4;
    const size = buf.readUInt32BE(off);
    off += 4;
    files[name] = buf.slice(start, start + size).toString('utf8');
  }
  return { bytes: buf.length, files };
}

function scanOne(file) {
  const pkg = readPackage(file);
  const svc = pkg.files['/WAService.js'] || '';
  const web = pkg.files['/WAWebview.js'] || '';
  const hits = {};
  for (const sym of SYMBOLS) {
    hits[sym] = {
      waservice: svc.split(sym).length - 1,
      wawebview: web.split(sym).length - 1,
    };
  }
  const version = (pkg.files['/WAVersion.json'] || '').match(/"version"\s*:\s*"([^"]+)"/);
  return {
    version: version ? version[1] : null,
    packageBytes: pkg.bytes,
    fileCount: Object.keys(pkg.files).length,
    waserviceBytes: svc.length,
    wawebviewBytes: web.length,
    hits,
  };
}

const dir = process.argv[2];
const outFile = process.argv[3];
const result = {};
for (const name of readdirSync(dir)) {
  if (!name.endsWith('.wxvpkg')) continue;
  result[name.replace('.wxvpkg', '')] = scanOne(join(dir, name));
}
const json = JSON.stringify(result, null, 2);
if (outFile) writeFileSync(outFile, json, 'utf8');
console.log(json);
