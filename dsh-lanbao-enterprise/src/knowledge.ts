/**
 * 知识库宿主代理：把浏览器半边的知识库请求转发到蓝宝服务端，
 * 由服务端统一附带登录会话与知识中心用户令牌。
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'

const SERVER_KNOWLEDGE_PREFIX = '/api/v1/desktop/knowledge'
const MAX_JSON_BYTES = 32 * 1024 * 1024
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024

interface KnowledgeOptions {
  base: string
  getToken: () => Promise<string | null>
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(body))
}

async function readRawBody(request: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.byteLength
    if (size > maxBytes) throw new Error('请求体过大')
    chunks.push(buffer)
  }
  return Buffer.concat(chunks)
}

async function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  const raw = await readRawBody(request, MAX_JSON_BYTES)
  if (raw.length === 0) return {}
  const parsed: unknown = JSON.parse(raw.toString('utf8'))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('请求体必须是 JSON 对象')
  }
  return parsed as Record<string, unknown>
}

function decodeFileName(header: string | string[] | undefined): string {
  const raw = Array.isArray(header) ? header[0] ?? '' : header ?? ''
  try {
    const decoded = decodeURIComponent(raw).trim()
    return decoded.slice(0, 500) || 'upload.bin'
  } catch {
    return raw.trim().slice(0, 500) || 'upload.bin'
  }
}

export function createKnowledge(options: KnowledgeOptions) {
  const base = options.base.replace(/\/+$/, '')

  async function authToken(response: ServerResponse): Promise<string | null> {
    const token = await options.getToken()
    if (!token) {
      sendJson(response, 401, { ok: false, code: 'not_authenticated', error: '请先登录企业账号' })
      return null
    }
    return token
  }

  async function handleUpload(
    request: IncomingMessage,
    response: ServerResponse,
    url: URL,
    token: string,
  ): Promise<void> {
    const folderId = (url.searchParams.get('folderId') ?? '').trim()
    if (!/^\d{1,20}$/.test(folderId)) {
      sendJson(response, 400, { ok: false, code: 'invalid_request', error: '缺少目标目录' })
      return
    }
    const shared = url.searchParams.get('shared') === '0' ? '0' : '1'
    const onConflict = (url.searchParams.get('onConflict') ?? '').trim()
    const fileName = decodeFileName(request.headers['x-file-name'])
    const contentType = String(request.headers['content-type'] ?? 'application/octet-stream').split(';')[0] || 'application/octet-stream'
    let raw: Buffer
    try {
      raw = await readRawBody(request, MAX_UPLOAD_BYTES)
    } catch (error) {
      sendJson(response, 413, {
        ok: false,
        code: 'file_too_large',
        error: error instanceof Error ? error.message : '文件过大',
      })
      return
    }
    if (raw.length === 0) {
      sendJson(response, 400, { ok: false, code: 'invalid_request', error: '文件为空' })
      return
    }
    const form = new FormData()
    const bytes = new Uint8Array(raw.byteLength)
    bytes.set(raw)
    form.append('file', new Blob([bytes], { type: contentType }), fileName)
    form.append('folderId', folderId)
    form.append('shared', shared)
    if (onConflict === 'skip' || onConflict === 'coexist') form.append('onConflict', onConflict)
    try {
      const upstream = await fetch(`${base}${SERVER_KNOWLEDGE_PREFIX}/files/upload`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: form,
        cache: 'no-store',
      })
      const text = await upstream.text()
      response.writeHead(upstream.status, {
        'content-type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      })
      response.end(text)
    } catch {
      sendJson(response, 502, { ok: false, code: 'knowledge_unreachable', error: '无法连接知识库服务' })
    }
  }

  async function handleContent(
    request: IncomingMessage,
    response: ServerResponse,
    subPath: string,
    url: URL,
    token: string,
  ): Promise<void> {
    let upstream: Response
    try {
      upstream = await fetch(`${base}${SERVER_KNOWLEDGE_PREFIX}${subPath}${url.search}`, {
        headers: { authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
    } catch {
      sendJson(response, 502, { ok: false, code: 'knowledge_unreachable', error: '无法连接知识库服务' })
      return
    }
    const headers: Record<string, string> = {
      'cache-control': 'no-store',
    }
    const contentType = upstream.headers.get('content-type')
    if (contentType) headers['content-type'] = contentType
    const disposition = upstream.headers.get('content-disposition')
    if (disposition) headers['content-disposition'] = disposition
    const contentLength = upstream.headers.get('content-length')
    if (contentLength) headers['content-length'] = contentLength
    response.writeHead(upstream.status, headers)
    if (!upstream.body) {
      response.end()
      return
    }
    try {
      const stream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0])
      stream.on('error', () => { response.destroy() })
      stream.pipe(response)
    } catch {
      response.end()
    }
  }

  async function handle(
    request: IncomingMessage,
    response: ServerResponse,
    subPath: string,
    url: URL,
  ): Promise<void> {
    if (!subPath.startsWith('/') || subPath.includes('..')) {
      sendJson(response, 400, { ok: false, code: 'invalid_request', error: '非法路径' })
      return
    }
    if (!/^\/(folders|files|docs|shares|search)(\/|$)/.test(subPath)) {
      sendJson(response, 404, { ok: false, code: 'not_found', error: '未知知识库接口' })
      return
    }
    const token = await authToken(response)
    if (!token) return
    if (request.method === 'POST' && subPath === '/files/upload') {
      await handleUpload(request, response, url, token)
      return
    }
    if (request.method === 'GET' && /^\/files\/\d+\/content$/.test(subPath)) {
      await handleContent(request, response, subPath, url, token)
      return
    }

    const method = request.method ?? 'GET'
    let bodyText: string | undefined
    if (method !== 'GET' && method !== 'HEAD') {
      try {
        const body = await readJsonBody(request)
        bodyText = JSON.stringify(body)
      } catch (error) {
        sendJson(response, 400, {
          ok: false,
          code: 'invalid_request',
          error: error instanceof Error ? error.message : '请求格式错误',
        })
        return
      }
    }
    const headers: Record<string, string> = {
      authorization: `Bearer ${token}`,
    }
    if (bodyText !== undefined) headers['content-type'] = 'application/json'
    try {
      const upstream = await fetch(`${base}${SERVER_KNOWLEDGE_PREFIX}${subPath}${url.search}`, {
        method,
        headers,
        body: bodyText,
        cache: 'no-store',
      })
      const text = await upstream.text()
      response.writeHead(upstream.status, {
        'content-type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      })
      response.end(text)
    } catch {
      sendJson(response, 502, { ok: false, code: 'knowledge_unreachable', error: '无法连接知识库服务' })
    }
  }

  return { handle }
}
