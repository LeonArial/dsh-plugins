import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'

export function WorkbenchIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="3.5" y="4" width="17" height="5" rx="1.4" fill="currentColor" opacity="0.9" />
      <rect x="3.5" y="11.5" width="7.2" height="8.5" rx="1.4" fill="currentColor" opacity="0.65" />
      <rect x="13.3" y="11.5" width="7.2" height="8.5" rx="1.4" fill="currentColor" opacity="0.45" />
    </svg>
  )
}