/**
 * 生产经理工作台的分析引擎：进度偏差、工序穿插、逾期事项、分包考核建议、统一待办。
 * 纯函数，宿主半边（飞书摘要）与浏览器半边（概览/待办/统计）共用。
 */
import type {
  ChangeOrder,
  EvalDimension,
  InterleaveRisk,
  Issue,
  ProductionState,
  ProjectSummary,
  ResourceEntry,
  Subcontractor,
  SubcontractorEvaluation,
  SubcontractorSuggestion,
  Task,
  TaskMetrics,
  TodoItem,
} from './types.ts'
import { EVAL_DIMENSIONS, EVAL_LABELS } from './types.ts'

export function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

export function todayString(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function parseDateOnly(value: string): Date | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value)
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? null : date
}

export function dateAdd(value: string, days: number): string {
  const date = parseDateOnly(value) ?? new Date()
  date.setDate(date.getDate() + days)
  return todayString(date)
}

/** to - from，单位天；无效日期返回 0。 */
export function daysBetween(from: string, to: string): number {
  const left = parseDateOnly(from)
  const right = parseDateOnly(to)
  if (!left || !right) return 0
  return Math.round((right.getTime() - left.getTime()) / 86400000)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function round(value: number): number {
  return Math.round(value)
}

export function taskMetrics(task: Task, threshold: number, today: string): TaskMetrics {
  const progress = clamp(task.progress ?? 0, 0, 100)
  let plannedProgress = 0
  if (task.planStart && task.planEnd) {
    if (today <= task.planStart) plannedProgress = 0
    else if (today >= task.planEnd) plannedProgress = 100
    else {
      const total = Math.max(1, daysBetween(task.planStart, task.planEnd))
      const elapsed = Math.max(0, daysBetween(task.planStart, today))
      plannedProgress = clamp((elapsed / total) * 100, 0, 100)
    }
  }
  plannedProgress = round(plannedProgress)
  const variance = round(progress - plannedProgress)
  const done = progress >= 100 || Boolean(task.actualEnd)
  const delayDays = !done && task.planEnd && today > task.planEnd ? Math.max(0, daysBetween(task.planEnd, today)) : 0
  const overdueStartDays = !done && progress === 0 && !task.actualStart && task.planStart && today > task.planStart
    ? Math.max(0, daysBetween(task.planStart, today))
    : 0

  let status: TaskMetrics['status'] = 'not_started'
  if (done) status = 'done'
  else if (delayDays > 0) status = 'delayed'
  else if (progress > 0 || task.actualStart) status = 'in_progress'

  const deviation = !done && plannedProgress > 0 && variance <= -Math.abs(threshold)
  let risk: TaskMetrics['risk'] = 'none'
  if (done) risk = 'none'
  else if (delayDays > 0 || overdueStartDays > 0) risk = 'high'
  else if (deviation) risk = 'medium'
  else if (plannedProgress > 0 && variance < 0) risk = 'low'

  return { task, status, plannedProgress, variance, delayDays, overdueStartDays, deviation, risk }
}

export function allTaskMetrics(state: ProductionState, today: string): TaskMetrics[] {
  return state.tasks.map(task => taskMetrics(task, state.settings.deviationThreshold, today))
}

export function interleaveRisks(state: ProductionState, today: string, lookahead = state.settings.lookaheadDays): InterleaveRisk[] {
  const tasks = state.tasks.filter(task => task.progress < 100 && !task.actualEnd)
  const byId = new Map(state.tasks.map(task => [task.id, task]))
  const riskKey = new Set<string>()
  const risks: InterleaveRisk[] = []
  const horizon = dateAdd(today, lookahead)

  function push(predecessor: Task, successor: Task, severity: InterleaveRisk['severity'], title: string, detail: string): void {
    const key = `${predecessor.id}->${successor.id}`
    if (riskKey.has(key)) return
    riskKey.add(key)
    risks.push({
      id: `interleave-${predecessor.id}-${successor.id}`,
      predecessor,
      successor,
      severity,
      title,
      detail,
      date: successor.planStart || successor.planEnd || today,
    })
  }

  for (const successor of tasks) {
    for (const predecessorId of successor.predecessorIds) {
      const predecessor = byId.get(predecessorId)
      if (!predecessor || predecessor.id === successor.id) continue
      if (predecessor.progress < 100 && !predecessor.actualEnd) {
        if (successor.planStart && successor.planStart <= horizon && successor.progress === 0) {
          const severity: InterleaveRisk['severity'] =
            successor.planStart <= dateAdd(today, 3) ? 'high' : 'medium'
          push(
            predecessor,
            successor,
            severity,
            '前置未完成，穿插有风险',
            `前置「${predecessor.name}」当前 ${predecessor.progress}%，后置「${successor.name}」计划 ${successor.planStart} 开始，需确认作业面是否移交。`,
          )
        }
      } else if (successor.progress === 0 && successor.planStart && successor.planStart <= horizon) {
        push(
          predecessor,
          successor,
          successor.planStart <= dateAdd(today, 2) ? 'medium' : 'low',
          '前置已完成，可安排穿插进场',
          `前置「${predecessor.name}」已完成，后置「${successor.name}」计划 ${successor.planStart} 开始，可提前安排人材机。`,
        )
      }
    }
  }

  // 没有显式前置关系时，按同一区域/楼栋的相邻工序做启发式穿插提醒。
  const groups = new Map<string, Task[]>()
  for (const task of tasks) {
    if (!task.area || !task.planStart || !task.planEnd) continue
    const list = groups.get(task.area) ?? []
    list.push(task)
    groups.set(task.area, list)
  }
  for (const [area, list] of groups) {
    const sorted = [...list].sort((left, right) => left.planStart.localeCompare(right.planStart))
    for (let index = 0; index < sorted.length - 1; index += 1) {
      const current = sorted[index]
      const next = sorted[index + 1]
      if (!next.planStart || next.planStart > horizon || next.progress > 0) continue
      if (current.progress >= 90 || current.discipline === next.discipline) continue
      if (next.planStart > dateAdd(current.planEnd || next.planStart, 5)) continue
      const hasExplicit = next.predecessorIds.includes(current.id)
      if (hasExplicit) continue
      push(
        current,
        next,
        next.planStart <= today ? 'medium' : 'low',
        `${area} 工序穿插提醒`,
        `「${current.name}」当前 ${current.progress}%，计划 ${current.planEnd} 完成；「${next.name}」计划 ${next.planStart} 进场，注意作业面穿插。`,
      )
    }
  }

  const order = { high: 0, medium: 1, low: 2 }
  return risks.sort((left, right) => order[left.severity] - order[right.severity] || left.date.localeCompare(right.date)).slice(0, 40)
}

export interface IssueMetric {
  issue: Issue
  overdue: boolean
  overdueDays: number
  dueSoon: boolean
  open: boolean
}

export function issueMetric(issue: Issue, today: string, lookahead: number): IssueMetric {
  const open = issue.status !== 'closed'
  const overdue = open && Boolean(issue.deadline) && issue.deadline < today
  const overdueDays = overdue ? Math.max(0, daysBetween(issue.deadline, today)) : 0
  const dueSoon = open && !overdue && Boolean(issue.deadline) && issue.deadline <= dateAdd(today, lookahead)
  return { issue, overdue, overdueDays, dueSoon, open }
}

export interface ResourceMetric {
  resource: ResourceEntry
  arrived: boolean
  overdue: boolean
  overdueDays: number
  dueSoon: boolean
  displayStatus: 'arrived' | 'partial' | 'delayed' | 'ordered' | 'planned'
}

export function resourceMetric(resource: ResourceEntry, today: string, lookahead: number): ResourceMetric {
  const arrived = Boolean(resource.actualDate) || resource.status === 'arrived'
  const overdue = !arrived && Boolean(resource.plannedDate) && resource.plannedDate < today
  const overdueDays = overdue ? Math.max(0, daysBetween(resource.plannedDate, today)) : 0
  const dueSoon = !arrived && !overdue && Boolean(resource.plannedDate) && resource.plannedDate <= dateAdd(today, lookahead)
  let displayStatus: ResourceMetric['displayStatus'] = 'planned'
  if (arrived) displayStatus = 'arrived'
  else if (overdue) displayStatus = 'delayed'
  else if (resource.status === 'partial' || resource.actualQty > 0) displayStatus = 'partial'
  else if (resource.status === 'ordered') displayStatus = 'ordered'
  return { resource, arrived, overdue, overdueDays, dueSoon, displayStatus }
}

export interface ChangeMetric {
  change: ChangeOrder
  open: boolean
  overdue: boolean
  overdueDays: number
  dueSoon: boolean
}

export function changeMetric(change: ChangeOrder, today: string, lookahead: number): ChangeMetric {
  const open = change.status === 'draft' || change.status === 'submitted'
  const submitted = change.status === 'submitted'
  const overdue = submitted && Boolean(change.deadline) && change.deadline < today
  const overdueDays = overdue ? Math.max(0, daysBetween(change.deadline, today)) : 0
  const dueSoon = submitted && !overdue && Boolean(change.deadline) && change.deadline <= dateAdd(today, lookahead)
  return { change, open, overdue, overdueDays, dueSoon }
}

export function averageScore(scores: Record<EvalDimension, number>): number {
  const total = EVAL_DIMENSIONS.reduce((sum, key) => sum + (scores[key] ?? 0), 0)
  return Math.round(total / EVAL_DIMENSIONS.length)
}

export function gradeOf(total: number, scores: Record<EvalDimension, number>): 'A' | 'B' | 'C' | 'D' {
  let min = 100
  for (const key of EVAL_DIMENSIONS) min = Math.min(min, scores[key] ?? 0)
  if (total >= 90 && min >= 80) return 'A'
  if (total >= 80 && min >= 70) return 'B'
  if (total >= 70 && min >= 60) return 'C'
  return 'D'
}

function latestEvaluation(sub: Subcontractor): SubcontractorEvaluation | null {
  if (sub.evaluations.length === 0) return null
  return [...sub.evaluations].sort((left, right) => right.date.localeCompare(left.date))[0]
}

export function evaluationDue(sub: Subcontractor, today: string): boolean {
  if (sub.status !== 'active') return false
  const latest = latestEvaluation(sub)
  if (!latest) return true
  return daysBetween(latest.date, today) > 30
}

export function subcontractorSuggestion(sub: Subcontractor, state: ProductionState, today: string): SubcontractorSuggestion {
  const tasks = state.tasks.filter(task => task.subcontractorId === sub.id)
  const taskMetricsList = tasks.map(task => taskMetrics(task, state.settings.deviationThreshold, today))
  const delayedTasks = taskMetricsList.filter(item => item.delayDays > 0 || item.status === 'delayed').length
  const deviationTasks = taskMetricsList.filter(item => item.deviation).length
  const issues = state.issues.filter(issue => issue.subcontractorId === sub.id && issue.status !== 'closed')
  const overdueIssues = issues.filter(issue => issue.deadline && issue.deadline < today)
  const qualityOpen = issues.filter(issue => issue.type === 'quality').length
  const safetyOpen = issues.filter(issue => issue.type === 'safety').length
  const qualityOverdue = overdueIssues.filter(issue => issue.type === 'quality').length
  const safetyOverdue = overdueIssues.filter(issue => issue.type === 'safety').length
  const overdueResources = state.resources.filter((resource) => {
    if (resource.subcontractorId !== sub.id) return false
    const metric = resourceMetric(resource, today, state.settings.lookaheadDays)
    return metric.overdue
  }).length
  const overdueChanges = state.changes.filter((change) => {
    if (change.subcontractorId !== sub.id) return false
    return changeMetric(change, today, state.settings.lookaheadDays).overdue
  }).length

  const quality = clamp(100 - qualityOpen * 4 - qualityOverdue * 8, 0, 100)
  const safety = clamp(100 - safetyOpen * 4 - safetyOverdue * 8, 0, 100)
  const schedule = clamp(100 - delayedTasks * 10 - deviationTasks * 5, 0, 100)
  const cooperation = clamp(100 - overdueResources * 5 - overdueChanges * 5, 0, 100)
  const cost = 85
  const reason = `系统建议：延期工序 ${delayedTasks} 项、偏差 ${deviationTasks} 项、未闭环问题 ${issues.length} 项（逾期 ${overdueIssues.length}）、逾期进场 ${overdueResources} 项、逾期签证变更 ${overdueChanges} 项`

  return {
    quality,
    safety,
    schedule,
    cooperation,
    cost,
    reason,
    delayedTasks,
    openIssues: issues.length,
    overdueIssues: overdueIssues.length,
  }
}

export function buildTodos(state: ProductionState, today: string): TodoItem[] {
  const lookahead = state.settings.lookaheadDays
  const todos: TodoItem[] = []

  for (const metric of allTaskMetrics(state, today)) {
    const { task } = metric
    if (metric.delayDays > 0) {
      todos.push({
        id: `task-overdue-${task.id}`,
        type: 'task_overdue',
        severity: 'high',
        title: `工序逾期：${task.name}`,
        detail: `计划 ${task.planEnd} 完成，当前进度 ${task.progress}%，已逾期 ${metric.delayDays} 天`,
        dueDate: task.planEnd,
        module: 'schedule',
        entityId: task.id,
        days: metric.delayDays,
      })
    } else if (metric.overdueStartDays > 0) {
      todos.push({
        id: `task-start-${task.id}`,
        type: 'task_not_started',
        severity: 'high',
        title: `应开未开：${task.name}`,
        detail: `计划 ${task.planStart} 开始，已超过 ${metric.overdueStartDays} 天仍未开始`,
        dueDate: task.planStart,
        module: 'schedule',
        entityId: task.id,
        days: metric.overdueStartDays,
      })
    } else if (metric.deviation) {
      todos.push({
        id: `task-deviation-${task.id}`,
        type: 'task_deviation',
        severity: 'medium',
        title: `进度偏差：${task.name}`,
        detail: `实际 ${task.progress}% / 计划 ${metric.plannedProgress}%，偏差 ${metric.variance}%`,
        dueDate: task.planEnd,
        module: 'schedule',
        entityId: task.id,
        days: Math.abs(metric.variance),
      })
    } else if (task.planStart && task.planStart > today && task.planStart <= dateAdd(today, lookahead)) {
      todos.push({
        id: `task-due-${task.id}`,
        type: 'task_due_start',
        severity: 'medium',
        title: `即将开始：${task.name}`,
        detail: `计划 ${task.planStart} 开始，进度 ${task.progress}%，请确认作业面和人材机`,
        dueDate: task.planStart,
        module: 'schedule',
        entityId: task.id,
      })
    }
    if (task.milestone && !metric.task.actualEnd && metric.task.progress < 100 && task.planEnd
      && task.planEnd >= today && task.planEnd <= dateAdd(today, lookahead)) {
      todos.push({
        id: `task-milestone-${task.id}`,
        type: 'task_milestone',
        severity: 'medium',
        title: `里程碑临近：${task.name}`,
        detail: `计划 ${task.planEnd} 完成，当前进度 ${task.progress}%`,
        dueDate: task.planEnd,
        module: 'schedule',
        entityId: task.id,
      })
    }
  }

  for (const risk of interleaveRisks(state, today, lookahead)) {
    todos.push({
      id: `interleave-${risk.id}`,
      type: 'interleave',
      severity: risk.severity,
      title: risk.title,
      detail: risk.detail,
      dueDate: risk.date,
      module: 'interleaving',
      entityId: risk.successor.id,
    })
  }

  for (const issue of state.issues) {
    const metric = issueMetric(issue, today, lookahead)
    if (metric.overdue) {
      todos.push({
        id: `issue-overdue-${issue.id}`,
        type: 'issue_overdue',
        severity: issue.severity === 'critical' || issue.severity === 'high' ? 'high' : 'medium',
        title: `${issue.type === 'safety' ? '安全' : '质量'}整改逾期：${issue.title}`,
        detail: `整改期限 ${issue.deadline}，已逾期 ${metric.overdueDays} 天，责任人 ${issue.assignee || '未指定'}`,
        dueDate: issue.deadline,
        module: 'issues',
        entityId: issue.id,
        days: metric.overdueDays,
      })
    } else if (metric.dueSoon) {
      todos.push({
        id: `issue-due-${issue.id}`,
        type: 'issue_due',
        severity: 'medium',
        title: `${issue.type === 'safety' ? '安全' : '质量'}整改临期：${issue.title}`,
        detail: `整改期限 ${issue.deadline}，当前状态 ${issue.status}`,
        dueDate: issue.deadline,
        module: 'issues',
        entityId: issue.id,
      })
    }
  }

  for (const resource of state.resources) {
    const metric = resourceMetric(resource, today, lookahead)
    if (metric.overdue) {
      todos.push({
        id: `resource-overdue-${resource.id}`,
        type: 'resource_overdue',
        severity: 'high',
        title: `人材机逾期：${resource.name}`,
        detail: `计划 ${resource.plannedDate} 进场，已逾期 ${metric.overdueDays} 天，实际数量 ${resource.actualQty}/${resource.plannedQty}`,
        dueDate: resource.plannedDate,
        module: 'resources',
        entityId: resource.id,
        days: metric.overdueDays,
      })
    } else if (metric.dueSoon) {
      todos.push({
        id: `resource-due-${resource.id}`,
        type: 'resource_due',
        severity: 'medium',
        title: `人材机临期：${resource.name}`,
        detail: `计划 ${resource.plannedDate} 进场，请确认供应商和到场安排`,
        dueDate: resource.plannedDate,
        module: 'resources',
        entityId: resource.id,
      })
    }
  }

  for (const change of state.changes) {
    const metric = changeMetric(change, today, lookahead)
    if (metric.overdue) {
      todos.push({
        id: `change-overdue-${change.id}`,
        type: 'change_overdue',
        severity: 'high',
        title: `签证变更逾期：${change.title}`,
        detail: `期限 ${change.deadline}，已逾期 ${metric.overdueDays} 天，状态 ${change.status}`,
        dueDate: change.deadline,
        module: 'changes',
        entityId: change.id,
        days: metric.overdueDays,
      })
    } else if (metric.dueSoon) {
      todos.push({
        id: `change-due-${change.id}`,
        type: 'change_due',
        severity: 'medium',
        title: `签证变更临期：${change.title}`,
        detail: `期限 ${change.deadline}，状态 ${change.status}，金额 ${change.amount}`,
        dueDate: change.deadline,
        module: 'changes',
        entityId: change.id,
      })
    }
  }

  for (const sub of state.subcontractors) {
    if (!evaluationDue(sub, today)) continue
    const hasTasks = state.tasks.some(task => task.subcontractorId === sub.id)
    if (!hasTasks && sub.evaluations.length === 0) continue
    const latest = latestEvaluation(sub)
    todos.push({
      id: `sub-eval-${sub.id}`,
      type: 'subcontractor_eval',
      severity: 'low',
      title: `分包考核到期：${sub.name}`,
      detail: latest ? `上次考核 ${latest.date}，已超过 30 天，请更新考核` : '尚未进行分包考核',
      dueDate: latest ? dateAdd(latest.date, 30) : today,
      module: 'subcontractors',
      entityId: sub.id,
    })
  }

  const order = { high: 0, medium: 1, low: 2 }
  return todos.sort((left, right) => order[left.severity] - order[right.severity] || left.dueDate.localeCompare(right.dueDate))
    .slice(0, 200)
}

export function projectSummary(state: ProductionState, today: string): ProjectSummary {
  const metrics = allTaskMetrics(state, today)
  const totalWeight = state.tasks.reduce((sum, task) => sum + Math.max(0, task.weight || 0), 0)
  const weighted = (selector: (metric: TaskMetrics) => number) => {
    if (state.tasks.length === 0 || totalWeight <= 0) return 0
    let sum = 0
    metrics.forEach((metric) => {
      sum += selector(metric) * Math.max(0, metric.task.weight || 0)
    })
    return round(sum / totalWeight)
  }
  const overallProgress = weighted(metric => metric.task.progress)
  const plannedProgress = weighted(metric => metric.plannedProgress)
  const todos = buildTodos(state, today)
  const issues = state.issues.map(issue => issueMetric(issue, today, state.settings.lookaheadDays))
  const resources = state.resources.map(resource => resourceMetric(resource, today, state.settings.lookaheadDays))
  const changes = state.changes.map(change => changeMetric(change, today, state.settings.lookaheadDays))

  return {
    totalTasks: state.tasks.length,
    doneTasks: metrics.filter(metric => metric.status === 'done').length,
    inProgressTasks: metrics.filter(metric => metric.status === 'in_progress').length,
    notStartedTasks: metrics.filter(metric => metric.status === 'not_started').length,
    delayedTasks: metrics.filter(metric => metric.delayDays > 0).length,
    deviationTasks: metrics.filter(metric => metric.deviation).length,
    overdueStartTasks: metrics.filter(metric => metric.overdueStartDays > 0).length,
    overallProgress,
    plannedProgress,
    variance: round(overallProgress - plannedProgress),
    openIssues: issues.filter(metric => metric.open).length,
    overdueIssues: issues.filter(metric => metric.overdue).length,
    dueResources: resources.filter(metric => metric.dueSoon).length,
    overdueResources: resources.filter(metric => metric.overdue).length,
    openChanges: changes.filter(metric => metric.open).length,
    overdueChanges: changes.filter(metric => metric.overdue).length,
    highRisks: todos.filter(todo => todo.severity === 'high').length,
    todoCount: todos.length,
  }
}

export function latestSubcontractorAverage(sub: Subcontractor): number {
  const latest = latestEvaluation(sub)
  if (!latest) return 0
  return latest.total
}

export function evaluationScoreLabel(key: EvalDimension): string {
  return EVAL_LABELS[key]
}