/**
 * 规则化匹配：关键词覆盖 + 画像六维评分 + 自动归类 + 自动命名。
 * 纯函数，宿主半边与浏览器半边共用；软性维度只给低置信度，面试必须复核。
 */
import { DIMENSION_KEYS } from './types.ts'
import type { DimensionKey, DimensionScore, MatchDetail, Position } from './types.ts'
import type { ParsedResume } from './resume.ts'

export const DEFAULT_QUESTIONS: Record<DimensionKey, string[]> = {
  stability: [
    '上一段工作离职的主要原因是什么？',
    '近三年换过几次工作？每次换工作的判断依据是什么？',
    '你期望下一份工作能待多久？三年内的职业规划是什么？',
  ],
  attitude: [
    '举例说明一次你主动承担额外工作并完成的情况。',
    '面对紧急任务时你如何安排优先级？举例说明。',
    '你收到过最有用的一次批评是什么？之后怎么改进的？',
  ],
  loyalty: [
    '如果公司短期无法提供晋升机会，你会怎么选择？',
    '你更看重薪资、平台还是直属上级？为什么？',
    '遇到与团队意见不一致时，你一般怎么处理？',
  ],
  professional: [
    '请介绍一个你主导完成、结果可量化的项目。',
    '这个岗位的核心难点你怎么理解？你有哪些直接经验？',
    '如果让你在一个月内补齐某项技能，你会怎么安排？',
  ],
  initiative: [
    '最近一次你主动发现并推动解决的问题是什么？',
    '在没有明确要求时，你一般怎么推进工作？',
    '有没有做过超出岗位说明书的事情？结果如何？',
  ],
  culture: [
    '你理想中的团队协作方式是什么样的？',
    '举例说明一次跨部门协作中你如何处理分歧。',
    '你怎么理解我们公司的价值观？哪些地方让你认同？',
  ],
}

const SOFT_EVIDENCE: Record<Exclude<DimensionKey, 'stability' | 'professional'>, string[]> = {
  attitude: ['认真', '负责', '细致', '踏实', '抗压', '执行', '投入', '严谨', '完成'],
  loyalty: ['长期', '稳定', '三年', '五年', '留任', '持续', '共同', '陪伴'],
  initiative: ['主动', '主导', '推动', '发起', '独立', '自驱', '牵头', '提出'],
  culture: ['团队', '协作', '沟通', '文化', '价值观', '认同', '配合', '分享'],
}

const STOPWORDS = new Set([
  '负责', '工作', '公司', '进行', '相关', '能够', '具有', '优先', '熟悉', '熟练', '使用', '以上', '学历',
  '本科', '经验', '能力', '良好', '沟通', '团队', '精神', '以及', '或者', '其他', '我们', '你们', '岗位',
  '要求', '职位', '描述', '职责', '完成', '配合', '参与', '支持', '提供', '日常', '管理', '项目', '业务',
  '有良好', '有较强', '年以上', '及以上', '者优先', '优先考虑',
])

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function round(value: number): number {
  return Math.round(value)
}

/** 英文/数字词直接取，中文按标点切段后生成 2-4 字片段，按词频取前 N。 */
export function extractKeywords(text: string, limit = 25): string[] {
  const counts = new Map<string, number>()

  for (const raw of text.match(/[A-Za-z][A-Za-z0-9+#.-]{1,19}/g) ?? []) {
    const token = raw.toLowerCase()
    counts.set(token, (counts.get(token) ?? 0) + 2)
  }

  for (const segment of text.split(/[^\u4e00-\u9fa5]+/)) {
    if (segment.length < 2) continue
    if (segment.length <= 6) {
      if (!STOPWORDS.has(segment)) counts.set(segment, (counts.get(segment) ?? 0) + 2)
      continue
    }
    for (let size = 2; size <= 4; size += 1) {
      for (let index = 0; index + size <= segment.length; index += 1) {
        const token = segment.slice(index, index + size)
        if (STOPWORDS.has(token)) continue
        counts.set(token, (counts.get(token) ?? 0) + 1)
      }
    }
  }

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([token]) => token)
}

function evidenceHits(text: string, words: string[]): string[] {
  return words.filter(word => text.includes(word))
}

export function scoreResume(text: string, position: Position, parsed?: ParsedResume): MatchDetail {
  const haystack = text.toLowerCase()
  const keywords = position.keywords.length > 0 ? position.keywords : extractKeywords(position.jdText, 25)
  const matchedKeywords = keywords.filter(keyword => keyword && haystack.includes(keyword.toLowerCase()))
  const missingKeywords = keywords.filter(keyword => keyword && !matchedKeywords.includes(keyword))
  const coverage = keywords.length > 0 ? matchedKeywords.length / keywords.length : 0

  const years = parsed?.yearsOfExperience ?? 0
  const totalMonths = parsed?.totalMonths ?? 0
  const jobCount = parsed?.jobCount ?? 0

  const professionalScore = clamp(round(coverage * 72 + Math.min(years, 10) * 3), 0, 100)

  let stabilityScore = 50
  if (totalMonths > 0 && jobCount > 0) {
    const averageMonths = totalMonths / jobCount
    stabilityScore = clamp(round(averageMonths * 2.6 - Math.max(0, jobCount - 4) * 6), 20, 95)
  }

  const dimensions: Record<DimensionKey, DimensionScore> = {
    professional: {
      score: professionalScore,
      confidence: keywords.length > 0 ? 'high' : 'medium',
      reason: keywords.length > 0
        ? `命中关键词 ${matchedKeywords.length}/${keywords.length}${years ? `，工作年限约 ${years} 年` : ''}`
        : '岗位未配置关键词或 JD，仅按年限估算',
    },
    stability: {
      score: stabilityScore,
      confidence: totalMonths > 0 ? 'medium' : 'low',
      reason: totalMonths > 0
        ? `识别到 ${jobCount} 段经历，累计约 ${Math.round(totalMonths / 12 * 10) / 10} 年`
        : '简历中未识别到可解析的起止时间，需面试确认',
    },
    attitude: { score: 0, confidence: 'low', reason: '' },
    loyalty: { score: 0, confidence: 'low', reason: '' },
    initiative: { score: 0, confidence: 'low', reason: '' },
    culture: { score: 0, confidence: 'low', reason: '' },
  }

  for (const key of ['attitude', 'loyalty', 'initiative', 'culture'] as const) {
    const hits = evidenceHits(text, SOFT_EVIDENCE[key])
    const score = clamp(50 + hits.length * 8, 40, 90)
    dimensions[key] = {
      score,
      confidence: 'low',
      reason: hits.length > 0
        ? `简历出现「${hits.slice(0, 4).join('、')}」等线索，仅供参考`
        : '简历中没有可用的行为线索，需面试确认',
    }
  }

  const weights = DIMENSION_KEYS.map(key => Math.max(0, position.profile[key] ?? 0))
  const weightSum = weights.reduce((sum, value) => sum + value, 0) || DIMENSION_KEYS.length
  let overall = 0
  DIMENSION_KEYS.forEach((key, index) => {
    const weight = weights[index] || 1
    overall += dimensions[key].score * (weight / weightSum)
  })

  return {
    overall: round(overall),
    dimensions,
    matchedKeywords: matchedKeywords.slice(0, 30),
    missingKeywords: missingKeywords.slice(0, 30),
  }
}

export interface PositionMatch {
  position: Position
  detail: MatchDetail
}

export function matchPositions(text: string, parsed: ParsedResume | undefined, positions: Position[]): PositionMatch[] {
  return positions
    .filter(position => position.status !== 'closed')
    .map(position => ({ position, detail: scoreResume(text, position, parsed) }))
    .sort((left, right) => right.detail.overall - left.detail.overall)
}

export interface NamingContext {
  position: string
  name: string
  date: string
  source: string
  index: number
}

export function formatResumeName(template: string, context: NamingContext): string {
  const tokens: Record<string, string> = {
    position: context.position || '未分类',
    name: context.name || '未知',
    date: context.date,
    source: context.source || '未标注来源',
    index: String(context.index),
  }
  return template
    .replace(/\{(\w+)\}/g, (all, key: string) => tokens[key] ?? all)
    .replace(/[\\/:*?"<>|\r\n\t]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || '简历'
}

export function uniqueName(base: string, existing: readonly string[]): string {
  const used = new Set(existing)
  if (!used.has(base)) return base
  let suffix = 2
  while (used.has(`${base}-${suffix}`)) suffix += 1
  return `${base}-${suffix}`
}

/** 面试/电话沟通的问题推荐：先取岗位题库，再补齐低分维度的默认问题。 */
export function recommendQuestions(position: Position | null, detail: MatchDetail | null, round: 1 | 2): string[] {
  const bank = position ? (round === 1 ? position.questionBank.first : position.questionBank.second) : []
  const result = [...bank]
  const weak = detail
    ? DIMENSION_KEYS.filter(key => detail.dimensions[key].score < 60 || detail.dimensions[key].confidence === 'low')
    : [...DIMENSION_KEYS]

  for (const key of weak) {
    const candidates = DEFAULT_QUESTIONS[key]
    const pick = candidates[(round - 1) % candidates.length]
    if (pick && !result.includes(pick)) result.push(pick)
    if (result.length >= 10) break
  }

  if (result.length === 0) {
    for (const key of DIMENSION_KEYS) {
      result.push(DEFAULT_QUESTIONS[key][0])
    }
  }
  return result.slice(0, 10)
}
