# dsh-lanbao-pm

蓝宝项目经理工作台（**演示版**）：装在蓝宝客户端里的多项目组合驾驶舱，用于给领导演示项目经理视角的经营与决策功能。

> 演示数据全部为虚构，打包在客户端代码中；不读取生产/安监/流程工作台的数据，不写本机文件，不做增删改和后端接口。

## 演示功能

- **组合总览**：3 个项目的合同/回款/成本/高风险 KPI，项目健康度红黄绿灯，风险 Top5、逾期回款、临期里程碑、逾期行动项；点击项目进入单项目驾驶舱。
- **单项目驾驶舱**：项目进度、里程碑时间线、合同回款、成本与毛利、风险与问题、会议与行动项，以及自动生成的“关注原因”。
- **项目档案**：项目列表、健康度、负责人、阶段、合同额、风险与行动项。
- **进度与里程碑**：里程碑计划/实际日期、进度、状态（已完成/进行中/逾期/未开始）。
- **合同与回款**：业主/分包/采购合同，回款节点（已回款/部分/逾期/待回款），回款率、应收未收、逾期未收。
- **成本**：人工/材料/机械/分包/管理五类成本的预算、实际、承诺、执行率；单项目显示预计毛利。
- **风险与问题**：风险/问题/决策事项，分类（进度/安全/质量/成本/合同/外部），概率×影响评分、等级、责任人、应对措施、状态。
- **会议纪要与行动项**：会议决议和行动项清单，逾期行动项高亮。
- **周报/月报**：选择项目或全部项目、周报/月报和周期，一键生成 Markdown 报告；可编辑、复制、下载 `.md`，带演示历史。
- **演示说明**：5 分钟推荐演示动线。

## 演示数据

- 3 个虚构项目：云汉科创中心项目（绿/健康）、滨江商务区 A 地块（黄/关注）、江宁智能制造产业园（红/预警）
- 13 个里程碑、6 份合同及回款节点、15 条成本、12 条风险/问题、6 场会议、11 条行动项
- 预置 1 条周报历史

## 交互范围

演示版只做演示必需交互：

- 顶部项目选择器切换「全部项目 / 单项目」，联动所有模块
- 总览项目行点击进入驾驶舱
- 风险按等级/状态筛选；会议/行动项切换
- 周报生成、编辑、复制、下载

不做新增/删除/编辑记录、不导入真实 Excel、不写本地数据、不接飞书/OA。

## 安装

```sh
cd /Users/gusuqi/云汉/蓝宝harness/dsh-plugins/dsh-lanbao-pm
pnpm install
pnpm typecheck
pnpm build
```

完全退出蓝宝后安装到 `desktop` profile：

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/蓝宝.app/Contents/MacOS/蓝宝" \
  --expose-internals \
  "/Applications/蓝宝.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js" \
  plugin --profile desktop add "/Users/gusuqi/云汉/蓝宝harness/dsh-plugins/dsh-lanbao-pm"
```

启动蓝宝后，侧栏出现「项目经理」，打开即可按「演示说明」的动线演示。

## 文件

```
src/index.ts                  # 最小宿主占位，无路由
src/client/index.tsx          # main + sidebar.panellist（lanbao-pm / 项目经理）
src/client/PmPage.tsx         # 顶部项目选择器 + 左侧导航 + 内容区
src/client/demoData.ts        # 全部演示数据、派生指标、周报生成
src/client/views.tsx          # 组合总览、驾驶舱、合同、成本、风险、会议、周报、说明
src/client/styles.ts          # lbm- 前缀样式
src/client/components.tsx     # Modal/Tag/Empty/SectionHeader 等
```