/** 技能包解析：SKILL.md frontmatter 与本地 zip 导入（仅依赖 Node 内置 zlib）。 */
import { inflateRawSync } from 'node:zlib'

const MAX_PACKAGE_BYTES = 20 * 1024 * 1024
const MAX_PACKAGE_FILES = 300
const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const LOCAL_SIGNATURE = 0x04034b50

export interface ParsedSkillFrontmatter {
  data: Record<string, string | boolean>
  body: string
}

export interface SkillPackageFile {
  path: string
  data: Buffer
}

export interface ParsedSkillPackage {
  name: string
  displayName: string
  description: string
  whenToUse: string
  modelInvocable: boolean
  userInvocable: boolean
  content: string
  files: SkillPackageFile[]
}

function frontmatterBool(value: string | boolean | undefined, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const lowered = value.trim().toLowerCase()
    if (['true', 'yes', 'on', '1'].includes(lowered)) return true
    if (['false', 'no', 'off', '0'].includes(lowered)) return false
  }
  return fallback
}

/** 解析 SKILL.md 的 YAML frontmatter（支持简单键值、引号、块标量与布尔值）。 */
export function parseSkillFrontmatter(raw: string): ParsedSkillFrontmatter {
  const text = raw.replace(/^\uFEFF/, '')
  const header = /^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/.exec(text)
  if (!header) return { data: {}, body: text.trim() }
  const lines = header[1].split(/\r?\n/)
  const data: Record<string, string | boolean> = {}
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    if (!line.trim() || line.trimStart().startsWith('#')) {
      index += 1
      continue
    }
    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line)
    if (!match) {
      index += 1
      continue
    }
    const key = match[1]
    let rest = match[2].trim()
    index += 1
    if (/^[|>][+-]?\d*$/.test(rest)) {
      const folded = rest.startsWith('>')
      const block: string[] = []
      while (index < lines.length) {
        const current = lines[index]
        if (current.trim() && !/^\s+/.test(current)) break
        block.push(current)
        index += 1
      }
      while (block.length > 0 && !block[block.length - 1].trim()) block.pop()
      const indents = block.filter((item) => item.trim()).map((item) => /^\s*/.exec(item)?.[0].length ?? 0)
      const indent = indents.length > 0 ? Math.min(...indents) : 0
      const content = block.map((item) => item.slice(Math.min(indent, item.length)))
      data[key] = folded ? content.join(' ').replace(/\s+/g, ' ').trim() : content.join('\n')
      continue
    }
    if (rest.startsWith('"')) {
      let combined = rest
      while (!/^"(?:[^"\\]|\\.)*"\s*$/.test(combined) && index < lines.length) {
        combined += `\n${lines[index].trim()}`
        index += 1
      }
      try {
        data[key] = String(JSON.parse(combined))
      } catch {
        data[key] = combined.replace(/^"+|"+$/g, '').replace(/\\n/g, '\n')
      }
      continue
    }
    if (rest.startsWith("'")) {
      let combined = rest
      while (!/^'(?:[^']|'')*'\s*$/.test(combined) && index < lines.length) {
        combined += ` ${lines[index].trim()}`
        index += 1
      }
      data[key] = combined.slice(1, -1).replace(/''/g, "'")
      continue
    }
    let value = rest
    while (index < lines.length && /^\s+/.test(lines[index]) && lines[index].trim()
      && !/^[A-Za-z0-9_-]+\s*:/.test(lines[index].trim())) {
      value += ` ${lines[index].trim()}`
      index += 1
    }
    if (/^(true|false)$/i.test(value)) data[key] = value.toLowerCase() === 'true'
    else data[key] = value
  }
  return { data, body: text.slice(header[0].length).trim() }
}

function textField(data: Record<string, string | boolean>, key: string): string {
  const value = data[key]
  return typeof value === 'string' ? value.trim() : ''
}

/** 解析技能 zip 包：校验路径与大小，提取 SKILL.md 与全部文件。 */
export function parseSkillZip(raw: Buffer): ParsedSkillPackage {
  let eocd = -1
  const minOffset = Math.max(0, raw.length - 22 - 0xffff)
  for (let offset = raw.length - 22; offset >= minOffset; offset -= 1) {
    if (raw.readUInt32LE(offset) === EOCD_SIGNATURE) {
      eocd = offset
      break
    }
  }
  if (eocd < 0) throw new Error('不是有效的 zip 文件')
  const totalEntries = raw.readUInt16LE(eocd + 10)
  const centralOffset = raw.readUInt32LE(eocd + 16)
  if (totalEntries === 0) throw new Error('zip 文件为空')
  if (totalEntries > 2000) throw new Error('zip 条目数量异常')

  const files: Record<string, Buffer> = {}
  let pointer = centralOffset
  let count = 0
  let totalBytes = 0
  for (let entry = 0; entry < totalEntries; entry += 1) {
    if (pointer + 46 > raw.length || raw.readUInt32LE(pointer) !== CENTRAL_SIGNATURE) {
      throw new Error('zip 目录损坏')
    }
    const flags = raw.readUInt16LE(pointer + 8)
    const method = raw.readUInt16LE(pointer + 10)
    const compressedSize = raw.readUInt32LE(pointer + 20)
    const uncompressedSize = raw.readUInt32LE(pointer + 24)
    const nameLength = raw.readUInt16LE(pointer + 28)
    const extraLength = raw.readUInt16LE(pointer + 30)
    const commentLength = raw.readUInt16LE(pointer + 32)
    const localOffset = raw.readUInt32LE(pointer + 42)
    const nameBuffer = raw.subarray(pointer + 46, pointer + 46 + nameLength)
    pointer += 46 + nameLength + extraLength + commentLength
    const fileName = nameBuffer.toString('utf8')
    if (!fileName || fileName.endsWith('/')) continue
    const parts = fileName.replace(/\\/g, '/').split('/').filter((part) => part && part !== '.')
    if (!parts.length || parts.includes('..')) continue
    if (parts.some((part) => part.startsWith('.') || part.startsWith('__MACOSX'))) continue
    if ((flags & 0x1) !== 0) throw new Error('不支持加密的 zip 文件')
    if (localOffset + 30 > raw.length || raw.readUInt32LE(localOffset) !== LOCAL_SIGNATURE) {
      throw new Error('zip 文件头损坏')
    }
    const localNameLength = raw.readUInt16LE(localOffset + 26)
    const localExtraLength = raw.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + localNameLength + localExtraLength
    const dataEnd = dataStart + compressedSize
    if (dataEnd > raw.length) throw new Error('zip 数据不完整')
    const slice = raw.subarray(dataStart, dataEnd)
    let content: Buffer
    if (method === 0) {
      content = Buffer.from(slice)
    } else if (method === 8) {
      try {
        content = inflateRawSync(slice, { maxOutputLength: Math.max(1, MAX_PACKAGE_BYTES - totalBytes) })
      } catch {
        throw new Error('zip 解压失败或内容超过大小限制')
      }
    } else {
      throw new Error(`不支持的 zip 压缩方式：${method}`)
    }
    if (uncompressedSize > 0 && content.length > MAX_PACKAGE_BYTES) {
      throw new Error('技能包解压后超过 20MB 上限')
    }
    totalBytes += content.length
    count += 1
    if (count > MAX_PACKAGE_FILES) throw new Error(`技能包文件数超过 ${MAX_PACKAGE_FILES} 个上限`)
    if (totalBytes > MAX_PACKAGE_BYTES) throw new Error('技能包解压后超过 20MB 上限')
    files[parts.join('/')] = content
  }

  if (Object.keys(files).length === 0) throw new Error('技能包为空')
  const topLevels = new Set(Object.keys(files).filter((path) => path.includes('/')).map((path) => path.split('/')[0]))
  if (topLevels.size === 1) {
    const only = [...topLevels][0]
    if (files[`${only}/SKILL.md`]) {
      for (const path of Object.keys(files)) {
        if (!path.startsWith(`${only}/`)) continue
        const trimmed = path.slice(only.length + 1)
        files[trimmed] = files[path]
        delete files[path]
      }
    }
  }

  const skillKey = Object.keys(files).find((path) => path.toLowerCase() === 'skill.md')
  if (!skillKey) throw new Error('技能包缺少 SKILL.md')
  if (skillKey !== 'SKILL.md') {
    files['SKILL.md'] = files[skillKey]
    delete files[skillKey]
  }
  const skillText = files['SKILL.md'].toString('utf8')
  const parsed = parseSkillFrontmatter(skillText)
  const name = textField(parsed.data, 'name')
  if (!name) throw new Error('SKILL.md 缺少 name')
  if (!SKILL_NAME_RE.test(name) || name.length > 64) {
    throw new Error(`技能名「${name}」不符合 dsh 命名规则（小写字母、数字和连字符）`)
  }
  const description = textField(parsed.data, 'description') || name
  const displayName = textField(parsed.data, 'display_name') || textField(parsed.data, 'displayName') || name
  const whenToUse = textField(parsed.data, 'whenToUse') || textField(parsed.data, 'when_to_use')
  const modelInvocable = !frontmatterBool(parsed.data['disable-model-invocation'], false)
  const userInvocable = frontmatterBool(parsed.data['user-invocable'], true)
  return {
    name,
    displayName,
    description,
    whenToUse,
    modelInvocable,
    userInvocable,
    content: parsed.body,
    files: Object.entries(files).map(([path, data]) => ({ path, data })),
  }
}