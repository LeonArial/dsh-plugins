/**
 * 安监工作台的分析：顶部统计、资质/体检状态、逾期提醒、现场异常提醒。
 */
import type {
  AlertItem,
  Labor,
  MedicalStatus,
  QualificationStatus,
  SafetyState,
  SafetySummary,
} from './types.ts'

export function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

export function todayString(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function currentMonth(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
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

export function daysBetween(from: string, to: string): number {
  const left = parseDateOnly(from)
  const right = parseDateOnly(to)
  if (!left || !right) return 0
  return Math.round((right.getTime() - left.getTime()) / 86400000)
}

export function qualificationStatus(labor: Labor, today: string): QualificationStatus {
  if (!labor.hasQualification) return 'none'
  if (labor.qualificationExpiry && labor.qualificationExpiry < today) return 'expired'
  return 'valid'
}

export function medicalStatus(labor: Labor, today: string): MedicalStatus {
  if (!labor.medicalDate && !labor.medicalPassed) return 'missing'
  if (!labor.medicalPassed) return 'failed'
  if (labor.medicalExpiry && labor.medicalExpiry < today) return 'expired'
  return 'passed'
}

export function safetySummary(state: SafetyState, today: string): SafetySummary {
  const month = currentMonth()
  const activeProjects = state.projects.filter(project => project.status === 'active').length
  const onSite = state.labors.filter(labor => labor.onSite)
  const examPassed = onSite.filter(labor => labor.examPassed).length
  const monthlyViolations = state.violations.filter(violation => violation.foundDate.slice(0, 7) === month).length
  const openViolations = state.violations.filter(violation => violation.status !== 'closed')
  const openComplaints = state.complaints.filter(complaint => complaint.status !== 'closed')
  const pendingFlows = state.flows.filter(flow => flow.status === 'pending' || flow.status === 'processing')
  const overdueViolations = openViolations.filter(violation => violation.deadline && violation.deadline < today).length
  const overdueComplaints = openComplaints.filter(complaint => complaint.deadline && complaint.deadline < today).length

  return {
    activeProjects,
    onSiteLabors: onSite.length,
    examPassRate: onSite.length > 0 ? Math.round((examPassed / onSite.length) * 100) : 0,
    monthlyViolations,
    totalLabors: state.labors.length,
    qualifiedLabors: state.labors.filter(labor => qualificationStatus(labor, today) === 'valid').length,
    medicalPassedLabors: state.labors.filter(labor => medicalStatus(labor, today) === 'passed').length,
    openViolations: openViolations.length,
    openComplaints: openComplaints.length,
    pendingFlows: pendingFlows.length,
    overdueViolations,
    overdueComplaints,
  }
}

export function buildAlerts(state: SafetyState, today: string): AlertItem[] {
  const alerts: AlertItem[] = []
  const lookahead = 3

  for (const violation of state.violations) {
    if (violation.status === 'closed' || !violation.deadline) continue
    if (violation.deadline < today) {
      alerts.push({
        id: `violation-overdue-${violation.id}`,
        module: 'violations',
        severity: 'high',
        title: `违章处理逾期：${violation.laborName || '未知人员'}`,
        detail: `${violation.type} · 期限 ${violation.deadline}，已逾期 ${Math.max(0, daysBetween(violation.deadline, today))} 天`,
        dueDate: violation.deadline,
        entityId: violation.id,
      })
    } else if (violation.deadline <= dateAdd(today, lookahead)) {
      alerts.push({
        id: `violation-due-${violation.id}`,
        module: 'violations',
        severity: 'medium',
        title: `违章处理临期：${violation.laborName || '未知人员'}`,
        detail: `${violation.type} · 期限 ${violation.deadline}`,
        dueDate: violation.deadline,
        entityId: violation.id,
      })
    }
  }

  for (const complaint of state.complaints) {
    if (complaint.status === 'closed' || !complaint.deadline) continue
    if (complaint.deadline < today) {
      alerts.push({
        id: `complaint-overdue-${complaint.id}`,
        module: 'complaints',
        severity: 'high',
        title: `投诉办理逾期：${complaint.title}`,
        detail: `期限 ${complaint.deadline}，已逾期 ${Math.max(0, daysBetween(complaint.deadline, today))} 天`,
        dueDate: complaint.deadline,
        entityId: complaint.id,
      })
    } else if (complaint.deadline <= dateAdd(today, lookahead)) {
      alerts.push({
        id: `complaint-due-${complaint.id}`,
        module: 'complaints',
        severity: 'medium',
        title: `投诉办理临期：${complaint.title}`,
        detail: `期限 ${complaint.deadline}`,
        dueDate: complaint.deadline,
        entityId: complaint.id,
      })
    }
  }

  for (const flow of state.flows) {
    if (flow.status !== 'pending' && flow.status !== 'processing') continue
    if (!flow.deadline) continue
    if (flow.deadline < today) {
      alerts.push({
        id: `flow-overdue-${flow.id}`,
        module: 'flows',
        severity: 'high',
        title: `流程审批逾期：${flow.title}`,
        detail: `期限 ${flow.deadline}，已逾期 ${Math.max(0, daysBetween(flow.deadline, today))} 天`,
        dueDate: flow.deadline,
        entityId: flow.id,
      })
    } else if (flow.deadline <= dateAdd(today, lookahead)) {
      alerts.push({
        id: `flow-due-${flow.id}`,
        module: 'flows',
        severity: 'medium',
        title: `流程审批临期：${flow.title}`,
        detail: `期限 ${flow.deadline}`,
        dueDate: flow.deadline,
        entityId: flow.id,
      })
    }
  }

  for (const labor of state.labors) {
    if (!labor.onSite) continue
    const qualification = qualificationStatus(labor, today)
    if (qualification !== 'valid') {
      alerts.push({
        id: `labor-qualification-${labor.id}`,
        module: 'labor',
        severity: 'high',
        title: `资质异常：${labor.name}`,
        detail: qualification === 'none'
          ? `在场劳务人员「${labor.name}」没有资质证书`
          : `资质证书已于 ${labor.qualificationExpiry} 过期`,
        dueDate: labor.qualificationExpiry || today,
        entityId: labor.id,
      })
    }
    const medical = medicalStatus(labor, today)
    if (medical !== 'passed') {
      alerts.push({
        id: `labor-medical-${labor.id}`,
        module: 'labor',
        severity: medical === 'failed' ? 'high' : 'medium',
        title: `体检异常：${labor.name}`,
        detail: medical === 'failed'
          ? `在场劳务人员「${labor.name}」体检未通过`
          : medical === 'expired'
            ? `体检已于 ${labor.medicalExpiry} 过期`
            : `在场劳务人员「${labor.name}」缺少体检记录`,
        dueDate: labor.medicalExpiry || today,
        entityId: labor.id,
      })
    }
  }

  const order = { high: 0, medium: 1, low: 2 }
  return alerts.sort((left, right) => order[left.severity] - order[right.severity] || left.dueDate.localeCompare(right.dueDate))
}

export function projectName(state: SafetyState, projectId: string): string {
  return state.projects.find(project => project.id === projectId)?.name ?? '未指定项目'
}

export function laborAlertCount(state: SafetyState, today: string): number {
  return state.labors.filter(labor => labor.onSite
    && (qualificationStatus(labor, today) !== 'valid' || medicalStatus(labor, today) !== 'passed')).length
}