# dsh-lanbao-recruitment

蓝宝招聘工作台插件：在蓝宝客户端里新增一个「招聘工作台」全局面板和侧栏入口。

## 功能

1. **岗位与画像**：维护岗位、JD、招聘人数、六维画像权重（稳定性、工作态度、忠诚度、专业能力、主动性、文化认同）和一面/二面题库；JD 支持 txt/md/docx/pdf 导入。
2. **简历库**：拖拽或选择文件导入，支持 PDF / Word(.docx) / txt / md；自动提取姓名、手机、邮箱、工作年限、教育经历；自动匹配岗位、归类、按模板命名；展示匹配度、六维拆解、命中/缺失关键词。
3. **电话沟通**：选择候选人后计时，按画像缺口推荐问题；记录沟通要点、结论、下一步和下次跟进；支持浏览器语音听写（可用时）。
4. **面试**：一面/二面，面试前按岗位题库和简历缺口生成问题，面试中按时间戳记录，面试后六维打分、总结和结论。
5. **候选人跟进**：阶段看板/表格，推进中候选人每日提醒；记录下次跟进时间、沟通和面试历史。
6. **统计分析**：阶段漏斗、岗位/来源分布、匹配度分布、面试通过率、平均停留天数、近 6 周新增。
7. **飞书提醒**：配置自定义机器人 Webhook，每天定时推送今日面试、待跟进、Offer 和昨日新简历；支持手动测试和立即发送。
8. **AI 协作**：简历匹配、面试评价、沟通总结一键复制结构化提示词，粘贴到左侧对话交给蓝宝分析，再把结论粘回台账。

不改客户端代码、不重新打包；数据只存在本机。

## 架构

```text
招聘工作台页面（React，main + sidebar.panellist）
  ↓ 同源 fetch /lanbao-recruitment/*
插件宿主半边（Node，ctx.webServer）
  ↓ 原子读写
~/.dsh/lanbao-recruitment/data.json
  ├─ resumes/<id>.txt
  └─ resumes/files/<id>.<ext>
  ↓ HTTPS
飞书自定义机器人 Webhook
```

## 数据目录

```text
~/.dsh/lanbao-recruitment/
├── data.json                  # 岗位、候选人、简历元数据、沟通、面试、设置
├── data.backup.<ts>.json      # 导入/迁移前备份
├── data.corrupt.<ts>.json     # 损坏文件的备份
└── resumes/
    ├── <id>.txt               # 提取出的简历文本
    └── files/<id>.<ext>       # 原始文件
```

- `data.json` 与简历文件权限为 `0600`。
- 换机时在「设置 → 数据」导出 JSON，再在新机器导入；简历原件不会打进 JSON，需要一起拷贝 `resumes/` 目录。

## 安装

```sh
cd /Users/gusuqi/云汉/蓝宝harness/dsh-plugins/dsh-lanbao-recruitment
pnpm install
pnpm typecheck
pnpm build
```

完全退出蓝宝后：

```sh
CLI="/Applications/蓝宝.app/Contents/Resources/runtime/cli/bin/dsh"
"$CLI" plugin --profile desktop add /Users/gusuqi/云汉/蓝宝harness/dsh-plugins/dsh-lanbao-recruitment
```

本地路径安装是 `link` 方式，之后改代码只需 `pnpm build`，重启客户端即可加载。

## 使用

1. 启动蓝宝，侧栏出现「招聘工作台」。
2. 先到「岗位与画像」建岗位，粘贴或导入 JD，设置六维权重和题库。
3. 到「简历库」拖入简历；检查自动命名、岗位归类和匹配度，必要时手动调整。
4. 在简历详情点「创建候选人」，到「候选人」推进阶段、设置下次跟进。
5. 电话沟通用「电话沟通」页，面试用「面试」页；记录会自动进入候选人详情。
6. 「设置」里配置飞书 Webhook 和每日提醒时间。

## 飞书 Webhook

- 在飞书群 → 设置 → 群机器人 → 添加「自定义机器人」，复制 Webhook 地址。
- 粘贴到「设置 → 飞书提醒」，保存后点「发送测试消息」验证。
- 每日摘要在设定时间后由宿主定时器发送；如果当天没有面试、待跟进、Offer 和新简历，不发送。
- Webhook 只保存在本机 `data.json`，UI 只显示掩码。

## 简历格式说明

- PDF：用 `unpdf` 提取文本层；扫描件没有文本层时会提示「请粘贴文本或转 Word」，不做 OCR。
- Word(.docx)：解压读取 `word/document.xml`，支持普通段落和表格文字。
- txt/md：UTF-8，检测到乱码时回退 GBK。
- 单个文件上限 20MB。

## AI 协作

首版不直接调用模型网关。各页面的「复制 AI 提示词」会生成包含岗位画像、简历文本、匹配结果、沟通/面试记录的结构化提示词：

- 简历详情 → 复制 AI 匹配提示词
- 面试 → 复制 AI 评价提示词
- 电话沟通 → 复制 AI 总结提示词
- 岗位编辑 → 复制 JD 提取提示词

把提示词粘到蓝宝左侧对话，得到分析后再把结论粘回台账的总结/评价字段。

## 开发

```sh
pnpm typecheck
pnpm build
```

- 宿主半边：`src/index.ts`、`storage.ts`、`resume.ts`、`match.ts`、`feishu.ts`
- 浏览器半边：`src/client/`
- 构建：`scripts/build.mjs`（Node ESM + lazy-CJS 浏览器产物）

## 已知限制

- 电话沟通不录音、不做实时转写；只做计时、问题推荐和手记/浏览器听写。
- 飞书只做 Webhook 推送，不支持反向查询。
- 扫描件 PDF 不做 OCR。
- 本地单用户数据，没有多 HR 共享；多端同步需要接后端。
- 软性维度（态度、忠诚度、主动性、文化认同）是关键词启发式评分，置信度低，必须面试确认。