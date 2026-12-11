/**
 * 简历文本提取与基础信息解析。
 * 支持 txt / md / docx / pdf；扫描件（无文本层）只保存原件并给出提示。
 */
import { unzipSync, strFromU8 } from 'fflate'

export interface ExtractedResume {
  format: string
  text: string
  warning: string
}

export interface ParsedResume {
  candidateName: string
  phone: string
  email: string
  yearsOfExperience: number
  education: string
  totalMonths: number
  jobCount: number
}

const MAX_PDF_PAGES = 30

export function detectFormat(fileName: string): string {
  const match = /\.([A-Za-z0-9]+)$/.exec(fileName)
  return match ? match[1].toLowerCase() : 'bin'
}

function countReplacement(text: string): number {
  let count = 0
  for (const char of text) {
    if (char === '\uFFFD') count += 1
  }
  return count
}

function decodeText(data: Buffer): string {
  const utf8 = new TextDecoder('utf-8').decode(data)
  if (utf8.length > 0 && countReplacement(utf8) / utf8.length > 0.01) {
    try {
      return new TextDecoder('gbk').decode(data)
    } catch {
      return utf8
    }
  }
  return utf8
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, '\'')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_all, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_all, code: string) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&amp;/g, '&')
}

function extractDocx(data: Buffer): string {
  const files = unzipSync(new Uint8Array(data))
  const document = files['word/document.xml']
  if (!document) throw new Error('docx 中没有找到正文')
  const xml = strFromU8(document)
  const text = xml
    .replace(/<w:tab\s*\/>/g, '\t')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
  return decodeXmlEntities(text).replace(/\n{3,}/g, '\n\n').trim()
}

async function extractPdf(data: Buffer): Promise<{ text: string; pages: number }> {
  const { extractText } = await import('unpdf')
  const result = await extractText(new Uint8Array(data), { mergePages: true })
  const raw = (result as { text?: string | string[] }).text
  const text = Array.isArray(raw) ? raw.join('\n') : String(raw ?? '')
  const pages = Number((result as { totalPages?: number }).totalPages ?? 0)
  return { text: text.trim(), pages }
}

export async function extractResumeText(fileName: string, data: Buffer): Promise<ExtractedResume> {
  const format = detectFormat(fileName)

  if (format === 'docx') {
    return { format, text: extractDocx(data), warning: '' }
  }

  if (format === 'pdf') {
    const { text, pages } = await extractPdf(data)
    if (pages > MAX_PDF_PAGES) {
      return { format, text, warning: `PDF 共 ${pages} 页，只解析前 ${MAX_PDF_PAGES} 页` }
    }
    if (!text) {
      return { format, text: '', warning: '这份 PDF 没有可提取的文字，可能是扫描件。请粘贴文本或转成 Word 再导入' }
    }
    return { format, text, warning: '' }
  }

  if (format === 'txt' || format === 'md' || format === 'text') {
    return { format, text: decodeText(data).trim(), warning: '' }
  }

  // 未知扩展名：按文本尝试，失败再交给上层提示
  const text = decodeText(data).trim()
  return { format, text, warning: text ? '' : '无法识别该文件格式，已保存原件但没有提取到文字' }
}

const NAME_LABEL = /(?:姓\s*名|名\s*字|name)\s*[：:]\s*([^\s|｜,，;；/\\]{2,20})/i
const PHONE = /(?:(?:\+?86)[-\s]?)?(1[3-9]\d{9})/
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const YEARS = /(\d{1,2})\s*年(?:以上|左右|余)?[^。；\n]{0,8}(?:工作|从业|行业|研发|开发)?经验/
const RANGE =
  /((?:19|20)\d{2})\s*[年./-]\s*(\d{1,2})\s*月?\s*(?:[-—~至到]+)\s*(?:((?:19|20)\d{2})\s*[年./-]\s*(\d{1,2})\s*月?|(至今|现在|目前|present))/gi

const EDUCATION_KEYWORDS = ['博士', '硕士', '研究生', '本科', '大专', '大学', '学院', 'bachelor', 'master', 'phd', 'university', 'college']
const NAME_STOPWORDS = ['简历', '个人', '应聘', '岗位', '开发', '工程师', '经理', '主管', '专员', '运营', '销售', '设计', '测试', '运维', '算法', '研究', '实习生', '应届', '简历表', '模板']

function guessNameFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[A-Za-z0-9]+$/, '')
  const tokens = base.split(/[-_\s·.]+/).filter(Boolean)
  for (const token of tokens) {
    const clean = token.replace(/[^\u4e00-\u9fa5]/g, '')
    if (clean.length >= 2 && clean.length <= 4 && !NAME_STOPWORDS.some(word => clean.includes(word))) {
      return clean
    }
  }
  return ''
}

function monthsBetween(startYear: number, startMonth: number, endYear: number, endMonth: number): number {
  const diff = (endYear - startYear) * 12 + (endMonth - startMonth)
  return diff > 0 ? diff : 0
}

function lineAt(text: string, index: number): string {
  const start = text.lastIndexOf('\n', index) + 1
  const end = text.indexOf('\n', index)
  return text.slice(start, end < 0 ? undefined : end)
}

function parseTenure(text: string): { totalMonths: number; jobCount: number } {
  const now = new Date()
  let totalMonths = 0
  let jobCount = 0
  RANGE.lastIndex = 0
  for (const match of text.matchAll(RANGE)) {
    const line = lineAt(text, match.index ?? 0).toLowerCase()
    // 教育经历里的起止时间不是工作年限；学校/学历关键词命中就跳过。
    if (EDUCATION_KEYWORDS.some(word => line.includes(word)) || line.includes('教育')) continue
    const startYear = Number(match[1])
    const startMonth = Number(match[2])
    const endYear = match[3] ? Number(match[3]) : now.getFullYear()
    const endMonth = match[4] ? Number(match[4]) : now.getMonth() + 1
    totalMonths += monthsBetween(startYear, startMonth, endYear, endMonth)
    jobCount += 1
  }
  return { totalMonths: Math.min(totalMonths, 480), jobCount }
}

function parseEducation(text: string): string {
  for (const line of text.split(/\n+/)) {
    const lower = line.toLowerCase()
    if (EDUCATION_KEYWORDS.some(word => lower.includes(word))) {
      return line.trim().slice(0, 60)
    }
  }
  return ''
}

export function parseResume(text: string, fileName: string): ParsedResume {
  const nameMatch = NAME_LABEL.exec(text)
  const phoneMatch = PHONE.exec(text)
  const emailMatch = EMAIL.exec(text)
  const yearsMatch = YEARS.exec(text)
  const tenure = parseTenure(text)

  const explicitName = nameMatch ? nameMatch[1].trim() : ''
  const candidateName = explicitName || guessNameFromFileName(fileName)
  const yearsFromText = yearsMatch ? Number(yearsMatch[1]) : 0
  const yearsFromTenure = tenure.totalMonths > 0 ? Math.round((tenure.totalMonths / 12) * 10) / 10 : 0

  return {
    candidateName,
    phone: phoneMatch ? phoneMatch[1] : '',
    email: emailMatch ? emailMatch[0] : '',
    yearsOfExperience: yearsFromText || yearsFromTenure,
    education: parseEducation(text),
    totalMonths: tenure.totalMonths,
    jobCount: tenure.jobCount,
  }
}
