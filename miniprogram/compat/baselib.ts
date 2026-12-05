/**
 * 基础库兼容判定（纯逻辑，不依赖 wx）
 *
 * 设计要点：
 * 1. 所有版本阈值集中在此处，页面与测试共用同一份数据源，避免「测的和判的不是一套」。
 * 2. 判定只依赖传入的 sdkVersion 字符串，因此既可在真实运行环境调用，也可在
 *    单元测试与工程内「模拟基础库」开关下复用同一条代码路径。
 * 3. 阈值来源逐条写在 FEATURES 的 docRef / docDate 字段，README 与 Excel 同步引用。
 */

export type FeatureId =
  | "phone-number"
  | "map"
  | "subscribe-message"
  | "share"
  | "upload-file";

export type FeatureStatus = "pass" | "degrade";

export interface FeatureSpec {
  id: FeatureId;
  label: string;
  /** 判定所依据的最小基础库版本（三段式） */
  threshold: string;
  /** 低于阈值时的降级行为说明 */
  degradeText: string;
  /** 低于阈值时产品实际走的替代路径 */
  fallback: string;
  /** 阈值取值来源（官方文档页地址） */
  docRef: string;
  /** 阈值核对日期 */
  docDate: string;
  /** 运行时可探测的能力描述符，用于 wx.canIUse 交叉验证 */
  canIUseKey: string;
}

export interface FeatureResult {
  id: FeatureId;
  label: string;
  threshold: string;
  sdkVersion: string;
  status: FeatureStatus;
  supported: boolean;
  degradeText: string;
  fallback: string;
  /** 面向用户的升级建议，仅在 status === "degrade" 时非空 */
  advice: string;
}

export const BASELIB_MIN = "2.9.4";
export const BASELIB_MID = "2.16.0";
export const BASELIB_LATEST = "3.18.2";

export const BASELIB_TRIPLE: readonly string[] = [
  BASELIB_MIN,
  BASELIB_MID,
  BASELIB_LATEST,
];

/** 建议上调目标版本：覆盖全部五项检查的最低版本 */
export const BASELIB_RECOMMENDED = "2.21.2";

export const FEATURES: readonly FeatureSpec[] = [
  {
    id: "phone-number",
    label: "手机号快速验证",
    threshold: "2.21.2",
    degradeText:
      "当前基础库不支持手机号快速验证的动态令牌授权（需 2.21.2），已降级为旧版加密数据方式，请升级微信后重试",
    fallback: "旧版 getPhoneNumber 加密数据 + sessionKey 解密链路",
    docRef: "https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/getPhoneNumber.html",
    docDate: "2026-12-05",
    canIUseKey: "button.open-type.getPhoneNumber",
  },
  {
    id: "map",
    label: "地图组件",
    threshold: "2.13.0",
    degradeText:
      "当前基础库不支持地图轨迹平滑移动与插值回调（需 2.13.0），已降级为静态标记点展示，请升级微信后重试",
    fallback: "静态 marker 展示，不启用 MapContext.moveAlong 动画",
    docRef: "https://developers.weixin.qq.com/miniprogram/dev/component/map.html",
    docDate: "2026-12-05",
    canIUseKey: "map",
  },
  {
    id: "subscribe-message",
    label: "订阅消息",
    threshold: "2.4.4",
    degradeText:
      "当前基础库不支持订阅消息授权（需 2.4.4），已降级为站内消息角标提示，请升级微信后重试",
    fallback: "站内消息角标提示，不弹订阅授权框",
    docRef:
      "https://developers.weixin.qq.com/miniprogram/dev/api/open-api/subscribe-message/wx.requestSubscribeMessage.html",
    docDate: "2026-12-05",
    canIUseKey: "requestSubscribeMessage",
  },
  {
    id: "share",
    label: "分享",
    threshold: "2.16.0",
    degradeText:
      "当前基础库不支持半屏容器分享面板（需 2.16.0），已降级为右上角菜单转发，请升级微信后重试",
    fallback: "右上角菜单转发 onShareAppMessage，不使用 page-container 半屏面板",
    docRef: "https://developers.weixin.qq.com/miniprogram/dev/component/page-container.html",
    docDate: "2026-12-05",
    canIUseKey: "page-container",
  },
  {
    id: "upload-file",
    label: "文件上传",
    threshold: "1.4.0",
    degradeText:
      "当前基础库不支持文件上传（需 1.4.0），已降级为仅保存本地草稿，请升级微信后重试",
    fallback: "仅写入本地草稿，不发起网络上传",
    docRef: "https://developers.weixin.qq.com/miniprogram/dev/api/network/upload/wx.uploadFile.html",
    docDate: "2026-12-05",
    canIUseKey: "uploadFile",
  },
];

const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

/** 版本号是否为三段式数字（用于拒绝非法的基础库参数） */
export function isVersionLike(value: unknown): value is string {
  return typeof value === "string" && VERSION_PATTERN.test(value.trim());
}

/** 把三段式版本号拆成可比较的数字数组；非法输入抛出，避免静默按 0 处理 */
export function parseVersion(version: string): number[] {
  if (!isVersionLike(version)) {
    throw new Error("基础库版本号必须是三段式数字，实际收到：" + String(version));
  }
  return version
    .trim()
    .split(".")
    .map(function (part) {
      return parseInt(part, 10);
    });
}

/** 比较两个三段式版本号：a > b 返回 1，相等返回 0，a < b 返回 -1 */
export function compareVersion(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (let i = 0; i < 3; i += 1) {
    if (left[i] > right[i]) return 1;
    if (left[i] < right[i]) return -1;
  }
  return 0;
}

/** sdkVersion 是否达到 threshold */
export function isAtLeast(sdkVersion: string, threshold: string): boolean {
  return compareVersion(sdkVersion, threshold) >= 0;
}

/** 取全部阈值中的最大值，作为「建议最低基础库」的推导值 */
export function highestThreshold(features: readonly FeatureSpec[] = FEATURES): string {
  return features.reduce(function (acc, item) {
    return compareVersion(item.threshold, acc) > 0 ? item.threshold : acc;
  }, "0.0.0");
}

/** 找出在给定基础库下不可用的能力 */
export function degradedFeatures(
  sdkVersion: string,
  features: readonly FeatureSpec[] = FEATURES
): FeatureSpec[] {
  return features.filter(function (item) {
    return !isAtLeast(sdkVersion, item.threshold);
  });
}

/** 单项能力判定 */
export function checkFeature(id: FeatureId, sdkVersion: string): FeatureResult {
  const spec = FEATURES.filter(function (item) {
    return item.id === id;
  })[0];
  if (!spec) {
    throw new Error("未登记的能力标识：" + String(id));
  }
  const supported = isAtLeast(sdkVersion, spec.threshold);
  return {
    id: spec.id,
    label: spec.label,
    threshold: spec.threshold,
    sdkVersion: sdkVersion,
    status: supported ? "pass" : "degrade",
    supported: supported,
    degradeText: supported ? "" : spec.degradeText,
    fallback: supported ? "" : spec.fallback,
    advice: supported
      ? ""
      : "请将微信升级到支持基础库 " + spec.threshold + " 以上的版本后重试",
  };
}

/** 五项能力整体判定，顺序与 FEATURES 一致 */
export function checkAll(sdkVersion: string): FeatureResult[] {
  return FEATURES.map(function (spec) {
    return checkFeature(spec.id, sdkVersion);
  });
}

export interface SdkResolution {
  version: string;
  /** real = 运行时真实基础库；in-app-override = 工程内模拟开关 */
  source: "real" | "in-app-override";
  note: string;
}

/**
 * 计算页面生效的基础库版本。
 * 仅当显式传入合法三段式版本时启用工程内模拟开关，否则一律回落到运行时真实版本。
 */
export function resolveEffectiveSdk(realVersion: string, override?: string): SdkResolution {
  const real = isVersionLike(realVersion) ? realVersion.trim() : "0.0.0";
  if (isVersionLike(override)) {
    return {
      version: override.trim(),
      source: "in-app-override",
      note: "工程内模拟开关（sdk 参数），判定逻辑与真实环境一致，但不是开发者工具的真实基础库",
    };
  }
  return {
    version: real,
    source: "real",
    note: "运行时真实基础库版本（wx.getAppBaseInfo 或 wx.getSystemInfoSync 读取）",
  };
}

export interface MatrixCell {
  version: string;
  status: FeatureStatus;
}

export interface MatrixRow {
  id: FeatureId;
  label: string;
  threshold: string;
  cells: MatrixCell[];
  degradeVersions: string[];
}

/** 三版本 × 五项能力矩阵，供页面与 Excel 共用 */
export function buildMatrix(
  versions: readonly string[] = BASELIB_TRIPLE
): MatrixRow[] {
  return FEATURES.map(function (spec) {
    const cells = versions.map(function (version) {
      return {
        version: version,
        status: isAtLeast(version, spec.threshold) ? "pass" : "degrade",
      } as MatrixCell;
    });
    return {
      id: spec.id,
      label: spec.label,
      threshold: spec.threshold,
      cells: cells,
      degradeVersions: cells
        .filter(function (cell) {
          return cell.status === "degrade";
        })
        .map(function (cell) {
          return cell.version;
        }),
    };
  });
}

/** 汇总：三个版本下各有多少项需要降级 */
export function degradeCountByVersion(
  versions: readonly string[] = BASELIB_TRIPLE
): Array<{ version: string; degradeCount: number }> {
  return versions.map(function (version) {
    return { version: version, degradeCount: degradedFeatures(version).length };
  });
}

/** 结论句：是否建议上调最低基础库，以及上调到哪个版本 */
export function buildConclusion(currentMin: string = BASELIB_MIN): string {
  const missing = degradedFeatures(currentMin);
  if (missing.length === 0) {
    return "当前最低基础库 " + currentMin + " 已覆盖全部五项检查，建议维持不变。";
  }
  const target = highestThreshold();
  return (
    "最低基础库当前为 " +
    currentMin +
    "，在该版本下有 " +
    missing.length +
    " 项能力需要降级（" +
    missing
      .map(function (item) {
        return item.label;
      })
      .join("、") +
    "），建议上调至 " +
    target +
    "，可覆盖全部五项检查。"
  );
}
