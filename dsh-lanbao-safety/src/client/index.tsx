/**
 * 蓝宝安监工作台的浏览器半边。
 * 注册一个全局 main 页面与侧栏入口，页面内容见 SafetyPage。
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import { SafetyPage } from './SafetyPage.tsx'
import { SafetyIcon } from './icons.tsx'
import { installStyles } from './styles.ts'

export const inject = ['slots']

export const PANEL_ID = 'lanbao-safety' as MainPanelId

export function apply(ctx: ClientContext): void {
  ctx.effect(() => installStyles())

  ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: PANEL_ID }, SafetyPage))

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 40,
      label: '安监工作台',
    }, SafetyIcon))
}