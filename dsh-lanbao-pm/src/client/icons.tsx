import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'

export type NavIconName =
  | 'overview'
  | 'projects'
  | 'milestones'
  | 'contracts'
  | 'costs'
  | 'risks'
  | 'meetings'
  | 'reports'
  | 'guide'

/** 侧栏入口图标：项目组合 / 柱状图。 */
export function PmIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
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
      <rect x="3" y="4" width="18" height="16" rx="2.2" />
      <path d="M7 15V11M12 15V8M17 15v-4" />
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
    case 'overview':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="8" height="8" rx="1.6" />
          <rect x="13" y="3" width="8" height="5" rx="1.6" />
          <rect x="13" y="10" width="8" height="11" rx="1.6" />
          <rect x="3" y="13" width="8" height="8" rx="1.6" />
        </svg>
      )
    case 'projects':
      return (
        <svg {...common}>
          <path d="M4 20V8l8-4 8 4v12" />
          <path d="M4 20h16M9 20v-6h6v6" />
        </svg>
      )
    case 'milestones':
      return (
        <svg {...common}>
          <path d="M4 5h16M4 12h16M4 19h16" />
          <circle cx="7" cy="5" r="1.4" fill="currentColor" />
          <circle cx="14" cy="12" r="1.4" fill="currentColor" />
          <circle cx="10" cy="19" r="1.4" fill="currentColor" />
        </svg>
      )
    case 'contracts':
      return (
        <svg {...common}>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h4" />
        </svg>
      )
    case 'costs':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7v10M9.5 9.5h5M9.5 14.5h5" />
        </svg>
      )
    case 'risks':
      return (
        <svg {...common}>
          <path d="M12 3l9 16H3z" />
          <path d="M12 9v4M12 16.5v.5" />
        </svg>
      )
    case 'meetings':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <path d="M16 11a2.8 2.8 0 1 0 0-5.6M17.5 20a5.2 5.2 0 0 0-3-4.7" />
        </svg>
      )
    case 'reports':
      return (
        <svg {...common}>
          <path d="M5 3h14v18H5z" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </svg>
      )
    case 'guide':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v6M12 7.5v.5" />
        </svg>
      )
  }
}