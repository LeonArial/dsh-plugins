// 构建脚本：产出 Loader 加载的 Node 半边、页面模块加载器加载的浏览器半边，
// 以及子进程运行脚本（OpenSky CLI 审批桥、macOS 权限检测）。
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'src')
const libDir = join(root, 'lib')
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))

await mkdir(libDir, { recursive: true })

const client = await build({
  entryPoints: [join(srcDir, 'client/index.tsx')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  external: ['react', 'react/jsx-runtime'],
  legalComments: 'none',
  logLevel: 'warning',
})
const clientFile = join(libDir, 'client.js')
await writeFile(clientFile, [
  `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:require=>{`,
  'var module={exports:{}};var exports=module.exports;',
  client.outputFiles[0].text,
  'return module.exports}});',
  '',
].join('\n'))

const indexFile = join(libDir, 'index.js')
await build({
  entryPoints: [join(srcDir, 'index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  external: ['@deepseek-ai/*'],
  outfile: indexFile,
  logLevel: 'warning',
})

// 子进程脚本必须原样保留 CommonJS，不能打进宿主 bundle。
for (const name of ['runner.cjs', 'permcheck.cjs']) {
  await copyFile(join(srcDir, name), join(libDir, name))
}

for (const name of ['index.js', 'client.js', 'runner.cjs', 'permcheck.cjs']) {
  const file = join(libDir, name)
  console.log(`${name}  ${(await stat(file)).size} 字节`)
}
