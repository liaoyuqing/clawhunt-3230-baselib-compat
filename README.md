# 小程序基础库兼容检查（clawhunt-3230-baselib-compat）

微信原生 + TypeScript 的自包含复现工程：把「最低基础库怎么定、五项关键能力在三个基础库上是否可用、低版本降级提示是否生效」做成可跑、可查、可截图的一套。

## 一、结论先行

| 项 | 取值 |
| --- | --- |
| 工程声明的最低基础库 | `2.9.4` |
| 五项能力的最高阈值 | `2.21.2`（手机号快速验证） |
| 受检三版本 | `2.9.4` / `2.16.0` / `3.18.2` |
| 结论 | **建议上调最低基础库至 `2.21.2`** |

`2.9.4` 下五项检查有 3 项需要降级：手机号快速验证、地图组件、分享；`2.16.0` 下仍有 1 项（手机号快速验证）；`3.18.2` 下五项全部通过。完整判定见 `docs/baselib-compat-matrix.xlsx` 的「检查矩阵」页。

## 二、目录结构

```
src/compat/baselib.ts        纯函数判定核心（阈值、比较、矩阵、结论），不依赖 wx，被测试直接引用
miniprogram/                 小程序源码（TypeScript + WXML + WXSS）
  compat/baselib.ts          运行时副本，与 src 完全一致（build_mp.mjs 之前需保持同步）
  pages/index                总览页：真实版本 / 生效版本 / 五项判定 / 降级横幅 / 模拟入口
  pages/matrix               3 × 5 对照矩阵页 + 结论
  pages/feature              单项能力页：降级文案、替代路径、canIUse 交叉验证、操作按钮
tests/baselib.test.ts        vitest 用例（三版本 × 五能力矩阵、文案、版本比较、结论推导）
scripts/build_mp.mjs         把 miniprogram/*.ts 编译到 build/miniprogram 并复制静态资源
scripts/build_xlsx.py        生成 docs/baselib-compat-matrix.xlsx
docs/baselib-compat-matrix.xlsx  交付用 Excel（6 个工作表）
docs/screenshots/            开发者工具截图与 console 日志
```

## 三、运行与测试

```bash
npm install                # vitest + typescript
npm test                   # vitest run，22 个用例
npm run typecheck          # tsc --noEmit
node scripts/build_mp.mjs  # 编译小程序到 build/miniprogram
python scripts/build_xlsx.py   # 需要 openpyxl
```

测试跑的是 `src/compat/baselib.ts`，与小程序运行时用的 `miniprogram/compat/baselib.ts` 是同一份文件的两处副本；改阈值时两处一起改，`npm test` 会立刻暴露不一致。

## 四、导入微信开发者工具

1. 先执行 `node scripts/build_mp.mjs`，产物在 `build/miniprogram/`。
2. 开发者工具「导入项目」选仓库根目录（含 `project.config.json`），`miniprogramRoot` 已指向 `build/miniprogram/`。
3. 基础库版本由 `project.config.json` 的 `libVersion` 决定；改完要**关闭项目窗口再重开**才生效（仅 refresh 不重新加载运行时）。
4. 用 console 的 `WeChatLib: x.y.z` 行核对实际加载版本，不要只看配置文件。

## 五、五项检查与阈值来源

| 能力 | 阈值 | 能力探针 | 通过标准 |
| --- | --- | --- | --- |
| 手机号快速验证 | `2.21.2` | `button open-type=getPhoneNumber` + `bindgetphonenumber` | 回调返回动态令牌 `code` |
| 地图组件 | `2.13.0` | `map` 渲染 + `MapContext.moveAlong` | 瓦片与 marker 正常，`interpolatepoint` 回调到达 |
| 订阅消息 | `2.4.4` | `wx.requestSubscribeMessage` | 弹出授权框并回调 `accept`/`reject` |
| 分享 | `2.16.0` | `page-container` 半屏面板 + `onShareAppMessage` | 面板可展开，转发卡片标题路径正确 |
| 文件上传 | `1.4.0` | `wx.uploadFile` + `UploadTask.onProgressUpdate` | `statusCode` 200 且进度覆盖 0→100 |

阈值来源逐条（核对日期 2026-12-05）：

- 手机号快速验证：官方《手机号快速验证组件》页说明「从基础库 2.21.2 开始…安全升级」，`code` 动态令牌自 2.21.2 起提供；`button` 组件 `open-type=getPhoneNumber` 自 1.2.0 可用，但工程使用动态令牌链路，故按 2.21.2 判定。
  <https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/getPhoneNumber.html>
- 地图组件：`MapContext.moveAlong` 页首标注「基础库 2.13.0 开始支持」，`bind:interpolatepoint` 亦为 3.1.0 之前即 2.13.0 起可用。
  <https://developers.weixin.qq.com/miniprogram/dev/api/media/map/MapContext.moveAlong.md>
- 订阅消息：`wx.requestSubscribeMessage` 页首标注「基础库 2.4.4 开始支持」。
  <https://developers.weixin.qq.com/miniprogram/dev/api/open-api/subscribe-message/wx.requestSubscribeMessage.html>
- 分享：`page-container` 页首标注「基础库 2.16.0 开始支持」；`onShareTimeline` 为 2.11.3，`onShareAppMessage` 自 1.1.0 起，半屏面板取 2.16.0。
  <https://developers.weixin.qq.com/miniprogram/dev/component/page-container.html>
- 文件上传：`wx.uploadFile` 页首标注「基础库 1.4.0 开始支持」。
  <https://developers.weixin.qq.com/miniprogram/dev/api/network/upload/wx.uploadFile.html>

## 六、如何模拟基础库（重要边界）

工程提供两个入口参数，判定走的是**同一条 `checkFeature` 代码路径**：

- `pages/index/index?sdk=2.9.4`：写法直观，但命令行包装层对 `&` 敏感时会被截断，仅适合在模拟器地址栏手动输入。
- `pages/index/index?spec=~2.9.4`、`pages/feature/feature?spec=phone-number~2.9.4`：单参数写法，用 `~` 分隔能力与版本，供 `simulator_open_page --query` 使用。

这是**工程内可控开关，不是真的把开发者工具切到该基础库**。页面「来源」字段会显示 `in-app-override`，并在说明文案里写清这一点。真实基础库切换靠 `project.config.json` 的 `libVersion`，本机实测可切换到 `3.18.2` / `3.7.12` / `2.30.4`；`2.9.4` 与 `2.16.0` 的运行时包在本机工具包源不可得，配置过去会被回落到 `3.18.2`（console 的 `WeChatLib` 行会如实显示回落结果）。

## 七、降级提示的实现

`src/compat/baselib.ts` 的 `checkFeature` 返回 `status: "pass" | "degrade"`、`degradeText`、`fallback`、`advice`。页面据此分三处呈现：

1. 总览页顶部橙色横幅：`当前基础库 X 有 N 项能力不可用` + 升级建议。
2. 单项页红色降级卡片：完整降级文案 + 替代路径 + 升级建议。
3. 点击操作按钮时 `wx.showModal` 弹出同一段降级文案。

降级文案在 `FEATURES[].degradeText` 一处定义，Excel「降级提示」页与页面文案逐字一致，避免两边漂移。

## 八、真机与未覆盖项

- **真机未执行**：需要正式 appid、非个人主体认证、手机号快速验证额度与可用真机。Excel 单列「真机待执行」工作表，本文件不把模拟器结果写成真机结果。
- **`2.9.4` / `2.16.0` 真实运行时未加载**：本机工具包源没有这两个版本的 `wxvpkg`，实测切过去会回落 `3.18.2`。这两个版本的 5 项判定由「同一纯函数 + 工程内 sdk 开关 + vitest 矩阵」覆盖，属于逻辑覆盖而非真实运行时覆盖。
- **订阅消息与分享的真实授权框**：模拟器不弹真实微信授权/会话转发，只能验证代码路径与提示文案。
- **地图瓦片**：模拟器网络与真机存在差异，瓦片加载只作为界面可用性观测，不作性能结论。

## 九、截图索引

`docs/screenshots/` 下：

| 文件 | 内容 |
| --- | --- |
| `01-index-default-real-3.18.2.png` | 真实基础库 3.18.2，五项全通过，无降级横幅 |
| `02-index-override-2.9.4-banner.png` | 模拟 2.9.4，顶部降级横幅「有 3 项能力不可用」 |
| `03-matrix-default-3.18.2.png` | 3 × 5 矩阵（真实 3.18.2 下判定） |
| `04-matrix-override-2.9.4.png` | 3 × 5 矩阵（2.9.4 生效）+ 两条结论入口 |
| `04b-matrix-conclusion.png` | 滚到矩阵页下半部：结论一（按声明 2.9.4）与结论二（按生效版本）并列 |
| `05-feature-phone-degrade-2.9.4.png` | 手机号快速验证降级卡片（文案 + 替代路径） |
| `05b-feature-map-degrade-2.9.4.png` | 地图组件降级卡片 |
| `05c-feature-upload-pass-3.18.2.png` | 文件上传通过态 |
| `06-degrade-modal-phone-2.9.4.png` | 点击后弹窗复述同一段降级文案 |
| `07-index-override-2.16.0-banner.png` | 模拟 2.16.0，仅剩 1 项降级 |
| `08-feature-share-degrade-2.9.4.png` | 分享降级卡片（半屏面板 → 右上角菜单） |
| `09-index-real-lib-3.7.12.png` | 真实基础库 3.7.12 加载成功 |
| `10-index-real-lib-2.30.4.png` | 真实基础库 2.30.4 加载成功 |
| `11-matrix-real-lib-2.30.4.png` | 2.30.4 下的矩阵页 |
| `console-3.18.2.log` | console 全量日志（含 `WeChatLib: 3.18.2`） |
| `console-override-2.9.4.log` | 模拟 2.9.4 下的判定日志 |

## 十、对接点

本工程只做兼容检查，不承载业务。真实会员端（S3-MINI）接入时，把 `FEATURES` 换成本项目实际使用的 `wx.*` 清单与组件清单，`checkFeature` 与页面结构可直接复用；接口侧不需要新增任何后端调用。
