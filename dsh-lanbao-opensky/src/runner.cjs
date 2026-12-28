// OpenSky headless CLI 子进程：把终端审批改成通过 IPC 交给蓝宝界面，
// 其余事件沿用 OpenSky 的 --json NDJSON 输出，由宿主解析。
'use strict'

const path = require('node:path')

const runtime = process.env.OPENSKY_RUNTIME || ''

function send(message) {
  try {
    if (process.connected) process.send(message)
  } catch {
    // 父进程退出时忽略发送失败。
  }
}

let cli
let describeStep
try {
  if (!runtime) throw new Error('未设置 OPENSKY_RUNTIME')
  cli = require(path.join(runtime, 'app/headless/cli.js'))
  describeStep = require(path.join(runtime, 'app/headless/approve.js')).describe
} catch (error) {
  process.stdout.write(JSON.stringify({
    type: 'error',
    message: '加载 OpenSky 运行时失败：' + (error && error.message ? error.message : String(error)),
  }) + '\n')
  process.exit(1)
}

let approvalSeq = 1
const pending = new Map()

function approve(steps, signal) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      reject(new Error('Cancelled'))
      return
    }
    const id = String(approvalSeq++)
    let settled = false
    const cleanup = () => {
      pending.delete(id)
      if (signal) signal.removeEventListener('abort', onAbort)
    }
    const finish = (fn) => {
      if (settled) return
      settled = true
      cleanup()
      fn()
    }
    const onAbort = () => {
      send({ type: 'approval_closed', id })
      finish(() => reject(new Error('Cancelled')))
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true })

    pending.set(id, {
      allow: () => finish(() => resolve()),
      deny: () => finish(() => reject(new Error('Action cancelled'))),
    })

    const items = []
    for (const step of Array.isArray(steps) ? steps : []) {
      let summary = String(step && step.action ? step.action : 'action')
      try {
        summary = describeStep(step)
      } catch {
        // describe 失败时使用动作名，仍可让用户审批。
      }
      items.push({ action: String(step && step.action ? step.action : ''), summary })
    }
    send({ type: 'approval', id, steps: items })
  })
}

async function run(argv) {
  let code = 1
  try {
    code = await cli.main({
      argv,
      env: process.env,
      stdin: process.stdin,
      stdout: process.stdout,
      stderr: process.stderr,
      signals: process,
      approve,
    })
  } catch (error) {
    process.stdout.write(JSON.stringify({
      type: 'error',
      message: error && error.message ? error.message : String(error),
    }) + '\n')
    code = 1
  }
  const exitCode = typeof code === 'number' ? code : 1
  send({ type: 'finished', code: exitCode })
  // 等 stdout 写完再退出，避免最后一条 done/error 被截断。
  process.stdout.write('', () => {
    try {
      if (process.connected) process.disconnect()
    } catch {
      // ignore
    }
    process.exit(exitCode)
  })
}

process.on('message', (message) => {
  if (!message || typeof message !== 'object') return
  if (message.type === 'approval_response') {
    const entry = pending.get(String(message.id))
    if (!entry) return
    if (message.allow === true) entry.allow()
    else entry.deny()
    return
  }
  if (message.type === 'run') {
    if (!Array.isArray(message.argv)) return
    run(message.argv).catch((error) => {
      process.stdout.write(JSON.stringify({
        type: 'error',
        message: error && error.message ? error.message : String(error),
      }) + '\n')
      process.exit(1)
    })
  }
})

send({ type: 'ready' })
