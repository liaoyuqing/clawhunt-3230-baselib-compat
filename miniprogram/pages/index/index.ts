import {
  BASELIB_LATEST,
  BASELIB_MID,
  BASELIB_MIN,
  BASELIB_RECOMMENDED,
  checkAll,
  degradeCountByVersion,
  resolveEffectiveSdk,
} from "../../compat/baselib";

Page({
  data: {
    realSdk: "",
    effectiveSdk: "",
    source: "",
    sourceNote: "",
    overrideParam: "",
    minVersion: BASELIB_MIN,
    midVersion: BASELIB_MID,
    latestVersion: BASELIB_LATEST,
    recommended: BASELIB_RECOMMENDED,
    results: [] as any[],
    degradeCount: 0,
    versionSummary: [] as any[],
  },

  onLoad(query: Record<string, string>) {
    const realSdk = readSdkVersion();
    // 两种入口参数写法等价：sdk=<版本>，或 spec=~<版本>（命令行包装层对 & 敏感时用后者）
    const parts = String((query && query.spec) || "").split("~");
    const override = (query && query.sdk) || parts[1] || "";
    const resolved = resolveEffectiveSdk(realSdk, override);
    const results = checkAll(resolved.version);
    this.setData({
      realSdk: realSdk,
      effectiveSdk: resolved.version,
      source: resolved.source,
      sourceNote: resolved.note,
      overrideParam: override,
      results: results,
      degradeCount: results.filter(function (item: any) { return item.status === "degrade"; }).length,
      versionSummary: degradeCountByVersion(),
    });
    console.log("[baselib] index realSdk=" + realSdk + " effective=" + resolved.version + " source=" + resolved.source);
    console.log("[baselib] degrade=" + results.filter(function (i: any) { return i.status === "degrade"; }).map(function (i: any) { return i.id; }).join(","));
  },

  goMatrix() {
    wx.navigateTo({ url: "/pages/matrix/matrix" });
  },

  goFeature(e: any) {
    const id = e.currentTarget.dataset.id;
    const sdk = this.data.effectiveSdk;
    wx.navigateTo({ url: "/pages/feature/feature?id=" + id + "&sdk=" + sdk });
  },

  onOverrideInput(e: any) {
    this.setData({ overrideParam: e.detail.value });
  },

  applyOverride() {
    this.openWith(this.data.overrideParam);
  },

  presetMin() {
    this.openWith(this.data.minVersion);
  },

  presetMid() {
    this.openWith(this.data.midVersion);
  },

  presetLatest() {
    this.openWith(this.data.latestVersion);
  },

  openWith(sdk: string) {
    const value = String(sdk || "").trim();
    if (!/^\d+\.\d+\.\d+$/.test(value)) {
      wx.showToast({ title: "版本号需三段式，如 2.9.4", icon: "none" });
      console.log("[baselib] reject override " + value);
      return;
    }
    wx.navigateTo({ url: "/pages/index/index?sdk=" + value });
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
