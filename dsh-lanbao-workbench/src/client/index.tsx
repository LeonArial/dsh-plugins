/**
 * 蓝宝流程工作台的浏览器半边。
 * 注册一个全局 main 页面与侧栏入口，页面内容见 WorkbenchPage。
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import { WorkbenchPage } from './WorkbenchPage.tsx'
import { WorkbenchIcon } from './icons.tsx'
import { installStyles } from './styles.ts'

/** 必需服务：界面插槽注册表。 */
export const inject = ['slots']

export const PANEL_ID = 'lanbao-workbench' as MainPanelId

export function apply(ctx: ClientContext): void {
  ctx.effect(() => installStyles())

  ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: PANEL_ID }, WorkbenchPage))

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 10,
      label: '流程工作台',
    }, WorkbenchIcon))
}