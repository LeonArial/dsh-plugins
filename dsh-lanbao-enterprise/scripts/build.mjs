// 构建脚本：产出 Loader 加载的 Node 半边，以及页面模块加载器加载的浏览器半边。
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const libDir = join(root, 'lib')
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))

await mkdir(libDir, { recursive: true })

const client = await build({
  entryPoints: [join(root, 'src/client/index.tsx')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  // 官方基础组件由页面提供，不打进包里
  external: ['react', 'react/jsx-runtime', '@deepseek-ai/dsh-client-ui-primitives'],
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
  entryPoints: [join(root, 'src/index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  external: ['@deepseek-ai/*'],
  outfile: indexFile,
  logLevel: 'warning',
})

for (const file of [indexFile, clientFile]) {
  console.log(`${file.slice(root.length + 1)}  ${(await stat(file)).size} 字节`)
}