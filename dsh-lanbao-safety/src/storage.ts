/**
 * 本地数据层：单个 JSON 状态文件，原子写入、读写串行化。
 */
import { chmod, copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  COMPLAINT_STATUS_LABELS,
  COMPLAINT_TYPE_LABELS,
  FLOW_STATUS_LABELS,
  FLOW_TYPE_LABELS,
  PENALTY_LABELS,
  PROJECT_STATUS_LABELS,
  SCHEMA_VERSION,
  SEVERITY_LABELS,
  VIOLATION_STATUS_LABELS,
  defaultSettings,
  defaultState,
} from './types.ts'
import type {
  Announcement,
  Complaint,
  Flow,
  Labor,
  Project,
  SafetyState,
  Settings,
  Violation,
} from './types.ts'

export const DATA_DIR = join(homedir(), '.dsh', 'lanbao-safety')
export const DATA_FILE = join(DATA_DIR, 'data.json')

let chain: Promise<unknown> = Promise.resolve()

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task)
  chain = run.then(() => undefined, () => undefined)
  return run
}

async function ensureDirs(): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true, mode: 0o700 })
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function bool(value: unknown): boolean {
  return value === true || value === 'true' || value === 1
}

function list(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is Record<string, unknown> =>
    !!item && typeof item === 'object' && !Array.isArray(item))
}

function enumValue<T extends string>(value: unknown, labels: Record<T, string>, fallback: T): T {
  const raw = str(value) as T
  return raw in labels ? raw : fallback
}

function settingsFrom(value: unknown): Settings {
  const defaults = defaultSettings()
  if (!value || typeof value !== 'object') return defaults
  const raw = value as Record<string, unknown>
  return { currentUser: str(raw.currentUser, defaults.currentUser) || defaults.currentUser }
}

function projectFrom(item: Record<string, unknown>): Project {
  return {
    id: str(item.id),
    name: str(item.name),
    code: str(item.code),
    manager: str(item.manager),
    location: str(item.location),
    status: enumValue(item.status, PROJECT_STATUS_LABELS, 'active'),
    startDate: str(item.startDate).slice(0, 10),
    endDate: str(item.endDate).slice(0, 10),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function laborFrom(item: Record<string, unknown>): Labor {
  const gender = str(item.gender) === '女' ? '女' : str(item.gender) === '男' ? '男' : ''
  return {
    id: str(item.id),
    name: str(item.name),
    gender,
    age: Math.max(0, num(item.age, 0)),
    phone: str(item.phone),
    idNumber: str(item.idNumber),
    projectId: str(item.projectId),
    team: str(item.team),
    workType: str(item.workType),
    entryDate: str(item.entryDate).slice(0, 10),
    onSite: item.onSite !== false,
    hasQualification: bool(item.hasQualification),
    qualificationType: str(item.qualificationType),
    qualificationNo: str(item.qualificationNo),
    qualificationExpiry: str(item.qualificationExpiry).slice(0, 10),
    medicalPassed: bool(item.medicalPassed),
    medicalDate: str(item.medicalDate).slice(0, 10),
    medicalExpiry: str(item.medicalExpiry).slice(0, 10),
    examPassed: bool(item.examPassed),
    examScore: Math.min(100, Math.max(0, num(item.examScore, 0))),
    examDate: str(item.examDate).slice(0, 10),
    emergencyContact: str(item.emergencyContact),
    notes: str(item.notes),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function violationFrom(item: Record<string, unknown>): Violation {
  return {
    id: str(item.id),
    projectId: str(item.projectId),
    laborId: str(item.laborId),
    laborName: str(item.laborName),
    workType: str(item.workType),
    type: str(item.type, 'other') || 'other',
    description: str(item.description),
    location: str(item.location),
    foundDate: str(item.foundDate).slice(0, 10),
    severity: enumValue(item.severity, SEVERITY_LABELS, 'general'),
    penalty: enumValue(item.penalty, PENALTY_LABELS, 'warning'),
    penaltyAmount: Math.max(0, num(item.penaltyAmount, 0)),
    status: enumValue(item.status, VIOLATION_STATUS_LABELS, 'open'),
    reporter: str(item.reporter),
    handler: str(item.handler),
    deadline: str(item.deadline).slice(0, 10),
    closedAt: str(item.closedAt),
    rectification: str(item.rectification),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function complaintFrom(item: Record<string, unknown>): Complaint {
  return {
    id: str(item.id),
    projectId: str(item.projectId),
    type: enumValue(item.type, COMPLAINT_TYPE_LABELS, 'other'),
    title: str(item.title),
    description: str(item.description),
    complainant: str(item.complainant),
    phone: str(item.phone),
    date: str(item.date).slice(0, 10),
    status: enumValue(item.status, COMPLAINT_STATUS_LABELS, 'pending'),
    handler: str(item.handler),
    deadline: str(item.deadline).slice(0, 10),
    resolution: str(item.resolution),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function flowFrom(item: Record<string, unknown>): Flow {
  return {
    id: str(item.id),
    projectId: str(item.projectId),
    type: enumValue(item.type, FLOW_TYPE_LABELS, 'other'),
    title: str(item.title),
    applicant: str(item.applicant),
    description: str(item.description),
    date: str(item.date).slice(0, 10),
    status: enumValue(item.status, FLOW_STATUS_LABELS, 'pending'),
    deadline: str(item.deadline).slice(0, 10),
    approver: str(item.approver),
    result: str(item.result),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function announcementFrom(item: Record<string, unknown>): Announcement {
  return {
    id: str(item.id),
    title: str(item.title),
    content: str(item.content),
    date: str(item.date).slice(0, 10),
    author: str(item.author),
    pinned: bool(item.pinned),
    createdAt: str(item.createdAt),
  }
}

export function normalizeState(value: unknown): SafetyState {
  const state = defaultState()
  if (!value || typeof value !== 'object') return state
  const raw = value as Record<string, unknown>
  state.projects = list(raw.projects).filter(item => str(item.id) && str(item.name)).map(projectFrom)
  state.labors = list(raw.labors).filter(item => str(item.id) && str(item.name)).map(laborFrom)
  state.violations = list(raw.violations).filter(item => str(item.id)).map(violationFrom)
  state.complaints = list(raw.complaints).filter(item => str(item.id)).map(complaintFrom)
  state.flows = list(raw.flows).filter(item => str(item.id)).map(flowFrom)
  state.announcements = list(raw.announcements).filter(item => str(item.id)).map(announcementFrom)
  state.settings = settingsFrom(raw.settings)
  state.schemaVersion = SCHEMA_VERSION
  return state
}

async function writeStateUnlocked(state: SafetyState): Promise<void> {
  await ensureDirs()
  const tmp = `${DATA_FILE}.tmp`
  await writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 })
  await chmod(tmp, 0o600)
  await rename(tmp, DATA_FILE)
}

async function loadStateUnlocked(): Promise<{ state: SafetyState; warning: string }> {
  await ensureDirs()
  let text: string
  try {
    text = await readFile(DATA_FILE, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      const state = defaultState()
      await writeStateUnlocked(state)
      return { state, warning: '' }
    }
    throw error
  }

  try {
    if (!text.trim()) throw new Error('空文件')
    return { state: normalizeState(JSON.parse(text)), warning: '' }
  } catch {
    const backup = join(DATA_DIR, `data.corrupt.${Date.now()}.json`)
    try {
      await rename(DATA_FILE, backup)
    } catch {
      // 备份失败不阻塞启动
    }
    const state = defaultState()
    await writeStateUnlocked(state)
    return { state, warning: `数据文件损坏，已备份到 ${backup}，并从空数据开始` }
  }
}

export function loadState(): Promise<{ state: SafetyState; warning: string }> {
  return enqueue(loadStateUnlocked)
}

export interface MutationResult<T> {
  state: SafetyState
  result: T
  warning: string
}

export function mutateState<T>(mutator: (state: SafetyState) => Promise<T> | T): Promise<MutationResult<T>> {
  return enqueue(async () => {
    const loaded = await loadStateUnlocked()
    const result = await mutator(loaded.state)
    await writeStateUnlocked(loaded.state)
    return { state: loaded.state, result, warning: loaded.warning }
  })
}

export async function exportState(): Promise<string> {
  const { state } = await loadState()
  return `${JSON.stringify(state, null, 2)}\n`
}

export async function importState(raw: unknown): Promise<SafetyState> {
  const state = normalizeState(raw)
  await ensureDirs()
  try {
    await copyFile(DATA_FILE, join(DATA_DIR, `data.backup.${Date.now()}.json`))
  } catch {
    // 首次导入没有旧文件
  }
  await enqueue(() => writeStateUnlocked(state))
  return state
}