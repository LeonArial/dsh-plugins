export interface EnterpriseUser {
  username?: string
  display_name?: string
  dept_name?: string
  roles?: string[]
  is_admin?: boolean
  avatar_url?: string
}

export interface EnterpriseStatus {
  ok?: boolean
  loggedIn: boolean
  user?: EnterpriseUser
  /** 管理后台直链，由宿主按服务端基址生成 */
  admin_url?: string
  error?: string
}

export interface LoginStart {
  ok: boolean
  login_id?: string
  poll_token?: string
  auth_url?: string
  expires_in?: number
  error?: string
}

export interface LoginPoll {
  status: 'pending' | 'done' | 'error' | 'expired'
  user?: EnterpriseUser
  error?: string
  warning?: string
}

/** 客户端不直接访问外部域名，头像走宿主本地代理。 */
export function avatarSrc(url?: string): string | undefined {
  if (!url) return undefined
  const marker = '/api/v1/avatars/'
  const index = url.indexOf(marker)
  if (index < 0) return url
  return `/lanbao-enterprise/avatar/${url.slice(index + marker.length)}`
}

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init })
  return await response.json() as T
}

export async function fetchStatus(): Promise<EnterpriseStatus> {
  try {
    return await jsonFetch<EnterpriseStatus>('/lanbao-enterprise/status')
  } catch (error) {
    return { loggedIn: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export async function startLogin(): Promise<LoginStart> {
  try {
    return await jsonFetch<LoginStart>('/lanbao-enterprise/login/start', { method: 'POST' })
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export async function pollLogin(pollToken: string): Promise<LoginPoll> {
  try {
    return await jsonFetch<LoginPoll>('/lanbao-enterprise/login/poll', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ poll_token: pollToken }),
    })
  } catch (error) {
    return { status: 'error', error: error instanceof Error ? error.message : String(error) }
  }
}

export async function logout(): Promise<{ ok: boolean; error?: string; sso_logout_url?: string }> {
  try {
    return await jsonFetch<{ ok: boolean; error?: string; sso_logout_url?: string }>('/lanbao-enterprise/logout', { method: 'POST' })
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export async function refresh(): Promise<{ ok: boolean; error?: string }> {
  try {
    return await jsonFetch<{ ok: boolean; error?: string }>('/lanbao-enterprise/refresh', { method: 'POST' })
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export async function uploadAvatar(file: File): Promise<{ ok: boolean; user?: EnterpriseUser; error?: string }> {
  try {
    return await jsonFetch<{ ok: boolean; user?: EnterpriseUser; error?: string }>('/lanbao-enterprise/avatar', {
      method: 'POST',
      headers: { 'content-type': file.type },
      body: await file.arrayBuffer(),
    })
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}