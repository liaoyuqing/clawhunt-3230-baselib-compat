import { checkAll, resolveEffectiveSdk } from "./compat/baselib";

App({
  globalData: {
    realSdkVersion: "0.0.0",
  },
  onLaunch() {
    const info = readAppBaseInfo();
    this.globalData.realSdkVersion = info;
    const detail = checkAll(info);
    console.log("[baselib] launch sdk=" + info + " results=" + detail.length);
  },
});

function readAppBaseInfo(): string {
  try {
    if (typeof wx.getAppBaseInfo === "function") {
      const base = wx.getAppBaseInfo();
      if (base && base.SDKVersion) return base.SDKVersion;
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
  return resolveEffectiveSdk("").version;
}
