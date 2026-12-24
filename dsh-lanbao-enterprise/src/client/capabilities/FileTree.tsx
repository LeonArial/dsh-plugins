/** 技能文件树预览（可选删除文件）。 */
import type { ReactNode } from 'react'
import {
  Button,
  IconFolderOpenOutlineRegular,
  IconTrashOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives'

export interface TreeFileEntry {
  path: string
  size?: number
}

interface DirNode {
  name: string
  path: string
  dirs: Map<string, DirNode>
  files: { name: string; path: string; size?: number }[]
}

function formatBytes(size: number): string {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${size} B`
}

function buildTree(files: TreeFileEntry[]): DirNode {
  const root: DirNode = { name: '', path: '', dirs: new Map(), files: [] }
  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean)
    if (parts.length === 0) continue
    let node = root
    for (let index = 0; index < parts.length - 1; index += 1) {
      const name = parts[index]
      const path = node.path ? `${node.path}/${name}` : name
      let child = node.dirs.get(name)
      if (!child) {
        child = { name, path, dirs: new Map(), files: [] }
        node.dirs.set(name, child)
      }
      node = child
    }
    node.files.push({
      name: parts[parts.length - 1],
      path: file.path,
      size: file.size,
    })
  }
  return root
}

function FileGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="lb-cap-tree-file-icon">
      <path d="M4 2.5h5l3 3v8H4z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M9 2.5v3h3" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  )
}

function renderNode(
  node: DirNode,
  depth: number,
  onRemove?: (path: string) => void,
): ReactNode {
  const dirs = [...node.dirs.values()].sort((left, right) => left.name.localeCompare(right.name))
  const files = [...node.files].sort((left, right) => left.name.localeCompare(right.name))
  return (
    <ul className="lb-cap-tree-list">
      {dirs.map((dir) => (
        <li key={dir.path}>
          <div className="lb-cap-tree-row" style={{ paddingLeft: 8 + depth * 16 }}>
            <span className="lb-cap-tree-dir-icon"><IconFolderOpenOutlineRegular size={14} /></span>
            <span className="lb-cap-tree-name" title={dir.path}>{dir.name}</span>
          </div>
          {renderNode(dir, depth + 1, onRemove)}
        </li>
      ))}
      {files.map((file) => (
        <li key={file.path}>
          <div className="lb-cap-tree-row" style={{ paddingLeft: 8 + depth * 16 }}>
            <FileGlyph />
            <span className="lb-cap-tree-name" title={file.path}>{file.name}</span>
            {typeof file.size === 'number' && file.size > 0 ? (
              <span className="lb-cap-tree-size">{formatBytes(file.size)}</span>
            ) : null}
            {onRemove !== undefined && (
              <Button
                variant="ghost"
                size="sm"
                className="lb-cap-icon-btn lb-cap-tree-remove lb-cap-danger"
                icon={<IconTrashOutlineRegular size={13} />}
                aria-label={`删除 ${file.path}`}
                title="删除文件"
                onClick={() => { onRemove(file.path) }}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

export function SkillFileTree({
  files,
  onRemove,
}: {
  files: TreeFileEntry[]
  onRemove?: (path: string) => void
}) {
  const root = buildTree(files)
  return <div className="lb-cap-tree">{renderNode(root, 0, onRemove)}</div>
}