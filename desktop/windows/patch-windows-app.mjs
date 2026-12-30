// 修改 Windows 安装目录里 resources/app.asar 的品牌文案，并禁用官方欢迎窗。
//
// 这个脚本是 desktop/macos/patch-asar-branding.mjs 的 Windows 版本：
// - 不依赖 macOS 的 Info.plist / PlistBuddy，Windows 的 Electron 不读取 ElectronAsarIntegrity；
// - profile 里的内置插件链接在 Windows 上使用 junction，避免普通用户没有创建符号链接的权限；
// - 其余文案、欢迎窗、profile bundle 注入和强制更新策略移除与 macOS 保持一致。
//
// 用法：node patch-windows-app.mjs <应用目录> [品牌名]
import { createHash } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [appDir, brandArg] = process.argv.slice(2)
const brand = brandArg || '蓝宝'
if (!appDir) {
  console.error('用法：node patch-windows-app.mjs <应用目录> [品牌名]')
  process.exit(2)
}

const asarPath = join(appDir, 'resources', 'app.asar')
const source = readFileSync(asarPath)
const headerSize = source.readUInt32LE(4)
// 头部的 JSON 后面可能补空格对齐到 4 字节，不能直接把 headerSize - 8 当作 JSON 长度。
const headerJsonLength = source.readUInt32LE(12)
const headerText = source.subarray(16, 16 + headerJsonLength).toString('utf8')
const header = JSON.parse(headerText)
const dataBase = 8 + headerSize

function fileNode(path) {
  let node = header
  for (const part of path.split('/').filter(Boolean)) {
    node = node.files?.[part]
    if (!node) return undefined
  }
  return node
}

const mainNode = fileNode('/lib/main.js')
if (!mainNode || mainNode.unpacked) throw new Error('app.asar 里找不到 lib/main.js')

const mainOffset = dataBase + Number(mainNode.offset)
const mainBytes = source.subarray(mainOffset, mainOffset + mainNode.size)
let mainText = mainBytes.toString('utf8')

// 改应用菜单和关于面板里的产品名；欢迎窗的 welcome* 文案留给欢迎窗单独处理。
const KEYS = 'aboutMenu|aboutProduct|applicationName|hideApplication|openApplication|quitApplication|quitTitle|startupFailed|updateTitle'
let replacements = 0
mainText = mainText.replace(
  new RegExp(`(\\b(?:${KEYS}):\\s*"[^"\\n]*?)DeepSeek Harness`, 'g'),
  (_, prefix) => {
    replacements++
    return prefix + brand
  },
)

// 官方欢迎窗只提供 DeepSeek 平台登录和 API Key，企业版直接进主界面，
// 由 dsh-lanbao-enterprise 插件接管 AI Portal 登录。
const beforeWelcome = mainText
mainText = mainText.replace(
  /function needsWelcome\(authentication\) \{\s*return !authentication\.loggedIn && !authentication\.hasApiKey;\s*\}/,
  'function needsWelcome(authentication) {\n\treturn false;\n}',
)
if (mainText !== beforeWelcome) replacements++
else console.error('警告：没有找到 needsWelcome，官方欢迎窗保持原样')

// 首次启动的 desktop profile 自动带上蓝宝插件。插件放在 resources/lanbao-plugins，
// 再由 profile 的 node_modules 建链接（Windows 使用 junction）。
const beforeProfileBundles = mainText
mainText = mainText.replace(
  'web: { bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app"] },',
  'web: { bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-lanbao-brand", "dsh-lanbao-enterprise"] },',
)
if (mainText !== beforeProfileBundles) replacements++
else console.error('警告：没有找到 web profile 模板，首次启动可能不会自动加载蓝宝插件')

// profile 初始化时补齐两个内置 bundle，并把 resources/lanbao-plugins 下的插件目录链接进 profile。
const beforeCreateProfile = mainText
mainText = mainText.replace(
  /function createPluginProfile\(projectDir\) \{\s*initProfile\(projectDir, DESKTOP_BUNDLES\);\s*const manifest = readProfileManifest\("dsh", projectDir\);/,
  `function createPluginProfile(projectDir) {
\tinitProfile(projectDir, DESKTOP_BUNDLES);
\tconst lanbaoManifestPath = join(projectDir, "package.json");
\tconst lanbaoManifest = JSON.parse(readFileSync(lanbaoManifestPath, "utf8"));
\tconst lanbaoCurrent = lanbaoManifest.dsh?.profile?.bundles ?? [];
\tconst lanbaoRequired = ["dsh-lanbao-brand", "dsh-lanbao-enterprise"];
\tconst lanbaoMissing = lanbaoRequired.filter((name) => !lanbaoCurrent.includes(name));
\tif (lanbaoMissing.length > 0) {
\t\tlanbaoManifest.dsh = { ...lanbaoManifest.dsh, profile: { ...lanbaoManifest.dsh?.profile, bundles: [...lanbaoCurrent, ...lanbaoMissing] } };
\t\twriteFileSync(lanbaoManifestPath, JSON.stringify(lanbaoManifest, void 0, 2) + "\\n");
\t}
\tconst lanbaoModules = join(projectDir, "node_modules");
\tfs.mkdirSync(lanbaoModules, { recursive: true });
\tconst lanbaoLinkType = process.platform === "win32" ? "junction" : "dir";
\tfor (const name of lanbaoRequired) {
\t\t// profile 里显式声明了依赖时尊重它，不要用外壳内置副本覆盖。
\t\tif (lanbaoManifest.dependencies?.[name] !== undefined) continue;
\t\tconst link = join(lanbaoModules, name);
\t\tconst target = join(process.resourcesPath, "lanbao-plugins", name);
\t\tif (!existsSync(target)) continue;
\t\tlet linkIsSymlink = false;
\t\ttry { linkIsSymlink = fs.lstatSync(link).isSymbolicLink(); } catch {}
\t\tif (linkIsSymlink) {
\t\t\ttry {
\t\t\t\tconst current = fs.readlinkSync(link);
\t\t\t\tif (current === target || (process.platform === "win32" && current.toLowerCase() === target.toLowerCase())) continue;
\t\t\t} catch {}
\t\t\tfs.rmSync(link, { force: true });
\t\t}
\t\tif (!existsSync(link)) fs.symlinkSync(target, link, lanbaoLinkType);
\t}
\tconst manifest = readProfileManifest("dsh", projectDir);`,
)
if (mainText !== beforeCreateProfile) replacements++
else console.error('警告：没有找到 createPluginProfile，已有 profile 可能不会补上蓝宝插件')

// 收集需要回写的文件。main.js 的文案改动和 package.json 的策略移除分开处理。
const modified = new Map()
if (replacements > 0) modified.set('/lib/main.js', Buffer.from(mainText, 'utf8'))

// 官方强制更新策略指向 harness.deepseek.com，企业版必须移除，否则会被拉回官方版本。
const manifestNode = fileNode('/package.json')
let policyRemoved = false
if (manifestNode && !manifestNode.unpacked) {
  const manifestOffset = dataBase + Number(manifestNode.offset)
  const manifest = JSON.parse(source.subarray(manifestOffset, manifestOffset + manifestNode.size).toString('utf8'))
  if ('dshMandatoryUpdatePolicy' in manifest) {
    delete manifest.dshMandatoryUpdatePolicy
    modified.set('/package.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8'))
    policyRemoved = true
  }
}

if (modified.size === 0) {
  console.error('没有找到需要修改的品牌文案或强制更新策略，app.asar 保持不变')
  process.exit(0)
}
if (policyRemoved) console.error('已移除 dshMandatoryUpdatePolicy')

for (const [path, bytes] of modified) {
  const node = fileNode(path)
  node.size = bytes.length
  node.integrity = integrityOf(bytes, node.integrity?.blockSize ?? 4194304)
}

function integrityOf(buffer, blockSize) {
  const hash = createHash('sha256').update(buffer).digest('hex')
  const blocks = []
  for (let offset = 0; offset < buffer.length; offset += blockSize) {
    blocks.push(createHash('sha256').update(buffer.subarray(offset, offset + blockSize)).digest('hex'))
  }
  return { algorithm: 'SHA256', hash, blockSize, blocks }
}

// 重排打包文件的偏移；unpacked 文件的数据在 app.asar.unpacked 里，头部保持原样。
const chunks = []
let offset = 0
function walk(node, prefix) {
  for (const [name, child] of Object.entries(node.files ?? {})) {
    const path = `${prefix}/${name}`
    if (child.files) {
      walk(child, path)
      continue
    }
    if (child.unpacked) continue
    const bytes = modified.get(path)
      ?? source.subarray(dataBase + Number(child.offset), dataBase + Number(child.offset) + child.size)
    child.offset = String(offset)
    chunks.push(bytes)
    offset += bytes.length
  }
}
walk(header, '')

const json = Buffer.from(JSON.stringify(header), 'utf8')
const paddedLength = Math.ceil(json.length / 4) * 4
const padded = Buffer.alloc(paddedLength, 0x20)
json.copy(padded)
const prefix = Buffer.alloc(16)
prefix.writeUInt32LE(4, 0)
prefix.writeUInt32LE(paddedLength + 8, 4)
prefix.writeUInt32LE(paddedLength + 4, 8)
prefix.writeUInt32LE(paddedLength, 12)

const output = Buffer.concat([prefix, padded, ...chunks])
const temporary = `${asarPath}.rebrand-tmp`
writeFileSync(temporary, output)
renameSync(temporary, asarPath)

const headerHash = createHash('sha256').update(padded).digest('hex')
console.log(`app.asar 已完成品牌补丁，头部 SHA256：${headerHash}`)
