/**
 * 生产经理工作台的数据模型。宿主半边与浏览器半边共用，不引用 Node API。
 */

export type TaskStatus = 'not_started' | 'in_progress' | 'done' | 'delayed'

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  not_started: '未开始',
  in_progress: '进行中',
  done: '已完成',
  delayed: '已逾期',
}

export interface ProjectInfo {
  name: string
  code: string
  manager: string
  address: string
  startDate: string
  endDate: string
  notes: string
}

export interface Task {
  id: string
  wbsCode: string
  name: string
  area: string
  discipline: string
  planStart: string
  planEnd: string
  actualStart: string
  actualEnd: string
  progress: number
  /** 原始前置任务文本，如「1.2、1.3」或工序名称 */
  predecessors: string
  predecessorIds: string[]
  owner: string
  subcontractorId: string
  subcontractorName: string
  milestone: boolean
  weight: number
  notes: string
  sourceRow: number
  createdAt: string
  updatedAt: string
}

export type IssueType = 'safety' | 'quality'
export type Severity = 'low' | 'medium' | 'high' | 'critical'
export type IssueStatus = 'open' | 'rectifying' | 'closed'

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  safety: '安全',
  quality: '质量',
}

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: '一般',
  medium: '较大',
  high: '严重',
  critical: '重大',
}

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  open: '待整改',
  rectifying: '整改中',
  closed: '已闭环',
}

export interface Issue {
  id: string
  type: IssueType
  title: string
  description: string
  location: string
  severity: Severity
  assignee: string
  subcontractorId: string
  taskId: string
  foundDate: string
  deadline: string
  status: IssueStatus
  closedAt: string
  rectification: string
  createdAt: string
  updatedAt: string
}

export type ResourceType = 'labor' | 'material' | 'machinery'
export type ResourceStatus = 'planned' | 'ordered' | 'partial' | 'arrived' | 'delayed'

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  labor: '劳动力',
  material: '材料',
  machinery: '机械',
}

export const RESOURCE_STATUS_LABELS: Record<ResourceStatus, string> = {
  planned: '计划中',
  ordered: '已下单',
  partial: '部分进场',
  arrived: '已进场',
  delayed: '已延期',
}

export interface ResourceEntry {
  id: string
  type: ResourceType
  name: string
  spec: string
  unit: string
  plannedQty: number
  actualQty: number
  plannedDate: string
  actualDate: string
  status: ResourceStatus
  supplier: string
  subcontractorId: string
  taskId: string
  owner: string
  notes: string
  createdAt: string
  updatedAt: string
}

export const EVAL_DIMENSIONS = ['quality', 'safety', 'schedule', 'cooperation', 'cost'] as const
export type EvalDimension = typeof EVAL_DIMENSIONS[number]

export const EVAL_LABELS: Record<EvalDimension, string> = {
  quality: '质量',
  safety: '安全',
  schedule: '进度',
  cooperation: '配合',
  cost: '成本',
}

export type SubcontractorStatus = 'active' | 'paused' | 'blacklist'

export const SUBCONTRACTOR_STATUS_LABELS: Record<SubcontractorStatus, string> = {
  active: '合作中',
  paused: '暂停',
  blacklist: '黑名单',
}

export interface SubcontractorEvaluation {
  id: string
  period: string
  date: string
  scores: Record<EvalDimension, number>
  total: number
  grade: 'A' | 'B' | 'C' | 'D'
  evaluator: string
  notes: string
}

export interface Subcontractor {
  id: string
  name: string
  specialty: string
  contact: string
  phone: string
  contractAmount: number
  status: SubcontractorStatus
  evaluations: SubcontractorEvaluation[]
  createdAt: string
  updatedAt: string
}

export type ChangeType = 'visa' | 'change'
export type ChangeStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'settled'

export const CHANGE_TYPE_LABELS: Record<ChangeType, string> = {
  visa: '现场签证',
  change: '设计变更',
}

export const CHANGE_STATUS_LABELS: Record<ChangeStatus, string> = {
  draft: '草稿',
  submitted: '已上报',
  approved: '已审批',
  rejected: '已驳回',
  settled: '已结算',
}

export interface ChangeOrder {
  id: string
  type: ChangeType
  code: string
  title: string
  reason: string
  amount: number
  status: ChangeStatus
  submittedDate: string
  deadline: string
  approvedDate: string
  impactDays: number
  taskId: string
  subcontractorId: string
  notes: string
  createdAt: string
  updatedAt: string
}

export interface FeishuSettings {
  enabled: boolean
  webhook: string
  reminderTime: string
  lastSentDate: string
  lastError: string
}

export interface Settings {
  feishu: FeishuSettings
  lookaheadDays: number
  deviationThreshold: number
}

export interface ScheduleMeta {
  fileName: string
  sheetName: string
  importedAt: string
  rowCount: number
  mode: 'replace' | 'append'
}

export interface ProductionState {
  schemaVersion: number
  project: ProjectInfo
  tasks: Task[]
  issues: Issue[]
  resources: ResourceEntry[]
  subcontractors: Subcontractor[]
  changes: ChangeOrder[]
  settings: Settings
  scheduleMeta: ScheduleMeta
}

export const SCHEMA_VERSION = 1

export function defaultProject(): ProjectInfo {
  return {
    name: '未命名项目',
    code: '',
    manager: '',
    address: '',
    startDate: '',
    endDate: '',
    notes: '',
  }
}

export function defaultSettings(): Settings {
  return {
    feishu: {
      enabled: false,
      webhook: '',
      reminderTime: '08:30',
      lastSentDate: '',
      lastError: '',
    },
    lookaheadDays: 7,
    deviationThreshold: 10,
  }
}

export function defaultState(): ProductionState {
  return {
    schemaVersion: SCHEMA_VERSION,
    project: defaultProject(),
    tasks: [],
    issues: [],
    resources: [],
    subcontractors: [],
    changes: [],
    settings: defaultSettings(),
    scheduleMeta: { fileName: '', sheetName: '', importedAt: '', rowCount: 0, mode: 'replace' },
  }
}

export interface ClientState extends ProductionState {
  dataDir: string
  warning: string
}

/** 统一待办/预警项，由 analytics 生成。 */
export type TodoType =
  | 'task_overdue'
  | 'task_due_start'
  | 'task_deviation'
  | 'task_not_started'
  | 'task_milestone'
  | 'interleave'
  | 'issue_overdue'
  | 'issue_due'
  | 'resource_overdue'
  | 'resource_due'
  | 'change_overdue'
  | 'change_due'
  | 'subcontractor_eval'

export interface TodoItem {
  id: string
  type: TodoType
  severity: 'high' | 'medium' | 'low'
  title: string
  detail: string
  dueDate: string
  module: 'schedule' | 'interleaving' | 'issues' | 'resources' | 'subcontractors' | 'changes'
  entityId: string
  days?: number
}

export interface TaskMetrics {
  task: Task
  status: TaskStatus
  plannedProgress: number
  variance: number
  delayDays: number
  overdueStartDays: number
  deviation: boolean
  risk: 'high' | 'medium' | 'low' | 'none'
}

export interface InterleaveRisk {
  id: string
  predecessor: Task
  successor: Task
  severity: 'high' | 'medium' | 'low'
  title: string
  detail: string
  date: string
}

export interface ProjectSummary {
  totalTasks: number
  doneTasks: number
  inProgressTasks: number
  notStartedTasks: number
  delayedTasks: number
  deviationTasks: number
  overdueStartTasks: number
  overallProgress: number
  plannedProgress: number
  variance: number
  openIssues: number
  overdueIssues: number
  dueResources: number
  overdueResources: number
  openChanges: number
  overdueChanges: number
  highRisks: number
  todoCount: number
}

export interface SubcontractorSuggestion {
  quality: number
  safety: number
  schedule: number
  cooperation: number
  cost: number
  reason: string
  delayedTasks: number
  openIssues: number
  overdueIssues: number
}