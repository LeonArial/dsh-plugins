/**
 * 总进度计划字段定义。宿主解析与浏览器映射界面共用，不引用 Node/xlsx。
 */
export const SCHEDULE_FIELDS = [
  'wbsCode',
  'name',
  'planStart',
  'planEnd',
  'actualStart',
  'actualEnd',
  'progress',
  'predecessors',
  'owner',
  'subcontractor',
  'area',
  'discipline',
  'milestone',
  'weight',
  'notes',
] as const

export type ScheduleField = typeof SCHEDULE_FIELDS[number]

export const FIELD_LABELS: Record<ScheduleField, string> = {
  wbsCode: '序号 / WBS',
  name: '任务名称',
  planStart: '计划开始',
  planEnd: '计划完成',
  actualStart: '实际开始',
  actualEnd: '实际完成',
  progress: '进度',
  predecessors: '前置任务',
  owner: '责任人',
  subcontractor: '分包单位',
  area: '楼栋/区域',
  discipline: '专业',
  milestone: '里程碑',
  weight: '权重',
  notes: '备注',
}

export const REQUIRED_FIELDS: readonly ScheduleField[] = ['name', 'planStart', 'planEnd']

export interface SchedulePreview {
  fileName: string
  sheetName: string
  headerRow: number
  headers: string[]
  mapping: Record<ScheduleField, number | null>
  sampleRows: Record<string, string>[]
  totalRows: number
  warnings: string[]
  needsMapping: boolean
}