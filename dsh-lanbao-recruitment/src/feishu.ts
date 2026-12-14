/**
 * 飞书自定义机器人 Webhook：只做推送，不做反向查询。
 */
import { ACTIVE_STAGES, STAGE_LABELS } from './types.ts'
import type { Candidate, Position, RecruitmentState } from './types.ts'

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

export function todayString(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function nowTime(date = new Date()): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function maskWebhook(webhook: string): string {
  if (!webhook) return ''
  const tail = webhook.slice(-6)
  return `https://open.feishu.cn/****${tail}`
}

export interface Digest {
  text: string
  dueCount: number
  interviewCount: number
  offerCount: number
  newResumeCount: number
}

function findName(candidates: Candidate[], id: string): string {
  return candidates.find(candidate => candidate.id === id)?.name ?? '未知候选人'
}

function findTitle(positions: Position[], id: string | null): string {
  if (!id) return '未指定岗位'
  return positions.find(position => position.id === id)?.title ?? '未指定岗位'
}

export function buildDigest(state: RecruitmentState, today: string): Digest {
  const active = state.candidates.filter(
    candidate => candidate.status === 'active' && ACTIVE_STAGES.includes(candidate.stage),
  )

  const due = active.filter(candidate => candidate.nextFollowUpAt && candidate.nextFollowUpAt <= today)
  const offers = state.candidates.filter(candidate => candidate.stage === 'offer' && candidate.status === 'active')
  const interviews = state.interviews.filter(
    interview => interview.scheduledAt && interview.scheduledAt.slice(0, 10) === today,
  )

  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayText = todayString(yesterday)
  const newResumes = state.resumes.filter(resume => resume.importedAt.slice(0, 10) === yesterdayText)

  const lines: string[] = [`【招聘日报 ${today}】`, `推进中候选人：${active.length} 人`]

  lines.push('', `今日面试（${interviews.length}）`)
  if (interviews.length === 0) {
    lines.push('· 无')
  } else {
    for (const interview of interviews) {
      const time = interview.scheduledAt.slice(11, 16)
      const candidate = state.candidates.find(item => item.id === interview.candidateId)
      lines.push(
        `· ${time || '待定'} ${findName(state.candidates, interview.candidateId)} · ${findTitle(state.positions, candidate?.positionId ?? null)} · ${interview.round === 1 ? '一面' : '二面'}`,
      )
    }
  }

  lines.push('', `待跟进（${due.length}）`)
  if (due.length === 0) {
    lines.push('· 无')
  } else {
    for (const candidate of due.slice(0, 15)) {
      lines.push(
        `· ${candidate.name} · ${findTitle(state.positions, candidate.positionId)} · ${STAGE_LABELS[candidate.stage]} · 计划 ${candidate.nextFollowUpAt}`,
      )
    }
    if (due.length > 15) lines.push(`· 其余 ${due.length - 15} 人见工作台`)
  }

  if (offers.length > 0) {
    lines.push('', `Offer 待确认（${offers.length}）`)
    for (const candidate of offers) lines.push(`· ${candidate.name} · ${findTitle(state.positions, candidate.positionId)}`)
  }

  if (newResumes.length > 0) {
    lines.push('', `昨日新简历（${newResumes.length}）`)
    for (const resume of newResumes.slice(0, 10)) {
      lines.push(`· ${resume.displayName}${resume.matchScore ? ` · 匹配 ${resume.matchScore}` : ''}`)
    }
  }

  return {
    text: lines.join('\n'),
    dueCount: due.length,
    interviewCount: interviews.length,
    offerCount: offers.length,
    newResumeCount: newResumes.length,
  }
}

export async function sendFeishuText(webhook: string, text: string): Promise<void> {
  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ msg_type: 'text', content: { text } }),
    signal: AbortSignal.timeout(8000),
  })

  if (!response.ok) throw new Error(`飞书返回 HTTP ${response.status}`)

  const payload = (await response.json().catch(() => ({}))) as { code?: number; msg?: string; StatusCode?: number }
  const code = payload.code ?? payload.StatusCode ?? 0
  if (code !== 0) throw new Error(payload.msg ? `飞书返回 ${code}：${payload.msg}` : `飞书返回 ${code}`)
}
