# dsh-lanbao-opensky

蓝宝 OpenSky 桌面助手：把开源桌面 AI Agent [OpenSky](https://github.com/saadkamal/opensky) 以纯蓝宝 npm 插件的方式集成到蓝宝客户端，不改客户端本体代码、不重新打包客户端。

- 侧栏入口：**OpenSky**（order 60）
- 插件页面：`控制台 / 模型与权限 / 使用说明`
- 宿主路由前缀：`/lanbao-opensky/*`（仅本机回环访问）
- 本地数据目录：`~/.dsh/lanbao-opensky/`
  - `data.json`：插件配置（API Key 以明文保存在此文件，权限 `0600`，不回传浏览器）
  - `runtime/`：OpenSky 运行时代码与生产依赖（默认位置）

> OpenSky 采用 MIT 许可证。本插件只通过 npm 插件方式挂载页面与宿主路由，不修改蓝宝客户端；OpenSky 运行时作为独立目录放在本机数据目录中。官方桌面端也作为独立应用安装，由本插件提供检测与启动入口。

## 集成方式

OpenSky 官方应用是独立 Electron 桌面端（语音、悬浮条、工作流等），没有对外本地 HTTP/MCP API。它提供的 headless CLI（`app/headless/cli.js`）可以在不启动 Electron 的情况下：

- 发送文本请求，调用视觉模型理解当前屏幕并操作桌面
- 执行内置本地命令（`open downloads`、`scroll down`、`label ...` 等）
- 通过 `--json` 输出 NDJSON 事件流

本插件调用这个 headless CLI：

1. 宿主为每次请求 `fork` 一个 `lib/runner.cjs` 子进程（在蓝宝 Electron 环境下设置 `ELECTRON_RUN_AS_NODE=1`）。
2. `runner.cjs` 加载运行时中的 `app/headless/cli.js` 并调用 `main()`，把 OpenSky 原本从 `/dev/tty` 读取的终端审批替换为 IPC 审批回调。
3. 宿主解析 stdout 的 NDJSON 事件，把状态/动作/标记/最终回复/错误提供给浏览器端；审批请求在蓝宝控制台显示为审批卡片。
4. 每次请求结束后进程退出；任务历史只保存在宿主内存中，不写磁盘。

### 为什么不做成嵌入式窗口 / 直接控制官方应用

- 官方桌面端没有本地请求 API，也没有 IPC 控制接口；无法从蓝宝页面直接向官方应用投递指令。
- 要提供蓝宝内文本控制台，调用 headless CLI 是上游提供的正式入口。
- 语音、悬浮条、工作流、录屏、编号控件、浏览器命令等仍由官方桌面端提供；插件在「模型与权限」提供启动/打开设置/下载入口。

## 功能

### 控制台

- 文本指令输入框、Enter 发送、Shift+Enter 换行、执行/取消
- 本地快捷命令（不调用模型）：
  - `open downloads` 打开下载文件夹
  - `open finder` 打开 Finder
  - `open browser` 打开 Safari
  - `scroll down` / `scroll up`
  - `label OpenSky` 标记测试
- AI 指令示例（点击只填入输入框）
- 事件时间线：状态、桌面动作批次、标记、审批结果、最终回复
- 审批卡片：逐条展示动作描述与最终键入文本，提供「允许执行 / 拒绝」
- 审批待定时可取消任务
- 错误中文化：未配置模型、拒绝操作、目标变化、屏幕录制失败、macOS 模型键入限制等
- 顶部状态：运行时版本、官方桌面端安装状态、模型服务配置状态

### 模型与权限

- Provider 配置：
  - 自动检测（环境变量）
  - OpenRouter（`OPENROUTER_API_KEY`）
  - Vercel AI Gateway（`AI_GATEWAY_API_KEY`）
  - 自定义 OpenAI 兼容网关（`OPENSKY_CUSTOM_BASE_URL` + 可选 `OPENSKY_CUSTOM_API_KEY`，模型 ID 必填）
  - Ollama（默认 `qwen3-vl:2b-instruct`，无需 Key）
  - ChatGPT（Codex CLI，无需 API Key，需先 `codex login`）
- API Key 输入/清除；已保存状态只显示布尔值，不返回 Key 原文
- 运行时路径设置、状态/版本/缺失文件检测
- 一键安装/修复运行时（`git clone` + `npm install --omit=dev --ignore-scripts`）
- macOS 权限检测：
  - 辅助功能 `AXIsProcessTrusted()`
  - 屏幕录制 `CGPreflightScreenCaptureAccess()`
  - 跳转系统设置对应面板
- 官方桌面端检测、启动、打开设置（`--settings`）、打开下载页
- 打开数据目录 / 运行时目录

### 使用说明

- 两种使用方式、快速开始、审批与目标校验说明
- 上游 CLI 限制说明
- 安全与隐私说明
- 仓库/下载/许可证入口

## 目录结构

```
dsh-lanbao-opensky/
├── package.json
├── cordis.patch.yml
├── tsconfig.json
├── pnpm-workspace.yaml
├── scripts/build.mjs
└── src/
    ├── index.ts                  # 宿主：配置读写、运行时/应用/权限检测、任务与审批路由
    ├── runner.cjs                # 子进程：加载 OpenSky headless CLI，IPC 审批桥
    ├── permcheck.cjs             # 子进程：macOS 权限检测（koffi）
    └── client/
        ├── index.tsx             # main + sidebar.panellist（lanbao-opensky / OpenSky / order 60）
        ├── OpenSkyPage.tsx       # 页面外壳、控制台、任务轮询、审批交互
        ├── SettingsPanel.tsx     # 模型服务、运行时、权限、桌面端、数据与安全
        ├── GuideView.tsx         # 使用说明
        ├── types.ts              # 类型与 Provider 元数据
        ├── utils.ts              # Provider 摘要、错误中文化、事件展示辅助
        ├── api.ts                # 同源 fetch 封装
        ├── icons.tsx             # 图标
        └── styles.ts             # lbos- 前缀样式
```

## 宿主路由

所有路由仅允许本机回环地址访问。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/lanbao-opensky/health` | 健康检查 |
| GET | `/lanbao-opensky/state` | 运行时、桌面端、权限、脱敏设置、最近任务、当前任务 id |
| POST | `/lanbao-opensky/settings` | 保存 provider/model/customBaseUrl/runtimePath/slow/apiKey/clearKey |
| POST | `/lanbao-opensky/run` | 提交文本请求，返回任务 |
| GET | `/lanbao-opensky/job?id=...` | 轮询任务事件、审批与结果 |
| POST | `/lanbao-opensky/approve` | 允许/拒绝某个审批 |
| POST | `/lanbao-opensky/cancel` | 取消正在执行的任务 |
| POST | `/lanbao-opensky/open-app` | 启动官方桌面端（`settings: true` 打开设置） |
| POST | `/lanbao-opensky/open-url` | 打开白名单链接（github/releases/readme/license） |
| POST | `/lanbao-opensky/open-pane` | 打开 macOS/Windows 系统权限面板 |
| POST | `/lanbao-opensky/open-folder` | 打开运行时或数据目录 |
| POST | `/lanbao-opensky/runtime/install` | 安装/修复运行时（`repair: true` 重装依赖） |

## OpenSky 运行时

默认运行时目录：`~/.dsh/lanbao-opensky/runtime`。需要：

- `bin/opensky-cli.js`
- `app/headless/cli.js`
- `node_modules/koffi`
- `package.json`（读取版本号）

本机已预先安装 v0.9.11 的运行时。换机器时可：

1. 打开「模型与权限」→「下载并安装运行时」；或
2. 手动在终端执行（需 Node 22+，本机实测 Node 22.23.4 / Electron 内置 Node 24 均可）：

```sh
git clone --depth 1 https://github.com/saadkamal/opensky.git ~/.dsh/lanbao-opensky/runtime
cd ~/.dsh/lanbao-opensky/runtime
npm install --omit=dev --ignore-scripts --no-audit --no-fund
```

也可以在「模型与权限」里把运行时目录指向本机另一份已安装依赖的 OpenSky 仓库。

## 模型与截图

- 模型请求每一轮都会把当前主屏截图发给所选 Provider。支持视觉输入且支持原生 tool calls 的模型才能驱动桌面操作。
- 仅使用本地快捷命令时不需要 Provider / API Key，也不会上传截图。
- 自定义网关 Base URL 仅支持 `http://` 或 `https://`；OpenSky 自身对非本机/私网地址的 `http://` 有限制，建议使用 `https://`。
- OpenRouter / Vercel 的默认模型 ID 来自上游版本（v0.9.11 的默认值如 `openai/gpt-6.1-terra`）；可在设置中改成你的网关实际模型 ID。

## 权限与审批

- **macOS 屏幕录制**：模型截图（`screencapture`）和审批前的目标区域校验需要。控制台首次触发时系统可能要求授权；授权后如仍显示未授权，重启蓝宝再检测。
- **macOS 辅助功能**：模型点击、滚动、键入等输入需要 `CGEventPost`，需在系统设置 → 隐私与安全性 → 辅助功能中勾选蓝宝。
- **审批**：模型提出的点击、键入、按键、录屏、复制区域等批次会先显示审批卡片。允许后 OpenSky 会记录目标区域和焦点窗口，等待目标恢复后才执行；请在 15 秒内切回目标窗口。目标变化、失焦或用户接管鼠标/键盘时会暂停并放弃该批次。
- **上游限制**（来自 OpenSky headless CLI v0.9.11）：
  - 仅支持文本请求；语音、悬浮条、工作流、编号控件、浏览器命令、录屏、`copy_region` 需要官方桌面端。
  - macOS/Windows 上 CLI 无法读取焦点窗口，因此模型提出的 `type` / `press` 批次会被拒绝；纯点击批次可用，内置本地命令不受影响。
  - 内置 `open` 仅支持固定白名单（Safari/Chrome/Finder/System Settings/桌面/下载/文档/图片/视频等）。
  - 审批卡片中的允许/拒绝按钮在蓝宝窗口内点击后，窗口焦点在蓝宝上；这是 15 秒等待提示存在的原因。

## 安全说明

- API Key 保存在 `~/.dsh/lanbao-opensky/data.json`（`0600`），不上传、不回传浏览器；设置页只显示「已保存 / 环境变量已提供」。
- 子进程通过环境变量把 Key 传给 OpenSky；OpenSky 在启动截图/输入辅助程序前会清除 `*_API_KEY` 环境变量。
- 任务历史只保存在宿主内存中，重启蓝宝后清空。
- 插件路由只监听宿主提供的同源 webServer 并校验回环地址。

## 安装到蓝宝 desktop profile

```sh
cd /Users/gusuqi/云汉/蓝宝harness/dsh-plugins/dsh-lanbao-opensky
pnpm install
pnpm typecheck
pnpm build
```

完全退出蓝宝后安装：

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/蓝宝.app/Contents/MacOS/蓝宝" \
  --expose-internals \
  "/Applications/蓝宝.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js" \
  plugin --profile desktop add "/Users/gusuqi/云汉/蓝宝harness/dsh-plugins/dsh-lanbao-opensky"
```

> 应用改名为「蓝宝」后，`/Applications/蓝宝.app/Contents/Resources/runtime/cli/bin/dsh` 包装脚本仍指向旧的可执行文件名，直接使用上面的 Electron 直调命令即可，不要修改应用包。

启动蓝宝后侧栏出现「OpenSky」。

## 已验证（本机）

- 本地命令 `label OpenSky` 经控制台 → 宿主 → 子进程 → OpenSky → NDJSON → 页面完整成功。
- 未配置模型时发送自然语言请求，页面显示中文「尚未配置模型服务」提示。
- 设置页保存自定义 Provider/模型/Base URL/API Key，确认 `data.json` 权限为 `-rw-------`；清除 Key 后配置恢复为自动检测。
- 用模拟 OpenSky 运行时验证审批卡片「允许执行 / 拒绝」两条链路，允许后任务完成，拒绝后显示「操作已拒绝」且未发送输入。
- 用真实 OpenSky 运行时 + 本地 mock 视觉模型网关验证：真实截图、工具调用解析、真实目标校验与审批卡片展示；点击拒绝对话后任务结束且未向桌面发送输入。
- 页面视觉检查：控制台、模型与权限、使用说明三个页签正常渲染。
