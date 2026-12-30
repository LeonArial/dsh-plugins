/**
 * 项目经理工作台演示数据。全部为虚构项目/人员/金额，仅用于汇报演示。
 * 数据打包在浏览器半边，不读其他工作台、不写磁盘。
 */

export type Health = 'good' | 'watch' | 'risk'
export type MilestoneStatus = 'done' | 'in_progress' | 'overdue' | 'upcoming'
export type PaymentStatus = 'received' | 'partial' | 'overdue' | 'pending'
export type RiskLevel = 'high' | 'medium' | 'low'
export type RiskStatus = 'open' | 'mitigating' | 'closed'
export type ActionStatus = 'open' | 'in_progress' | 'done' | 'overdue'

export interface DemoProject {
  id: string
  name: string
  code: string
  manager: string
  ownerUnit: string
  location: string
  status: string
  stage: string
  startDate: string
  endDate: string
  progress: number
  plannedProgress: number
  contractAmount: number
  receivedAmount: number
  costBudget: number
  costActual: number
  laborOnSite: number
  health: Health
  summary: string
}

export interface Milestone {
  id: string
  projectId: string
  name: string
  type: string
  planDate: string
  actualDate: string
  status: MilestoneStatus
  progress: number
  weight: number
}

export interface PaymentNode {
  id: string
  name: string
  amount: number
  dueDate: string
  receivedAmount: number
  receivedDate: string
  status: PaymentStatus
}

export interface Contract {
  id: string
  projectId: string
  name: string
  code: string
  type: 'owner' | 'subcontract' | 'purchase'
  counterparty: string
  amount: number
  signedDate: string
  status: string
  owner: string
  payments: PaymentNode[]
}

export interface CostItem {
  id: string
  projectId: string
  category: 'labor' | 'material' | 'machinery' | 'subcontract' | 'management'
  name: string
  budget: number
  actual: number
  committed: number
  month: string
}

export interface RiskItem {
  id: string
  projectId: string
  kind: 'risk' | 'issue' | 'decision'
  category: 'schedule' | 'safety' | 'quality' | 'cost' | 'contract' | 'external'
  title: string
  description: string
  probability: number
  impact: number
  level: RiskLevel
  owner: string
  dueDate: string
  status: RiskStatus
  mitigation: string
}

export interface ActionItem {
  id: string
  projectId: string
  meetingId: string
  title: string
  owner: string
  dueDate: string
  status: ActionStatus
  result: string
}

export interface Meeting {
  id: string
  projectId: string
  title: string
  type: string
  date: string
  attendees: string
  content: string
  decisions: string
  actions?: ActionItem[]
}

export interface ReportRecord {
  id: string
  projectId: string
  type: 'weekly' | 'monthly'
  period: string
  title: string
  content: string
  createdAt: string
}

export const HEALTH_LABELS: Record<Health, string> = {
  good: '健康',
  watch: '关注',
  risk: '预警',
}

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  done: '已完成',
  in_progress: '进行中',
  overdue: '已逾期',
  upcoming: '未开始',
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  received: '已回款',
  partial: '部分回款',
  overdue: '逾期未收',
  pending: '待回款',
}

export const CONTRACT_TYPE_LABELS: Record<Contract['type'], string> = {
  owner: '业主合同',
  subcontract: '分包合同',
  purchase: '采购合同',
}

export const COST_LABELS: Record<CostItem['category'], string> = {
  labor: '人工',
  material: '材料',
  machinery: '机械',
  subcontract: '分包',
  management: '管理',
}

export const RISK_KIND_LABELS: Record<RiskItem['kind'], string> = {
  risk: '风险',
  issue: '问题',
  decision: '决策事项',
}

export const RISK_CATEGORY_LABELS: Record<RiskItem['category'], string> = {
  schedule: '进度',
  safety: '安全',
  quality: '质量',
  cost: '成本',
  contract: '合同',
  external: '外部',
}

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  high: '高风险',
  medium: '中风险',
  low: '低风险',
}

export const RISK_STATUS_LABELS: Record<RiskStatus, string> = {
  open: '待处理',
  mitigating: '应对中',
  closed: '已关闭',
}

export const ACTION_STATUS_LABELS: Record<ActionStatus, string> = {
  open: '待办',
  in_progress: '进行中',
  done: '已完成',
  overdue: '已逾期',
}

export const projects: DemoProject[] = [
  {
    id: 'p1',
    name: '云汉科创中心项目',
    code: 'YH-KC-2026',
    manager: '顾经理',
    ownerUnit: '云汉科技集团',
    location: '南京市江北新区',
    status: '在建',
    stage: '主体结构 / 机电安装',
    startDate: '2026-03-01',
    endDate: '2027-06-30',
    progress: 62,
    plannedProgress: 60,
    contractAmount: 286000000,
    receivedAmount: 168000000,
    costBudget: 182000000,
    costActual: 118000000,
    laborOnSite: 186,
    health: 'good',
    summary: '主体结构按计划推进，回款正常，成本受控；重点关注机电预留预埋和幕墙穿插。',
  },
  {
    id: 'p2',
    name: '滨江商务区 A 地块',
    code: 'BJ-A-2026',
    manager: '李经理',
    ownerUnit: '滨江置业',
    location: '南京市建邺区',
    status: '在建',
    stage: '幕墙 / 机电安装',
    startDate: '2025-11-01',
    endDate: '2027-03-31',
    progress: 48,
    plannedProgress: 56,
    contractAmount: 198000000,
    receivedAmount: 92000000,
    costBudget: 128000000,
    costActual: 72000000,
    laborOnSite: 142,
    health: 'watch',
    summary: '幕墙进度滞后，业主节点回款逾期；成本基本可控，需重点盯幕墙和回款。',
  },
  {
    id: 'p3',
    name: '江宁智能制造产业园',
    code: 'JN-ZN-2026',
    manager: '王经理',
    ownerUnit: '江宁产投',
    location: '南京市江宁区',
    status: '在建',
    stage: '地下室 / 主体结构',
    startDate: '2026-01-15',
    endDate: '2027-08-31',
    progress: 35,
    plannedProgress: 48,
    contractAmount: 156000000,
    receivedAmount: 43000000,
    costBudget: 104000000,
    costActual: 52000000,
    laborOnSite: 96,
    health: 'risk',
    summary: '地下室结构滞后，成本已超预算执行节奏，业主付款节点逾期，风险集中。',
  },
]

export const milestones: Milestone[] = [
  { id: 'm1', projectId: 'p1', name: '桩基工程完成', type: '基础', planDate: '2026-05-20', actualDate: '2026-05-18', status: 'done', progress: 100, weight: 1 },
  { id: 'm2', projectId: 'p1', name: '地下室结构封顶', type: '主体', planDate: '2026-09-15', actualDate: '2026-09-12', status: 'done', progress: 100, weight: 2 },
  { id: 'm3', projectId: 'p1', name: '1#楼主体结构封顶', type: '主体', planDate: '2026-12-30', actualDate: '', status: 'in_progress', progress: 82, weight: 3 },
  { id: 'm4', projectId: 'p1', name: '幕墙工程进场', type: '专业', planDate: '2027-01-15', actualDate: '', status: 'upcoming', progress: 0, weight: 1 },
  { id: 'm5', projectId: 'p1', name: '竣工预验收', type: '验收', planDate: '2027-06-15', actualDate: '', status: 'upcoming', progress: 0, weight: 2 },
  { id: 'm6', projectId: 'p2', name: '主体结构封顶', type: '主体', planDate: '2026-10-30', actualDate: '2026-11-08', status: 'done', progress: 100, weight: 3 },
  { id: 'm7', projectId: 'p2', name: '幕墙工程完成', type: '专业', planDate: '2026-12-15', actualDate: '', status: 'overdue', progress: 40, weight: 2 },
  { id: 'm8', projectId: 'p2', name: '机电安装完成', type: '专业', planDate: '2027-02-28', actualDate: '', status: 'in_progress', progress: 55, weight: 2 },
  { id: 'm9', projectId: 'p2', name: '竣工验收', type: '验收', planDate: '2027-03-31', actualDate: '', status: 'upcoming', progress: 0, weight: 2 },
  { id: 'm10', projectId: 'p3', name: '地下室结构封顶', type: '主体', planDate: '2026-11-30', actualDate: '', status: 'overdue', progress: 70, weight: 3 },
  { id: 'm11', projectId: 'p3', name: '主体结构封顶', type: '主体', planDate: '2027-01-31', actualDate: '', status: 'in_progress', progress: 35, weight: 3 },
  { id: 'm12', projectId: 'p3', name: '机电安装进场', type: '专业', planDate: '2027-02-20', actualDate: '', status: 'upcoming', progress: 0, weight: 1 },
  { id: 'm13', projectId: 'p3', name: '竣工验收', type: '验收', planDate: '2027-08-31', actualDate: '', status: 'upcoming', progress: 0, weight: 2 },
]

export const contracts: Contract[] = [
  {
    id: 'c1', projectId: 'p1', name: '云汉科创中心施工总承包合同', code: 'YH-KC-EPC-01', type: 'owner',
    counterparty: '云汉科技集团', amount: 286000000, signedDate: '2026-02-20', status: '履行中', owner: '顾经理',
    payments: [
      { id: 'c1-1', name: '预付款', amount: 57200000, dueDate: '2026-03-05', receivedAmount: 57200000, receivedDate: '2026-03-04', status: 'received' },
      { id: 'c1-2', name: '基础完成节点', amount: 42900000, dueDate: '2026-06-10', receivedAmount: 42900000, receivedDate: '2026-06-12', status: 'received' },
      { id: 'c1-3', name: '主体封顶节点', amount: 67900000, dueDate: '2026-10-20', receivedAmount: 67900000, receivedDate: '2026-10-18', status: 'received' },
      { id: 'c1-4', name: '装修阶段节点', amount: 59400000, dueDate: '2027-02-28', receivedAmount: 0, receivedDate: '', status: 'pending' },
      { id: 'c1-5', name: '竣工结算节点', amount: 58600000, dueDate: '2027-07-15', receivedAmount: 0, receivedDate: '', status: 'pending' },
    ],
  },
  {
    id: 'c2', projectId: 'p1', name: '主体结构劳务分包合同', code: 'YH-KC-LW-02', type: 'subcontract',
    counterparty: '中建八局主体劳务队', amount: 18600000, signedDate: '2026-06-01', status: '履行中', owner: '顾经理',
    payments: [
      { id: 'c2-1', name: '预付款', amount: 3720000, dueDate: '2026-06-15', receivedAmount: 3720000, receivedDate: '2026-06-14', status: 'received' },
      { id: 'c2-2', name: '主体 50% 节点', amount: 7440000, dueDate: '2026-10-30', receivedAmount: 7440000, receivedDate: '2026-10-29', status: 'received' },
      { id: 'c2-3', name: '封顶节点', amount: 7440000, dueDate: '2027-01-10', receivedAmount: 0, receivedDate: '', status: 'pending' },
    ],
  },
  {
    id: 'c3', projectId: 'p2', name: '滨江商务区 A 地块施工总承包合同', code: 'BJ-A-EPC-01', type: 'owner',
    counterparty: '滨江置业', amount: 198000000, signedDate: '2025-10-15', status: '履行中', owner: '李经理',
    payments: [
      { id: 'c3-1', name: '预付款', amount: 39600000, dueDate: '2025-11-05', receivedAmount: 39600000, receivedDate: '2025-11-04', status: 'received' },
      { id: 'c3-2', name: '基础完成节点', amount: 39600000, dueDate: '2026-05-20', receivedAmount: 39600000, receivedDate: '2026-05-22', status: 'received' },
      { id: 'c3-3', name: '主体封顶节点', amount: 39600000, dueDate: '2026-12-10', receivedAmount: 12800000, receivedDate: '2026-12-12', status: 'partial' },
      { id: 'c3-4', name: '竣工结算节点', amount: 39600000, dueDate: '2027-04-15', receivedAmount: 0, receivedDate: '', status: 'pending' },
      { id: 'c3-5', name: '质保金节点', amount: 39600000, dueDate: '2027-09-30', receivedAmount: 0, receivedDate: '', status: 'pending' },
    ],
  },
  {
    id: 'c4', projectId: 'p2', name: '幕墙工程分包合同', code: 'BJ-A-MQ-03', type: 'subcontract',
    counterparty: '江河幕墙工程公司', amount: 26800000, signedDate: '2026-07-10', status: '履行中', owner: '李经理',
    payments: [
      { id: 'c4-1', name: '预付款', amount: 5360000, dueDate: '2026-07-20', receivedAmount: 5360000, receivedDate: '2026-07-18', status: 'received' },
      { id: 'c4-2', name: '幕墙完成 50%', amount: 8040000, dueDate: '2026-11-30', receivedAmount: 4020000, receivedDate: '2026-12-02', status: 'overdue' },
      { id: 'c4-3', name: '幕墙验收', amount: 13400000, dueDate: '2027-01-20', receivedAmount: 0, receivedDate: '', status: 'pending' },
    ],
  },
  {
    id: 'c5', projectId: 'p3', name: '江宁智能制造产业园施工总承包合同', code: 'JN-ZN-EPC-01', type: 'owner',
    counterparty: '江宁产投', amount: 156000000, signedDate: '2026-01-05', status: '履行中', owner: '王经理',
    payments: [
      { id: 'c5-1', name: '预付款', amount: 31200000, dueDate: '2026-01-20', receivedAmount: 31200000, receivedDate: '2026-01-19', status: 'received' },
      { id: 'c5-2', name: '基础完成节点', amount: 23400000, dueDate: '2026-09-30', receivedAmount: 11800000, receivedDate: '2026-10-08', status: 'overdue' },
      { id: 'c5-3', name: '主体封顶节点', amount: 31200000, dueDate: '2027-02-15', receivedAmount: 0, receivedDate: '', status: 'pending' },
      { id: 'c5-4', name: '竣工结算节点', amount: 46800000, dueDate: '2027-09-30', receivedAmount: 0, receivedDate: '', status: 'pending' },
      { id: 'c5-5', name: '质保金节点', amount: 23400000, dueDate: '2028-09-30', receivedAmount: 0, receivedDate: '', status: 'pending' },
    ],
  },
  {
    id: 'c6', projectId: 'p3', name: '土方及基坑支护分包合同', code: 'JN-ZN-TF-02', type: 'subcontract',
    counterparty: '金陵土方工程队', amount: 14200000, signedDate: '2026-02-10', status: '履行中', owner: '王经理',
    payments: [
      { id: 'c6-1', name: '预付款', amount: 2840000, dueDate: '2026-02-20', receivedAmount: 2840000, receivedDate: '2026-02-19', status: 'received' },
      { id: 'c6-2', name: '基坑验收节点', amount: 5680000, dueDate: '2026-08-30', receivedAmount: 2840000, receivedDate: '2026-09-02', status: 'partial' },
      { id: 'c6-3', name: '结算节点', amount: 5680000, dueDate: '2027-01-31', receivedAmount: 0, receivedDate: '', status: 'pending' },
    ],
  },
]

export const costs: CostItem[] = [
  { id: 'cost1', projectId: 'p1', category: 'labor', name: '主体及砌体人工', budget: 42000000, actual: 27000000, committed: 39000000, month: '2026-12' },
  { id: 'cost2', projectId: 'p1', category: 'material', name: '钢筋、混凝土及周转材', budget: 68000000, actual: 45000000, committed: 62000000, month: '2026-12' },
  { id: 'cost3', projectId: 'p1', category: 'machinery', name: '塔吊、施工电梯及机械', budget: 18000000, actual: 11000000, committed: 16500000, month: '2026-12' },
  { id: 'cost4', projectId: 'p1', category: 'subcontract', name: '专业分包', budget: 38000000, actual: 25000000, committed: 35000000, month: '2026-12' },
  { id: 'cost5', projectId: 'p1', category: 'management', name: '项目管理及临设', budget: 16000000, actual: 10000000, committed: 14500000, month: '2026-12' },
  { id: 'cost6', projectId: 'p2', category: 'labor', name: '主体及安装人工', budget: 28000000, actual: 16000000, committed: 26000000, month: '2026-12' },
  { id: 'cost7', projectId: 'p2', category: 'material', name: '钢筋、混凝土及幕墙材料', budget: 42000000, actual: 23000000, committed: 39000000, month: '2026-12' },
  { id: 'cost8', projectId: 'p2', category: 'machinery', name: '机械及吊装', budget: 14000000, actual: 8000000, committed: 12800000, month: '2026-12' },
  { id: 'cost9', projectId: 'p2', category: 'subcontract', name: '幕墙及机电分包', budget: 30000000, actual: 18000000, committed: 28000000, month: '2026-12' },
  { id: 'cost10', projectId: 'p2', category: 'management', name: '项目管理及临设', budget: 14000000, actual: 7000000, committed: 12500000, month: '2026-12' },
  { id: 'cost11', projectId: 'p3', category: 'labor', name: '土方及主体人工', budget: 22000000, actual: 12000000, committed: 21000000, month: '2026-12' },
  { id: 'cost12', projectId: 'p3', category: 'material', name: '钢筋、混凝土', budget: 36000000, actual: 18000000, committed: 33000000, month: '2026-12' },
  { id: 'cost13', projectId: 'p3', category: 'machinery', name: '桩基及土方机械', budget: 12000000, actual: 7000000, committed: 11500000, month: '2026-12' },
  { id: 'cost14', projectId: 'p3', category: 'subcontract', name: '基坑支护及劳务分包', budget: 22000000, actual: 10000000, committed: 20500000, month: '2026-12' },
  { id: 'cost15', projectId: 'p3', category: 'management', name: '项目管理及临设', budget: 12000000, actual: 5000000, committed: 11000000, month: '2026-12' },
]

export const risks: RiskItem[] = [
  { id: 'r1', projectId: 'p1', kind: 'risk', category: 'schedule', title: '主体结构劳动力不足', description: '木工班组缺员 7 人，可能影响 1#楼封顶节点。', probability: 3, impact: 3, level: 'medium', owner: '顾经理', dueDate: '2026-12-28', status: 'mitigating', mitigation: '协调劳务公司增补 10 人，调整流水段。' },
  { id: 'r2', projectId: 'p1', kind: 'issue', category: 'quality', title: '机电预留预埋偏差', description: '3 层局部机电预留洞位置偏差，需复核。', probability: 2, impact: 2, level: 'low', owner: '李工', dueDate: '2026-12-26', status: 'open', mitigation: 'BIM 复核后统一整改。' },
  { id: 'r3', projectId: 'p1', kind: 'risk', category: 'contract', title: '装修阶段回款审批周期', description: '下笔 5940 万节点款需提前准备计量资料。', probability: 2, impact: 3, level: 'low', owner: '顾经理', dueDate: '2027-02-20', status: 'open', mitigation: '提前一个月完成计量和业主确认。' },
  { id: 'r4', projectId: 'p2', kind: 'risk', category: 'schedule', title: '幕墙进度滞后 15 天', description: '幕墙预埋件偏差返工，现场安装进度 40%，已逾期。', probability: 4, impact: 4, level: 'high', owner: '李经理', dueDate: '2026-12-31', status: 'mitigating', mitigation: '增加 2 个安装班组，夜间施工审批，重新排产。' },
  { id: 'r5', projectId: 'p2', kind: 'decision', category: 'contract', title: '业主节点回款逾期', description: '主体封顶节点 3960 万仅回 1280 万，逾期未收 2680 万。', probability: 5, impact: 4, level: 'high', owner: '李经理', dueDate: '2026-12-28', status: 'open', mitigation: '本周约谈业主财务，提交计量资料并申请专项付款。' },
  { id: 'r6', projectId: 'p2', kind: 'issue', category: 'quality', title: '机电管线碰撞', description: '地下室管综碰撞 6 处，需设计确认。', probability: 3, impact: 3, level: 'medium', owner: '赵工', dueDate: '2027-01-10', status: 'open', mitigation: 'BIM 管综优化后出变更。' },
  { id: 'r7', projectId: 'p2', kind: 'risk', category: 'safety', title: '幕墙高处作业风险', description: '吊篮作业和高处安装交叉，存在坠落风险。', probability: 4, impact: 4, level: 'high', owner: '李经理', dueDate: '2026-12-30', status: 'mitigating', mitigation: '专项方案、每日班前检查、增加安全员旁站。' },
  { id: 'r8', projectId: 'p3', kind: 'risk', category: 'schedule', title: '地下室结构滞后 23 天', description: '地下室封顶节点已逾期，进度仅 70%。', probability: 3, impact: 5, level: 'high', owner: '王经理', dueDate: '2027-01-15', status: 'mitigating', mitigation: '增加模板和钢筋班组，分两班施工。' },
  { id: 'r9', projectId: 'p3', kind: 'risk', category: 'cost', title: '成本实际支出超节奏', description: '实际成本 5200 万，预算执行率 50%，高于进度 35%。', probability: 4, impact: 4, level: 'high', owner: '王经理', dueDate: '2027-01-20', status: 'open', mitigation: '复盘成本科目，压降非必要支出，重新做月度资金计划。' },
  { id: 'r10', projectId: 'p3', kind: 'risk', category: 'safety', title: '深基坑监测数据异常', description: '南侧监测点累计位移接近预警值。', probability: 3, impact: 5, level: 'high', owner: '王经理', dueDate: '2026-12-25', status: 'open', mitigation: '加密监测频率，组织专家论证，必要时暂停南侧作业。' },
  { id: 'r11', projectId: 'p3', kind: 'decision', category: 'contract', title: '业主基础节点付款逾期', description: '基础节点 2340 万仅回 1180 万，逾期 1160 万。', probability: 5, impact: 4, level: 'high', owner: '王经理', dueDate: '2026-12-27', status: 'open', mitigation: '发正式催款函，约谈业主，暂停非关键工序。' },
  { id: 'r12', projectId: 'p3', kind: 'issue', category: 'quality', title: '混凝土养护不到位', description: '地下室顶板局部养护不足，已要求整改。', probability: 2, impact: 2, level: 'low', owner: '张工', dueDate: '2026-12-26', status: 'closed', mitigation: '已覆盖薄膜并安排专人养护。' },
]

export const meetings: Meeting[] = [
  { id: 'mt1', projectId: 'p1', title: '第 12 次项目例会', type: '项目例会', date: '2026-12-18', attendees: '顾经理、王经理、李工、各分包负责人', content: '检查 1#楼主体结构进度、砌体穿插和机电预留预埋情况。', decisions: '1. 1#楼 12 月 30 日前完成封顶；2. 劳务队增补木工 10 人；3. 机电预留问题本周完成复核。' },
  { id: 'mt2', projectId: 'p1', title: '监理例会（12 月）', type: '监理例会', date: '2026-12-15', attendees: '总监理工程师、顾经理、各专业工程师', content: '检查现场质量、安全和资料同步情况。', decisions: '1. 完成幕墙预埋件复核；2. 装修阶段回款资料提前准备；3. 冬季施工防滑措施落实。' },
  { id: 'mt3', projectId: 'p2', title: '幕墙进度专题协调会', type: '专题会', date: '2026-12-20', attendees: '李经理、江河幕墙、监理、总包生产经理', content: '幕墙已滞后 15 天，分析预埋件返工和材料到场影响。', decisions: '1. 增加 2 个安装班组；2. 12 月 25 日前完成材料补货；3. 每日报安装进度。' },
  { id: 'mt4', projectId: 'p2', title: '监理例会（12 月）', type: '监理例会', date: '2026-12-16', attendees: '总监理工程师、李经理、业主代表', content: '检查主体封顶后机电和幕墙穿插。', decisions: '1. 机电管线碰撞 6 处出设计变更；2. 业主回款节点本周对接；3. 幕墙吊篮专项检查。' },
  { id: 'mt5', projectId: 'p3', title: '进度纠偏专题会', type: '专题会', date: '2026-12-21', attendees: '王经理、生产经理、木工/钢筋班组、监理', content: '地下室结构滞后 23 天，分析劳动力和材料影响。', decisions: '1. 增加班组分两班施工；2. 每周更新纠偏计划；3. 南侧基坑监测加密。' },
  { id: 'mt6', projectId: 'p3', title: '业主协调会', type: '专题会', date: '2026-12-19', attendees: '王经理、业主代表、监理', content: '沟通基础节点回款逾期和现场进度。', decisions: '1. 业主 12 月 27 日前支付部分节点款；2. 总包提交赶工计划；3. 暂停非关键工序。' },
]

export const actions: ActionItem[] = [
  { id: 'a1', projectId: 'p1', meetingId: 'mt1', title: '协调劳务队增补木工 10 人', owner: '顾经理', dueDate: '2026-12-22', status: 'in_progress', result: '已到 3 人，剩余 7 人本周到' },
  { id: 'a2', projectId: 'p1', meetingId: 'mt1', title: '完成 1#楼机电预留复核', owner: '李工', dueDate: '2026-12-24', status: 'open', result: '' },
  { id: 'a3', projectId: 'p1', meetingId: 'mt2', title: '准备装修阶段回款计量资料', owner: '顾经理', dueDate: '2026-12-31', status: 'open', result: '' },
  { id: 'a4', projectId: 'p2', meetingId: 'mt3', title: '幕墙增加 2 个安装班组', owner: '李经理', dueDate: '2026-12-24', status: 'in_progress', result: '已联系，24 日进场' },
  { id: 'a5', projectId: 'p2', meetingId: 'mt3', title: '完成幕墙材料补货', owner: '周工', dueDate: '2026-12-25', status: 'open', result: '' },
  { id: 'a6', projectId: 'p2', meetingId: 'mt4', title: '业主节点回款专项对接', owner: '李经理', dueDate: '2026-12-21', status: 'overdue', result: '等待业主财务回复' },
  { id: 'a7', projectId: 'p2', meetingId: 'mt4', title: '机电管线碰撞出设计变更', owner: '赵工', dueDate: '2027-01-10', status: 'open', result: '' },
  { id: 'a8', projectId: 'p3', meetingId: 'mt5', title: '地下室结构增加班组分两班施工', owner: '王经理', dueDate: '2026-12-22', status: 'overdue', result: '班组已进场，待今晚确认产量' },
  { id: 'a9', projectId: 'p3', meetingId: 'mt5', title: '加密南侧基坑监测', owner: '张工', dueDate: '2026-12-24', status: 'in_progress', result: '已增加到每日 2 次' },
  { id: 'a10', projectId: 'p3', meetingId: 'mt6', title: '向业主发正式催款函', owner: '王经理', dueDate: '2026-12-24', status: 'open', result: '' },
  { id: 'a11', projectId: 'p3', meetingId: 'mt6', title: '提交赶工计划和资金计划', owner: '王经理', dueDate: '2026-12-26', status: 'open', result: '' },
]

for (const meeting of meetings) {
  meeting.actions = actions.filter(action => action.meetingId === meeting.id)
}

export const reportHistory: ReportRecord[] = [
  {
    id: 'rep1',
    projectId: 'p1',
    type: 'weekly',
    period: '2026-12-15 ~ 2026-12-21',
    title: '云汉科创中心项目周报（2026-12-15 ~ 2026-12-21）',
    content: '（预置演示周报，可在周报页重新生成覆盖）',
    createdAt: '2026-12-21 18:00',
  },
]

export function projectById(id: string): DemoProject | undefined {
  return projects.find(project => project.id === id)
}

export function allPayments(): Array<PaymentNode & { contractId: string; projectId: string; contractName: string }> {
  return contracts.flatMap(contract => contract.payments.map(payment => ({
    ...payment,
    contractId: contract.id,
    projectId: contract.projectId,
    contractName: contract.name,
  })))
}

export function contractStats(projectId: string | null) {
  const list = projectId ? contracts.filter(contract => contract.projectId === projectId) : contracts
  const total = list.reduce((sum, contract) => sum + contract.amount, 0)
  const payments = list.flatMap(contract => contract.payments)
  const received = payments.reduce((sum, payment) => sum + payment.receivedAmount, 0)
  const receivable = Math.max(0, total - received)
  const overdueAmount = payments.filter(payment => payment.status === 'overdue').reduce((sum, payment) => sum + Math.max(0, payment.amount - payment.receivedAmount), 0)
  const overdueCount = payments.filter(payment => payment.status === 'overdue').length
  return { total, received, receivable, overdueAmount, overdueCount, rate: total > 0 ? Math.round((received / total) * 100) : 0 }
}

export function costStats(projectId: string | null) {
  const list = projectId ? costs.filter(item => item.projectId === projectId) : costs
  const budget = list.reduce((sum, item) => sum + item.budget, 0)
  const actual = list.reduce((sum, item) => sum + item.actual, 0)
  const committed = list.reduce((sum, item) => sum + item.committed, 0)
  return {
    budget,
    actual,
    committed,
    variance: budget - actual,
    execution: budget > 0 ? Math.round((actual / budget) * 100) : 0,
  }
}

export function riskScore(probability: number, impact: number): number {
  return Math.max(1, Math.min(5, probability)) * Math.max(1, Math.min(5, impact))
}

export function riskLevel(probability: number, impact: number): RiskLevel {
  const score = riskScore(probability, impact)
  if (score >= 15) return 'high'
  if (score >= 8) return 'medium'
  return 'low'
}

export function projectMetrics(project: DemoProject) {
  const contract = contractStats(project.id)
  const cost = costStats(project.id)
  const projectMilestones = milestones.filter(item => item.projectId === project.id)
  const milestoneDone = projectMilestones.filter(item => item.status === 'done').length
  const overdueMilestones = projectMilestones.filter(item => item.status === 'overdue').length
  const projectRisks = risks.filter(item => item.projectId === project.id)
  const highRisks = projectRisks.filter(item => item.level === 'high' && item.status !== 'closed').length
  const projectActions = actions.filter(item => item.projectId === project.id)
  const overdueActions = projectActions.filter(item => item.status === 'overdue').length
  const openActions = projectActions.filter(item => item.status !== 'done').length
  const grossProfit = project.contractAmount - cost.budget
  return {
    contract,
    cost,
    milestoneDone,
    milestoneCount: projectMilestones.length,
    overdueMilestones,
    highRisks,
    openRisks: projectRisks.filter(item => item.status !== 'closed').length,
    overdueActions,
    openActions,
    grossProfit,
    costVarianceRate: project.contractAmount > 0 ? Math.round((grossProfit / project.contractAmount) * 1000) / 10 : 0,
  }
}

export function portfolioSummary() {
  const contract = contractStats(null)
  const cost = costStats(null)
  const highRisks = risks.filter(item => item.level === 'high' && item.status !== 'closed').length
  const overdueActions = actions.filter(item => item.status === 'overdue').length
  const overdueMilestones = milestones.filter(item => item.status === 'overdue').length
  return {
    projectCount: projects.length,
    activeCount: projects.filter(project => project.status === '在建').length,
    contract,
    cost,
    highRisks,
    overdueActions,
    overdueMilestones,
    healthCounts: {
      good: projects.filter(project => project.health === 'good').length,
      watch: projects.filter(project => project.health === 'watch').length,
      risk: projects.filter(project => project.health === 'risk').length,
    },
  }
}

export function healthReasons(project: DemoProject): string[] {
  const metrics = projectMetrics(project)
  const reasons: string[] = []
  if (metrics.overdueMilestones > 0) reasons.push(`${metrics.overdueMilestones} 个里程碑逾期`)
  if (metrics.contract.overdueAmount > 0) reasons.push(`逾期回款 ${formatWan(metrics.contract.overdueAmount)}`)
  if (metrics.highRisks > 0) reasons.push(`${metrics.highRisks} 项高风险`)
  if (metrics.overdueActions > 0) reasons.push(`${metrics.overdueActions} 项行动项逾期`)
  if (project.progress < project.plannedProgress) reasons.push(`进度落后计划 ${project.plannedProgress - project.progress}%`)
  if (metrics.cost.execution > project.progress + 10) reasons.push('成本支出高于进度节奏')
  return reasons
}

export function formatMoney(value: number): string {
  if (Math.abs(value) >= 100000000) return `${(value / 100000000).toFixed(2)} 亿元`
  if (Math.abs(value) >= 10000) return `${(value / 10000).toFixed(0)} 万元`
  return `${Math.round(value).toLocaleString('zh-CN')} 元`
}

export function formatWan(value: number): string {
  return `${Math.round(value / 10000).toLocaleString('zh-CN')} 万元`
}

export function urgentMilestones(projectId: string | null): Milestone[] {
  return milestones.filter(item => (projectId ? item.projectId === projectId : true)
    && (item.status === 'overdue' || item.status === 'in_progress'))
    .sort((left, right) => left.planDate.localeCompare(right.planDate))
}

export function openRisks(projectId: string | null): RiskItem[] {
  return risks.filter(item => (projectId ? item.projectId === projectId : true) && item.status !== 'closed')
    .sort((left, right) => (right.probability * right.impact) - (left.probability * left.impact))
}

export function overdueActions(projectId: string | null): ActionItem[] {
  return actions.filter(item => (projectId ? item.projectId === projectId : true) && item.status === 'overdue')
}

export function overduePayments(projectId: string | null): Array<PaymentNode & { contractName: string; projectId: string }> {
  return contracts
    .filter(contract => (projectId ? contract.projectId === projectId : true))
    .flatMap(contract => contract.payments
      .filter(payment => payment.status === 'overdue' || payment.status === 'partial')
      .map(payment => ({ ...payment, contractName: contract.name, projectId: contract.projectId })))
}

export function periodText(type: 'weekly' | 'monthly'): string {
  return type === 'weekly' ? '2026-12-15 ~ 2026-12-21' : '2026-12'
}

export function generateReport(projectId: string | null, type: 'weekly' | 'monthly', period: string): string {
  const label = type === 'weekly' ? '周报' : '月报'
  if (!projectId) {
    const summary = portfolioSummary()
    const lines = [
      `# 项目经理工作台 ${label}（全部项目）`,
      `统计周期：${period}`,
      '',
      '## 一、组合概况',
      `- 项目数：${summary.projectCount} 个（在建 ${summary.activeCount} 个）`,
      `- 合同总额：${formatMoney(summary.contract.total)}；已回款：${formatMoney(summary.contract.received)}；应收未收：${formatMoney(summary.contract.receivable)}；回款率 ${summary.contract.rate}%`,
      `- 成本预算：${formatMoney(summary.cost.budget)}；实际成本：${formatMoney(summary.cost.actual)}；预算执行率 ${summary.cost.execution}%`,
      `- 高风险：${summary.highRisks} 项；逾期行动项：${summary.overdueActions} 项；逾期里程碑：${summary.overdueMilestones} 个`,
      '',
      '## 二、项目进展',
      ...projects.map((project) => {
        const metrics = projectMetrics(project)
        return `- ${project.name}：进度 ${project.progress}% / 计划 ${project.plannedProgress}%，回款率 ${metrics.contract.rate}%，高风险 ${metrics.highRisks} 项，健康度 ${HEALTH_LABELS[project.health]}`
      }),
      '',
      '## 三、重点风险',
      ...openRisks(null).slice(0, 6).map(risk => `- [${RISK_LEVEL_LABELS[risk.level]}] ${projectById(risk.projectId)?.name ?? ''}｜${risk.title}（责任人 ${risk.owner}，期限 ${risk.dueDate}）`),
      '',
      '## 四、逾期回款',
      ...(overduePayments(null).length === 0
        ? ['- 无']
        : overduePayments(null).map(payment => `- ${projectById(payment.projectId)?.name ?? ''}｜${payment.contractName}｜${payment.name}：未收 ${formatWan(payment.amount - payment.receivedAmount)}（应收日期 ${payment.dueDate}）`)),
      '',
      '## 五、逾期行动项',
      ...(overdueActions(null).length === 0
        ? ['- 无']
        : overdueActions(null).map(action => `- ${projectById(action.projectId)?.name ?? ''}｜${action.title}（${action.owner}，截止 ${action.dueDate}）`)),
      '',
      '## 六、下阶段重点',
      '- 优先协调逾期回款和逾期里程碑，按周跟踪责任人和完成时间。',
      '- 对高风险项目组织专题会，形成行动项并纳入下周检查。',
    ]
    return lines.join('\n')
  }

  const project = projectById(projectId)
  if (!project) return ''
  const metrics = projectMetrics(project)
  const projectMilestones = milestones.filter(item => item.projectId === project.id)
  const projectRisks = openRisks(project.id)
  const projectActions = actions.filter(item => item.projectId === project.id)
  const projectMeetings = meetings.filter(item => item.projectId === project.id)
  const nextMilestones = projectMilestones.filter(item => item.status !== 'done').slice(0, 5)
  const nextActions = projectActions.filter(item => item.status !== 'done').slice(0, 6)
  const lines = [
    `# ${project.name} ${label}`,
    `统计周期：${period}`,
    `项目经理：${project.manager}　项目阶段：${project.stage}　健康度：${HEALTH_LABELS[project.health]}`,
    '',
    '## 一、项目概况',
    `- 总体进度：${project.progress}% / 计划 ${project.plannedProgress}%，偏差 ${project.progress - project.plannedProgress >= 0 ? '+' : ''}${project.progress - project.plannedProgress}%`,
    `- 合同额：${formatMoney(project.contractAmount)}；已回款：${formatMoney(metrics.contract.received)}；应收未收：${formatMoney(metrics.contract.receivable)}；回款率 ${metrics.contract.rate}%`,
    `- 成本预算：${formatMoney(metrics.cost.budget)}；实际成本：${formatMoney(metrics.cost.actual)}；预算执行率 ${metrics.cost.execution}%；预计毛利（合同-预算）：${formatMoney(metrics.grossProfit)}`,
    `- 在场劳动力：${project.laborOnSite} 人；里程碑完成 ${metrics.milestoneDone}/${metrics.milestoneCount}；高风险 ${metrics.highRisks} 项`,
    '',
    '## 二、进度与里程碑',
    ...(projectMilestones.length === 0
      ? ['- 暂无里程碑']
      : projectMilestones.map(item => `- [${MILESTONE_STATUS_LABELS[item.status]}] ${item.name}：计划 ${item.planDate}${item.actualDate ? `，实际 ${item.actualDate}` : ''}，进度 ${item.progress}%`)),
    '',
    '## 三、合同回款与成本',
    `- 回款：已回 ${formatMoney(metrics.contract.received)} / 合同 ${formatMoney(project.contractAmount)}，回款率 ${metrics.contract.rate}%${metrics.contract.overdueAmount > 0 ? `，逾期未收 ${formatMoney(metrics.contract.overdueAmount)}` : ''}`,
    `- 成本：预算 ${formatMoney(metrics.cost.budget)}，实际 ${formatMoney(metrics.cost.actual)}，承诺 ${formatMoney(metrics.cost.committed)}，执行率 ${metrics.cost.execution}%`,
    '',
    '## 四、风险与问题',
    ...(projectRisks.length === 0
      ? ['- 当前无未关闭风险']
      : projectRisks.slice(0, 6).map(risk => `- [${RISK_LEVEL_LABELS[risk.level]}] ${risk.title}：${risk.description}（责任人 ${risk.owner}，期限 ${risk.dueDate}）`)),
    '',
    '## 五、会议纪要与行动项',
    ...(projectMeetings.length === 0
      ? ['- 暂无会议记录']
      : projectMeetings.map(meeting => `- ${meeting.date} ${meeting.title}（${meeting.type}）：${meeting.decisions}`)),
    '',
    '### 行动项跟踪',
    ...(projectActions.length === 0
      ? ['- 暂无行动项']
      : projectActions.map(action => `- [${ACTION_STATUS_LABELS[action.status]}] ${action.title}（${action.owner}，截止 ${action.dueDate}）`)),
    '',
    '## 六、下阶段计划',
    ...(nextMilestones.length === 0 ? ['- 无待完成里程碑'] : nextMilestones.map(item => `- ${item.planDate} ${item.name}（当前 ${item.progress}%）`)),
    ...(nextActions.slice(0, 4).map(action => `- 跟踪行动项：${action.title}（${action.owner}）`)),
    '',
    `报告生成时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`,
  ]
  return lines.join('\n')
}