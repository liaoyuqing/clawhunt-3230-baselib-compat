# 最小复现工程：基础库 2.9.4 在本机开发者工具无法启动

这个目录是一份与正式工程无关的最小小程序（一个空页面，只打印 SDKVersion），
用来排除「是业务代码导致白屏/启动失败」的可能。

## 复现步骤

1. 微信开发者工具（Windows，版本 2.02.2608080）导入本目录。
2. `project.config.json` 里 `libVersion` 已设为 `2.9.4`。
3. 打开项目 → 观察模拟器：只有导航栏标题 `min294`，正文空白；调试器 Console 无任何输出。
4. 开发者工具主日志（`...\WeappLog\logs\<日期>.log`）出现：
   - `[vendor-timeline] makeSureVendorDownloaded success version=2.9.4`（包已就位）
   - `[appservice] simulator launch failed Error: simulator launch failed`

## 对照

把 `libVersion` 改成 `2.16.0` → 页面仍空白，但 Console 输出 `MIN294 2.16.0`（appservice 正常，仅渲染层空白）；
改成 `3.7.12` → 页面正常渲染、Console 输出 `MIN294 3.7.12`；
改成 `2.13.0` → 工具直接回落到 `3.18.2`（该版本不在本机可用列表内）。

## 结论

2.9.4 无法在本机开发者工具里真实运行（与本工程代码无关），因此该档的 5 项检查改为：
开发者工具内切换基础库入口（页面「来源」标注 `in-app-override`）+ 同一 `checkAll` 函数执行 + 截图留证，
并在交付正文第七节如实列出这一覆盖方式与未覆盖项。
