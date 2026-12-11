/**
 * 本地数据层：单个 JSON 状态文件 + 简历文本与原件目录。
 * 所有写入串行化并走临时文件 + rename，避免并发与半截文件。
 */
import { chmod, copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings, defaultState, SCHEMA_VERSION } from './types.ts'
import type { RecruitmentState, Settings } from './types.ts'

export const DATA_DIR = join(homedir(), '.dsh', 'lanbao-recruitment')
export const DATA_FILE = join(DATA_DIR, 'data.json')
const RESUME_DIR = join(DATA_DIR, 'resumes')
const RESUME_FILE_DIR = join(RESUME_DIR, 'files')

const SAFE_ID = /^[A-Za-z0-9-]{1,64}$/

export function assertSafeId(id: string): void {
  if (!SAFE_ID.test(id)) throw new Error('非法的数据 ID')
}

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
  await mkdir(RESUME_DIR, { recursive: true, mode: 0o700 })
  await mkdir(RESUME_FILE_DIR, { recursive: true, mode: 0o700 })
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function list(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is Record<string, unknown> =>
    !!item && typeof item === 'object' && !Array.isArray(item))
}

function normalizeSettings(value: unknown): Settings {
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
    resumeNaming: str(raw.resumeNaming, defaults.resumeNaming),
    autoCategoryThreshold: num(raw.autoCategoryThreshold, defaults.autoCategoryThreshold),
  }
}

/** 宽容归一化：导入或损坏修复时丢弃形状不对的记录，保证 UI 不崩。 */
export function normalizeState(value: unknown): RecruitmentState {
  const state = defaultState()
  if (!value || typeof value !== 'object') return state
  const raw = value as Record<string, unknown>

  state.positions = list(raw.positions)
    .filter(item => str(item.id) && str(item.title))
    .map(item => ({
      id: str(item.id),
      title: str(item.title),
      department: str(item.department),
      location: str(item.location),
      headcount: num(item.headcount, 1),
      status: (str(item.status, 'open') as RecruitmentState['positions'][number]['status']),
      jdText: str(item.jdText),
      keywords: Array.isArray(item.keywords) ? item.keywords.map(k => str(k)).filter(Boolean) : [],
      profile: {
        stability: num((item.profile as Record<string, unknown> | undefined)?.stability, 20),
        attitude: num((item.profile as Record<string, unknown> | undefined)?.attitude, 15),
        loyalty: num((item.profile as Record<string, unknown> | undefined)?.loyalty, 15),
        professional: num((item.profile as Record<string, unknown> | undefined)?.professional, 25),
        initiative: num((item.profile as Record<string, unknown> | undefined)?.initiative, 15),
        culture: num((item.profile as Record<string, unknown> | undefined)?.culture, 10),
      },
      questionBank: {
        first: Array.isArray((item.questionBank as Record<string, unknown> | undefined)?.first)
          ? ((item.questionBank as Record<string, unknown>).first as unknown[]).map(q => str(q)).filter(Boolean)
          : [],
        second: Array.isArray((item.questionBank as Record<string, unknown> | undefined)?.second)
          ? ((item.questionBank as Record<string, unknown>).second as unknown[]).map(q => str(q)).filter(Boolean)
          : [],
      },
      createdAt: str(item.createdAt),
      updatedAt: str(item.updatedAt),
    }))

  state.resumes = list(raw.resumes)
    .filter(item => str(item.id) && str(item.fileName))
    .map(item => ({
      id: str(item.id),
      fileName: str(item.fileName),
      displayName: str(item.displayName, str(item.fileName)),
      format: str(item.format),
      size: num(item.size, 0),
      positionId: typeof item.positionId === 'string' ? item.positionId : null,
      autoCategory: str(item.autoCategory, '未分类'),
      candidateName: str(item.candidateName),
      phone: str(item.phone),
      email: str(item.email),
      yearsOfExperience: num(item.yearsOfExperience, 0),
      education: str(item.education),
      textFile: str(item.textFile),
      tags: Array.isArray(item.tags) ? item.tags.map(t => str(t)).filter(Boolean) : [],
      matchScore: num(item.matchScore, 0),
      matchDetail: (item.matchDetail as RecruitmentState['resumes'][number]['matchDetail']) ?? null,
      warning: str(item.warning),
      importedAt: str(item.importedAt),
      updatedAt: str(item.updatedAt),
    }))

  state.candidates = list(raw.candidates)
    .filter(item => str(item.id) && str(item.name))
    .map(item => ({
      id: str(item.id),
      name: str(item.name),
      phone: str(item.phone),
      email: str(item.email),
      positionId: typeof item.positionId === 'string' ? item.positionId : null,
      resumeId: typeof item.resumeId === 'string' ? item.resumeId : null,
      source: str(item.source),
      stage: (str(item.stage, 'screening') as RecruitmentState['candidates'][number]['stage']),
      status: (str(item.status, 'active') as RecruitmentState['candidates'][number]['status']),
      owner: str(item.owner),
      nextFollowUpAt: str(item.nextFollowUpAt),
      lastContactAt: str(item.lastContactAt),
      notes: str(item.notes),
      stageHistory: Array.isArray(item.stageHistory)
        ? item.stageHistory.map(entry => ({
          stage: str((entry as Record<string, unknown>).stage, 'screening') as RecruitmentState['candidates'][number]['stage'],
          at: str((entry as Record<string, unknown>).at),
          note: str((entry as Record<string, unknown>).note),
        }))
        : [],
      createdAt: str(item.createdAt),
      updatedAt: str(item.updatedAt),
    }))

  state.communications = list(raw.communications)
    .filter(item => str(item.id) && str(item.candidateId))
    .map(item => ({
      id: str(item.id),
      candidateId: str(item.candidateId),
      channel: (str(item.channel, 'phone') as RecruitmentState['communications'][number]['channel']),
      startedAt: str(item.startedAt),
      durationSec: num(item.durationSec, 0),
      questions: Array.isArray(item.questions) ? item.questions.map(q => str(q)).filter(Boolean) : [],
      notes: str(item.notes),
      outcome: str(item.outcome),
      nextAction: str(item.nextAction),
      nextFollowUpAt: str(item.nextFollowUpAt),
      createdAt: str(item.createdAt),
    }))

  state.interviews = list(raw.interviews)
    .filter(item => str(item.id) && str(item.candidateId))
    .map(item => ({
      id: str(item.id),
      candidateId: str(item.candidateId),
      round: (item.round === 2 ? 2 : 1) as 1 | 2,
      scheduledAt: str(item.scheduledAt),
      interviewer: str(item.interviewer),
      questions: Array.isArray(item.questions) ? item.questions.map(q => str(q)).filter(Boolean) : [],
      notes: str(item.notes),
      summary: str(item.summary),
      scores: (item.scores && typeof item.scores === 'object'
        ? item.scores
        : {}) as RecruitmentState['interviews'][number]['scores'],
      recommendation: (str(item.recommendation) as RecruitmentState['interviews'][number]['recommendation']),
      createdAt: str(item.createdAt),
      updatedAt: str(item.updatedAt),
    }))

  state.settings = normalizeSettings(raw.settings)
  state.schemaVersion = SCHEMA_VERSION
  return state
}

async function writeStateUnlocked(state: RecruitmentState): Promise<void> {
  await ensureDirs()
  const tmp = `${DATA_FILE}.tmp`
  await writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 })
  await chmod(tmp, 0o600)
  await rename(tmp, DATA_FILE)
}

interface LoadedState {
  state: RecruitmentState
  warning: string
}

async function loadStateUnlocked(): Promise<LoadedState> {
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
      // 备份失败不阻塞启动，UI 仍会提示数据异常
    }
    const state = defaultState()
    await writeStateUnlocked(state)
    return { state, warning: `数据文件损坏，已备份到 ${backup}，并从空数据开始` }
  }
}

export function loadState(): Promise<LoadedState> {
  return enqueue(loadStateUnlocked)
}

export interface MutationResult<T> {
  state: RecruitmentState
  result: T
  warning: string
}

/** 读-改-写串行执行，避免两个请求基于同一份旧快照互相覆盖。 */
export function mutateState<T>(mutator: (state: RecruitmentState) => Promise<T> | T): Promise<MutationResult<T>> {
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

export async function importState(raw: unknown): Promise<RecruitmentState> {
  const state = normalizeState(raw)
  await ensureDirs()
  try {
    await copyFile(DATA_FILE, join(DATA_DIR, `data.backup.${Date.now()}.json`))
  } catch {
    // 首次导入没有旧文件可备份
  }
  await enqueue(() => writeStateUnlocked(state))
  return state
}

export async function saveResumeText(id: string, text: string): Promise<string> {
  assertSafeId(id)
  await ensureDirs()
  const file = join(RESUME_DIR, `${id}.txt`)
  await writeFile(file, text, { mode: 0o600 })
  await chmod(file, 0o600)
  return file
}

export async function readResumeText(id: string): Promise<string> {
  assertSafeId(id)
  return await readFile(join(RESUME_DIR, `${id}.txt`), 'utf8')
}

export async function saveResumeFile(id: string, ext: string, data: Buffer): Promise<string> {
  assertSafeId(id)
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').slice(0, 8)
  if (!safeExt) throw new Error('非法的文件扩展名')
  await ensureDirs()
  const file = join(RESUME_FILE_DIR, `${id}.${safeExt}`)
  await writeFile(file, data, { mode: 0o600 })
  await chmod(file, 0o600)
  return file
}

export async function deleteResumeFiles(id: string, ext: string): Promise<void> {
  assertSafeId(id)
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').slice(0, 8)
  const targets = [join(RESUME_DIR, `${id}.txt`)]
  if (safeExt) targets.push(join(RESUME_FILE_DIR, `${id}.${safeExt}`))
  for (const target of targets) {
    try {
      await rm(target, { force: true })
    } catch {
      // 文件缺失不算失败
    }
  }
}
