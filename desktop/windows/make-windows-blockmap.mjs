// 为 Windows NSIS 安装包生成 electron-updater 使用的 .blockmap 文件。
//
// 用法：node make-windows-blockmap.mjs <安装包.exe>
// 输出：<安装包.exe>.blockmap（gzip 压缩的 JSON，包含每个 4MB 块的 SHA-256）。
// electron-updater 在 Windows 上会先请求 <exe URL>.blockmap；如果存在就按块
// 复用旧安装包中校验和相同的部分，只下载变化的块，否则回退整包下载。
import { createHash } from 'node:crypto'
import { closeSync, openSync, readSync, statSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const [exePath] = process.argv.slice(2)
if (!exePath) {
  console.error('用法：node make-windows-blockmap.mjs <安装包.exe>')
  process.exit(2)
}

const BLOCK_SIZE = 4 * 1024 * 1024
const fileSize = statSync(exePath).size
if (fileSize <= 0) throw new Error(`安装包为空：${exePath}`)

const fd = openSync(exePath, 'r')
const buffer = Buffer.allocUnsafe(BLOCK_SIZE)
const sizes = []
const checksums = []
try {
  let offset = 0
  while (offset < fileSize) {
    const length = Math.min(BLOCK_SIZE, fileSize - offset)
    const read = readSync(fd, buffer, 0, length, offset)
    if (read !== length) throw new Error(`读取安装包失败：offset=${offset}`)
    const block = buffer.subarray(0, read)
    sizes.push(read)
    checksums.push(createHash('sha256').update(block).digest('base64'))
    offset += read
  }
} finally {
  closeSync(fd)
}

// files[0].name 固定为 "file"，这样不同版本的 blockmap 才能按块对比。
const blockmap = {
  version: '1',
  files: [
    {
      name: 'file',
      offset: 0,
      sizes,
      checksums,
    },
  ],
}
const outPath = `${exePath}.blockmap`
const payload = gzipSync(Buffer.from(JSON.stringify(blockmap), 'utf8'))
writeFileSync(outPath, payload)
console.log(`blockmap：${outPath}（${sizes.length} 块，${payload.length} 字节）`)
