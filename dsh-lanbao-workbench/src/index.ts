/**
 * 蓝宝流程工作台的宿主半边。
 * 只注册本机 HTTP 路由，把工作台请求转发到已验证的本机 OA 待办桥。
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import {
  BridgeError,
  getAffairDetail,
  getBridgeStatus,
  listPending,
  readAffair,
} from './bridge.ts'
import { startLocalBridge, stopLocalBridge } from './local-bridge.ts'

/** 必需服务：宿主 HTTP 路由表。 */
export const inject = ['webServer']

const PREFIX = '/lanbao-workbench'
const MAX_BODY_BYTES = 64 * 1024

function isLoopback(address: string | undefined): boolean {
  if (!address) return true
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(body))
}

async function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let size = 0

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.byteLength
    if (size > MAX_BODY_BYTES) throw new Error('请求体过大')
    chunks.push(buffer)
  }

  if (chunks.length === 0) return {}
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('请求体必须是 JSON 对象')
  }
  return parsed as Record<string, unknown>
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function errorPayload(error: unknown): { code: string; error: string } {
  if (error instanceof BridgeError) return { code: error.code, error: error.message }
  if (error instanceof Error) return { code: 'bridge_error', error: error.message }
  return { code: 'bridge_error', error: String(error) }
}

export function apply(ctx: Context): void {
  ctx.effect(() => {
    void startLocalBridge().catch(() => {
      // 端口占用等错误会通过 /status 的 error 字段暴露给工作台
    })
    return () => stopLocalBridge()
  }, 'lanbao-workbench: local bridge')

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: PREFIX,
    handler: async (request, response) => {
      if (!isLoopback(request.socket.remoteAddress)) {
        sendJson(response, 403, { ok: false, error: '只允许本机访问' })
        return
      }

      const url = new URL(request.url ?? '/', 'http://dsh.local')
      const path = url.pathname

      if (request.method === 'GET' && path === `${PREFIX}/health`) {
        sendJson(response, 200, { ok: true, plugin: 'dsh-lanbao-workbench' })
        return
      }

      if (request.method === 'GET' && path === `${PREFIX}/status`) {
        const status = getBridgeStatus()
        sendJson(response, 200, { ok: true, status })
        return
      }

      if (request.method === 'GET' && path === `${PREFIX}/pending`) {
        const size = Math.max(1, Math.min(Number(url.searchParams.get('size') ?? 20) || 20, 100))
        const state = (url.searchParams.get('state') ?? 'PENDING').toUpperCase()
        const force = url.searchParams.get('force') === '1'
        const status = getBridgeStatus()

        if (!status.bridgeUp) {
          sendJson(response, 200, {
            ok: false,
            code: 'bridge_down',
            error: status.error ?? '本机待办桥未连接',
            items: [],
            count: 0,
            status,
          })
          return
        }
        if (!status.pluginConnected) {
          sendJson(response, 200, {
            ok: false,
            code: 'extension_down',
            error: '浏览器扩展未连接。请加载扩展、完成配对，并在扩展所在浏览器登录 OA。',
            items: [],
            count: 0,
            status,
          })
          return
        }
        if (state !== 'PENDING') {
          sendJson(response, 200, {
            ok: false,
            code: 'unsupported_state',
            error: `暂不支持 state=${state}`,
            items: [],
            count: 0,
            status,
          })
          return
        }

        try {
          const items = await listPending(force, size)
          sendJson(response, 200, {
            ok: true,
            items,
            count: items.length,
            hasMore: items.length >= size,
            status,
          })
        } catch (error) {
          sendJson(response, 200, { ok: false, ...errorPayload(error), items: [], count: 0, status })
        }
        return
      }

      if (request.method === 'POST' && path === `${PREFIX}/detail`) {
        let body: Record<string, unknown>
        try {
          body = await readJsonBody(request)
        } catch (error) {
          sendJson(response, 400, { ok: false, code: 'bad_request', error: error instanceof Error ? error.message : String(error) })
          return
        }

        const affairId = typeof body.affairId === 'string' ? body.affairId.trim() : ''
        if (!affairId) {
          sendJson(response, 400, { ok: false, code: 'bad_request', error: '缺少 affairId' })
          return
        }

        try {
          const detail = await getAffairDetail(affairId)
          const webUrl = detail.affair && typeof detail.affair.webUrl === 'string' ? detail.affair.webUrl : null
          if (!webUrl) {
            sendJson(response, 200, {
              ok: false,
              code: 'detail_unavailable',
              error: '未取得单据详情地址',
            })
            return
          }
          sendJson(response, 200, { ok: true, url: webUrl, affair: detail.affair })
        } catch (error) {
          sendJson(response, 200, { ok: false, ...errorPayload(error) })
        }
        return
      }

      if (request.method === 'POST' && path === `${PREFIX}/process`) {
        let body: Record<string, unknown>
        try {
          body = await readJsonBody(request)
        } catch (error) {
          sendJson(response, 400, { ok: false, code: 'bad_request', error: error instanceof Error ? error.message : String(error) })
          return
        }

        const affairId = typeof body.affairId === 'string' ? body.affairId.trim() : ''
        const action = typeof body.action === 'string' ? body.action.trim() : 'read'
        const content = typeof body.content === 'string' ? body.content : ''
        if (!affairId) {
          sendJson(response, 400, { ok: false, code: 'bad_request', error: '缺少 affairId' })
          return
        }
        if (action !== 'read') {
          sendJson(response, 400, { ok: false, code: 'unsupported_action', error: `暂不支持 action=${action}` })
          return
        }
        if (body.confirm !== true) {
          sendJson(response, 400, { ok: false, code: 'confirmation_required', error: '需要确认后才能处理' })
          return
        }

        const status = getBridgeStatus()
        if (!status.bridgeUp || !status.pluginConnected) {
          sendJson(response, 200, {
            ok: false,
            code: status.bridgeUp ? 'extension_down' : 'bridge_down',
            error: status.bridgeUp ? '浏览器扩展未连接' : '本机待办桥未连接',
            status,
          })
          return
        }

        try {
          const result = await readAffair(affairId, content)
          sendJson(response, 200, { ok: true, ...result, status: getBridgeStatus() })
        } catch (error) {
          sendJson(response, 200, { ok: false, ...errorPayload(error), status: getBridgeStatus() })
        }
        return
      }

      sendJson(response, 404, { ok: false, error: '未知路径' })
    },
  }), 'lanbao-workbench: host routes')
}