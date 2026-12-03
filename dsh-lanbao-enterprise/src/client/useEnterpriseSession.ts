/**
 * 企业账号会话状态与操作。
 * 左下角账号入口、企业账号主面板、设置里的账号区共用这一份逻辑：
 * 状态查询、发起登录并轮询、刷新模型配置、退出，以及入口之间的状态同步。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchStatus,
  logout as logoutRequest,
  pollLogin,
  refresh as refreshRequest,
  startLogin,
  uploadAvatar as uploadAvatarRequest,
  type EnterpriseStatus,
} from './api.ts'
import { notifyStatusChanged, onStatusChanged } from './statusBus.ts'

const POLL_INTERVAL_MS = 2000
const MAX_POLLS = 150

const AVATAR_ERRORS: Record<string, string> = {
  avatar_storage_not_configured: '头像存储未配置',
  avatar_too_large: '头像不能超过 2MB',
  unsupported_avatar_type: '头像仅支持 PNG、JPEG 或 WebP',
  avatar_upload_failed: '头像上传失败，请稍后重试',
  empty_avatar: '头像文件为空',
}

/** 多个入口共用最近一次状态，避免设置页挂载时先闪一下未登录。 */
let cachedStatus: EnterpriseStatus | null = null

export interface EnterpriseSession {
  status: EnterpriseStatus
  /** 首次状态查询尚未完成；此时不要展示登录按钮。 */
  initializing: boolean
  /** 有登录/退出/刷新操作正在进行。 */
  busy: boolean
  /** 最近一次操作的错误；调用方展示后应 clearError。 */
  error: string | null
  /** 登录页地址，发起登录后可用。 */
  authUrl: string | null
  refreshStatus: () => Promise<void>
  /** 发起登录：打开系统浏览器并轮询结果。 */
  login: () => Promise<void>
  logout: () => Promise<void>
  /** 后台重新拉取 bootstrap 并写入模型配置；失败不打扰用户。 */
  refreshModelsSilently: () => Promise<void>
  /** 上传头像；成功后刷新账号状态。 */
  uploadAvatar: (file: File) => Promise<boolean>
  clearError: () => void
}

export function useEnterpriseSession(): EnterpriseSession {
  const [status, setStatus] = useState<EnterpriseStatus>(cachedStatus ?? { loggedIn: false })
  const [initializing, setInitializing] = useState(cachedStatus === null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [authUrl, setAuthUrl] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mounted = useRef(true)

  const stopPolling = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }, [])

  const refreshStatus = useCallback(async (): Promise<void> => {
    const next = await fetchStatus()
    cachedStatus = next
    if (mounted.current) {
      setStatus(next)
      setInitializing(false)
    }
  }, [])

  const poll = useCallback(async (pollToken: string, attempt: number): Promise<void> => {
    if (!mounted.current) return
    if (attempt >= MAX_POLLS) {
      stopPolling()
      setBusy(false)
      setError('登录超时，请重新发起')
      return
    }
    const result = await pollLogin(pollToken)
    if (!mounted.current) return
    if (result.status === 'pending') {
      timer.current = setTimeout(() => { void poll(pollToken, attempt + 1) }, POLL_INTERVAL_MS)
      return
    }
    stopPolling()
    setBusy(false)
    setAuthUrl(null)
    if (result.status === 'done') {
      if (result.warning) setError(result.warning)
      notifyStatusChanged()
      await refreshStatus()
      return
    }
    setError(result.error || (result.status === 'expired' ? '登录已过期' : '登录失败'))
  }, [refreshStatus, stopPolling])

  useEffect(() => {
    mounted.current = true
    void refreshStatus()
    const off = onStatusChanged(() => { void refreshStatus() })
    return () => {
      mounted.current = false
      off()
      stopPolling()
    }
  }, [refreshStatus, stopPolling])

  async function login(): Promise<void> {
    setBusy(true)
    setError(null)
    setAuthUrl(null)
    const start = await startLogin()
    if (!start.ok || !start.poll_token || !start.auth_url) {
      setBusy(false)
      setError(start.error || '登录发起失败')
      return
    }
    setAuthUrl(start.auth_url)
    window.open(start.auth_url, '_blank', 'noopener')
    await poll(start.poll_token, 0)
  }

  async function logout(): Promise<void> {
    setBusy(true)
    setError(null)
    const result = await logoutRequest()
    setBusy(false)
    if (!result.ok) {
      setError(result.error || '退出失败')
      return
    }
    // CAS 会话在系统浏览器里，必须让浏览器也访问一次注销接口，否则下次登录会自动复用 SSO。
    if (result.sso_logout_url) window.open(result.sso_logout_url, '_blank', 'noopener')
    const next = { loggedIn: false, admin_url: status.admin_url }
    cachedStatus = next
    setStatus(next)
    notifyStatusChanged()
  }

  async function refreshModelsSilently(): Promise<void> {
    if (!cachedStatus?.loggedIn) return
    try {
      await refreshRequest()
    } catch {
      // 模型配置同步失败不打扰用户
    }
  }

  async function uploadAvatar(file: File): Promise<boolean> {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('头像仅支持 PNG、JPEG 或 WebP')
      return false
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('头像不能超过 2MB')
      return false
    }
    setBusy(true)
    setError(null)
    const result = await uploadAvatarRequest(file)
    setBusy(false)
    if (!result.ok) {
      setError(AVATAR_ERRORS[result.error ?? ''] ?? result.error ?? '头像上传失败')
      return false
    }
    await refreshStatus()
    return true
  }

  return {
    status,
    initializing,
    busy,
    error,
    authUrl,
    refreshStatus,
    login,
    logout,
    refreshModelsSilently,
    uploadAvatar,
    clearError: () => { setError(null) },
  }
}