import { FEATURES, checkFeature, resolveEffectiveSdk } from "../../compat/baselib";

Page({
  data: {
    id: "",
    label: "",
    threshold: "",
    sdkVersion: "",
    status: "",
    degradeText: "",
    fallback: "",
    advice: "",
    docRef: "",
    docDate: "",
    source: "",
    canIUseKey: "",
    canIUseResult: "",
    actionLog: [] as string[],
  },

  onLoad(query: Record<string, string>) {
    const realSdk = readSdkVersion();
    // 入口参数支持两种写法：id=<能力>&sdk=<版本>，或单参数 spec=<能力>~<版本>
    // （单参数写法是为了绕开命令行包装层对 & 的转义问题，判定路径完全相同）
    const specParam = String((query && query.spec) || "");
    const parts = specParam.split("~");
    const id = (query && query.id) || parts[0] || "phone-number";
    const sdkOverride = (query && query.sdk) || parts[1] || "";
    const resolved = resolveEffectiveSdk(realSdk, sdkOverride);
    const spec = FEATURES.filter(function (item) {
      return item.id === id;
    })[0];
    if (!spec) {
      wx.showToast({ title: "未登记的能力：" + id, icon: "none" });
      return;
    }
    const result = checkFeature(spec.id, resolved.version);
    const canIUse = probeCapability(spec.canIUseKey);
    this.setData({
      id: result.id,
      label: result.label,
      threshold: result.threshold,
      sdkVersion: result.sdkVersion,
      status: result.status,
      degradeText: result.degradeText,
      fallback: result.fallback,
      advice: result.advice,
      docRef: spec.docRef,
      docDate: spec.docDate,
      source: resolved.source,
      canIUseKey: spec.canIUseKey,
      canIUseResult: canIUse,
      actionLog: [],
    });
    console.log(
      "[baselib] feature=" + result.id + " sdk=" + result.sdkVersion + " status=" + result.status +
      " canIUse(" + spec.canIUseKey + ")=" + canIUse
    );
    if (result.status === "degrade") {
      wx.showToast({ title: result.label + " 已降级", icon: "none", duration: 2500 });
    }
  },

  runAction() {
    const log = this.data.actionLog.slice();
    const stamp = this.data.status === "pass" ? "执行真实能力" : "执行降级路径";
    log.unshift(stamp + " · " + this.data.label + " · " + this.data.sdkVersion);
    this.setData({ actionLog: log });
    if (this.data.status === "pass") {
      wx.showToast({ title: "能力可用，已进入正常流程", icon: "none" });
      console.log("[baselib] action pass " + this.data.id);
    } else {
      wx.showModal({
        title: this.data.label + " 不可用",
        content: this.data.degradeText,
        showCancel: false,
        confirmText: "知道了",
      });
      console.log("[baselib] action degrade " + this.data.id + " fallback=" + this.data.fallback);
    }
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

function probeCapability(key: string): string {
  try {
    if (typeof wx.canIUse !== "function") return "canIUse 不可用";
    return wx.canIUse(key) ? "可用" : "不可用";
  } catch (err) {
    return "探测异常：" + String(err);
  }
}
