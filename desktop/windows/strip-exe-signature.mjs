// 移除 PE 文件的 Authenticode 证书表。
//
// 官方 Windows 客户端 exe 原本带 DeepSeek 的签名；我们用 rcedit 修改 exe 的
// 图标和版本资源后原签名必然失效，先移除证书表，让文件明确呈未签名状态，
// 避免 Windows 显示“文件已被篡改/签名无效”。后续拿到正式签名证书后统一重签。
//
// 用法：node strip-exe-signature.mjs <exe 路径>
import {
  closeSync,
  openSync,
  readFileSync,
  statSync,
  truncateSync,
  writeFileSync,
  writeSync,
} from 'node:fs'

const [exePath] = process.argv.slice(2)
if (!exePath) {
  console.error('用法：node strip-exe-signature.mjs <exe 路径>')
  process.exit(2)
}

const bytes = readFileSync(exePath)
if (bytes.length < 0x40 || bytes.toString('ascii', 0, 2) !== 'MZ') {
  throw new Error(`不是 PE 文件：${exePath}`)
}
const peOffset = bytes.readUInt32LE(0x3c)
if (bytes.toString('ascii', peOffset, peOffset + 4) !== 'PE\0\0') {
  throw new Error(`PE 头无效：${exePath}`)
}
const optionalOffset = peOffset + 4 + 20
const magic = bytes.readUInt16LE(optionalOffset)
let dataDirectoryOffset
if (magic === 0x10b) dataDirectoryOffset = optionalOffset + 96
else if (magic === 0x20b) dataDirectoryOffset = optionalOffset + 112
else throw new Error(`不支持的 PE 类型 0x${magic.toString(16)}：${exePath}`)

const securityEntry = dataDirectoryOffset + 4 * 8
const certOffset = bytes.readUInt32LE(securityEntry)
const certSize = bytes.readUInt32LE(securityEntry + 4)
const fileSize = statSync(exePath).size
if (certSize === 0 && certOffset === 0) {
  console.log('exe 没有 Authenticode 签名，跳过')
  process.exit(0)
}

if (certOffset === 0 || certSize === 0) {
  // 目录项残缺时只清理 PE 头，不碰文件内容。
  clearSecurityDirectory()
  console.log('已清理不完整的签名目录项')
  process.exit(0)
}

if (certOffset >= fileSize) {
  // rcedit 重写资源后可能已截掉证书段，但 PE 头仍保留旧 offset/size。
  clearSecurityDirectory()
  console.log('证书表已不存在（目录项超出文件末尾），已清理残留目录项')
  process.exit(0)
}

if (certOffset + certSize > fileSize) {
  // 证书表不完整：截掉从 certOffset 开始的残留数据。
  truncateSync(exePath, certOffset)
} else if (certOffset + certSize === fileSize) {
  truncateSync(exePath, certOffset)
} else {
  const merged = Buffer.concat([bytes.subarray(0, certOffset), bytes.subarray(certOffset + certSize)])
  writeFileSync(exePath, merged)
}
clearSecurityDirectory()
console.log(`已移除 Authenticode 证书表（${certSize} 字节）`)

function clearSecurityDirectory() {
  // 清空 DataDirectory[4]（SECURITY）的 offset/size，并清空 PE 校验和。
  const fd = openSync(exePath, 'r+')
  try {
    writeSync(fd, Buffer.alloc(8), 0, 8, securityEntry)
    writeSync(fd, Buffer.alloc(4), 0, 4, optionalOffset + 64)
  } finally {
    closeSync(fd)
  }
}
