# dsh-lanbao-workbench

蓝宝流程工作台插件：在 DeepSeek Harness 中新增一个全局「流程工作台」页面和侧栏入口。

第一版包含：

1. **实时 OA 待办**：插件内置本机 WebSocket 桥，配合自有的「蓝宝 OA 助手」浏览器扩展，读取待办数量、标题、当前节点、单号、时间和附件标记；支持手动刷新、60 秒轮询、点击打开单据。
2. **流程申请目录**：静态打包 72 个 OA 桌面模板、4 个 OA 移动快捷流程、59 个工单服务项，支持系统 Tab、分类、搜索、最近打开；点击在系统浏览器打开官方表单。
3. **发起流程引导**：工作台右上角「发起流程」进入四步向导（选择系统 → 分类 → 流程 → 确认办理）；OA 助手扩展弹窗里也有同一份目录，可直接搜索并发起。
4. **连接引导**：扩展未连接时显示桥地址、配对令牌和操作步骤；登录失效时提示重新登录，不影响目录使用。

不改客户端代码、不重新打包；插件不读取或保存 OA Cookie。

## 架构

```
工作台页面（React，main + sidebar.panellist）
  ↓ 同源 fetch /lanbao-workbench/*
插件宿主半边（Node，ctx.webServer）
  ↓ 本机 WebSocket 127.0.0.1:28110/bridge
蓝宝 OA 助手扩展（MV3，带 OA Cookie）
  ↓ HTTPS
信创 OA（dp.cscec8b.com.cn:28444）
```

- 待办列表：`oa_list_affairs`
- 单据详情：`oa_get_affair_url`（`/service/ctp-affair/affair-center/get-url-and-read/{affairId}`）
- 已阅：`oa_read_affair`（`/service/bpm/operation/read`，只用于知会/传阅类待办）
- 桥只监听 `127.0.0.1`；配对令牌保存在 `~/.dsh/lanbao-workbench/bridge.json`（权限 600）
- 只读 + 已阅：不提交、不同意、不保存草稿；所有已阅操作都要求用户在前端确认

## 安装

### 1. 构建并安装插件

```sh
cd /Users/gusuqi/云汉/蓝宝harness/dsh-plugins/dsh-lanbao-workbench
pnpm install
pnpm typecheck
pnpm build
```

完全退出 DeepSeek Harness 后：

```sh
CLI="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
"$CLI" plugin --profile desktop add /Users/gusuqi/云汉/蓝宝harness/dsh-plugins/dsh-lanbao-workbench
```

本地路径安装是 `link` 方式，之后改代码只需 `pnpm build`，重启客户端即可加载。

### 2. 加载蓝宝 OA 助手扩展

扩展目录：本插件下的 `extension/`（包含 `manifest.json` 的这一层）。

1. Edge 打开 `edge://extensions`，Chrome 打开 `chrome://extensions`。
2. 开启「开发人员模式」。
3. 点「加载解压缩的扩展」，选择 `extension/` 目录。
4. 打开扩展的「设置」页（选项页）。

### 3. 配对并登录

1. 重启 DeepSeek Harness，打开侧栏「流程工作台」。
2. 待办区会显示「蓝宝 OA 助手扩展未连接」，里面有「桥地址」和「配对令牌」，点「复制配对信息」。
3. 粘贴到扩展选项页，保存并连接；状态变为「已连接」。
4. 在扩展所在浏览器登录 OA，工作台会自动刷新待办。

> 登录态属于扩展所在浏览器（Edge/Chrome），不是 Harness 内置 webview。只在内置 webview 登录不会生效。

## 扩展说明

目录：`extension/`

| 文件 | 用途 |
|---|---|
| `manifest.json` | Manifest V3；权限仅 `storage`、`alarms` 和 OA/本机桥 host 权限 |
| `background.js` | 连接本机桥、下发工具调用、心跳重连 |
| `oa.js` | OA 接口：待办列表、单据详情地址、已阅 |
| `popup.html/js` | OA 助手弹窗：流程目录搜索、发起流程、打开待办/登录/设置 |
| `options.html/js` | 桥地址 + 配对令牌、测试连接、状态 |
| `catalog.json` | 与工作台同源的 135 条流程目录（构建时生成） |

扩展不申请 `cookies`、`tabs`、`scripting`，不注入 OA 页面，只做后台请求和弹窗目录；不保存 OA Cookie。

## 工作台使用

- **待办**：显示前 12 条；「刷新」立即拉取；页面可见时每 60 秒轮询；点「打开」取详情地址后在系统浏览器打开，失败回退 OA 待办页。点「已阅」会二次确认后调用 `/service/bpm/operation/read`，适用于知会/传阅类待办。数据来自 OA 待办接口（`/service/ctp-affair/affair-center/affair-selection-info-by-condition-data`），展示该账号全部待办。
- **发起流程**：右上角按钮进入向导，四步选择系统、分类、流程、确认；点「打开办理」在系统浏览器打开官方表单。
- **全局搜索**：搜索框跨三套系统模糊匹配，优先子串命中，其次按字符顺序匹配；支持空格分隔多关键词（如「财务 印章」）。搜索时不受当前 Tab/分类限制，清除后回到当前 Tab；OA 助手弹窗使用同一套规则。
- **目录**：系统 Tab（OA 流程 72 / 快捷流程 4 / 工单服务 59）、分类、最近打开。
- **最近打开**：`localStorage` 保存最多 8 条。

## 目录数据

- 总量：72 + 4 + 59 = 135 条；分类 15 + 1 + 21
- 源数据：`catalog-src/`
- 生成：`pnpm catalog`，同时写入 `src/assets/catalog.json` 和 `extension/catalog.json`
- 校验：数量 72/4/59、分类引用、ID 唯一、HTTPS；超过 400 KB 会失败

已知处理：

- 「云汉数科发文流程」「会议申请审批流程」使用快照中的完整 URL，不按普通公式拼。
- 「中建八局境内承包合同（特殊条款）」以模板树名称修正抓包乱码。
- 工单服务 59 行对应 39 个唯一 `processId`，第一版按目录行展示。

## 本机桥与宿主路由

桥：`127.0.0.1:28110`

| 端点 | 说明 |
|---|---|
| `GET /health` | 桥状态与扩展连接状态 |
| `GET /pairing` | 配对地址与令牌（供扩展选项页手动填写） |
| WS `/bridge` | 扩展 worker 通道；hello 带 token，插件下发 `{t:'tool'}` |

宿主路由（仅本机回环，供工作台同源调用）：

| 路由 | 方法 | 说明 |
|---|---|---|
| `/lanbao-workbench/health` | GET | 插件自身健康 |
| `/lanbao-workbench/status` | GET | 桥、扩展、配对信息 |
| `/lanbao-workbench/pending?size=20&force=1` | GET | 待办列表（宿主缓存 20 秒） |
| `/lanbao-workbench/detail` | POST `{ affairId }` | 单据详情地址 |
| `/lanbao-workbench/process` | POST `{ affairId, action: 'read', confirm: true }` | 已阅（知会/传阅类） |

## 排障

| 现象 | 处理 |
|---|---|
| 待办区「内置待办桥未启动」 | 检查 `127.0.0.1:28110` 是否被其他进程占用；重启 Harness |
| 扩展一直「未连接」 | 确认桥地址、配对令牌与工作台显示一致；扩展选项页点「测试本机桥」 |
| 待办提示登录失效 | 在扩展所在浏览器重新登录 OA，回工作台点「重试连接」 |
| 点待办提示「未取得单据地址」 | 已回退打开 OA 待办页；也可直接在 OA 中打开该单据 |
| 点「发起」没有反应 | 桌面端会调系统浏览器；被拦截时用卡片「复制」按钮复制 URL |
| 宿主路由 403 | 只允许本机回环访问，不要用局域网 IP |

## 已知限制

- 实时待办只覆盖 OA；工单服务目前是目录启动器，不含 DOSM 待办。
- 已接「已阅」；未接同意/不同意/提交/保存草稿/加签等审批操作。
- 未做应用内右侧浏览器/iframe 打开，统一使用系统默认浏览器。
- 打开待办详情会调用 OA 的 `get-url-and-read`，可能将该待办标记为已读（与在 OA 中点击一致）。
- 本机桥端口固定 28110；端口被占用时待办不可用，目录不受影响。
- `/bridge` 有 token 校验，但本机桥和宿主路由不带额外鉴权；不要把 28110 或宿主路由暴露到网络。