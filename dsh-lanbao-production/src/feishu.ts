/**
 * 飞书自定义机器人 Webhook：只做推送，推送生产经理日报。
 */
import { buildTodos, pad, projectSummary, todayString } from './analytics.ts'
import type { ProductionState } from './types.ts'

export function nowTime(date = new Date()): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function maskWebhook(webhook: string): string {
  if (!webhook) return ''
  return `https://open.feishu.cn/****${webhook.slice(-6)}`
}

export interface ProductionDigest {
  text: string
  high: number
  medium: number
  low: number
  total: number
}

export function buildDigest(state: ProductionState, today: string): ProductionDigest {
  const summary = projectSummary(state, today)
  const todos = buildTodos(state, today)
  const high = todos.filter(todo => todo.severity === 'high')
  const medium = todos.filter(todo => todo.severity === 'medium')
  const low = todos.filter(todo => todo.severity === 'low')

  const lines: string[] = [
    `【生产经理日报 ${today}】${state.project.name || '未命名项目'}`,
    `总体进度：实际 ${summary.overallProgress}% / 计划 ${summary.plannedProgress}%，偏差 ${summary.variance >= 0 ? '+' : ''}${summary.variance}%`,
    `工序：共 ${summary.totalTasks} 项，已完成 ${summary.doneTasks}，进行中 ${summary.inProgressTasks}，逾期 ${summary.delayedTasks}，偏差 ${summary.deviationTasks}`,
    `风险：安全质量未闭环 ${summary.openIssues}（逾期 ${summary.overdueIssues}），人材机逾期 ${summary.overdueResources}，签证变更逾期 ${summary.overdueChanges}`,
    `待办合计：${todos.length} 项（高 ${high.length} / 中 ${medium.length} / 低 ${low.length}）`,
  ]

  if (todos.length === 0) {
    lines.push('', '今日无逾期/预警事项。')
  } else {
    lines.push('', `高优先级（${high.length}）`)
    if (high.length === 0) lines.push('· 无')
    else for (const todo of high.slice(0, 12)) {
      lines.push(`· ${todo.title}${todo.dueDate ? `（${todo.dueDate}）` : ''}：${todo.detail}`)
    }

    lines.push('', `中优先级（${medium.length}）`)
    if (medium.length === 0) lines.push('· 无')
    else for (const todo of medium.slice(0, 12)) {
      lines.push(`· ${todo.title}${todo.dueDate ? `（${todo.dueDate}）` : ''}：${todo.detail}`)
    }

    if (low.length > 0) {
      lines.push('', `其他提醒（${low.length}）`)
      for (const todo of low.slice(0, 8)) lines.push(`· ${todo.title}`)
      if (low.length > 8) lines.push(`· 其余 ${low.length - 8} 项见工作台待办预警`)
    }
  }

  return { text: lines.join('\n'), high: high.length, medium: medium.length, low: low.length, total: todos.length }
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

export { todayString }