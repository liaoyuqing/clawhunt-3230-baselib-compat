import {
  BASELIB_MIN,
  BASELIB_TRIPLE,
  FEATURES,
  buildConclusion,
  buildMatrix,
  checkAll,
  resolveEffectiveSdk,
} from "../../compat/baselib";

Page({
  data: {
    versions: BASELIB_TRIPLE,
    headers: [] as string[],
    rows: [] as any[],
    conclusion: "",
    declaredConclusion: "",
    declaredMin: BASELIB_MIN,
    effectiveSdk: "",
    degradeCells: 0,
  },

  onLoad(query: Record<string, string>) {
    const realSdk = readSdkVersion();
    // 与总览页同一套入口参数：sdk=<版本> 或 spec=~<版本>
    const parts = String((query && query.spec) || "").split("~");
    const override = (query && query.sdk) || parts[1] || "";
    const resolved = resolveEffectiveSdk(realSdk, override);
    const rows = buildMatrix();
    const cells = rows.reduce(function (sum: number, row: any) {
      return sum + row.cells.length;
    }, 0);
    const degrade = rows.reduce(function (sum: number, row: any) {
      return sum + row.degradeVersions.length;
    }, 0);
    this.setData({
      versions: BASELIB_TRIPLE,
      headers: BASELIB_TRIPLE.map(function (version: string) {
        return version;
      }),
      rows: rows,
      conclusion: buildConclusion(resolved.version),
      declaredConclusion: buildConclusion(BASELIB_MIN),
      declaredMin: BASELIB_MIN,
      effectiveSdk: resolved.version,
      degradeCells: degrade,
    });
    console.log("[baselib] matrix cells=" + cells + " degradeCells=" + degrade + " effect=" + resolved.version);
  },
});

function readSdkVersion(): string {
  try {
    if (typeof wx.getAppBaseInfo === "function") {
      const info = wx.getAppBaseInfo();
      if (info && info.SDKVersion) return info.SDKVersion;
    }
  } catch (err) {
    console.log("[baselib] getAppBaseInfo failed: " + String(err));
  }
  try {
    const legacy = wx.getSystemInfoSync();
    if (legacy && legacy.SDKVersion) return legacy.SDKVersion;
  } catch (err) {
    console.log("[baselib] getSystemInfoSync failed: " + String(err));
  }
  return "";
}
