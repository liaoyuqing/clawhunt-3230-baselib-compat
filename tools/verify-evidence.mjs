// 离线复算交付证据：不联网、不开开发者工具，只读仓库内的 JSON 与官方包表面扫描结果。
// 用法：node tools/verify-evidence.mjs
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('../docs/evidence-real/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, root), 'utf8'));

const EXPECT = {
  '2.16.0': { source: 'real', degradeCount: 1, degradeIds: ['phone-number'] },
  '2.21.2': { source: 'real', degradeCount: 0, degradeIds: [] },
  '2.23.4': { source: 'real', degradeCount: 0, degradeIds: [] },
  '2.9.4': { realSdk: '3.18.2', source: 'in-app-override', degradeCount: 3, degradeIds: ['phone-number', 'map', 'share'] },
};

let checks = 0;
let failed = 0;
function ok(label, cond, detail) {
  checks += 1;
  if (cond) {
    console.log('PASS  ' + label + (detail ? '  ' + detail : ''));
  } else {
    failed += 1;
    console.log('FAIL  ' + label + (detail ? '  ' + detail : ''));
  }
}

for (const [version, expect] of Object.entries(EXPECT)) {
  const file = 'runtime-' + version + '.json';
  ok(file + ' 存在', existsSync(new URL(file, root)));
  const ev = read(file);
  const data = ev.overrideRun ? ev.overrideRun.pageData : ev.pageData.result.result;
  ok(version + ' 页面 realSdk', data.realSdk === (expect.realSdk || version), 'realSdk=' + data.realSdk);
  ok(version + ' 生效版本', data.effectiveSdk === version, 'effectiveSdk=' + data.effectiveSdk);
  ok(version + ' 来源标记', data.source === expect.source, 'source=' + data.source);
  ok(version + ' 降级数', data.degradeCount === expect.degradeCount, 'degradeCount=' + data.degradeCount);
  const ids = data.results.filter((r) => r.status === 'degrade').map((r) => r.id).sort();
  ok(version + ' 降级项', JSON.stringify(ids) === JSON.stringify([...expect.degradeIds].sort()), ids.join(',') || '(none)');
  ok(version + ' 五项齐全', data.results.length === 5, 'results=' + data.results.length);
}

const matrix = read('runtime-2.16.0.json').pageData.result.result.versionSummary;
ok('三版本降级数汇总', JSON.stringify(matrix.map((v) => v.degradeCount)) === '[3,1,0]', JSON.stringify(matrix));

const surface = read('lib-surface.json');
ok('官方包 2.9.4 已解析', surface['2.9.4'].version === '2.9.4', surface['2.9.4'].packageBytes + ' bytes');
ok('官方包 2.16.0 已解析', surface['2.16.0'].version === '2.16.0', surface['2.16.0'].packageBytes + ' bytes');
ok('2.9.4 无 moveAlong（地图阈值 2.13.0）', surface['2.9.4'].hits.moveAlong.waservice === 0);
ok('2.16.0 有 moveAlong', surface['2.16.0'].hits.moveAlong.waservice > 0, 'count=' + surface['2.16.0'].hits.moveAlong.waservice);
ok('2.9.4 无 page-container（分享阈值 2.16.0）', surface['2.9.4'].hits['page-container'].wawebview === 0);
ok('2.16.0 有 page-container', surface['2.16.0'].hits['page-container'].wawebview > 0, 'count=' + surface['2.16.0'].hits['page-container'].wawebview);
ok('2.9.4 的 getPhoneNumber 明显弱于 2.21.2', surface['2.9.4'].hits.getPhoneNumber.waservice < surface['2.21.2'].hits.getPhoneNumber.waservice);
ok('2.9.4 已有 requestSubscribeMessage（订阅消息阈值 2.4.4）', surface['2.9.4'].hits.requestSubscribeMessage.waservice > 0);
ok('2.9.4 已有 uploadFile（上传阈值 1.4.0）', surface['2.9.4'].hits.uploadFile.waservice > 0);

console.log('');
console.log('RESULT: ' + (failed === 0 ? 'PASS' : 'FAIL') + ' (' + checks + ' checks, ' + failed + ' failed)');
process.exit(failed === 0 ? 0 : 1);
