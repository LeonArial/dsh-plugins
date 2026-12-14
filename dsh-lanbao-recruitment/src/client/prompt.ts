/**
 * AI 协作：把工作台数据拼成结构化提示词，交给 DSH 助手分析，再把结论粘回台账。
 */
import { DIMENSION_KEYS, DIMENSION_LABELS, STAGE_LABELS } from '../types.ts'
import type { Candidate, Communication, Interview, Position, Resume } from '../types.ts'

const MAX_RESUME_CHARS = 6000

function truncate(text: string): string {
  const clean = text.replace(/\n{3,}/g, '\n\n').trim()
  return clean.length > MAX_RESUME_CHARS ? `${clean.slice(0, MAX_RESUME_CHARS)}\n…（简历正文已截断）` : clean
}

function positionBlock(position: Position | null): string {
  if (!position) return '岗位：未指定'
  const weights = DIMENSION_KEYS.map(key => `${DIMENSION_LABELS[key]} ${position.profile[key]}`).join('、')
  const lines = [
    `岗位：${position.title}${position.department ? `（${position.department}）` : ''}`,
    `画像权重：${weights}`,
  ]
  if (position.keywords.length > 0) lines.push(`关键词：${position.keywords.join('、')}`)
  if (position.jdText) lines.push(`JD：\n${truncate(position.jdText)}`)
  return lines.join('\n')
}

function matchBlock(resume: Resume | null): string {
  if (!resume?.matchDetail) return '规则匹配：暂无'
  const { detail } = { detail: resume.matchDetail }
  const dims = DIMENSION_KEYS.map((key) => {
    const item = detail.dimensions[key]
    return `- ${DIMENSION_LABELS[key]}：${item.score} 分（置信度 ${item.confidence}）${item.reason}`
  }).join('\n')
  const lines = [`规则匹配总分：${detail.overall}`, dims]
  if (detail.matchedKeywords.length > 0) lines.push(`命中关键词：${detail.matchedKeywords.join('、')}`)
  if (detail.missingKeywords.length > 0) lines.push(`缺失关键词：${detail.missingKeywords.join('、')}`)
  return lines.join('\n')
}

export function buildResumeMatchPrompt(position: Position | null, resume: Resume, text: string): string {
  return [
    '你是招聘专家。请根据岗位需求与人员画像，评估这份简历的匹配度。',
    '',
    positionBlock(position),
    '',
    matchBlock(resume),
    '',
    `简历正文：\n${truncate(text)}`,
    '',
    '请输出：',
    '1. 六维评价（稳定性、工作态度、忠诚度、专业能力、主动性、文化认同），每维给 0-100 分和一句依据；',
    '2. 三个最需要面试确认的风险点；',
    '3. 建议的面试问题 5 个；',
    '4. 一句话结论：建议推进 / 谨慎推进 / 不建议。',
  ].join('\n')
}

export function buildInterviewPrompt(
  candidate: Candidate,
  position: Position | null,
  resume: Resume | null,
  interview: Partial<Interview>,
): string {
  const scores = DIMENSION_KEYS
    .map(key => `${DIMENSION_LABELS[key]} ${interview.scores?.[key] ?? '未评'}`)
    .join('、')
  return [
    `你是面试官助手。请根据面试记录，输出结构化评价，供录入招聘台账。`,
    '',
    `候选人：${candidate.name}（当前阶段：${STAGE_LABELS[candidate.stage]}）`,
    positionBlock(position),
    '',
    matchBlock(resume),
    '',
    `面试轮次：${interview.round === 2 ? '二面' : '一面'}`,
    `面试官：${interview.interviewer || '未填'}`,
    `面试问题：${(interview.questions ?? []).join('；') || '未记录'}`,
    `面试记录：\n${truncate(interview.notes ?? '')}`,
    `面试官已打维度分：${scores}`,
    '',
    '请输出：',
    '1. 六维评价（每维 1-5 分 + 依据）；',
    '2. 关键亮点 2-3 条；',
    '3. 风险与待确认点 2-3 条；',
    '4. 结论：通过 / 待定 / 不通过，并给出理由。',
  ].join('\n')
}

export function buildCommunicationPrompt(
  candidate: Candidate,
  position: Position | null,
  resume: Resume | null,
  communication: Partial<Communication>,
): string {
  return [
    '你是招聘顾问。请根据电话沟通记录，整理要点并给出后续建议。',
    '',
    `候选人：${candidate.name}`,
    positionBlock(position),
    '',
    matchBlock(resume),
    '',
    `沟通方式：${communication.channel ?? 'phone'}`,
    `已问问题：${(communication.questions ?? []).join('；') || '未记录'}`,
    `沟通记录：\n${truncate(communication.notes ?? '')}`,
    '',
    '请输出：',
    '1. 候选人意向与到岗时间判断；',
    '2. 关键信息摘要 3 条；',
    '3. 风险点；',
    '4. 下一步建议（是否安排面试、面试重点）。',
  ].join('\n')
}

export function buildJdPrompt(jdText: string): string {
  return [
    '请从下面这段 JD 中提取招聘关键词，用于简历匹配。',
    '',
    truncate(jdText),
    '',
    '请输出：',
    '1. 核心技能关键词 8-15 个（逗号分隔）；',
    '2. 必备条件与加分项分别列出；',
    '3. 建议的六维画像权重（稳定性、工作态度、忠诚度、专业能力、主动性、文化认同，合计 100）。',
  ].join('\n')
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.append(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch {
      return false
    }
  }
}
