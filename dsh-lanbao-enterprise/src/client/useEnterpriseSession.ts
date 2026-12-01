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
  type EnterpriseStatus,
} from './api.ts'
import { notifyStatusChanged, onStatusChanged } from './statusBus.ts'

const POLL_INTERVAL_MS = 2000
const MAX_POLLS = 150

export interface EnterpriseSession {
  status: EnterpriseStatus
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
  /** 重新拉取 bootstrap 并写入模型配置。 */
  refreshModels: () => Promise<void>
  clearError: () => void
}

export function useEnterpriseSession(): EnterpriseSession {
  const [status, setStatus] = useState<EnterpriseStatus>({ loggedIn: false })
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
    if (mounted.current) setStatus(next)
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
    setStatus(prev => ({ loggedIn: false, admin_url: prev.admin_url }))
    notifyStatusChanged()
  }

  async function refreshModels(): Promise<void> {
    setBusy(true)
    setError(null)
    const result = await refreshRequest()
    setBusy(false)
    if (!result.ok) {
      setError(result.error || '刷新失败')
      return
    }
    await refreshStatus()
  }

  return {
    status,
    busy,
    error,
    authUrl,
    refreshStatus,
    login,
    logout,
    refreshModels,
    clearError: () => { setError(null) },
  }
}