/**
 * 设置里的「账号」区。
 * 以相同 section id 覆盖官方 DeepSeek 账号与余额页，展示企业身份与相关操作。
 */
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Button, IconRightUpOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { avatarSrc } from './api.ts'
import { useEnterpriseSession } from './useEnterpriseSession.ts'

const sectionStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  padding: '8px 0',
  fontSize: 13,
  lineHeight: '22px',
  color: 'var(--dsw-alias-label-primary, inherit)',
} as const

const cardStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 16,
  padding: '12px 16px',
  border: '0.5px solid var(--dsw-alias-settings-card-stroke, rgba(0, 0, 0, 0.1))',
  borderRadius: 'var(--dsw-radius-xl, 12px)',
  background: 'var(--dsw-alias-settings-card-fill, transparent)',
} as const

const avatarStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flex: 'none',
  width: 30,
  height: 30,
  overflow: 'hidden',
  borderRadius: '50%',
  background: 'var(--dsw-alias-bg-skeleton, rgba(0, 0, 0, 0.06))',
  color: 'var(--dsw-alias-label-tertiary, inherit)',
  fontSize: 14,
  fontWeight: 600,
} as const

const avatarImageStyle = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  objectPosition: 'center',
  borderRadius: '50%',
  clipPath: 'circle(50%)',
  display: 'block',
} as const

/** 读取展示名首字符作为头像文字。 */
function avatarText(name: string): string {
  const trimmed = name.trim()
  return trimmed.length > 0 ? Array.from(trimmed)[0] ?? '' : ''
}

export function AccountSettingsSection() {
  const session = useEnterpriseSession()
  const { status, initializing, busy, error, authUrl } = session
  const user = status.user
  const signedIn = status.loggedIn === true && user !== undefined
  const name = user?.display_name || user?.username || ''
  const avatar = avatarSrc(user?.avatar_url)
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (status.loggedIn) void session.refreshModelsSilently()
  }, [status.loggedIn])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => { setNotice(null) }, 3000)
    return () => { clearTimeout(timer) }
  }, [notice])

  async function handleFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    const ok = await session.uploadAvatar(file)
    setUploading(false)
    if (ok) setNotice('头像已更新')
  }

  if (initializing) {
    return (
      <section style={sectionStyle} aria-label="企业账号">
        <div style={cardStyle}>
          <span style={{ color: 'var(--dsw-alias-label-tertiary, inherit)' }}>正在读取账号状态…</span>
        </div>
      </section>
    )
  }

  if (!signedIn) {
    return (
      <section style={sectionStyle} aria-label="企业账号">
        <div style={cardStyle}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 14, fontWeight: 500 }}>未登录企业账号</span>
            <span style={{ color: 'var(--dsw-alias-label-tertiary, inherit)' }}>
              {error || '使用统一身份登录后自动配置模型'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {authUrl ? (
              <a href={authUrl} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>
                打开登录页
              </a>
            ) : null}
            <Button variant="primary" disabled={busy} onClick={() => { void session.login() }}>
              {busy ? '等待登录…' : '统一身份登录'}
            </Button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section style={sectionStyle} aria-label="企业账号">
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span style={avatarStyle} aria-hidden="true">
            {avatar ? <img src={avatar} alt="" style={avatarImageStyle} /> : avatarText(name)}
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span style={{ fontSize: 14, fontWeight: 500 }}>{name}</span>
            <span style={{ color: 'var(--dsw-alias-label-tertiary, inherit)' }}>
              {user?.username}
              {user?.dept_name ? ` · ${user.dept_name}` : ''}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {user?.is_admin && status.admin_url ? (
            <Button variant="outline" onClick={() => { window.open(status.admin_url, '_blank', 'noopener,noreferrer') }}>
              管理后台
              <IconRightUpOutlineRegular size={12} />
            </Button>
          ) : null}
          <Button variant="outline" disabled={busy} onClick={() => { fileRef.current?.click() }}>
            {uploading ? '上传中…' : '更换头像'}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            style={{ display: 'none' }}
            onChange={(event) => { void handleFile(event) }}
          />
          <Button variant="outline" disabled={busy} onClick={() => { void session.logout() }}>
            退出登录
          </Button>
        </div>
      </div>
      {error ? (
        <span role="status" style={{ color: 'var(--dsw-alias-label-error, #b42318)' }}>{error}</span>
      ) : null}
      {notice ? (
        <span role="status" style={{ color: 'var(--dsw-alias-label-tertiary, inherit)' }}>{notice}</span>
      ) : null}
    </section>
  )
}
