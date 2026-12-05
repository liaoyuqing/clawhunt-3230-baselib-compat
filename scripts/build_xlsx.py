#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成基础库版本兼容记录 Excel（openpyxl）。

数据源与小程序判定逻辑一致：阈值集中写在 src/compat/baselib.ts 的 FEATURES 里，
本脚本逐条镜像同一组常量；改动阈值时两处要一起改，README 有说明。
"""
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

VERSIONS = ["2.9.4", "2.16.0", "3.18.2"]

FEATURES = [
    {
        "id": "phone-number",
        "label": "手机号快速验证",
        "threshold": "2.21.2",
        "probe": "button open-type=getPhoneNumber + bindgetphonenumber",
        "pass_rule": "授权回调返回动态令牌 code，不返回 errMsg 失败",
        "degrade": "当前基础库不支持手机号快速验证的动态令牌授权（需 2.21.2），已降级为旧版加密数据方式，请升级微信后重试",
        "fallback": "旧版 getPhoneNumber 加密数据 + sessionKey 解密链路",
        "doc": "https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/getPhoneNumber.html",
    },
    {
        "id": "map",
        "label": "地图组件",
        "threshold": "2.13.0",
        "probe": "map 组件渲染 + MapContext.moveAlong 轨迹动画",
        "pass_rule": "地图瓦片与 marker 正常显示，moveAlong 触发 interpolatepoint 回调",
        "degrade": "当前基础库不支持地图轨迹平滑移动与插值回调（需 2.13.0），已降级为静态标记点展示，请升级微信后重试",
        "fallback": "静态 marker 展示，不启用 MapContext.moveAlong 动画",
        "doc": "https://developers.weixin.qq.com/miniprogram/dev/component/map.html",
    },
    {
        "id": "subscribe-message",
        "label": "订阅消息",
        "threshold": "2.4.4",
        "probe": "wx.requestSubscribeMessage(tmplIds)",
        "pass_rule": "弹出订阅授权框，回调返回 accept / reject 之一",
        "degrade": "当前基础库不支持订阅消息授权（需 2.4.4），已降级为站内消息角标提示，请升级微信后重试",
        "fallback": "站内消息角标提示，不弹订阅授权框",
        "doc": "https://developers.weixin.qq.com/miniprogram/dev/api/open-api/subscribe-message/wx.requestSubscribeMessage.html",
    },
    {
        "id": "share",
        "label": "分享",
        "threshold": "2.16.0",
        "probe": "page-container 半屏分享面板 + onShareAppMessage",
        "pass_rule": "半屏面板可展开并回传分享结果；onShareAppMessage 返回 title/path",
        "degrade": "当前基础库不支持半屏容器分享面板（需 2.16.0），已降级为右上角菜单转发，请升级微信后重试",
        "fallback": "右上角菜单转发 onShareAppMessage，不使用 page-container 半屏面板",
        "doc": "https://developers.weixin.qq.com/miniprogram/dev/component/page-container.html",
    },
    {
        "id": "upload-file",
        "label": "文件上传",
        "threshold": "1.4.0",
        "probe": "wx.uploadFile + UploadTask.onProgressUpdate",
        "pass_rule": "上传任务返回 statusCode 200，进度回调有 0→100 的递增事件",
        "degrade": "当前基础库不支持文件上传（需 1.4.0），已降级为仅保存本地草稿，请升级微信后重试",
        "fallback": "仅写入本地草稿，不发起网络上传",
        "doc": "https://developers.weixin.qq.com/miniprogram/dev/api/network/upload/wx.uploadFile.html",
    },
]

SCREENSHOTS = {
    ("2.9.4", "phone-number"): "05-feature-phone-degrade-2.9.4.png",
    ("2.9.4", "map"): "05b-feature-map-degrade-2.9.4.png",
    ("2.9.4", "subscribe-message"): "04-matrix-override-2.9.4.png",
    ("2.9.4", "share"): "08-feature-share-degrade-2.9.4.png",
    ("2.9.4", "upload-file"): "04-matrix-override-2.9.4.png",
    ("2.16.0", "phone-number"): "07-index-override-2.16.0-banner.png",
    ("2.16.0", "map"): "07-index-override-2.16.0-banner.png",
    ("2.16.0", "subscribe-message"): "07-index-override-2.16.0-banner.png",
    ("2.16.0", "share"): "07-index-override-2.16.0-banner.png",
    ("2.16.0", "upload-file"): "07-index-override-2.16.0-banner.png",
    ("3.18.2", "phone-number"): "01-index-default-real-3.18.2.png",
    ("3.18.2", "map"): "01-index-default-real-3.18.2.png",
    ("3.18.2", "subscribe-message"): "01-index-default-real-3.18.2.png",
    ("3.18.2", "share"): "01-index-default-real-3.18.2.png",
    ("3.18.2", "upload-file"): "05c-feature-upload-pass-3.18.2.png",
}

HEAD_FILL = PatternFill("solid", fgColor="16233D")
PASS_FILL = PatternFill("solid", fgColor="E6F6EE")
DEGRADE_FILL = PatternFill("solid", fgColor="FDECEC")
HEAD_FONT = Font(color="FFFFFF", bold=True, size=11)
THIN = Side(style="thin", color="D8DEE9")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="top")


def parse(v):
    return tuple(int(x) for x in v.split("."))


def is_at_least(sdk, threshold):
    return parse(sdk) >= parse(threshold)


def style_header(ws, row=1):
    for cell in ws[row]:
        cell.fill = HEAD_FILL
        cell.font = HEAD_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = BORDER
    ws.freeze_panes = "A2"


def build_matrix_sheet(wb):
    ws = wb.create_sheet("检查矩阵")
    headers = ["能力", "阈值", "受检基础库", "判定", "依据 / 观测点", "截图文件名"]
    ws.append(headers)
    for feature in FEATURES:
        for version in VERSIONS:
            passed = is_at_least(version, feature["threshold"])
            ws.append([
                feature["label"],
                feature["threshold"],
                version,
                "通过" if passed else "降级",
                feature["pass_rule"] if passed else feature["degrade"],
                SCREENSHOTS[(version, feature["id"])],
            ])
    style_header(ws)
    widths = [18, 10, 12, 8, 52, 34]
    for idx, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(idx)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.border = BORDER
            cell.alignment = WRAP
        row[3].fill = PASS_FILL if row[3].value == "通过" else DEGRADE_FILL
        row[3].alignment = Alignment(horizontal="center", vertical="center")
    return ws


def build_version_sheet(wb):
    ws = wb.create_sheet("版本与设置依据")
    ws.append(["项目", "取值", "说明"])
    rows = [
        ("工程声明的最低基础库", "2.9.4", "src/compat/baselib.ts 的 BASELIB_MIN 常量（miniprogram/compat/baselib.ts 同步副本），已被页面与测试引用；project.config.json 的 libVersion 仅用于逐版本切换实测"),
        ("最低版本设置依据", "成员端此前按 2.9.4 基线交付（v1 小程序线遗留）", "沿用 S3-MINI 既有基线，本单复核其是否仍成立"),
        ("判定出的能力下限", "2.21.2", "五项检查中阈值最高的一项为手机号快速验证 2.21.2，其余为 2.13.0 / 2.16.0 / 2.4.4 / 1.4.0"),
        ("结论建议", "上调至 2.21.2", "2.9.4 下 5 项中有 3 项需要降级：手机号快速验证、地图组件、分享"),
        ("中间受检版本", "2.16.0", "取最低与最新之间的公开稳定版本，覆盖 map 与 page-container 阈值交界"),
        ("最新受检版本", "3.18.2", "本机开发者工具内置且实测加载成功的最新基础库（WeChatLib 3.18.2，2026.11.30 构建）"),
        ("受检工具", "微信开发者工具（wechatide skill v0.3.11）", "项目窗口模拟器，真实基础库由 project.config.json 的 libVersion 切换"),
        ("阈值数据日期", "2026-12-05", "逐条比对官方文档 API 页的“基础库 X.Y.Z 开始支持”标注"),
        ("真机覆盖", "未执行", "本单无可用真机（见下方限制说明）"),
    ]
    for row in rows:
        ws.append(list(row))
    style_header(ws)
    for width, idx in zip([26, 42, 62], range(1, 4)):
        ws.column_dimensions[get_column_letter(idx)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.border = BORDER
            cell.alignment = WRAP
    return ws


def build_threshold_sheet(wb):
    ws = wb.create_sheet("阈值与来源")
    ws.append(["能力", "最低基础库", "能力探针", "判定通过标准", "官方文档", "核对日期"])
    for feature in FEATURES:
        ws.append([
            feature["label"],
            feature["threshold"],
            feature["probe"],
            feature["pass_rule"],
            feature["doc"],
            "2026-12-05",
        ])
    style_header(ws)
    for width, idx in zip([18, 12, 40, 46, 74, 12], range(1, 7)):
        ws.column_dimensions[get_column_letter(idx)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.border = BORDER
            cell.alignment = WRAP
    return ws


def build_degrade_sheet(wb):
    ws = wb.create_sheet("降级提示")
    ws.append(["能力", "触发版本", "降级文案（与页面逐字一致）", "替代路径", "提示是否生效", "证据"])
    notes = {
        "phone-number": "生效：页面顶部橙色横幅 + 详情页红色降级卡片 + 点击后弹窗提示",
        "map": "生效：详情页降级卡片展示地图降级文案与静态 marker 替代路径",
        "share": "生效：详情页降级卡片展示半屏面板降级文案与右上角菜单替代路径",
    }
    evidence = {
        "phone-number": "02-index-override-2.9.4-banner.png / 06-degrade-modal-phone-2.9.4.png",
        "map": "05b-feature-map-degrade-2.9.4.png",
        "share": "08-feature-share-degrade-2.9.4.png",
    }
    for feature in FEATURES:
        if feature["id"] not in notes:
            continue
        ws.append([
            feature["label"],
            "2.9.4",
            feature["degrade"],
            feature["fallback"],
            notes[feature["id"]],
            evidence[feature["id"]],
        ])
    style_header(ws)
    for width, idx in zip([18, 12, 70, 40, 46, 40], range(1, 7)):
        ws.column_dimensions[get_column_letter(idx)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.border = BORDER
            cell.alignment = WRAP
    return ws


def build_method_sheet(wb):
    ws = wb.create_sheet("实测方法与边界")
    ws.append(["环节", "做法", "结论与边界"])
    rows = [
        ("真实基础库切换", "改写 project.config.json 的 libVersion 后关闭并重开项目窗口，用 console 的 WeChatLib 行与 wx.getAppBaseInfo().SDKVersion 双向核对实际加载版本", "3.18.2 / 2.23.4 / 2.21.2 / 2.16.0 四个版本真实加载成功，判定结果写入 docs/evidence-real/runtime-<ver>.json；2.9.4 注入官方 wxvpkg 后 appservice 起不来（simulator launch failed），该档只能逻辑覆盖"),
        ("低版本判定取证", "页面入口参数 spec=~2.9.4 走同一 checkFeature 代码路径重算，不绕过判定", "这是工程内模拟开关，不是真的把开发者工具切到 2.9.4；页面「来源」字段如实显示 in-app-override"),
        ("单元测试", "vitest 跑 tests/baselib.test.ts，覆盖三版本 × 五项 15 格矩阵与降级文案", "23 个用例全通过（npx vitest run，Tests 23 passed），见 README 命令与 REVIEW.md 输出"),
        ("真机", "需要真机 + 正式 appid + 手机号授权额度", "未执行；Excel 与正文均单列「真机待执行」，未把模拟结果写成真机结果"),
        ("console 检查", "get_simulator_console 抓 error 级输出；automation_evaluate 读回页面 data 核对判定结果", "3.18.2 / 2.23.4 / 2.21.2 / 2.16.0 四档 error 级日志为空，且 pageData 的 realSdk 与生效版本一致"),
    ]
    for row in rows:
        ws.append(list(row))
    style_header(ws)
    for width, idx in zip([18, 60, 76], range(1, 4)):
        ws.column_dimensions[get_column_letter(idx)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.border = BORDER
            cell.alignment = WRAP
    return ws


def build_device_sheet(wb):
    ws = wb.create_sheet("真机待执行")
    ws.append(["能力", "阈值", "真机检查项", "判定标准", "状态", "备注"])
    pending = [
        ("手机号快速验证", "2.21.2", "安卓与 iOS 各一台，点击 getPhoneNumber 按钮", "回调返回 code 且后端换取手机号成功", "待执行", "需正式 appid、非个人主体认证与手机号额度"),
        ("地图组件", "2.13.0", "低版本安卓机打开含 map 的页面，触发 moveAlong", "瓦片渲染完成且 interpolatepoint 回调到达", "待执行", "模拟器无真实瓦片网络环境差异"),
        ("订阅消息", "2.4.4", "点击订阅按钮，观察授权框", "授权框弹出且回调 accept / reject", "待执行", "模拟器不弹真实微信授权框"),
        ("分享", "2.16.0", "调起 page-container 半屏面板并转发", "面板展开且转发卡片标题路径正确", "待执行", "分享链路必须在真实微信会话内验证"),
        ("文件上传", "1.4.0", ">10MB 文件上传 + 弱网超时", "statusCode 200 且进度回调覆盖 0→100", "待执行", "模拟器网络与真机差异大"),
    ]
    for row in pending:
        ws.append(list(row))
    style_header(ws)
    for width, idx in zip([18, 10, 46, 42, 10, 42], range(1, 7)):
        ws.column_dimensions[get_column_letter(idx)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.border = BORDER
            cell.alignment = WRAP
    return ws


def build_screenshot_sheet(wb):
    ws = wb.create_sheet("截图索引")
    ws.append(["文件名", "场景", "对应受检版本", "取证方式", "尺寸"])
    rows = [
        ("01-index-default-real-3.18.2.png", "总览页默认态，五项判定全通过、无降级横幅", "3.18.2", "开发者工具真实基础库", "441x951"),
        ("02-index-override-2.9.4-banner.png", "总览页顶部降级横幅：当前基础库 2.9.4 有 3 项能力不可用", "2.9.4", "工程内模拟开关", "441x951"),
        ("03-matrix-default-3.18.2.png", "3 × 5 矩阵页默认态", "3.18.2", "开发者工具真实基础库", "441x951"),
        ("04-matrix-override-2.9.4.png", "3 × 5 矩阵页，生效版本切到 2.9.4", "2.9.4", "工程内模拟开关", "441x951"),
        ("04b-matrix-conclusion.png", "矩阵页下半部：结论一按声明版本、结论二按生效版本", "2.9.4", "工程内模拟开关", "441x951"),
        ("05-feature-phone-degrade-2.9.4.png", "手机号快速验证降级卡片（文案 + 替代路径 + 升级建议）", "2.9.4", "工程内模拟开关", "441x951"),
        ("05b-feature-map-degrade-2.9.4.png", "地图组件降级卡片", "2.9.4", "工程内模拟开关", "441x951"),
        ("05c-feature-upload-pass-3.18.2.png", "文件上传通过态", "3.18.2", "开发者工具真实基础库", "441x951"),
        ("06-degrade-modal-phone-2.9.4.png", "点击操作按钮后弹窗复述同一段降级文案", "2.9.4", "工程内模拟开关", "441x951"),
        ("07-index-override-2.16.0-banner.png", "总览页切到 2.16.0，仅剩 1 项降级", "2.16.0", "工程内模拟开关", "441x951"),
        ("08-feature-share-degrade-2.9.4.png", "分享降级卡片（半屏面板降级为右上角菜单）", "2.9.4", "工程内模拟开关", "441x951"),
        ("09-index-real-lib-3.7.12.png", "真实基础库切到 3.7.12 后加载成功", "3.7.12", "开发者工具真实基础库", "441x951"),
        ("10-index-real-lib-2.30.4.png", "真实基础库切到 2.30.4 后加载成功", "2.30.4", "开发者工具真实基础库", "441x951"),
        ("11-matrix-real-lib-2.30.4.png", "2.30.4 真实基础库下的矩阵页", "2.30.4", "开发者工具真实基础库", "441x951"),
        ("12-index-real-lib-2.23.4.jpg", "真实基础库 2.23.4（DevTools 官方列表下限）加载成功，五项全通过", "2.23.4", "开发者工具真实基础库", "440x951"),
        ("console-3.18.2.log", "console 日志，含 WeChatLib 3.18.2 与判定结果", "3.18.2", "get_simulator_console", "-"),
        ("console-override-2.9.4.log", "模拟 2.9.4 下的判定日志", "2.9.4", "get_simulator_console", "-"),
    ]
    for row in rows:
        ws.append(list(row))
    style_header(ws)
    for width, idx in zip([38, 66, 14, 26, 12], range(1, 6)):
        ws.column_dimensions[get_column_letter(idx)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.border = BORDER
            cell.alignment = WRAP
    return ws


def main():
    wb = Workbook()
    wb.remove(wb.active)
    build_version_sheet(wb)
    build_matrix_sheet(wb)
    build_threshold_sheet(wb)
    build_degrade_sheet(wb)
    build_method_sheet(wb)
    build_device_sheet(wb)
    build_screenshot_sheet(wb)
    wb.save("docs/baselib-compat-matrix.xlsx")
    print("wrote docs/baselib-compat-matrix.xlsx")
    print("sheets=" + ",".join(ws.title for ws in wb.worksheets))


if __name__ == "__main__":
    main()
