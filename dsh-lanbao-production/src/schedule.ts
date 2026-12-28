/**
 * 总进度计划解析：读取 Excel/CSV，识别表头，按字段映射归一化为任务。
 * 支持 .xlsx / .xls / .csv；第一个工作表。
 */
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { FIELD_LABELS, REQUIRED_FIELDS, SCHEDULE_FIELDS } from './schedule-shared.ts'
import type { ScheduleField, SchedulePreview } from './schedule-shared.ts'
import type { Task } from './types.ts'

export { FIELD_LABELS, REQUIRED_FIELDS, SCHEDULE_FIELDS } from './schedule-shared.ts'
export type { ScheduleField, SchedulePreview } from './schedule-shared.ts'

const require = createRequire(import.meta.url)
const XLSX = require('xlsx') as typeof import('xlsx')

const ALIASES: Record<ScheduleField, string[]> = {
  wbsCode: ['序号', 'wbs', '编号', '任务编号', '工序号', '任务号', 'id'],
  name: ['任务名称', '工序名称', '工作内容', '施工内容', '分项工程', '工序', '名称', '任务', '活动名称'],
  planStart: ['计划开始', '计划开始时间', '计划开工', '开始时间', '计划起始', '开工时间'],
  planEnd: ['计划完成', '计划完成时间', '计划结束', '计划完工', '完成时间', '计划结束时间', '完工时间'],
  actualStart: ['实际开始', '实际开始时间', '实际开工', '实际起始'],
  actualEnd: ['实际完成', '实际完成时间', '实际完工', '实际结束'],
  progress: ['进度', '完成比例', '完成进度', '实际进度', '完成率', '进度%', '完成百分比'],
  predecessors: ['前置任务', '前置工序', '紧前工作', '紧前工序', '前置', '依赖'],
  owner: ['责任人', '负责人', '施工负责人', '生产负责人'],
  subcontractor: ['分包单位', '分包', '队伍', '施工单位', '劳务单位', '分包商'],
  area: ['楼栋', '区域', '部位', '楼层', '施工部位', '楼号', '区段'],
  discipline: ['专业', '工种', '专业类别', '分部工程', '专业工程'],
  milestone: ['里程碑', '是否里程碑', '节点'],
  weight: ['权重', '工程量权重', '权重%', '占比'],
  notes: ['备注', '说明', '备注说明'],
}

export interface ParsedSchedule {
  tasks: Task[]
  warnings: string[]
  rowCount: number
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, '')
    .replace(/[（(【\[].*?[）)】\]]/g, '')
    .replace(/[：:*#]/g, '')
    .toLowerCase()
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return formatDate(value)
  return String(value).trim()
}

function formatDate(date: Date): string {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${year}-${month < 10 ? `0${month}` : month}-${day < 10 ? `0${day}` : day}`
}

export function parseDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  if (value instanceof Date && !Number.isNaN(value.getTime())) return formatDate(value)
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value > 20000 && value < 90000) {
      const code = XLSX.SSF.parse_date_code(value)
      if (code && code.y) {
        const month = code.m < 10 ? `0${code.m}` : String(code.m)
        const day = code.d < 10 ? `0${code.d}` : String(code.d)
        return `${code.y}-${month}-${day}`
      }
    }
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return formatDate(date)
    return ''
  }
  const text = String(value).trim()
  if (!text) return ''
  const full = /((?:19|20)\d{2})\s*[年./\-]\s*(\d{1,2})\s*[月./\-]\s*(\d{1,2})/.exec(text)
  if (full) {
    const month = Number(full[2])
    const day = Number(full[3])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${full[1]}-${month < 10 ? `0${month}` : month}-${day < 10 ? `0${day}` : day}`
    }
  }
  const monthOnly = /((?:19|20)\d{2})\s*[年./\-]\s*(\d{1,2})\s*月?/.exec(text)
  if (monthOnly) {
    const month = Number(monthOnly[2])
    if (month >= 1 && month <= 12) return `${monthOnly[1]}-${month < 10 ? `0${month}` : month}-01`
  }
  return ''
}

export function parseProgress(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number' && Number.isFinite(value)) {
    const normalized = value > 0 && value <= 1 ? value * 100 : value
    return Math.min(100, Math.max(0, Math.round(normalized)))
  }
  const text = String(value).replace('%', '').trim()
  const number = Number(text)
  if (!Number.isFinite(number)) return 0
  const normalized = text.includes('%') ? number : (number > 0 && number <= 1 ? number * 100 : number)
  return Math.min(100, Math.max(0, Math.round(normalized)))
}

function parseBool(value: unknown): boolean {
  if (value === true || value === 1) return true
  const text = String(value ?? '').trim().toLowerCase()
  return ['是', 'true', '1', 'y', 'yes', '里程碑'].includes(text)
}

function parseWeight(value: unknown): number {
  if (value === null || value === undefined || value === '') return 1
  const text = String(value).replace('%', '').trim()
  const number = Number(text)
  if (!Number.isFinite(number)) return 1
  const normalized = text.includes('%') ? number / 100 : (number > 0 && number <= 1 ? number : number)
  return normalized > 0 ? Math.min(1000, normalized) : 1
}

function readRows(buffer: Buffer): { rows: unknown[][]; sheetName: string } {
  // 不启用 cellDates：日期单元格按 Excel 序列号读取，避免时区导致日期差一天。
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) throw new Error('文件中没有工作表')
  const sheet = workbook.Sheets[sheetName]
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' }) as unknown[][]
  return { rows, sheetName }
}

function cell(row: unknown[], index: number | null | undefined): unknown {
  if (index === null || index === undefined || index < 0) return ''
  return row[index] ?? ''
}

function findHeaderRow(rows: unknown[][]): { index: number; headers: string[]; mapping: Record<ScheduleField, number | null>; score: number } {
  let bestIndex = 0
  let bestScore = -1
  let bestMapping = detectMapping([])
  const limit = Math.min(20, rows.length)
  for (let index = 0; index < limit; index += 1) {
    const headers = (rows[index] ?? []).map(item => cellText(item))
    const mapping = detectMapping(headers)
    let score = 0
    for (const field of SCHEDULE_FIELDS) {
      if (mapping[field] !== null) score += REQUIRED_FIELDS.includes(field) ? 3 : 1
    }
    if (score > bestScore) {
      bestScore = score
      bestIndex = index
      bestMapping = mapping
    }
  }
  const headers = (rows[bestIndex] ?? []).map((item, index) => cellText(item) || `列${index + 1}`)
  return { index: bestIndex, headers, mapping: bestMapping, score: bestScore }
}

export function detectMapping(headers: string[]): Record<ScheduleField, number | null> {
  const normalized = headers.map(normalizeHeader)
  const mapping = {} as Record<ScheduleField, number | null>
  for (const field of SCHEDULE_FIELDS) {
    let found: number | null = null
    let bestLength = 0
    for (const alias of ALIASES[field]) {
      const target = normalizeHeader(alias)
      for (let index = 0; index < normalized.length; index += 1) {
        const header = normalized[index]
        if (!header) continue
        const exact = header === target
        const contains = !exact && header.includes(target) && target.length >= 2
        if (exact || contains) {
          const length = target.length + (exact ? 100 : 0)
          if (length > bestLength) {
            bestLength = length
            found = index
          }
        }
      }
    }
    mapping[field] = found
  }
  return mapping
}

export function previewSchedule(buffer: Buffer, fileName: string): SchedulePreview {
  const { rows, sheetName } = readRows(buffer)
  if (rows.length === 0) throw new Error('工作表是空的')
  const header = findHeaderRow(rows)
  const headerRow = header.index
  const dataRows = rows.slice(headerRow + 1).filter(row =>
    Array.isArray(row) && row.filter(item => cellText(item) !== '').length >= 2)
  const warnings: string[] = []
  if (header.score < 2) warnings.push('没有自动识别到表头，请手动映射字段')
  const missing = REQUIRED_FIELDS.filter(field => header.mapping[field] === null)
  if (missing.length > 0) warnings.push(`缺少必填字段映射：${missing.map(field => FIELD_LABELS[field]).join('、')}`)

  const sampleRows = dataRows.slice(0, 5).map((row) => {
    const item: Record<string, string> = {}
    header.headers.forEach((name, index) => {
      item[name] = cellText(row[index])
    })
    return item
  })

  return {
    fileName,
    sheetName,
    headerRow,
    headers: header.headers,
    mapping: header.mapping,
    sampleRows,
    totalRows: dataRows.length,
    warnings,
    needsMapping: missing.length > 0,
  }
}

function normalizeLookup(value: string): string {
  return value.replace(/\s+/g, '').toLowerCase()
}

export function parseSchedule(
  buffer: Buffer,
  mapping: Record<ScheduleField, number | null>,
): ParsedSchedule {
  const { rows } = readRows(buffer)
  if (rows.length === 0) throw new Error('工作表是空的')
  const headerRow = findHeaderRow(rows).index
  const dataRows = rows.slice(headerRow + 1)

  const warnings: string[] = []
  const tasks: Task[] = []
  const now = new Date().toISOString()
  let skipped = 0

  for (let index = 0; index < dataRows.length; index += 1) {
    const row = dataRows[index]
    if (!Array.isArray(row)) continue
    if (row.filter(item => cellText(item) !== '').length < 2) continue

    const name = cellText(cell(row, mapping.name)).replace(/\s+/g, ' ')
    if (!name) {
      skipped += 1
      continue
    }

    const planStart = parseDate(cell(row, mapping.planStart))
    const planEnd = parseDate(cell(row, mapping.planEnd))
    if (!planStart && !planEnd) {
      warnings.push(`第 ${headerRow + index + 2} 行「${name}」缺少计划起止日期`)
    } else if (planStart && planEnd && planEnd < planStart) {
      warnings.push(`第 ${headerRow + index + 2} 行「${name}」计划完成早于计划开始`)
    }

    const actualStart = parseDate(cell(row, mapping.actualStart))
    const actualEnd = parseDate(cell(row, mapping.actualEnd))
    let progress = parseProgress(cell(row, mapping.progress))
    if (progress === 0 && actualEnd) progress = 100

    const wbsCode = cellText(cell(row, mapping.wbsCode)) || String(index + 1)
    const subcontractorName = cellText(cell(row, mapping.subcontractor))
    const weight = parseWeight(cell(row, mapping.weight))

    tasks.push({
      id: randomUUID(),
      wbsCode,
      name,
      area: cellText(cell(row, mapping.area)),
      discipline: cellText(cell(row, mapping.discipline)),
      planStart,
      planEnd,
      actualStart,
      actualEnd: actualEnd || (progress >= 100 ? formatDate(new Date()) : ''),
      progress,
      predecessors: cellText(cell(row, mapping.predecessors)),
      predecessorIds: [],
      owner: cellText(cell(row, mapping.owner)),
      subcontractorId: '',
      subcontractorName,
      milestone: parseBool(cell(row, mapping.milestone)),
      weight,
      notes: cellText(cell(row, mapping.notes)),
      sourceRow: headerRow + index + 2,
      createdAt: now,
      updatedAt: now,
    })
  }

  if (skipped > 0) warnings.push(`跳过 ${skipped} 行没有任务名称的数据`)

  const byWbs = new Map<string, Task>()
  const byName = new Map<string, Task>()
  for (const task of tasks) {
    if (task.wbsCode) byWbs.set(normalizeLookup(task.wbsCode), task)
    byName.set(normalizeLookup(task.name), task)
  }

  let unresolved = 0
  for (const task of tasks) {
    if (!task.predecessors) continue
    const tokens = task.predecessors.split(/[，,、;；\s]+/).map(token => token.trim()).filter(Boolean)
    const ids = new Set<string>()
    for (const token of tokens) {
      const key = normalizeLookup(token)
      let match = byWbs.get(key) ?? byName.get(key)
      if (!match) {
        match = tasks.find(item =>
          item.id !== task.id && normalizeLookup(item.name).includes(key) && key.length >= 2)
      }
      if (match && match.id !== task.id) ids.add(match.id)
      else if (!match) unresolved += 1
    }
    task.predecessorIds = [...ids]
  }
  if (unresolved > 0) warnings.push(`${unresolved} 个前置任务未能匹配到工序`)

  return { tasks, warnings, rowCount: tasks.length }
}

export function buildTemplateCsv(): string {
  const headers = [
    '序号', '任务名称', '计划开始', '计划完成', '实际开始', '实际完成', '进度%',
    '前置任务', '责任人', '分包单位', '楼栋/区域', '专业', '里程碑', '权重', '备注',
  ]
  const rows = [
    ['1', '桩基施工', '2026-03-01', '2026-03-20', '', '', '0', '', '张工', 'XX基础分包', '1#楼', '桩基', '否', '1', ''],
    ['2', '土方开挖', '2026-03-18', '2026-04-05', '', '', '0', '1', '李工', 'XX土方分包', '1#楼', '土方', '否', '1', '需与桩基穿插'],
    ['3', '地下室结构', '2026-04-01', '2026-06-30', '', '', '0', '2', '王工', 'XX主体分包', '1#楼', '结构', '是', '3', ''],
  ]
  const escape = (value: string) => /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
  return `\uFEFF${[headers, ...rows].map(row => row.map(escape).join(',')).join('\r\n')}\r\n`
}

export function formatScheduleDate(date: Date): string {
  return formatDate(date)
}