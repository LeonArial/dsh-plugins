/** 轻量 Markdown 渲染：用于技能概览，不执行 HTML，所有文本按 React 节点转义。 */
import type { ReactNode } from 'react'

export function stripSkillFrontmatter(raw: string): string {
  return raw.replace(/^\uFEFF?---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n?/, '')
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(...renderLines(text.slice(lastIndex, match.index), `${keyPrefix}-t${index}`))
    }
    const token = match[0]
    if (token.startsWith('**')) {
      nodes.push(<strong key={`${keyPrefix}-b${index}`}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`')) {
      nodes.push(<code key={`${keyPrefix}-c${index}`} className="lb-cap-md-inline-code">{token.slice(1, -1)}</code>)
    } else {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token)
      if (linkMatch && /^https?:\/\//i.test(linkMatch[2])) {
        nodes.push(
          <a key={`${keyPrefix}-a${index}`} href={linkMatch[2]} target="_blank" rel="noreferrer">
            {linkMatch[1]}
          </a>,
        )
      } else {
        nodes.push(<span key={`${keyPrefix}-l${index}`}>{token}</span>)
      }
    }
    lastIndex = pattern.lastIndex
    index += 1
  }
  if (lastIndex < text.length || nodes.length === 0) {
    nodes.push(...renderLines(text.slice(lastIndex), `${keyPrefix}-e`))
  }
  return nodes
}

function renderLines(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split('\n')
  const nodes: ReactNode[] = []
  parts.forEach((part, index) => {
    if (index > 0) nodes.push(<br key={`${keyPrefix}-br${index}`} />)
    if (part) nodes.push(part)
  })
  return nodes
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split('|').map((cell) => cell.trim())
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)
}

function isBlockStart(line: string): boolean {
  return /^(#{1,6})\s+/.test(line)
    || /^```/.test(line)
    || /^\s*>/.test(line)
    || /^\s*[-*+]\s+/.test(line)
    || /^\s*\d+\.\s+/.test(line)
    || /^(\*\*\*|---|___)\s*$/.test(line)
}

/** 渲染 Markdown 源文。 */
export function MarkdownView({ source }: { source: string }) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let index = 0
  let blockKey = 0
  while (index < lines.length) {
    const line = lines[index]
    if (!line.trim()) {
      index += 1
      continue
    }
    const fence = /^```([\w+-]*)\s*$/.exec(line.trim())
    if (fence) {
      const code: string[] = []
      index += 1
      while (index < lines.length && !/^```\s*$/.test(lines[index].trim())) {
        code.push(lines[index])
        index += 1
      }
      index += 1
      blocks.push(
        <pre key={`b${blockKey++}`} className="lb-cap-md-code">
          <code>{code.join('\n')}</code>
        </pre>,
      )
      continue
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    if (heading) {
      const level = Math.min(heading[1].length, 4)
      const content = renderInline(heading[2], `h${blockKey}`)
      if (level === 1) blocks.push(<h1 key={`b${blockKey++}`}>{content}</h1>)
      else if (level === 2) blocks.push(<h2 key={`b${blockKey++}`}>{content}</h2>)
      else if (level === 3) blocks.push(<h3 key={`b${blockKey++}`}>{content}</h3>)
      else blocks.push(<h4 key={`b${blockKey++}`}>{content}</h4>)
      index += 1
      continue
    }
    if (/^(\*\*\*|---|___)\s*$/.test(line)) {
      blocks.push(<hr key={`b${blockKey++}`} />)
      index += 1
      continue
    }
    if (/^\s*>/.test(line)) {
      const quote: string[] = []
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quote.push(lines[index].replace(/^\s*>\s?/, ''))
        index += 1
      }
      blocks.push(
        <blockquote key={`b${blockKey++}`}>
          {renderInline(quote.join('\n'), `q${blockKey}`)}
        </blockquote>,
      )
      continue
    }
    if (line.includes('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      const header = splitTableRow(line)
      index += 2
      const rows: string[][] = []
      while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
        rows.push(splitTableRow(lines[index]))
        index += 1
      }
      blocks.push(
        <div key={`b${blockKey++}`} className="lb-cap-md-table-wrap">
          <table>
            <thead>
              <tr>{header.map((cell, cellIndex) => <th key={cellIndex}>{renderInline(cell, `th${cellIndex}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {header.map((_, cellIndex) => (
                    <td key={cellIndex}>{renderInline(row[cellIndex] ?? '', `td${rowIndex}-${cellIndex}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }
    const listMatch = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(line)
    if (listMatch) {
      const ordered = /\d+\./.test(listMatch[2])
      const items: string[] = []
      while (index < lines.length) {
        const item = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(lines[index])
        if (!item || /\d+\./.test(item[2]) !== ordered) break
        items.push(item[3])
        index += 1
      }
      const listItems = items.map((item, itemIndex) => {
        const task = /^\[( |x|X)\]\s+(.*)$/.exec(item)
        if (task) {
          return (
            <li key={itemIndex} className="lb-cap-md-task">
              <span className={`lb-cap-md-check ${task[1].toLowerCase() === 'x' ? 'is-done' : ''}`} aria-hidden="true" />
              {renderInline(task[2], `li${blockKey}-${itemIndex}`)}
            </li>
          )
        }
        return <li key={itemIndex}>{renderInline(item, `li${blockKey}-${itemIndex}`)}</li>
      })
      blocks.push(ordered
        ? <ol key={`b${blockKey++}`}>{listItems}</ol>
        : <ul key={`b${blockKey++}`}>{listItems}</ul>)
      continue
    }
    const paragraph: string[] = []
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      if (lines[index].includes('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1])) break
      paragraph.push(lines[index])
      index += 1
    }
    if (paragraph.length === 0) {
      index += 1
      continue
    }
    blocks.push(<p key={`b${blockKey++}`}>{renderInline(paragraph.join('\n'), `p${blockKey}`)}</p>)
  }
  return <div className="lb-cap-md">{blocks}</div>
}