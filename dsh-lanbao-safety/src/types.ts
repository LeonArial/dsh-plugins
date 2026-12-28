/**
 * 安监工作台的数据模型。宿主半边与浏览器半边共用，不引用 Node API。
 */

export type ProjectStatus = 'active' | 'paused' | 'closed'

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: '在建',
  paused: '暂停',
  closed: '已完工',
}

export interface Project {
  id: string
  name: string
  code: string
  manager: string
  location: string
  status: ProjectStatus
  startDate: string
  endDate: string
  createdAt: string
  updatedAt: string
}

export interface Labor {
  id: string
  name: string
  gender: '男' | '女' | ''
  age: number
  phone: string
  idNumber: string
  projectId: string
  team: string
  workType: string
  entryDate: string
  onSite: boolean
  hasQualification: boolean
  qualificationType: string
  qualificationNo: string
  qualificationExpiry: string
  medicalPassed: boolean
  medicalDate: string
  medicalExpiry: string
  examPassed: boolean
  examScore: number
  examDate: string
  emergencyContact: string
  notes: string
  createdAt: string
  updatedAt: string
}

export const VIOLATION_TYPE_LABELS: Record<string, string> = {
  helmet: '未戴安全帽',
  belt: '未系安全带',
  hot_work: '违规动火',
  edge: '临边作业',
  electric: '违规用电',
  other: '其他违章',
}

export type ViolationSeverity = 'minor' | 'general' | 'serious' | 'major'
export type PenaltyType = 'warning' | 'fine' | 'stop' | 'dismiss'
export type ViolationStatus = 'open' | 'processing' | 'closed'

export const SEVERITY_LABELS: Record<ViolationSeverity, string> = {
  minor: '轻微',
  general: '一般',
  serious: '严重',
  major: '重大',
}

export const PENALTY_LABELS: Record<PenaltyType, string> = {
  warning: '警告',
  fine: '罚款',
  stop: '停工整改',
  dismiss: '清退',
}

export const VIOLATION_STATUS_LABELS: Record<ViolationStatus, string> = {
  open: '待处理',
  processing: '处理中',
  closed: '已闭环',
}

export interface Violation {
  id: string
  projectId: string
  laborId: string
  laborName: string
  workType: string
  type: string
  description: string
  location: string
  foundDate: string
  severity: ViolationSeverity
  penalty: PenaltyType
  penaltyAmount: number
  status: ViolationStatus
  reporter: string
  handler: string
  deadline: string
  closedAt: string
  rectification: string
  createdAt: string
  updatedAt: string
}

export type ComplaintType = 'wage' | 'safety' | 'quality' | 'management' | 'other'
export type ComplaintStatus = 'pending' | 'processing' | 'closed'

export const COMPLAINT_TYPE_LABELS: Record<ComplaintType, string> = {
  wage: '欠薪',
  safety: '安全隐患',
  quality: '质量',
  management: '管理',
  other: '其他',
}

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  pending: '待处理',
  processing: '处理中',
  closed: '已办结',
}

export interface Complaint {
  id: string
  projectId: string
  type: ComplaintType
  title: string
  description: string
  complainant: string
  phone: string
  date: string
  status: ComplaintStatus
  handler: string
  deadline: string
  resolution: string
  createdAt: string
  updatedAt: string
}

export type FlowType = 'hot_work' | 'height_work' | 'hazard' | 'violation' | 'stop' | 'other'
export type FlowStatus = 'pending' | 'processing' | 'approved' | 'rejected' | 'closed'

export const FLOW_TYPE_LABELS: Record<FlowType, string> = {
  hot_work: '动火作业',
  height_work: '高处作业',
  hazard: '隐患整改',
  violation: '违章处理',
  stop: '停工令',
  other: '其他流程',
}

export const FLOW_STATUS_LABELS: Record<FlowStatus, string> = {
  pending: '待审批',
  processing: '审批中',
  approved: '已通过',
  rejected: '已驳回',
  closed: '已关闭',
}

export interface Flow {
  id: string
  projectId: string
  type: FlowType
  title: string
  applicant: string
  description: string
  date: string
  status: FlowStatus
  deadline: string
  approver: string
  result: string
  createdAt: string
  updatedAt: string
}

export interface Announcement {
  id: string
  title: string
  content: string
  date: string
  author: string
  pinned: boolean
  createdAt: string
}

export interface Settings {
  currentUser: string
}

export interface SafetyState {
  schemaVersion: number
  projects: Project[]
  labors: Labor[]
  violations: Violation[]
  complaints: Complaint[]
  flows: Flow[]
  announcements: Announcement[]
  settings: Settings
}

export const SCHEMA_VERSION = 1

export function defaultSettings(): Settings {
  return { currentUser: '安监员' }
}

export function defaultState(): SafetyState {
  return {
    schemaVersion: SCHEMA_VERSION,
    projects: [],
    labors: [],
    violations: [],
    complaints: [],
    flows: [],
    announcements: [],
    settings: defaultSettings(),
  }
}

export interface ClientState extends SafetyState {
  dataDir: string
  warning: string
}

export interface SafetySummary {
  activeProjects: number
  onSiteLabors: number
  examPassRate: number
  monthlyViolations: number
  totalLabors: number
  qualifiedLabors: number
  medicalPassedLabors: number
  openViolations: number
  openComplaints: number
  pendingFlows: number
  overdueViolations: number
  overdueComplaints: number
}

export interface AlertItem {
  id: string
  module: 'violations' | 'complaints' | 'flows' | 'labor'
  severity: 'high' | 'medium' | 'low'
  title: string
  detail: string
  dueDate: string
  entityId: string
}

export type QualificationStatus = 'valid' | 'expired' | 'none'
export type MedicalStatus = 'passed' | 'failed' | 'expired' | 'missing'

export const QUALIFICATION_STATUS_LABELS: Record<QualificationStatus, string> = {
  valid: '有资质',
  expired: '资质过期',
  none: '无资质',
}

export const MEDICAL_STATUS_LABELS: Record<MedicalStatus, string> = {
  passed: '体检通过',
  failed: '体检未通过',
  expired: '体检过期',
  missing: '未体检',
}