import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BASELIB_LATEST,
  BASELIB_MID,
  BASELIB_MIN,
  BASELIB_RECOMMENDED,
  BASELIB_TRIPLE,
  FEATURES,
  buildConclusion,
  buildMatrix,
  checkAll,
  checkFeature,
  compareVersion,
  degradeCountByVersion,
  degradedFeatures,
  highestThreshold,
  isAtLeast,
  isVersionLike,
  parseVersion,
  resolveEffectiveSdk,
} from "../src/compat/baselib";

describe("版本号解析与比较", () => {
  it("按段比较而非字典序", () => {
    expect(compareVersion("2.9.4", "2.16.0")).toBe(-1);
    expect(compareVersion("2.16.0", "2.9.4")).toBe(1);
    expect(compareVersion("3.18.2", "3.18.2")).toBe(0);
    expect(compareVersion("3.18.10", "3.18.2")).toBe(1);
  });

  it("边界版本按 >= 判定", () => {
    expect(isAtLeast("2.21.2", "2.21.2")).toBe(true);
    expect(isAtLeast("2.21.1", "2.21.2")).toBe(false);
  });

  it("解析出三段数字", () => {
    expect(parseVersion("2.16.0")).toEqual([2, 16, 0]);
  });

  it("拒绝非三段式输入", () => {
    expect(isVersionLike("2.16")).toBe(false);
    expect(isVersionLike("v2.16.0")).toBe(false);
    expect(isVersionLike("")).toBe(false);
    expect(() => parseVersion("2.16")).toThrow();
  });
});

describe("三版本 × 五项能力矩阵（15 格全部有判定）", () => {
  const matrix = buildMatrix();

  it("矩阵为 5 行 3 列", () => {
    expect(matrix).toHaveLength(5);
    matrix.forEach((row) => expect(row.cells).toHaveLength(3));
    expect(matrix.reduce((sum, row) => sum + row.cells.length, 0)).toBe(15);
  });

  it("最低基础库 2.9.4 的判定结果", () => {
    const result = checkAll(BASELIB_MIN);
    const byId = Object.fromEntries(result.map((item) => [item.id, item.status]));
    expect(byId["phone-number"]).toBe("degrade");
    expect(byId["map"]).toBe("degrade");
    expect(byId["subscribe-message"]).toBe("pass");
    expect(byId["share"]).toBe("degrade");
    expect(byId["upload-file"]).toBe("pass");
  });

  it("中间版本 2.16.0 的判定结果", () => {
    const byId = Object.fromEntries(
      checkAll(BASELIB_MID).map((item) => [item.id, item.status])
    );
    expect(byId["phone-number"]).toBe("degrade");
    expect(byId["map"]).toBe("pass");
    expect(byId["subscribe-message"]).toBe("pass");
    expect(byId["share"]).toBe("pass");
    expect(byId["upload-file"]).toBe("pass");
  });

  it("最新版本 3.18.2 五项全部通过", () => {
    const result = checkAll(BASELIB_LATEST);
    expect(result).toHaveLength(5);
    expect(result.every((item) => item.status === "pass")).toBe(true);
  });

  it("每格都有 pass 或 degrade 判定，不留空", () => {
    matrix.forEach((row) => {
      row.cells.forEach((cell) => {
        expect(["pass", "degrade"]).toContain(cell.status);
      });
    });
  });

  it("降级版本清单与矩阵一致", () => {
    const row = matrix.find((item) => item.id === "share");
    expect(row?.degradeVersions).toEqual(["2.9.4"]);
  });

  it("三版本降级数量递减", () => {
    const counts = degradeCountByVersion().map((item) => item.degradeCount);
    expect(counts).toEqual([3, 1, 0]);
  });
});

describe("降级提示文案", () => {
  it("不支持时给出可行动升级建议", () => {
    const result = checkFeature("phone-number", BASELIB_MIN);
    expect(result.status).toBe("degrade");
    expect(result.degradeText).toContain("2.21.2");
    expect(result.advice).toContain("2.21.2");
    expect(result.fallback.length).toBeGreaterThan(0);
  });

  it("支持时不输出任何降级文案", () => {
    const result = checkFeature("upload-file", BASELIB_LATEST);
    expect(result.status).toBe("pass");
    expect(result.degradeText).toBe("");
    expect(result.advice).toBe("");
  });

  it("每项阈值都有来源与核对日期", () => {
    FEATURES.forEach((spec) => {
      expect(spec.docRef.startsWith("https://developers.weixin.qq.com/")).toBe(true);
      expect(spec.docDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(isVersionLike(spec.threshold)).toBe(true);
    });
  });
});

describe("生效基础库来源", () => {
  it("无参数时使用运行时真实版本", () => {
    const resolved = resolveEffectiveSdk("3.18.2");
    expect(resolved.version).toBe("3.18.2");
    expect(resolved.source).toBe("real");
  });

  it("合法参数时走工程内模拟开关", () => {
    const resolved = resolveEffectiveSdk("3.18.2", "2.9.4");
    expect(resolved.version).toBe("2.9.4");
    expect(resolved.source).toBe("in-app-override");
    expect(resolved.note).toContain("模拟");
  });

  it("非法参数不生效，回落到真实版本", () => {
    const resolved = resolveEffectiveSdk("3.18.2", "2.9");
    expect(resolved.version).toBe("3.18.2");
    expect(resolved.source).toBe("real");
  });

  it("真实版本读取失败时按 0.0.0 处理且全部降级", () => {
    const resolved = resolveEffectiveSdk("");
    expect(resolved.version).toBe("0.0.0");
    expect(degradedFeatures(resolved.version)).toHaveLength(5);
  });
});

describe("结论推导", () => {
  it("建议版本为五项阈值最大值", () => {
    expect(highestThreshold()).toBe("2.21.2");
    expect(BASELIB_RECOMMENDED).toBe(highestThreshold());
  });

  it("当前最低版本存在缺口时给出上调建议", () => {
    const text = buildConclusion(BASELIB_MIN);
    expect(text).toContain("建议上调至 2.21.2");
    expect(text).toContain("3 项能力需要降级");
  });

  it("已覆盖时给出维持建议", () => {
    const text = buildConclusion(BASELIB_LATEST);
    expect(text).toContain("建议维持不变");
  });

  it("三个受检版本固定为 最低/中间/最新", () => {
    expect(BASELIB_TRIPLE).toEqual([BASELIB_MIN, BASELIB_MID, BASELIB_LATEST]);
    expect(compareVersion(BASELIB_MIN, BASELIB_MID)).toBe(-1);
    expect(compareVersion(BASELIB_MID, BASELIB_LATEST)).toBe(-1);
  });
});

describe("运行时副本一致性", () => {
  it("miniprogram/compat/baselib.ts 与 src/compat/baselib.ts 内容一致", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const source = readFileSync(resolve(here, "../src/compat/baselib.ts"), "utf8");
    const runtime = readFileSync(resolve(here, "../miniprogram/compat/baselib.ts"), "utf8");
    expect(runtime).toBe(source);
  });
});
