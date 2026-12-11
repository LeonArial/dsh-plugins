/**
 * 生成招聘工作台演示数据。
 *
 * 运行：
 *   node --experimental-strip-types scripts/seed-demo.mjs
 *
 * 只增删 id 以 demo- 开头的记录，不动真实数据；重复执行会先清理旧演示数据。
 */
import { mutateState, saveResumeText } from '../src/storage.ts'
import { parseResume } from '../src/resume.ts'
import { scoreResume } from '../src/match.ts'
import { DEFAULT_PROFILE } from '../src/types.ts'

const now = new Date()

function iso(offsetDays, hour = 10) {
  const date = new Date(now)
  date.setDate(date.getDate() + offsetDays)
  date.setHours(hour, 0, 0, 0)
  return date.toISOString()
}

function dateOnly(offsetDays) {
  const date = new Date(now)
  date.setDate(date.getDate() + offsetDays)
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${date.getFullYear()}-${month < 10 ? `0${month}` : month}-${day < 10 ? `0${day}` : day}`
}

function makePosition(key, title, department, location, headcount, keywords, jdText, profile, first, second) {
  return {
    key,
    id: `demo-pos-${key}`,
    title,
    department,
    location,
    headcount,
    status: 'open',
    jdText,
    keywords,
    profile: { ...DEFAULT_PROFILE, ...profile },
    questionBank: { first, second },
    createdAt: iso(-45),
    updatedAt: iso(-1),
  }
}

const positions = [
  makePosition(
    'java', 'Java开发工程师', '研发中心', '上海', 3,
    ['Java', 'Spring Boot', 'MySQL', 'Redis', '微服务', 'Kafka'],
    '负责企业级 Java 后端服务开发，要求熟悉 Spring Boot、MySQL、Redis，具备微服务拆分和消息队列实践经验；有高并发系统经验优先。',
    { professional: 30, stability: 20, attitude: 15, loyalty: 10, initiative: 15, culture: 10 },
    ['介绍一个你主导的微服务项目，拆分依据是什么？', 'Spring Boot 自动配置的原理是什么？', 'MySQL 索引失效的常见场景有哪些？', 'Redis 缓存穿透、击穿、雪崩分别怎么处理？'],
    ['设计一个支撑 10 万 QPS 的订单查询接口，你会怎么分层？', '线上接口突然变慢，你的排查顺序是什么？', '讲一次你和产品/测试意见不一致的处理过程。'],
  ),
  makePosition(
    'frontend', '前端开发工程师', '研发中心', '上海', 2,
    ['JavaScript', 'TypeScript', 'React', 'Vue', 'Webpack', '小程序'],
    '负责企业后台和数据看板前端开发，要求熟悉 TypeScript、React 或 Vue，理解工程化、性能和组件化；有小程序经验优先。',
    { professional: 30, stability: 15, attitude: 15, loyalty: 10, initiative: 20, culture: 10 },
    ['你如何拆分一个复杂页面的组件和状态？', 'React 重新渲染的性能问题一般怎么定位？', 'Webpack 构建慢，你会从哪些方向优化？', '讲一个你做过的最复杂的交互。'],
    ['如果让你从零搭一个中后台前端架构，你会怎么选型？', '线上白屏问题怎么排查和兜底？', '你如何推动团队统一代码规范？'],
  ),
  makePosition(
    'iot', '物联网嵌入式工程师', '物联网事业部', '南京', 2,
    ['C', 'C++', 'STM32', 'FreeRTOS', 'MQTT', 'LoRa', '传感器'],
    '负责物联网终端固件开发，要求熟悉 C/C++、STM32、FreeRTOS，掌握 MQTT/LoRa 等通信协议和常见传感器驱动；有低功耗产品经验优先。',
    { professional: 30, stability: 20, attitude: 15, loyalty: 10, initiative: 15, culture: 10 },
    ['你做过的最复杂的终端固件是什么？整体架构怎么分层？', 'FreeRTOS 任务优先级和栈大小怎么确定？', 'MQTT 断线重连和消息可靠性怎么保证？', '低功耗场景下你做过哪些优化？'],
    ['设备现场偶发重启，你会怎么定位？', '如果传感器数据有毛刺，软硬件上分别怎么处理？', '讲一次你推动硬件/结构一起改方案的经历。'],
  ),
  makePosition(
    'algo', '算法工程师', 'AI中心', '北京', 1,
    ['Python', 'PyTorch', '机器学习', '深度学习', 'NLP', '大模型'],
    '负责文本理解和大模型应用算法，要求熟悉 Python、PyTorch，有机器学习/深度学习项目经验；有 NLP、大模型微调或 RAG 经验优先。',
    { professional: 35, stability: 15, attitude: 15, loyalty: 5, initiative: 20, culture: 10 },
    ['介绍一个你从数据到上线的算法项目，指标提升了多少？', '过拟合你一般怎么判断和处理？', 'Transformer 的注意力机制怎么理解？', 'RAG 召回效果差，你会怎么优化？'],
    ['如果让你做一个简历解析模型，你会怎么设计？', '大模型输出不稳定，工程上怎么兜底？', '讲一次你评估失败并调整方向的经历。'],
  ),
  makePosition(
    'test', '测试开发工程师', '质量部', '上海', 2,
    ['Python', '自动化测试', 'Selenium', 'Pytest', '接口测试', '性能测试'],
    '负责业务系统测试与自动化建设，要求熟悉 Python、Pytest、接口测试，能独立搭自动化框架；有性能测试或 CI 经验优先。',
    { professional: 25, stability: 20, attitude: 20, loyalty: 10, initiative: 15, culture: 10 },
    ['你搭过的自动化框架是什么结构？覆盖率怎么统计？', '接口测试用例你怎么设计？', '一个偶现 bug 你怎么复现和定位？', '性能测试关注哪些指标？'],
    ['如果研发说“这不是 bug”，你怎么推进？', '怎么把自动化接进 CI/CD？', '讲一次你拦住重大线上问题的经历。'],
  ),
  makePosition(
    'cloud', '云平台运维工程师', '基础设施部', '南京', 1,
    ['Linux', 'Kubernetes', 'Docker', 'Prometheus', '阿里云', 'Terraform'],
    '负责云平台和容器集群运维，要求熟悉 Linux、Kubernetes、Docker、Prometheus，具备云资源管理和自动化运维经验；有 Terraform/IaC 经验优先。',
    { professional: 30, stability: 20, attitude: 15, loyalty: 10, initiative: 15, culture: 10 },
    ['你们现在的 K8s 集群规模多大？怎么做容量规划？', 'Pod 一直 CrashLoopBackOff 怎么排查？', 'Prometheus 告警怎么避免噪音？', '云上成本你做过哪些优化？'],
    ['生产集群要升级 K8s 版本，你的方案是什么？', '怎么设计多环境隔离和发布回滚？', '讲一次你处理过的重大故障。'],
  ),
  makePosition(
    'data', '数据分析师', '数据运营部', '上海', 1,
    ['SQL', 'Python', 'Excel', 'Tableau', '指标体系', 'A/B测试'],
    '负责招聘和业务数据分析，要求熟练 SQL、Python、Excel，能搭指标体系并输出分析报告；有 Tableau、A/B 测试经验优先。',
    { professional: 30, stability: 15, attitude: 15, loyalty: 10, initiative: 20, culture: 10 },
    ['你搭过什么指标体系？口径怎么统一？', 'SQL 里怎么定位慢查询？', '一个指标突然下跌，你怎么拆解？', '你怎么判断一次 A/B 实验是否显著？'],
    ['如果业务方要的数据你拿不到，你怎么推进？', '讲一次你的分析直接改变了业务决策。', '你如何向非数据同学解释复杂结论？'],
  ),
]

const positionByKey = new Map(positions.map(position => [position.key, position]))

const people = [
  {
    key: '01', name: '张伟', pos: 'java', major: '计算机科学与技术', school: '南京农业大学', degree: '本科', years: 5,
    skills: 'Java、Spring Boot、MySQL、Redis、Kafka、微服务、Docker', stage: 'first', source: '猎头', createOffset: -18, importOffset: -17,
    nextOffset: 1, lastContactOffset: -1,
    companies: [['2020.07', '2023.08', '上海云帆科技有限公司', 'Java 开发工程师'], ['2023.09', '至今', '杭州数联科技有限公司', '高级 Java 开发工程师']],
    summary: '五年 Java 后端经验，做过订单和支付链路，熟悉微服务治理和消息队列；工作认真负责，主动推动跨团队协作，认同长期主义。',
    comm: { notes: '候选人目前在杭州，期望回上海发展；薪资期望 28-32K，最快一个月到岗。微服务治理经验比较扎实。', outcome: '可安排一面', nextAction: '发一面邀请', offset: -1 },
    interviews: [{ round: 1, offset: 0, hour: 14, interviewer: '王经理', notes: '[14:05] 项目介绍清楚，订单拆分讲得比较细。\n[14:25] 高并发方案能说到缓存和削峰，但容量估算偏弱。', summary: '基础扎实，项目真实；建议二面重点追问容量设计和故障处理。', scores: { professional: 4, stability: 4, attitude: 4, initiative: 3, loyalty: 3, culture: 4 }, recommendation: 'pass' }],
  },
  {
    key: '02', name: '李娜', pos: 'java', major: '软件工程', school: '南京邮电大学', degree: '本科', years: 3,
    skills: 'Java、Spring Boot、MySQL、Redis、微服务', stage: 'phone', source: '内推', createOffset: -12, importOffset: -11,
    nextOffset: -1, lastContactOffset: -2,
    companies: [['2021.07', '2024.06', '南京某软件公司', 'Java 开发工程师']],
    summary: '三年 Java 经验，主要做企业管理系统，技术栈匹配但缺少高并发和消息队列实践。',
    comm: { notes: '沟通顺畅，主要做 ToB 管理系统；没有 Kafka 实战，微服务只参与过拆分。期望 22-25K。', outcome: '可约一面，重点确认微服务深度', nextAction: '约一面时间', offset: -2 },
  },
  {
    key: '03', name: '王磊', pos: 'java', major: '计算机科学与技术', school: '东南大学', degree: '硕士', years: 6,
    skills: 'Java、Spring Boot、MySQL、Redis、Kafka、微服务、高并发', stage: 'offer', source: '猎头', createOffset: -30, importOffset: -28,
    nextOffset: 2, lastContactOffset: -3,
    companies: [['2020.07', '2021.05', '上海某电商公司', 'Java 开发工程师'], ['2021.06', '至今', '某支付科技公司', '技术专家']],
    summary: '六年经验，支付链路和稳定性建设经验丰富，带过 5 人小组；工作认真负责，主动推动跨团队协作，认同长期主义。',
    comm: { notes: '已通过二面，薪资期望 38K；目前手上还有一个 offer，需要本周内给结论。', outcome: '发 Offer', nextAction: '跟进 Offer 审批', offset: -3 },
    interviews: [{ round: 1, offset: -10, hour: 10, interviewer: '王经理', notes: '技术深度好，支付幂等和补偿讲得清楚。', summary: '一面通过。', scores: { professional: 5, stability: 4, attitude: 4, initiative: 4, loyalty: 4, culture: 4 }, recommendation: 'pass' }, { round: 2, offset: -6, hour: 15, interviewer: '技术总监', notes: '架构取舍和团队协作都不错，能讲清楚失败案例。', summary: '二面通过，建议发 Offer。', scores: { professional: 5, stability: 5, attitude: 4, initiative: 4, loyalty: 4, culture: 5 }, recommendation: 'pass' }],
  },
  {
    key: '04', name: '刘洋', pos: 'java', major: '计算机科学与技术', school: '南京理工大学', degree: '本科', years: 0.5,
    skills: 'Java、Spring Boot、MySQL、Git', stage: 'screening', source: '校招', createOffset: -6, importOffset: -5,
    nextOffset: 0, lastContactOffset: -1,
    companies: [['2025.07', '2025.12', '南京某科技公司', 'Java 实习生']],
    summary: '应届生，基础扎实，有课程项目和半年实习；缺少微服务、Redis、Kafka 实践。',
  },
  {
    key: '05', name: '陈晨', pos: 'frontend', major: '软件工程', school: '南京大学', degree: '本科', years: 4,
    skills: 'JavaScript、TypeScript、React、Webpack、Node.js', stage: 'second', source: '内推', createOffset: -25, importOffset: -24,
    nextOffset: 0, lastContactOffset: -1,
    companies: [['2020.07', '2023.06', '上海某互联网公司', '前端开发工程师'], ['2023.07', '至今', '某 SaaS 公司', '高级前端工程师']],
    summary: '四年 React 经验，做过中后台和低代码平台，工程化能力强；主动推动工程化规范，团队协作和沟通顺畅，认同长期主义。',
    comm: { notes: '对低代码平台理解深，期望 30-35K；可以接受上海办公。', outcome: '安排二面', nextAction: '二面', offset: -2 },
    interviews: [{ round: 1, offset: -8, hour: 11, interviewer: '李经理', notes: 'React 渲染机制和性能优化回答完整。', summary: '一面通过。', scores: { professional: 4, stability: 4, attitude: 4, initiative: 5, loyalty: 3, culture: 4 }, recommendation: 'pass' }, { round: 2, offset: 0, hour: 16, interviewer: '技术总监', notes: '架构选型和团队推动讲得不错，待补充跨团队协作细节。', summary: '整体通过，建议推进 Offer。', scores: { professional: 5, stability: 4, attitude: 4, initiative: 5, loyalty: 4, culture: 4 }, recommendation: 'pass' }],
  },
  {
    key: '06', name: '杨帆', pos: 'frontend', major: '物联网工程', school: '南京邮电大学', degree: '本科', years: 2,
    skills: 'JavaScript、Vue、Webpack、小程序、TypeScript', stage: 'first', source: '招聘网站', createOffset: -14, importOffset: -13,
    nextOffset: 1, lastContactOffset: -2,
    companies: [['2023.07', '至今', '南京某物联网公司', '前端开发工程师']],
    summary: '两年 Vue 经验，做过设备管理后台和小程序，React 经验较少。',
    comm: { notes: 'Vue 项目经验多，React 只在个人项目用过；学习意愿强，期望 20-23K。', outcome: '安排一面', nextAction: '一面重点看 React 基础', offset: -2 },
    interviews: [{ round: 1, offset: 1, hour: 10, interviewer: '李经理', notes: '', summary: '', scores: {}, recommendation: '' }],
  },
  {
    key: '07', name: '赵敏', pos: 'frontend', major: '数字媒体技术', school: '南京信息工程大学', degree: '本科', years: 0.3,
    skills: 'JavaScript、Vue、HTML、CSS', stage: 'screening', source: '校招', createOffset: -4, importOffset: -3,
    nextOffset: 3, lastContactOffset: -1,
    companies: [['2025.09', '2025.12', '某互联网公司', '前端实习生']],
    summary: '应届生，视觉还原和交互细节不错，工程化经验偏少。',
  },
  {
    key: '08', name: '黄浩', pos: 'iot', major: '物联网工程', school: '南京航空航天大学', degree: '本科', years: 5,
    skills: 'C、C++、STM32、FreeRTOS、MQTT、LoRa、传感器、低功耗', stage: 'second', source: '猎头', createOffset: -27, importOffset: -26,
    nextOffset: 1, lastContactOffset: -2,
    companies: [['2020.07', '2022.08', '南京某智能硬件公司', '嵌入式开发工程师'], ['2022.09', '至今', '某工业物联网公司', '高级嵌入式工程师']],
    summary: '五年物联网终端经验，做过 LoRa 低功耗产品和量产导入；工作认真负责，主动推动量产落地，团队协作顺畅。',
    comm: { notes: '低功耗和量产经验很匹配，期望 28-32K；目前项目交接需要 3 周。', outcome: '安排二面', nextAction: '二面', offset: -2 },
    interviews: [{ round: 1, offset: -7, hour: 14, interviewer: '周工', notes: 'FreeRTOS 任务设计和低功耗优化讲得具体。', summary: '一面通过。', scores: { professional: 5, stability: 4, attitude: 4, initiative: 4, loyalty: 5, culture: 4 }, recommendation: 'pass' }, { round: 2, offset: 1, hour: 14, interviewer: '技术总监', notes: '', summary: '', scores: {}, recommendation: '' }],
  },
  {
    key: '09', name: '周婷', pos: 'iot', major: '电子信息工程', school: '南京理工大学', degree: '本科', years: 3,
    skills: 'C、C++、STM32、MQTT、传感器、Linux', stage: 'phone', source: '内推', createOffset: -10, importOffset: -9,
    nextOffset: 0, lastContactOffset: -1,
    companies: [['2022.07', '至今', '南京某环境监测公司', '嵌入式开发工程师']],
    summary: '三年环境监测终端经验，MQTT 和传感器驱动熟练，LoRa 和低功耗经验少。',
    comm: { notes: '主要做环境监测终端，MQTT 很熟；LoRa 只了解概念。期望 22-25K。', outcome: '可约一面，重点看低功耗', nextAction: '约一面', offset: -1 },
  },
  {
    key: '10', name: '吴昊', pos: 'iot', major: '物联网工程', school: '南京工程学院', degree: '本科', years: 0.4,
    skills: 'C、STM32、传感器、MQTT', stage: 'screening', source: '校招', createOffset: -3, importOffset: -2,
    nextOffset: 5, lastContactOffset: -1,
    companies: [['2025.08', '2025.12', '某智能家居公司', '嵌入式实习生']],
    summary: '应届生，做过智能家居课程项目，C 和 STM32 基础可以，FreeRTOS 不熟。',
  },
  {
    key: '11', name: '徐静', pos: 'algo', major: '计算机科学与技术', school: '北京邮电大学', degree: '硕士', years: 4,
    skills: 'Python、PyTorch、机器学习、深度学习、NLP、大模型、RAG', stage: 'offer', source: '猎头', createOffset: -32, importOffset: -30,
    nextOffset: 1, lastContactOffset: -3,
    companies: [['2021.07', '2023.08', '北京某 AI 公司', '算法工程师'], ['2023.09', '至今', '某大模型创业公司', '高级算法工程师']],
    summary: '四年 NLP/大模型经验，做过 RAG 和简历解析，指标提升明显；主动推动 RAG 落地，团队协作顺畅，认同长期主义。',
    comm: { notes: '技术匹配度高，期望 45K；对简历解析场景很感兴趣，可尽快到岗。', outcome: '发 Offer', nextAction: '跟进 Offer 审批', offset: -3 },
    interviews: [{ round: 1, offset: -12, hour: 10, interviewer: 'AI 中心负责人', notes: 'RAG 召回优化讲得深入，有线上指标。', summary: '一面通过。', scores: { professional: 5, stability: 4, attitude: 4, initiative: 5, loyalty: 3, culture: 4 }, recommendation: 'pass' }, { round: 2, offset: -5, hour: 14, interviewer: 'CTO', notes: '业务理解和落地能力都不错。', summary: '二面通过，建议 Offer。', scores: { professional: 5, stability: 4, attitude: 5, initiative: 5, loyalty: 3, culture: 5 }, recommendation: 'pass' }],
  },
  {
    key: '12', name: '孙鹏', pos: 'algo', major: '数据科学与大数据技术', school: '南京大学', degree: '硕士', years: 2,
    skills: 'Python、PyTorch、机器学习、深度学习、SQL', stage: 'first', source: '招聘网站', createOffset: -16, importOffset: -15,
    nextOffset: 2, lastContactOffset: -2,
    companies: [['2023.07', '至今', '上海某金融科技公司', '算法工程师']],
    summary: '两年风控算法经验，机器学习基础扎实，NLP 和大模型经验偏少。',
    comm: { notes: '主要做风控模型，PyTorch 熟练；NLP 只做过文本分类。期望 30-35K。', outcome: '安排一面', nextAction: '一面看 NLP 基础', offset: -2 },
    interviews: [{ round: 1, offset: 2, hour: 11, interviewer: 'AI 中心负责人', notes: '', summary: '', scores: {}, recommendation: '' }],
  },
  {
    key: '13', name: '马超', pos: 'test', major: '计算机科学与技术', school: '南京邮电大学', degree: '本科', years: 4,
    skills: 'Python、Pytest、Selenium、接口测试、性能测试、CI', stage: 'phone', source: '内推', createOffset: -9, importOffset: -8,
    nextOffset: -2, lastContactOffset: -1,
    companies: [['2020.07', '至今', '南京某软件公司', '测试开发工程师']],
    summary: '四年测试开发经验，搭过接口自动化框架，做过 CI 集成。',
    comm: { notes: '自动化框架和 CI 经验匹配，期望 24-27K；可以接受上海。', outcome: '约一面', nextAction: '约一面', offset: -1 },
  },
  {
    key: '14', name: '朱琳', pos: 'test', major: '软件工程', school: '南京信息工程大学', degree: '本科', years: 3,
    skills: 'Python、Pytest、Selenium、接口测试、性能测试', stage: 'hired', source: '猎头', createOffset: -40, importOffset: -38,
    nextOffset: null, lastContactOffset: -6,
    companies: [['2022.07', '2025.10', '上海某电商公司', '测试开发工程师']],
    summary: '三年测试开发经验，接口自动化和性能测试都做过，已入职；工作认真负责，主动推动自动化建设，团队协作顺畅。',
    comm: { notes: '已接受 Offer，完成入职。', outcome: '已入职', nextAction: '入职跟进', offset: -7 },
    interviews: [{ round: 1, offset: -20, hour: 10, interviewer: '质量经理', notes: '自动化框架讲得清楚。', summary: '一面通过。', scores: { professional: 4, stability: 5, attitude: 5, initiative: 4, loyalty: 5, culture: 4 }, recommendation: 'pass' }, { round: 2, offset: -15, hour: 15, interviewer: '技术总监', notes: '质量和效率平衡有思考。', summary: '二面通过，发 Offer。', scores: { professional: 5, stability: 5, attitude: 5, initiative: 4, loyalty: 5, culture: 5 }, recommendation: 'pass' }],
  },
  {
    key: '15', name: '胡杰', pos: 'cloud', major: '计算机科学与技术', school: '南京航空航天大学', degree: '本科', years: 6,
    skills: 'Linux、Kubernetes、Docker、Prometheus、阿里云、Terraform、CI/CD', stage: 'phone', source: '招聘网站', createOffset: -8, importOffset: -7,
    nextOffset: 2, lastContactOffset: -1,
    companies: [['2020.07', '2022.05', '南京某云服务公司', '运维工程师'], ['2022.06', '至今', '某互联网公司', 'SRE']],
    summary: '六年运维/SRE 经验，K8s 和云上成本优化经验丰富；工作认真负责，主动推动成本优化，团队协作顺畅。',
    comm: { notes: 'K8s 规模和成本优化经验不错，期望 32-36K；目前在职，交接 1 个月。', outcome: '可约一面', nextAction: '约一面', offset: -1 },
  },
  {
    key: '16', name: '郭雪', pos: 'cloud', major: '网络工程', school: '南京信息工程大学', degree: '本科', years: 3,
    skills: 'Linux、Docker、Nginx、Shell', stage: 'rejected', source: '内推', createOffset: -22, importOffset: -21,
    nextOffset: null, lastContactOffset: -4,
    companies: [['2022.07', '至今', '南京某网络公司', '运维工程师']],
    summary: '三年传统运维经验，Linux 和 Nginx 熟练，K8s 和云平台经验不足。',
    comm: { notes: '传统运维为主，K8s 只在测试环境用过。', outcome: '暂不推进', nextAction: '保持联系', offset: -4 },
    interviews: [{ round: 1, offset: -5, hour: 10, interviewer: '基础设施负责人', notes: 'K8s 深度不足，云成本优化没有实操。', summary: '与岗位要求有差距，不通过。', scores: { professional: 2, stability: 4, attitude: 3, initiative: 3, loyalty: 3, culture: 3 }, recommendation: 'reject' }],
  },
  {
    key: '17', name: '何平', pos: 'data', major: '数据科学与大数据技术', school: '上海财经大学', degree: '硕士', years: 4,
    skills: 'SQL、Python、Excel、Tableau、指标体系、A/B测试', stage: 'first', source: '猎头', createOffset: -19, importOffset: -18,
    nextOffset: 1, lastContactOffset: -2,
    companies: [['2021.07', '2023.06', '上海某电商公司', '数据分析师'], ['2023.07', '至今', '某 SaaS 公司', '高级数据分析师']],
    summary: '四年数据分析经验，搭过增长指标体系，Tableau 和 A/B 测试熟练；主动推动指标体系落地，团队协作顺畅。',
    comm: { notes: '指标体系和增长分析经验匹配，期望 30-34K。', outcome: '安排一面', nextAction: '一面', offset: -2 },
    interviews: [{ round: 1, offset: -3, hour: 15, interviewer: '数据负责人', notes: '指标拆解和 A/B 实验讲得清楚。', summary: '一面通过，安排二面。', scores: { professional: 5, stability: 4, attitude: 4, initiative: 5, loyalty: 4, culture: 4 }, recommendation: 'pass' }],
  },
  {
    key: '18', name: '高远', pos: 'data', major: '统计学', school: '南京财经大学', degree: '本科', years: 2,
    skills: 'SQL、Excel、Python、Tableau', stage: 'withdrawn', source: '招聘网站', createOffset: -17, importOffset: -16,
    nextOffset: null, lastContactOffset: -3,
    companies: [['2023.07', '至今', '南京某零售公司', '数据分析师']],
    summary: '两年零售数据分析经验，SQL 和 Tableau 熟练，A/B 测试经验少。',
    comm: { notes: '候选人已接受其他 offer，主动放弃流程。', outcome: '已放弃', nextAction: '保持人才库联系', offset: -3 },
  },
]

function phoneFor(person) {
  return `1380000${person.key.padStart(4, '0')}`
}

function educationLine(person) {
  if (person.years < 1) return `2022.09-2026.06 ${person.school} ${person.major} ${person.degree}`
  if (person.degree === '硕士') return `2017.09-2020.06 ${person.school} ${person.major} ${person.degree}`
  return `2016.09-2020.06 ${person.school} ${person.major} ${person.degree}`
}

function resumeText(person, position) {
  const workLines = person.companies.map(([start, end, company, title]) => `${start}-${end} ${company} ${title}`).join('\n')
  return [
    `姓名：${person.name}`,
    `手机：${phoneFor(person)}`,
    `邮箱：demo${person.key}@example.com`,
    `求职意向：${position.title}`,
    '',
    '教育经历',
    educationLine(person),
    '',
    '工作经历',
    workLines,
    '',
    '专业技能',
    person.skills,
    '',
    '自我评价',
    person.summary,
  ].join('\n')
}

const stageOrder = ['screening', 'phone', 'first', 'second', 'offer', 'hired']
const STAGE_LABELS = { screening: '待筛选', phone: '电话沟通', first: '一面', second: '二面', offer: 'Offer', hired: '已入职' }

function historyFor(person) {
  const history = [{ stage: 'screening', at: iso(person.createOffset), note: '简历入库' }]
  const index = stageOrder.indexOf(person.stage)
  if (index > 0) {
    for (let step = 1; step <= index; step += 1) {
      history.push({ stage: stageOrder[step], at: iso(person.createOffset + step * 2), note: STAGE_LABELS[stageOrder[step]] ?? stageOrder[step] })
    }
  }
  if (person.stage === 'rejected') history.push({ stage: 'rejected', at: iso(-4), note: '面试未通过' })
  if (person.stage === 'withdrawn') history.push({ stage: 'withdrawn', at: iso(-3), note: '候选人放弃' })
  return history
}

const result = await mutateState(async (state) => {
  const isDemo = id => typeof id === 'string' && id.startsWith('demo-')
  state.positions = state.positions.filter(item => !isDemo(item.id))
  state.resumes = state.resumes.filter(item => !isDemo(item.id))
  state.candidates = state.candidates.filter(item => !isDemo(item.id))
  state.communications = state.communications.filter(item => !isDemo(item.id))
  state.interviews = state.interviews.filter(item => !isDemo(item.id))

  state.positions.push(...positions.map(({ key, ...position }) => position))

  for (const person of people) {
    const position = positionByKey.get(person.pos)
    const text = resumeText(person, position)
    const fileName = `${person.name}-${position.title}.pdf`
    const parsed = parseResume(text, fileName)
    const detail = scoreResume(text, position, parsed)
    const resumeId = `demo-res-${person.key}`
    const candidateId = `demo-cand-${person.key}`
    const textFile = await saveResumeText(resumeId, text)

    state.resumes.push({
      id: resumeId,
      fileName,
      displayName: `${position.title}-${person.name}-${dateOnly(person.importOffset)}`,
      format: 'pdf',
      size: 120000 + text.length * 8,
      positionId: position.id,
      autoCategory: position.title,
      candidateName: parsed.candidateName || person.name,
      phone: parsed.phone || phoneFor(person),
      email: parsed.email || `demo${person.key}@example.com`,
      yearsOfExperience: parsed.yearsOfExperience,
      education: `${person.school} ${person.major} ${person.degree}`,
      textFile,
      tags: [person.major, person.degree, `${person.years}年`],
      matchScore: detail.overall,
      matchDetail: detail,
      warning: '',
      importedAt: iso(person.importOffset, 11),
      updatedAt: iso(person.importOffset, 11),
    })

    state.candidates.push({
      id: candidateId,
      name: person.name,
      phone: phoneFor(person),
      email: `demo${person.key}@example.com`,
      positionId: position.id,
      resumeId,
      source: person.source,
      stage: person.stage,
      status: person.stage === 'hired' || person.stage === 'rejected' || person.stage === 'withdrawn' ? 'active' : 'active',
      owner: '招聘组',
      nextFollowUpAt: person.nextOffset === null ? '' : dateOnly(person.nextOffset),
      lastContactAt: iso(person.lastContactOffset, 15),
      notes: person.summary,
      stageHistory: historyFor(person),
      createdAt: iso(person.createOffset),
      updatedAt: iso(-1),
    })

    if (person.comm) {
      state.communications.push({
        id: `demo-comm-${person.key}`,
        candidateId,
        channel: 'phone',
        startedAt: iso(person.comm.offset, 15),
        durationSec: 480 + Number(person.key) * 20,
        questions: position.questionBank.first.slice(0, 3),
        notes: person.comm.notes,
        outcome: person.comm.outcome,
        nextAction: person.comm.nextAction,
        nextFollowUpAt: person.nextOffset === null ? '' : dateOnly(person.nextOffset),
        createdAt: iso(person.comm.offset, 15),
      })
    }

    for (const interview of person.interviews ?? []) {
      state.interviews.push({
        id: `demo-int-${person.key}-${interview.round}`,
        candidateId,
        round: interview.round,
        scheduledAt: iso(interview.offset, interview.hour),
        interviewer: interview.interviewer,
        questions: position.questionBank[interview.round === 1 ? 'first' : 'second'].slice(0, 4),
        notes: interview.notes,
        summary: interview.summary,
        scores: interview.scores,
        recommendation: interview.recommendation,
        createdAt: iso(interview.offset - 2, 10),
        updatedAt: iso(interview.offset, interview.hour + 1),
      })
    }
  }

  return {
    positions: state.positions.length,
    resumes: state.resumes.length,
    candidates: state.candidates.length,
    communications: state.communications.length,
    interviews: state.interviews.length,
  }
})

console.log('演示数据已写入：', result.result)
console.log('数据目录：~/.dsh/lanbao-recruitment/')