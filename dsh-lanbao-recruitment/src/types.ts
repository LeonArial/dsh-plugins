/**
 * 招聘工作台的数据模型。宿主半边与浏览器半边共用，文件内不引用 Node API。
 */

export type DimensionKey =
  | 'stability'
  | 'attitude'
  | 'loyalty'
  | 'professional'
  | 'initiative'
  | 'culture'

export const DIMENSION_KEYS: readonly DimensionKey[] = [
  'stability',
  'attitude',
  'loyalty',
  'professional',
  'initiative',
  'culture',
]

export const DIMENSION_LABELS: Record<DimensionKey, string> = {
  stability: '稳定性',
  attitude: '工作态度',
  loyalty: '忠诚度',
  professional: '专业能力',
  initiative: '主动性',
  culture: '文化认同',
}

export const DEFAULT_PROFILE: Record<DimensionKey, number> = {
  stability: 20,
  attitude: 15,
  loyalty: 15,
  professional: 25,
  initiative: 15,
  culture: 10,
}

export type Confidence = 'high' | 'medium' | 'low'

export interface DimensionScore {
  score: number
  confidence: Confidence
  reason: string
}

export interface MatchDetail {
  overall: number
  dimensions: Record<DimensionKey, DimensionScore>
  matchedKeywords: string[]
  missingKeywords: string[]
}

export type PositionStatus = 'open' | 'paused' | 'closed'

export interface Position {
  id: string
  title: string
  department: string
  location: string
  headcount: number
  status: PositionStatus
  jdText: string
  keywords: string[]
  profile: Record<DimensionKey, number>
  questionBank: { first: string[]; second: string[] }
  createdAt: string
  updatedAt: string
}

export interface Resume {
  id: string
  fileName: string
  displayName: string
  format: string
  size: number
  positionId: string | null
  autoCategory: string
  candidateName: string
  phone: string
  email: string
  yearsOfExperience: number
  education: string
  textFile: string
  tags: string[]
  matchScore: number
  matchDetail: MatchDetail | null
  warning: string
  importedAt: string
  updatedAt: string
}

export type Stage =
  | 'screening'
  | 'phone'
  | 'first'
  | 'second'
  | 'offer'
  | 'hired'
  | 'rejected'
  | 'withdrawn'

export const STAGE_LABELS: Record<Stage, string> = {
  screening: '待筛选',
  phone: '电话沟通',
  first: '一面',
  second: '二面',
  offer: 'Offer',
  hired: '已入职',
  rejected: '已拒绝',
  withdrawn: '已放弃',
}

/** 推进中的阶段：每日提醒只看这些。 */
export const ACTIVE_STAGES: readonly Stage[] = ['screening', 'phone', 'first', 'second', 'offer']

export interface StageHistoryItem {
  stage: Stage
  at: string
  note: string
}

export interface Candidate {
  id: string
  name: string
  phone: string
  email: string
  positionId: string | null
  resumeId: string | null
  source: string
  stage: Stage
  status: 'active' | 'paused' | 'archived'
  owner: string
  nextFollowUpAt: string
  lastContactAt: string
  notes: string
  stageHistory: StageHistoryItem[]
  createdAt: string
  updatedAt: string
}

export type Channel = 'phone' | 'wechat' | 'email' | 'other'

export interface Communication {
  id: string
  candidateId: string
  channel: Channel
  startedAt: string
  durationSec: number
  questions: string[]
  notes: string
  outcome: string
  nextAction: string
  nextFollowUpAt: string
  createdAt: string
}

export interface Interview {
  id: string
  candidateId: string
  round: 1 | 2
  scheduledAt: string
  interviewer: string
  questions: string[]
  notes: string
  summary: string
  scores: Partial<Record<DimensionKey, number>>
  recommendation: 'pass' | 'hold' | 'reject' | ''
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
  resumeNaming: string
  autoCategoryThreshold: number
}

export interface RecruitmentState {
  schemaVersion: number
  positions: Position[]
  resumes: Resume[]
  candidates: Candidate[]
  communications: Communication[]
  interviews: Interview[]
  settings: Settings
}

export const SCHEMA_VERSION = 1

export function defaultSettings(): Settings {
  return {
    feishu: {
      enabled: false,
      webhook: '',
      reminderTime: '09:00',
      lastSentDate: '',
      lastError: '',
    },
    resumeNaming: '{position}-{name}-{date}',
    autoCategoryThreshold: 40,
  }
}

export function defaultState(): RecruitmentState {
  return {
    schemaVersion: SCHEMA_VERSION,
    positions: [],
    resumes: [],
    candidates: [],
    communications: [],
    interviews: [],
    settings: defaultSettings(),
  }
}

/** 浏览器半边拿到的状态：简历正文不进 state，避免列表请求过大。 */
export interface ClientState {
  schemaVersion: number
  positions: Position[]
  resumes: Resume[]
  candidates: Candidate[]
  communications: Communication[]
  interviews: Interview[]
  settings: Settings
  dataDir: string
  warning: string
}
