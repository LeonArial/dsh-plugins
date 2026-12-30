/**
 * 生成安监工作台演示数据。
 *
 * 运行：
 *   node --experimental-strip-types scripts/seed-demo.mjs
 *
 * 只增删 id 以 demo- 开头的记录，不动真实数据；重复执行会先清理旧演示数据。
 */
import { mutateState } from '../src/storage.ts'
import { todayString, dateAdd } from '../src/analytics.ts'

const today = todayString()
const now = new Date().toISOString()
const day = offset => dateAdd(today, offset)

const projects = [
  { id: 'demo-proj-01', name: '云汉科创中心项目', code: 'YH-KC-2026', manager: '顾经理', location: '南京市江北新区', status: 'active', startDate: day(-180), endDate: day(180) },
  { id: 'demo-proj-02', name: '滨江商务区 A 地块', code: 'BJ-A-2026', manager: '李经理', location: '南京市建邺区', status: 'active', startDate: day(-120), endDate: day(240) },
  { id: 'demo-proj-03', name: '江宁智能制造产业园', code: 'JN-ZN-2026', manager: '王经理', location: '南京市江宁区', status: 'active', startDate: day(-90), endDate: day(300) },
]

const laborDefs = [
  ['王建国', '男', 46, '钢筋工', '主体劳务一队', '01', true, true, '特种作业证', 180, true, 300, true, 92, true],
  ['李师傅', '男', 52, '焊工', '机电安装队', '01', true, true, '电焊证', 120, true, 300, true, 88, true],
  ['张强', '男', 38, '架子工', '主体劳务一队', '01', true, true, '高处作业证', 60, true, 220, true, 85, true],
  ['刘伟', '男', 41, '塔吊司机', '设备班组', '01', true, true, '塔吊证', 150, true, 280, true, 95, true],
  ['陈刚', '男', 35, '电工', '机电安装队', '01', true, true, '电工证', -5, true, 200, true, 80, true],
  ['杨勇', '男', 44, '木工', '主体劳务二队', '01', true, false, '', 0, true, 180, true, 78, true],
  ['赵磊', '男', 29, '混凝土工', '主体劳务二队', '02', true, true, '技能证', 240, true, 300, true, 90, true],
  ['黄军', '男', 48, '砌筑工', '主体劳务一队', '02', true, true, '技能证', 200, false, 0, false, 55, true],
  ['周涛', '男', 33, '信号工', '设备班组', '02', true, true, '信号工证', 90, true, 260, true, 86, true],
  ['吴斌', '男', 39, '防水工', '防水班组', '02', true, false, '', 0, true, 200, true, 72, true],
  ['徐峰', '男', 42, '管道工', '机电安装队', '02', true, true, '技能证', 160, true, -10, true, 82, true],
  ['孙浩', '男', 27, '抹灰工', '精装班组', '03', true, true, '技能证', 210, true, 300, true, 91, true],
  ['马俊', '男', 36, '钢筋工', '主体劳务二队', '03', true, true, '特种作业证', 30, true, 300, true, 89, true],
  ['朱明', '男', 50, '焊工', '机电安装队', '03', true, true, '电焊证', 100, false, 0, false, 60, true],
  ['胡兵', '男', 31, '架子工', '主体劳务一队', '03', true, true, '高处作业证', 75, true, 240, true, 87, true],
  ['郭亮', '男', 45, '电工', '机电安装队', '03', true, true, '电工证', -15, true, 200, true, 84, true],
  ['何平', '男', 40, '混凝土工', '主体劳务二队', '01', false, true, '技能证', 200, true, 300, true, 90, true],
  ['高飞', '男', 34, '木工', '主体劳务一队', '02', false, true, '技能证', 180, true, 260, true, 83, true],
]

const labors = laborDefs.map((item, index) => {
  const [name, gender, age, workType, team, projectNo, onSite, hasQualification, qualificationType, qualExpiryOffset, medicalPassed, medicalExpiryOffset, examPassed, examScore] = item
  const key = String(index + 1).padStart(2, '0')
  return {
    id: `demo-labor-${key}`,
    name,
    gender,
    age,
    phone: `1380001${key}00`,
    idNumber: `320100198001${key}${String(1000 + index)}`,
    projectId: `demo-proj-${projectNo}`,
    team,
    workType,
    entryDate: day(-60 + index * 2),
    onSite,
    hasQualification,
    qualificationType: hasQualification ? qualificationType : '',
    qualificationNo: hasQualification ? `ZY-2026-${key}${String(1000 + index)}` : '',
    qualificationExpiry: hasQualification ? day(qualExpiryOffset) : '',
    medicalPassed,
    medicalDate: medicalPassed || name === '黄军' ? day(-30) : '',
    medicalExpiry: medicalPassed ? day(medicalExpiryOffset) : (name === '黄军' ? day(30) : ''),
    examPassed,
    examScore,
    examDate: day(-10),
    emergencyContact: `1380002${key}00`,
    notes: '',
    createdAt: now,
    updatedAt: now,
  }
})

const laborById = new Map(labors.map(labor => [labor.id, labor]))

function violation(index, draft) {
  const labor = laborById.get(draft.laborId)
  return {
    id: `demo-viol-${String(index).padStart(2, '0')}`,
    projectId: labor?.projectId ?? '',
    laborId: labor?.id ?? '',
    laborName: labor?.name ?? draft.laborName ?? '',
    workType: labor?.workType ?? '',
    type: draft.type,
    description: draft.description,
    location: draft.location,
    foundDate: day(draft.foundOffset),
    severity: draft.severity,
    penalty: draft.penalty,
    penaltyAmount: draft.penaltyAmount ?? 0,
    status: draft.status,
    reporter: draft.reporter ?? '顾苏奇',
    handler: draft.handler ?? '安监部',
    deadline: day(draft.deadlineOffset),
    closedAt: draft.status === 'closed' ? now : '',
    rectification: draft.rectification ?? '',
    createdAt: now,
    updatedAt: now,
  }
}

const violations = [
  violation(1, { laborId: 'demo-labor-05', type: 'electric', description: '配电箱未上锁，私拉乱接电线', location: '1#楼 3 层', foundOffset: -5, severity: 'serious', penalty: 'fine', penaltyAmount: 500, status: 'open', deadlineOffset: -2, reporter: '顾苏奇' }),
  violation(2, { laborId: 'demo-labor-01', type: 'helmet', description: '未佩戴安全帽进入作业区', location: '1#楼 5 层', foundOffset: -4, severity: 'general', penalty: 'warning', status: 'processing', deadlineOffset: 2, reporter: '顾苏奇' }),
  violation(3, { laborId: 'demo-labor-03', type: 'belt', description: '高处作业未系安全带', location: '2#楼外架', foundOffset: -3, severity: 'serious', penalty: 'stop', status: 'open', deadlineOffset: 1, reporter: '李安监' }),
  violation(4, { laborId: 'demo-labor-02', type: 'hot_work', description: '动火作业未办理动火证', location: '地下室机房', foundOffset: -2, severity: 'major', penalty: 'stop', status: 'open', deadlineOffset: -1, reporter: '顾苏奇' }),
  violation(5, { laborId: 'demo-labor-14', type: 'helmet', description: '安全帽下颌带未系', location: '3#楼 2 层', foundOffset: -1, severity: 'minor', penalty: 'warning', status: 'processing', deadlineOffset: 3, reporter: '李安监' }),
  violation(6, { laborId: 'demo-labor-08', type: 'other', description: '现场吸烟', location: '3#楼 6 层', foundOffset: -8, severity: 'general', penalty: 'fine', penaltyAmount: 200, status: 'closed', deadlineOffset: -5, reporter: '顾苏奇', rectification: '已批评教育并罚款' }),
  violation(7, { laborId: 'demo-labor-10', type: 'edge', description: '临边防护拆除后未恢复', location: '2#楼 4 层', foundOffset: -6, severity: 'serious', penalty: 'stop', status: 'closed', deadlineOffset: -3, reporter: '李安监', rectification: '防护已恢复并验收' }),
  violation(8, { laborId: 'demo-labor-16', type: 'electric', description: '电缆拖地泡水', location: '3#楼 1 层', foundOffset: -2, severity: 'general', penalty: 'warning', status: 'open', deadlineOffset: 0, reporter: '顾苏奇' }),
  violation(9, { laborId: 'demo-labor-07', type: 'helmet', description: '未正确佩戴安全帽', location: '2#楼 2 层', foundOffset: -20, severity: 'minor', penalty: 'warning', status: 'closed', deadlineOffset: -18, reporter: '李安监', rectification: '已现场纠正' }),
  violation(10, { laborId: 'demo-labor-04', type: 'other', description: '塔吊吊物下方站人', location: '1#楼塔吊', foundOffset: -3, severity: 'major', penalty: 'fine', penaltyAmount: 1000, status: 'processing', deadlineOffset: 2, reporter: '顾苏奇' }),
]

const complaints = [
  { id: 'demo-comp-01', projectId: 'demo-proj-01', type: 'wage', title: '劳务班组工资发放不及时', description: '反映 11 月工资延迟发放', complainant: '王师傅', phone: '13800030001', date: day(-5), status: 'processing', handler: '顾苏奇', deadline: day(2), resolution: '已协调劳务公司核实考勤' },
  { id: 'demo-comp-02', projectId: 'demo-proj-02', type: 'safety', title: '生活区消防通道被占用', description: '宿舍楼道堆放杂物', complainant: '匿名', phone: '', date: day(-3), status: 'pending', handler: '李安监', deadline: day(-1), resolution: '' },
  { id: 'demo-comp-03', projectId: 'demo-proj-03', type: 'quality', title: '外墙抹灰空鼓', description: '3#楼外墙局部空鼓', complainant: '业主代表', phone: '13800030003', date: day(-8), status: 'closed', handler: '王经理', deadline: day(-4), resolution: '已返工整改并复验' },
  { id: 'demo-comp-04', projectId: 'demo-proj-01', type: 'management', title: '夜间施工噪音扰民', description: '附近居民投诉夜间施工噪音', complainant: '周边居民', phone: '13800030004', date: day(-2), status: 'pending', handler: '顾苏奇', deadline: day(1), resolution: '' },
  { id: 'demo-comp-05', projectId: 'demo-proj-02', type: 'wage', title: '加班工资计算争议', description: '反映加班工时统计不一致', complainant: '张师傅', phone: '13800030005', date: day(-1), status: 'processing', handler: '李安监', deadline: day(3), resolution: '已核对考勤记录' },
]

const flows = [
  { id: 'demo-flow-01', projectId: 'demo-proj-01', type: 'hot_work', title: '1#楼屋面动火作业申请', applicant: '李师傅', description: '屋面防水收口动火', date: day(-2), status: 'pending', deadline: day(-1), approver: '', result: '' },
  { id: 'demo-flow-02', projectId: 'demo-proj-01', type: 'height_work', title: '1#楼外架高处作业申请', applicant: '张强', description: '外架拆除', date: day(-1), status: 'processing', deadline: day(1), approver: '顾苏奇', result: '' },
  { id: 'demo-flow-03', projectId: 'demo-proj-02', type: 'hazard', title: '生活区消防通道隐患整改', applicant: '李安监', description: '消防通道杂物清理', date: day(-3), status: 'approved', deadline: day(-1), approver: '李经理', result: '同意，限期整改' },
  { id: 'demo-flow-04', projectId: 'demo-proj-03', type: 'violation', title: '3#楼违规用电处理', applicant: '王经理', description: '配电箱私拉乱接处理', date: day(-4), status: 'closed', deadline: day(-2), approver: '王经理', result: '已处理并闭环' },
  { id: 'demo-flow-05', projectId: 'demo-proj-02', type: 'stop', title: '2#楼外架停工整改令', applicant: '李安监', description: '外架连墙件缺失', date: day(-2), status: 'pending', deadline: day(2), approver: '', result: '' },
]

const announcements = [
  { id: 'demo-ann-01', title: '冬季施工安全注意事项', content: '近期气温下降，请各项目做好防滑、防冻、防风措施，高处作业前检查脚手板和安全带。', date: day(-3), author: '安监部', pinned: true },
  { id: 'demo-ann-02', title: '元旦节前安全检查通知', content: '各项目于节前完成一次全面安全检查，重点排查临边防护、临时用电、消防通道和危大工程。', date: day(-1), author: '安监部', pinned: false },
]

const result = await mutateState((state) => {
  const isDemo = id => typeof id === 'string' && id.startsWith('demo-')
  state.projects = state.projects.filter(item => !isDemo(item.id))
  state.labors = state.labors.filter(item => !isDemo(item.id))
  state.violations = state.violations.filter(item => !isDemo(item.id))
  state.complaints = state.complaints.filter(item => !isDemo(item.id))
  state.flows = state.flows.filter(item => !isDemo(item.id))
  state.announcements = state.announcements.filter(item => !isDemo(item.id))

  state.projects.push(...projects.map(project => ({ ...project, createdAt: now, updatedAt: now })))
  state.labors.push(...labors)
  state.violations.push(...violations)
  state.complaints.push(...complaints.map(complaint => ({ ...complaint, createdAt: now, updatedAt: now })))
  state.flows.push(...flows.map(flow => ({ ...flow, createdAt: now, updatedAt: now })))
  state.announcements.push(...announcements.map(announcement => ({ ...announcement, createdAt: now })))
  state.settings.currentUser = '顾苏奇'

  return {
    projects: state.projects.length,
    labors: state.labors.length,
    violations: state.violations.length,
    complaints: state.complaints.length,
    flows: state.flows.length,
    announcements: state.announcements.length,
  }
})

console.log('演示数据已写入：', result.result)
console.log('数据目录：~/.dsh/lanbao-safety/')