/**
 * 本地数据层：单个 JSON 状态文件，原子写入、读写串行化。
 */
import { chmod, copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  CHANGE_STATUS_LABELS,
  CHANGE_TYPE_LABELS,
  EVAL_DIMENSIONS,
  ISSUE_STATUS_LABELS,
  ISSUE_TYPE_LABELS,
  RESOURCE_STATUS_LABELS,
  RESOURCE_TYPE_LABELS,
  SCHEMA_VERSION,
  SEVERITY_LABELS,
  SUBCONTRACTOR_STATUS_LABELS,
  TASK_STATUS_LABELS,
  defaultProject,
  defaultSettings,
  defaultState,
} from './types.ts'
import type {
  ChangeOrder,
  EvalDimension,
  Issue,
  ProductionState,
  ProjectInfo,
  ResourceEntry,
  Settings,
  Subcontractor,
  Task,
} from './types.ts'

export const DATA_DIR = join(homedir(), '.dsh', 'lanbao-production')
export const DATA_FILE = join(DATA_DIR, 'data.json')

let chain: Promise<unknown> = Promise.resolve()

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task)
  chain = run.then(
    () => undefined,
    () => undefined,
  )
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

function settingsFrom(value: unknown): Settings {
  const defaults = defaultSettings()
  if (!value || typeof value !== 'object') return defaults
  const raw = value as Record<string, unknown>
  const feishu = (raw.feishu && typeof raw.feishu === 'object' ? raw.feishu : {}) as Record<string, unknown>
  return {
    feishu: {
      enabled: feishu.enabled === true,
      webhook: str(feishu.webhook),
      reminderTime: str(feishu.reminderTime, defaults.feishu.reminderTime),
      lastSentDate: str(feishu.lastSentDate),
      lastError: str(feishu.lastError),
    },
    lookaheadDays: Math.max(1, Math.min(60, Math.round(num(raw.lookaheadDays, defaults.lookaheadDays)))),
    deviationThreshold: Math.max(1, Math.min(60, Math.round(num(raw.deviationThreshold, defaults.deviationThreshold)))),
  }
}

function projectFrom(value: unknown): ProjectInfo {
  const defaults = defaultProject()
  if (!value || typeof value !== 'object') return defaults
  const raw = value as Record<string, unknown>
  return {
    name: str(raw.name, defaults.name) || defaults.name,
    code: str(raw.code),
    manager: str(raw.manager),
    address: str(raw.address),
    startDate: str(raw.startDate).slice(0, 10),
    endDate: str(raw.endDate).slice(0, 10),
    notes: str(raw.notes),
  }
}

function taskFrom(item: Record<string, unknown>): Task {
  return {
    id: str(item.id),
    wbsCode: str(item.wbsCode),
    name: str(item.name),
    area: str(item.area),
    discipline: str(item.discipline),
    planStart: str(item.planStart).slice(0, 10),
    planEnd: str(item.planEnd).slice(0, 10),
    actualStart: str(item.actualStart).slice(0, 10),
    actualEnd: str(item.actualEnd).slice(0, 10),
    progress: Math.min(100, Math.max(0, num(item.progress, 0))),
    predecessors: str(item.predecessors),
    predecessorIds: Array.isArray(item.predecessorIds)
      ? item.predecessorIds.map(id => str(id)).filter(Boolean)
      : [],
    owner: str(item.owner),
    subcontractorId: str(item.subcontractorId),
    subcontractorName: str(item.subcontractorName),
    milestone: bool(item.milestone),
    weight: Math.max(0, num(item.weight, 1)),
    notes: str(item.notes),
    sourceRow: num(item.sourceRow, 0),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function issueFrom(item: Record<string, unknown>): Issue {
  const type = str(item.type) === 'quality' ? 'quality' : 'safety'
  const severityRaw = str(item.severity)
  const severity = severityRaw in SEVERITY_LABELS ? severityRaw as Issue['severity'] : 'medium'
  const statusRaw = str(item.status)
  const status = statusRaw in ISSUE_STATUS_LABELS ? statusRaw as Issue['status'] : 'open'
  void ISSUE_TYPE_LABELS
  return {
    id: str(item.id),
    type,
    title: str(item.title),
    description: str(item.description),
    location: str(item.location),
    severity,
    assignee: str(item.assignee),
    subcontractorId: str(item.subcontractorId),
    taskId: str(item.taskId),
    foundDate: str(item.foundDate).slice(0, 10),
    deadline: str(item.deadline).slice(0, 10),
    status,
    closedAt: str(item.closedAt),
    rectification: str(item.rectification),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function resourceFrom(item: Record<string, unknown>): ResourceEntry {
  const typeRaw = str(item.type)
  const type = typeRaw in RESOURCE_TYPE_LABELS ? typeRaw as ResourceEntry['type'] : 'material'
  const statusRaw = str(item.status)
  const status = statusRaw in RESOURCE_STATUS_LABELS ? statusRaw as ResourceEntry['status'] : 'planned'
  return {
    id: str(item.id),
    type,
    name: str(item.name),
    spec: str(item.spec),
    unit: str(item.unit),
    plannedQty: Math.max(0, num(item.plannedQty, 0)),
    actualQty: Math.max(0, num(item.actualQty, 0)),
    plannedDate: str(item.plannedDate).slice(0, 10),
    actualDate: str(item.actualDate).slice(0, 10),
    status,
    supplier: str(item.supplier),
    subcontractorId: str(item.subcontractorId),
    taskId: str(item.taskId),
    owner: str(item.owner),
    notes: str(item.notes),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function scoresFrom(value: unknown): Record<EvalDimension, number> {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const result = {} as Record<EvalDimension, number>
  for (const key of EVAL_DIMENSIONS) {
    result[key] = Math.min(100, Math.max(0, Math.round(num(raw[key], 80))))
  }
  return result
}

function subcontractorFrom(item: Record<string, unknown>): Subcontractor {
  const statusRaw = str(item.status)
  const status = statusRaw in SUBCONTRACTOR_STATUS_LABELS ? statusRaw as Subcontractor['status'] : 'active'
  return {
    id: str(item.id),
    name: str(item.name),
    specialty: str(item.specialty),
    contact: str(item.contact),
    phone: str(item.phone),
    contractAmount: Math.max(0, num(item.contractAmount, 0)),
    status,
    evaluations: list(item.evaluations).map((entry) => {
      const scores = scoresFrom(entry.scores)
      return {
        id: str(entry.id),
        period: str(entry.period),
        date: str(entry.date).slice(0, 10),
        scores,
        total: Math.min(100, Math.max(0, num(entry.total, 0))),
        grade: (str(entry.grade, 'B') as Subcontractor['evaluations'][number]['grade']),
        evaluator: str(entry.evaluator),
        notes: str(entry.notes),
      }
    }),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

function changeFrom(item: Record<string, unknown>): ChangeOrder {
  const typeRaw = str(item.type)
  const type = typeRaw in CHANGE_TYPE_LABELS ? typeRaw as ChangeOrder['type'] : 'visa'
  const statusRaw = str(item.status)
  const status = statusRaw in CHANGE_STATUS_LABELS ? statusRaw as ChangeOrder['status'] : 'draft'
  return {
    id: str(item.id),
    type,
    code: str(item.code),
    title: str(item.title),
    reason: str(item.reason),
    amount: num(item.amount, 0),
    status,
    submittedDate: str(item.submittedDate).slice(0, 10),
    deadline: str(item.deadline).slice(0, 10),
    approvedDate: str(item.approvedDate).slice(0, 10),
    impactDays: num(item.impactDays, 0),
    taskId: str(item.taskId),
    subcontractorId: str(item.subcontractorId),
    notes: str(item.notes),
    createdAt: str(item.createdAt),
    updatedAt: str(item.updatedAt),
  }
}

export function normalizeState(value: unknown): ProductionState {
  const state = defaultState()
  if (!value || typeof value !== 'object') return state
  const raw = value as Record<string, unknown>
  state.project = projectFrom(raw.project)
  state.tasks = list(raw.tasks).filter(item => str(item.id) && str(item.name)).map(taskFrom)
  state.issues = list(raw.issues).filter(item => str(item.id) && str(item.title)).map(issueFrom)
  state.resources = list(raw.resources).filter(item => str(item.id) && str(item.name)).map(resourceFrom)
  state.subcontractors = list(raw.subcontractors).filter(item => str(item.id) && str(item.name)).map(subcontractorFrom)
  state.changes = list(raw.changes).filter(item => str(item.id) && str(item.title)).map(changeFrom)
  state.settings = settingsFrom(raw.settings)
  const meta = raw.scheduleMeta && typeof raw.scheduleMeta === 'object' ? raw.scheduleMeta as Record<string, unknown> : {}
  state.scheduleMeta = {
    fileName: str(meta.fileName),
    sheetName: str(meta.sheetName),
    importedAt: str(meta.importedAt),
    rowCount: num(meta.rowCount, 0),
    mode: str(meta.mode) === 'append' ? 'append' : 'replace',
  }
  state.schemaVersion = SCHEMA_VERSION
  void TASK_STATUS_LABELS
  return state
}

async function writeStateUnlocked(state: ProductionState): Promise<void> {
  await ensureDirs()
  const tmp = `${DATA_FILE}.tmp`
  await writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 })
  await chmod(tmp, 0o600)
  await rename(tmp, DATA_FILE)
}

async function loadStateUnlocked(): Promise<{ state: ProductionState; warning: string }> {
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

export function loadState(): Promise<{ state: ProductionState; warning: string }> {
  return enqueue(loadStateUnlocked)
}

export interface MutationResult<T> {
  state: ProductionState
  result: T
  warning: string
}

export function mutateState<T>(mutator: (state: ProductionState) => Promise<T> | T): Promise<MutationResult<T>> {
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

export async function importState(raw: unknown): Promise<ProductionState> {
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