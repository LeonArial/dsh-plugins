/**
 * 生成生产经理工作台演示数据。
 *
 * 运行：
 *   node --experimental-strip-types scripts/seed-demo.mjs
 *
 * 只增删 id 以 demo- 开头的记录，不动真实数据；重复执行会先清理旧演示数据。
 */
import { mutateState } from '../src/storage.ts'
import { todayString, dateAdd } from '../src/analytics.ts'
import { defaultSettings } from '../src/types.ts'

const today = todayString()
const now = new Date().toISOString()
const day = offset => dateAdd(today, offset)

const project = {
  name: '云汉科创中心项目',
  code: 'YH-KC-2026',
  manager: '顾经理',
  address: '南京市江北新区',
  startDate: day(-180),
  endDate: day(180),
  notes: '演示项目：3 栋研发楼 + 地下室，重点展示进度偏差、工序穿插和逾期预警。',
}

const subcontractors = [
  { key: 'foundation', name: '华东基础工程有限公司', specialty: '桩基/基础', contact: '张工', phone: '13800001001', contractAmount: 6800000, status: 'active' },
  { key: 'earthwork', name: '金陵土方工程队', specialty: '土方开挖', contact: '李工', phone: '13800001002', contractAmount: 2300000, status: 'active' },
  { key: 'structure', name: '中建八局主体劳务队', specialty: '主体结构', contact: '王工', phone: '13800001003', contractAmount: 18600000, status: 'active' },
  { key: 'mep', name: '苏安机电安装公司', specialty: '机电安装', contact: '赵工', phone: '13800001004', contractAmount: 9200000, status: 'active' },
  { key: 'curtain', name: '江河幕墙工程公司', specialty: '幕墙工程', contact: '周工', phone: '13800001005', contractAmount: 7600000, status: 'active' },
  { key: 'fitout', name: '金螳螂精装项目部', specialty: '精装修', contact: '吴工', phone: '13800001006', contractAmount: 5400000, status: 'active' },
  { key: 'landscape', name: '江南园林绿化公司', specialty: '园林景观', contact: '郑工', phone: '13800001007', contractAmount: 1800000, status: 'active' },
  { key: 'fire', name: '华安消防工程公司', specialty: '消防工程', contact: '孙工', phone: '13800001008', contractAmount: 3100000, status: 'active' },
]

const subName = key => subcontractors.find(item => item.key === key)?.name ?? ''

function makeTask(index, draft) {
  const id = `demo-task-${String(index).padStart(2, '0')}`
  return {
    id,
    wbsCode: draft.wbs ?? String(index),
    name: draft.name,
    area: draft.area ?? '1#楼',
    discipline: draft.discipline ?? '结构',
    planStart: day(draft.planStart),
    planEnd: day(draft.planEnd),
    actualStart: draft.actualStart !== undefined ? day(draft.actualStart) : (draft.progress > 0 ? day(draft.actualStart ?? draft.planStart) : ''),
    actualEnd: draft.actualEnd !== undefined ? day(draft.actualEnd) : (draft.progress >= 100 ? day(draft.planEnd) : ''),
    progress: draft.progress,
    predecessors: '',
    predecessorIds: draft.predecessors ?? [],
    owner: draft.owner ?? '生产组',
    subcontractorId: draft.subcontractor ? `demo-sub-${draft.subcontractor}` : '',
    subcontractorName: draft.subcontractor ? subName(draft.subcontractor) : '',
    milestone: draft.milestone === true,
    weight: draft.weight ?? 1,
    notes: draft.notes ?? '',
    sourceRow: index + 1,
    createdAt: now,
    updatedAt: now,
  }
}

const tasks = [
  makeTask(1, { wbs: '1', name: '桩基施工', area: '1#楼', discipline: '桩基', planStart: -150, planEnd: -120, progress: 100, actualStart: -148, actualEnd: -118, subcontractor: 'foundation', weight: 2 }),
  makeTask(2, { wbs: '2', name: '土方开挖', area: '1#楼', discipline: '土方', planStart: -125, planEnd: -100, progress: 100, actualStart: -122, actualEnd: -97, predecessors: ['demo-task-01'], subcontractor: 'earthwork', weight: 1 }),
  makeTask(3, { wbs: '3', name: '地下室结构', area: '地下室', discipline: '结构', planStart: -105, planEnd: -55, progress: 100, actualStart: -102, actualEnd: -50, predecessors: ['demo-task-02'], subcontractor: 'structure', weight: 4, milestone: true }),
  makeTask(4, { wbs: '4', name: '1#楼主体结构', area: '1#楼', discipline: '结构', planStart: -50, planEnd: -8, progress: 82, actualStart: -48, predecessors: ['demo-task-03'], subcontractor: 'structure', weight: 6, milestone: true, notes: '受钢筋供应影响，预计还需 8 天' }),
  makeTask(5, { wbs: '5', name: '1#楼砌体工程', area: '1#楼', discipline: '砌体', planStart: -25, planEnd: 25, progress: 30, actualStart: -15, predecessors: ['demo-task-04'], subcontractor: 'structure', weight: 3 }),
  makeTask(6, { wbs: '6', name: '1#楼二次结构', area: '1#楼', discipline: '二次结构', planStart: -2, planEnd: 45, progress: 0, predecessors: ['demo-task-04'], subcontractor: 'structure', weight: 2 }),
  makeTask(7, { wbs: '7', name: '1#楼屋面工程', area: '1#楼', discipline: '屋面', planStart: -20, planEnd: 2, progress: 70, actualStart: -18, predecessors: ['demo-task-04'], subcontractor: 'structure', weight: 1 }),
  makeTask(8, { wbs: '8', name: '2#楼主体结构', area: '2#楼', discipline: '结构', planStart: -30, planEnd: 7, progress: 68, actualStart: -28, subcontractor: 'structure', weight: 6, milestone: true }),
  makeTask(9, { wbs: '9', name: '2#楼砌体工程', area: '2#楼', discipline: '砌体', planStart: 12, planEnd: 55, progress: 0, predecessors: ['demo-task-08'], subcontractor: 'structure', weight: 3 }),
  makeTask(10, { wbs: '10', name: '3#楼主体结构', area: '3#楼', discipline: '结构', planStart: -40, planEnd: 30, progress: 55, actualStart: -38, subcontractor: 'structure', weight: 6 }),
  makeTask(11, { wbs: '11', name: '3#楼砌体工程', area: '3#楼', discipline: '砌体', planStart: 32, planEnd: 70, progress: 0, predecessors: ['demo-task-10'], subcontractor: 'structure', weight: 3 }),
  makeTask(12, { wbs: '12', name: '机电安装（1#楼）', area: '1#楼', discipline: '机电', planStart: -35, planEnd: 95, progress: 25, actualStart: -30, subcontractor: 'mep', weight: 4 }),
  makeTask(13, { wbs: '13', name: '幕墙工程', area: '1#楼', discipline: '幕墙', planStart: -15, planEnd: 80, progress: 10, actualStart: -10, subcontractor: 'curtain', weight: 3 }),
  makeTask(14, { wbs: '14', name: '精装修样板间', area: '1#楼', discipline: '精装', planStart: -45, planEnd: -3, progress: 90, actualStart: -42, subcontractor: 'fitout', weight: 1, notes: '样板间验收整改中' }),
  makeTask(15, { wbs: '15', name: '消防工程', area: '1#楼', discipline: '消防', planStart: -8, planEnd: 80, progress: 15, actualStart: -4, subcontractor: 'fire', weight: 2 }),
  makeTask(16, { wbs: '16', name: '室外管网', area: '室外', discipline: '市政', planStart: -20, planEnd: 30, progress: 20, actualStart: -15, subcontractor: 'earthwork', weight: 2 }),
  makeTask(17, { wbs: '17', name: '园林景观', area: '室外', discipline: '园林', planStart: 25, planEnd: 95, progress: 0, subcontractor: 'landscape', weight: 1 }),
  makeTask(18, { wbs: '18', name: '电梯安装', area: '1#楼', discipline: '电梯', planStart: 18, planEnd: 65, progress: 0, subcontractor: 'mep', weight: 1 }),
  makeTask(19, { wbs: '19', name: '2#楼机电安装', area: '2#楼', discipline: '机电', planStart: 5, planEnd: 80, progress: 0, subcontractor: 'mep', weight: 3 }),
  makeTask(20, { wbs: '20', name: '竣工验收', area: '全场', discipline: '验收', planStart: 100, planEnd: 115, progress: 0, subcontractor: '', weight: 2, milestone: true }),
]

// 为穿插提醒补上前置文本
const taskById = new Map(tasks.map(task => [task.id, task]))
for (const task of tasks) {
  task.predecessors = task.predecessorIds
    .map(id => taskById.get(id)?.wbsCode)
    .filter(Boolean)
    .join('、')
}

const issues = [
  { id: 'demo-issue-01', type: 'safety', title: '1#楼 5 层临边防护缺失', description: '部分临边未设置防护栏杆，存在高处坠落风险。', location: '1#楼 5 层', severity: 'high', assignee: '王工', subcontractorId: 'demo-sub-structure', taskId: 'demo-task-04', foundDate: day(-5), deadline: day(-2), status: 'open', closedAt: '', rectification: '' },
  { id: 'demo-issue-02', type: 'quality', title: '地下室顶板混凝土养护不到位', description: '局部养护时间不足，已要求覆盖并延长养护。', location: '地下室顶板', severity: 'medium', assignee: '王工', subcontractorId: 'demo-sub-structure', taskId: 'demo-task-03', foundDate: day(-4), deadline: day(2), status: 'rectifying', closedAt: '', rectification: '已覆盖薄膜，安排专人养护' },
  { id: 'demo-issue-03', type: 'safety', title: '塔吊力矩限位器校验过期', description: '塔吊限位器超过校验周期。', location: '1#楼塔吊', severity: 'critical', assignee: '李工', subcontractorId: 'demo-sub-mep', taskId: '', foundDate: day(-2), deadline: day(1), status: 'open', closedAt: '', rectification: '' },
  { id: 'demo-issue-04', type: 'quality', title: '幕墙预埋件位置偏差', description: '部分预埋件偏差超过规范要求，需复核处理。', location: '1#楼 3 层', severity: 'high', assignee: '周工', subcontractorId: 'demo-sub-curtain', taskId: 'demo-task-13', foundDate: day(-3), deadline: day(3), status: 'open', closedAt: '', rectification: '' },
  { id: 'demo-issue-05', type: 'quality', title: '样板间墙面平整度偏差', description: '已重新打磨并复验。', location: '1#楼样板间', severity: 'medium', assignee: '吴工', subcontractorId: 'demo-sub-fitout', taskId: 'demo-task-14', foundDate: day(-12), deadline: day(-6), status: 'closed', closedAt: now, rectification: '已整改并复验合格' },
  { id: 'demo-issue-06', type: 'safety', title: '室外管网沟槽临边警示不足', description: '沟槽周边缺少警示标志。', location: '室外管网', severity: 'low', assignee: '李工', subcontractorId: 'demo-sub-earthwork', taskId: 'demo-task-16', foundDate: day(-1), deadline: day(4), status: 'open', closedAt: '', rectification: '' },
]

const resources = [
  { id: 'demo-res-01', type: 'machinery', name: '1#楼塔吊', spec: 'QTZ80', unit: '台', plannedQty: 1, actualQty: 1, plannedDate: day(-120), actualDate: day(-118), status: 'arrived', supplier: '设备租赁公司', subcontractorId: 'demo-sub-structure', taskId: 'demo-task-04', owner: '李工', notes: '' },
  { id: 'demo-res-02', type: 'material', name: '钢筋', spec: 'HRB400', unit: '吨', plannedQty: 180, actualQty: 120, plannedDate: day(-3), actualDate: '', status: 'partial', supplier: '南京钢铁', subcontractorId: 'demo-sub-structure', taskId: 'demo-task-08', owner: '王工', notes: '后续 60 吨预计 3 天后到场' },
  { id: 'demo-res-03', type: 'material', name: '商品混凝土', spec: 'C35', unit: '立方米', plannedQty: 600, actualQty: 600, plannedDate: day(-1), actualDate: day(-1), status: 'arrived', supplier: '中联混凝土', subcontractorId: 'demo-sub-structure', taskId: 'demo-task-10', owner: '王工', notes: '' },
  { id: 'demo-res-04', type: 'labor', name: '木工班组', spec: '', unit: '人', plannedQty: 35, actualQty: 28, plannedDate: day(-2), actualDate: '', status: 'partial', supplier: '', subcontractorId: 'demo-sub-structure', taskId: 'demo-task-10', owner: '王工', notes: '缺口 7 人' },
  { id: 'demo-res-05', type: 'material', name: '幕墙玻璃', spec: '中空钢化', unit: '平方米', plannedQty: 1200, actualQty: 0, plannedDate: day(2), actualDate: '', status: 'ordered', supplier: '南玻集团', subcontractorId: 'demo-sub-curtain', taskId: 'demo-task-13', owner: '周工', notes: '已下单，待发货' },
  { id: 'demo-res-06', type: 'machinery', name: '施工电梯', spec: 'SC200/200', unit: '台', plannedQty: 1, actualQty: 0, plannedDate: day(5), actualDate: '', status: 'planned', supplier: '设备租赁公司', subcontractorId: 'demo-sub-structure', taskId: 'demo-task-05', owner: '李工', notes: '' },
  { id: 'demo-res-07', type: 'labor', name: '机电安装班组', spec: '', unit: '人', plannedQty: 18, actualQty: 0, plannedDate: day(3), actualDate: '', status: 'planned', supplier: '', subcontractorId: 'demo-sub-mep', taskId: 'demo-task-19', owner: '赵工', notes: '' },
  { id: 'demo-res-08', type: 'material', name: '消防管材', spec: 'DN100', unit: '米', plannedQty: 800, actualQty: 0, plannedDate: day(-1), actualDate: '', status: 'planned', supplier: '华安消防', subcontractorId: 'demo-sub-fire', taskId: 'demo-task-15', owner: '孙工', notes: '供应商未确认发货' },
]

const changes = [
  { id: 'demo-change-01', type: 'visa', code: 'QZ-2026-018', title: '基坑支护加强签证', reason: '地质条件与勘察报告不符，增加支护桩。', amount: 386000, status: 'submitted', submittedDate: day(-12), deadline: day(-2), approvedDate: '', impactDays: 6, taskId: 'demo-task-02', subcontractorId: 'demo-sub-foundation', notes: '' },
  { id: 'demo-change-02', type: 'change', code: 'BG-2026-007', title: '1#楼幕墙分格设计变更', reason: '业主调整立面效果，幕墙分格变化。', amount: 520000, status: 'submitted', submittedDate: day(-6), deadline: day(4), approvedDate: '', impactDays: 3, taskId: 'demo-task-13', subcontractorId: 'demo-sub-curtain', notes: '等待设计院确认' },
  { id: 'demo-change-03', type: 'visa', code: 'QZ-2026-015', title: '地下室抗浮锚杆增量', reason: '现场水位偏高，增加抗浮措施。', amount: 210000, status: 'approved', submittedDate: day(-30), deadline: day(-18), approvedDate: day(-20), impactDays: 4, taskId: 'demo-task-03', subcontractorId: 'demo-sub-foundation', notes: '已审批，待结算' },
  { id: 'demo-change-04', type: 'change', code: 'BG-2026-006', title: '机电管综优化', reason: 'BIM 管综碰撞优化，减少返工。', amount: -45000, status: 'settled', submittedDate: day(-25), deadline: day(-10), approvedDate: day(-15), impactDays: -2, taskId: 'demo-task-12', subcontractorId: 'demo-sub-mep', notes: '' },
  { id: 'demo-change-05', type: 'visa', code: 'QZ-2026-021', title: '精装修样板间增项', reason: '业主增加展示柜和软装。', amount: 68000, status: 'draft', submittedDate: '', deadline: day(7), approvedDate: '', impactDays: 0, taskId: 'demo-task-14', subcontractorId: 'demo-sub-fitout', notes: '待补资料' },
]

const evaluations = [
  { subcontractorId: 'demo-sub-structure', period: '2026-11', date: day(-12), scores: { quality: 82, safety: 78, schedule: 80, cooperation: 85, cost: 80 }, evaluator: '顾经理', notes: '主体结构进度略滞后，整体配合较好。' },
  { subcontractorId: 'demo-sub-structure', period: '2026-10', date: day(-42), scores: { quality: 86, safety: 84, schedule: 88, cooperation: 86, cost: 82 }, evaluator: '顾经理', notes: '' },
  { subcontractorId: 'demo-sub-foundation', period: '2026-09', date: day(-90), scores: { quality: 90, safety: 88, schedule: 92, cooperation: 90, cost: 88 }, evaluator: '顾经理', notes: '已完工退场。' },
  { subcontractorId: 'demo-sub-mep', period: '2026-11', date: day(-8), scores: { quality: 88, safety: 85, schedule: 82, cooperation: 90, cost: 84 }, evaluator: '顾经理', notes: '' },
]

const result = await mutateState((state) => {
  const isDemo = id => typeof id === 'string' && id.startsWith('demo-')
  state.tasks = state.tasks.filter(item => !isDemo(item.id))
  state.issues = state.issues.filter(item => !isDemo(item.id))
  state.resources = state.resources.filter(item => !isDemo(item.id))
  state.subcontractors = state.subcontractors.filter(item => !isDemo(item.id))
  state.changes = state.changes.filter(item => !isDemo(item.id))

  if (!state.project.name || state.project.name === '未命名项目') state.project = project
  state.settings = state.settings ?? defaultSettings()

  state.subcontractors.push(...subcontractors.map(sub => ({
    id: `demo-sub-${sub.key}`,
    name: sub.name,
    specialty: sub.specialty,
    contact: sub.contact,
    phone: sub.phone,
    contractAmount: sub.contractAmount,
    status: sub.status,
    evaluations: [],
    createdAt: now,
    updatedAt: now,
  })))

  for (const evaluation of evaluations) {
    const sub = state.subcontractors.find(item => item.id === evaluation.subcontractorId)
    if (!sub) continue
    const total = Math.round(Object.values(evaluation.scores).reduce((sum, value) => sum + value, 0) / 5)
    const min = Math.min(...Object.values(evaluation.scores))
    const grade = total >= 90 && min >= 80 ? 'A' : total >= 80 && min >= 70 ? 'B' : total >= 70 && min >= 60 ? 'C' : 'D'
    sub.evaluations.push({
      id: `demo-eval-${sub.id}-${sub.evaluations.length + 1}`,
      period: evaluation.period,
      date: evaluation.date,
      scores: evaluation.scores,
      total,
      grade,
      evaluator: evaluation.evaluator,
      notes: evaluation.notes,
    })
  }

  state.tasks.push(...tasks)
  state.issues.push(...issues.map(issue => ({ ...issue, createdAt: now, updatedAt: now })))
  state.resources.push(...resources.map(resource => ({ ...resource, createdAt: now, updatedAt: now })))
  state.changes.push(...changes.map(change => ({ ...change, createdAt: now, updatedAt: now })))
  state.scheduleMeta = {
    fileName: '云汉科创中心总进度计划.xlsx',
    sheetName: '总进度',
    importedAt: now,
    rowCount: tasks.length,
    mode: 'replace',
  }

  return { tasks: state.tasks.length, issues: state.issues.length, resources: state.resources.length, subcontractors: state.subcontractors.length, changes: state.changes.length }
})

console.log('演示数据已写入：', result.result)
console.log('数据目录：~/.dsh/lanbao-production/')