/**
 * 侧栏左下角的蓝宝账号入口。
 * 占用 `settings.launcher`（官方 ui-settings-account 已在 cordis.patch.yml 停用），
 * 展示企业账号，并提供管理后台直链、意见反馈、设置与退出入口。
 */
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  IconChevronDownOutlineMedium,
  IconGaugeOutlineRegular,
  IconPaperPlaneOutlineRegular,
  IconSettingsOutlineRegular,
  IconUserOutlineRegular,
  Menu,
  Toast,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'
import { avatarSrc } from './api.ts'
import { useEnterpriseSession } from './useEnterpriseSession.ts'

/** 企业意见反馈表单地址，与品牌插件保持同一份问卷。 */
const FEEDBACK_URL = 'https://ecnpiyytkpgg.feishu.cn/share/base/form/shrcnSumQ47bWOxs8nwCn8r76Eb'

/** 槽位 owner 传入的侧栏几何与设置导航。 */
export interface AccountLauncherProps {
  /** 侧栏是否展开（false 时只渲染 36px 图标）。 */
  wide: boolean
  /** 打开设置面板时显示在设置项上的快捷键。 */
  settingsShortcut?: { readonly keys: readonly string[]; aria?: string | undefined }
  /** 打开设置面板。 */
  openSettings: (sectionId?: string) => void
}

/** 读取展示名首字符作为头像文字。 */
function avatarText(name: string): string {
  const trimmed = name.trim()
  return trimmed.length > 0 ? Array.from(trimmed)[0] ?? '' : ''
}

export function AccountLauncher({
  wide,
  settingsShortcut,
  openSettings,
}: AccountLauncherProps) {
  const session = useEnterpriseSession()
  const { status, busy, initializing } = session
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState(false)
  const [toast, setToast] = useState<{ seq: number; text: string } | null>(null)

  useEffect(() => {
    if (session.error) {
      setToast({ seq: Date.now(), text: session.error })
      session.clearError()
    }
  }, [session.error])

  const user = status.user
  const signedIn = status.loggedIn === true && user !== undefined
  const name = user?.display_name || user?.username || ''
  const avatar = avatarSrc(user?.avatar_url)
  const isAdmin = user?.is_admin === true

  const items: MenuEntry[] = [
    ...(signedIn && isAdmin && status.admin_url
      ? [{ id: 'admin', label: '管理后台', icon: <IconGaugeOutlineRegular size={14} /> } satisfies MenuEntry]
      : []),
    {
      id: 'settings',
      label: '设置',
      icon: <IconSettingsOutlineRegular size={14} />,
      ...(settingsShortcut === undefined ? {} : { shortcut: settingsShortcut }),
    },
    { id: 'feedback', label: '意见反馈', icon: <IconPaperPlaneOutlineRegular size={14} /> },
    { type: 'separator', id: 'separator' },
    signedIn
      ? { id: 'logout', label: '退出登录', danger: true, disabled: busy }
      : { id: 'login', label: '登录企业账号', icon: <IconUserOutlineRegular size={14} />, disabled: busy || initializing },
  ]

  const narrow = !wide
  const triggerStyle: CSSProperties = {
    userSelect: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: narrow ? 'center' : 'flex-start',
    width: narrow ? 36 : '100%',
    height: narrow ? 36 : signedIn ? 48 : 40,
    gap: narrow ? 0 : 10,
    padding: narrow ? 0 : '7px 8px',
    border: 0,
    borderRadius: 'var(--dsw-radius-md, 10px)',
    background: hover || open ? 'var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06))' : 'transparent',
    color: 'var(--dsw-alias-label-primary, inherit)',
    font: 'inherit',
    fontSize: 14,
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'background .15s',
  }

  const avatarStyle: CSSProperties = {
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
    fontSize: 13,
    fontWeight: 600,
  }

  const avatarImageStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center',
    borderRadius: '50%',
    clipPath: 'circle(50%)',
    display: 'block',
  }

  return (
    <div style={{ flex: 1, minWidth: 0, width: '100%' }}>
      <style>{'.lanbao-account-anchor{display:block;width:100%}'}</style>
      <Menu
        className="lanbao-account-anchor"
        open={open}
        side="top"
        portal
        autoFocus
        anchor={(
          <button
            type="button"
            style={triggerStyle}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={initializing ? '正在读取账号状态' : signedIn ? `企业账号：${name}` : '登录企业账号'}
            onMouseEnter={() => { setHover(true) }}
            onMouseLeave={() => { setHover(false) }}
            onClick={() => { setOpen(value => !value) }}
          >
            {signedIn
              ? (
                <span aria-hidden="true" style={avatarStyle}>
                  {avatar
                    ? <img src={avatar} alt="" style={avatarImageStyle} />
                    : avatarText(name)}
                </span>
              )
              : <IconUserOutlineRegular size={16} />}
            {wide && (
              <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, lineHeight: 1.3 }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600 }}>
                  {initializing ? '…' : signedIn ? name : busy ? '登录中…' : '登录企业账号'}
                </span>
                {signedIn && user?.dept_name ? (
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11.5, color: 'var(--dsw-alias-label-tertiary, inherit)' }}>
                    {user.dept_name}
                  </span>
                ) : null}
              </span>
            )}
            {wide && signedIn ? (
              <span aria-hidden="true" style={{ display: 'flex', flex: 'none', marginLeft: 'auto', color: 'var(--dsw-alias-label-tertiary, inherit)' }}>
                <IconChevronDownOutlineMedium size={14} />
              </span>
            ) : null}
          </button>
        )}
        items={items}
        onClose={() => { setOpen(false) }}
        onSelect={(id) => {
          setOpen(false)
          if (id === 'settings') openSettings()
          else if (id === 'admin' && status.admin_url) window.open(status.admin_url, '_blank', 'noopener,noreferrer')
          else if (id === 'feedback') window.open(FEEDBACK_URL, '_blank', 'noopener,noreferrer')
          else if (id === 'login') void session.login()
          else if (id === 'logout') void session.logout()
        }}
      />
      {toast !== null && <Toast key={toast.seq} text={toast.text} onDone={() => { setToast(null) }} />}
    </div>
  )
}