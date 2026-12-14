// 为品牌化 macOS 应用生成 electron-updater 的 generic 更新源。
//
// 产出与 app-update.yml 的 channel: stable 对应：
//   stable-mac.yml
//   Lanbao-<version>-mac-arm64.zip
//
// 用法：
//   node make-mac-update-feed.mjs <蓝宝.app> <输出目录> <feed 基础 URL>
//
// feed 基础 URL 就是 app-update.yml 里的 url，例如：
//   https://updates.example.com/lanbao/mac-arm64
//
// 重要：先生成已签名、已公证并 staple 的 .app，再运行本脚本。Squirrel.Mac
// 会校验新旧应用是否由同一个 Apple Team ID 签名，ad-hoc 签名不能作为更新目标。
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

const [appPathArg, outputDirArg, feedBaseArg, channel = 'stable'] = process.argv.slice(2)
if (!appPathArg || !outputDirArg || !feedBaseArg) {
  console.error('用法：node make-mac-update-feed.mjs <蓝宝.app> <输出目录> <feed 基础 URL>')
  process.exit(2)
}
if (channel !== 'stable' && channel !== 'nightly') {
  console.error('channel 只能是 stable 或 nightly')
  process.exit(2)
}

const appPath = resolve(appPathArg)
const outputDir = resolve(outputDirArg)
const feedBase = feedBaseArg.replace(/\/+$/u, '')
const infoPlist = join(appPath, 'Contents', 'Info.plist')
const appUpdate = join(appPath, 'Contents', 'Resources', 'app-update.yml')

function readVersion() {
  return execFileSync('/usr/bin/plutil', ['-extract', 'CFBundleShortVersionString', 'raw', infoPlist], { encoding: 'utf8' }).trim()
}

const version = readVersion()
if (version === '') throw new Error('应用没有 CFBundleShortVersionString')
mkdirSync(outputDir, { recursive: true })

// 先确认 app-update.yml 指向同一个 feed，避免生成以后客户端根本不会请求它。
const appUpdateText = readFileSync(appUpdate, 'utf8')
if (!appUpdateText.includes(feedBase)) {
  console.error(`警告：${appUpdate} 没有指向 ${feedBase}；请确认生成应用时设置了 UPDATE_FEED_URL`)
}

const zipName = `Lanbao-${version}-mac-arm64.zip`
const zipPath = join(outputDir, zipName)
execFileSync('/usr/bin/ditto', ['-c', '-k', '--keepParent', appPath, zipPath])

const zip = readFileSync(zipPath)
const sha512 = createHash('sha512').update(zip).digest('base64')

// DMG 是给用户首装的；自动更新仍然走上面的 zip。存在同名 DMG 时把它写进
// stable-mac.yml，后端下载路由会优先 302 到它。
const dmgName = `Lanbao-${version}-mac-arm64.dmg`
const dmgPath = join(outputDir, dmgName)
const hasDmg = existsSync(dmgPath)
const metadata = [
  `version: ${version}`,
  'files:',
  `  - url: ${zipName}`,
  `    size: ${zip.length}`,
  `    sha512: ${JSON.stringify(sha512)}`,
  `path: ${zipName}`,
  `sha512: ${JSON.stringify(sha512)}`,
  ...(hasDmg ? [`dmg: ${dmgName}`] : []),
  'stagingPercentage: 100',
  `releaseDate: '${new Date().toISOString()}'`,
  '',
].join('\n')
const metadataPath = join(outputDir, `${channel}-mac.yml`)
writeFileSync(metadataPath, metadata)

console.log(`版本：${version}`)
console.log(`压缩包：${zipPath} (${statSync(zipPath).size} 字节)`)
if (hasDmg) console.log(`首装 DMG：${dmgPath} (${statSync(dmgPath).size} 字节)`)
else console.log('未找到同名 DMG；下载页需要另行生成首装 DMG')
console.log(`更新元数据：${metadataPath}`)
console.log(`上传后客户端会请求：${feedBase}/${channel}-mac.yml`)