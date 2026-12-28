export class ApiRequestError extends Error {
  code: string
  payload: unknown

  constructor(message: string, code = '', payload?: unknown) {
    super(message)
    this.name = 'ApiRequestError'
    this.code = code
    this.payload = payload
  }
}

export async function getJson<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/lanbao-opensky${path}`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    })
  } catch (error) {
    throw new ApiRequestError(`无法连接蓝宝插件服务：${error instanceof Error ? error.message : String(error)}`, 'network')
  }
  return parseResponse<T>(response)
}

export async function postJson<T>(path: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/lanbao-opensky${path}`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body ?? {}),
      cache: 'no-store',
    })
  } catch (error) {
    throw new ApiRequestError(`无法连接蓝宝插件服务：${error instanceof Error ? error.message : String(error)}`, 'network')
  }
  return parseResponse<T>(response)
}

async function parseResponse<T>(response: Response): Promise<T> {
  let data: unknown
  try {
    data = await response.json()
  } catch {
    throw new ApiRequestError(`服务返回了无法解析的响应（HTTP ${response.status}）`, 'bad_response')
  }
  if (!response.ok) {
    const message = data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string'
      ? (data as { error: string }).error
      : `请求失败（HTTP ${response.status}）`
    const code = data && typeof data === 'object' && typeof (data as { code?: unknown }).code === 'string'
      ? (data as { code: string }).code
      : ''
    throw new ApiRequestError(message, code, data)
  }
  if (data && typeof data === 'object' && (data as { ok?: unknown }).ok === false) {
    const record = data as { error?: unknown; code?: unknown }
    const message = typeof record.error === 'string' ? record.error : '操作失败'
    const code = typeof record.code === 'string' ? record.code : ''
    throw new ApiRequestError(message, code, data)
  }
  return data as T
}