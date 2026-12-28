import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'

export type NavIconName =
  | 'dashboard'
  | 'schedule'
  | 'interleave'
  | 'issues'
  | 'resources'
  | 'subcontractors'
  | 'changes'
  | 'todos'
  | 'settings'

/** 侧栏入口图标：安全帽轮廓。 */
export function ProductionIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 16a8 8 0 0 1 16 0" />
      <path d="M2.5 16h19v2.5h-19z" />
      <path d="M9 8.2V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.7" />
      <path d="M12 4.5V16" />
    </svg>
  )
}

export function NavIcon({ name, size = 16 }: { name: NavIconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: 'false' as const,
  }

  switch (name) {
    case 'dashboard':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="8" height="8" rx="1.6" />
          <rect x="13" y="3" width="8" height="5" rx="1.6" />
          <rect x="13" y="10" width="8" height="11" rx="1.6" />
          <rect x="3" y="13" width="8" height="8" rx="1.6" />
        </svg>
      )
    case 'schedule':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2.2" />
          <path d="M8 3v4M16 3v4M3 10h18" />
          <path d="M7 14h4M7 17h7" />
        </svg>
      )
    case 'interleave':
      return (
        <svg {...common}>
          <path d="M4 7h12M12 3l4 4-4 4" />
          <path d="M20 17H8M12 13l-4 4 4 4" />
        </svg>
      )
    case 'issues':
      return (
        <svg {...common}>
          <path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z" />
          <path d="M12 8v5M12 16.5v.5" />
        </svg>
      )
    case 'resources':
      return (
        <svg {...common}>
          <path d="M3 7h11v9H3z" />
          <path d="M14 10h4l3 3v3h-7z" />
          <circle cx="7" cy="18" r="1.8" />
          <circle cx="17" cy="18" r="1.8" />
        </svg>
      )
    case 'subcontractors':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <path d="M16 11a2.8 2.8 0 1 0 0-5.6" />
          <path d="M17.5 20a5.2 5.2 0 0 0-3-4.7" />
        </svg>
      )
    case 'changes':
      return (
        <svg {...common}>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5" />
          <path d="M9 13h6M9 17h4" />
        </svg>
      )
    case 'todos':
      return (
        <svg {...common}>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
      )
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      )
  }
}