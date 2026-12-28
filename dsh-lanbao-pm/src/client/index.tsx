/**
 * 蓝宝项目经理工作台（演示版）的浏览器半边。
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import { PmPage } from './PmPage.tsx'
import { PmIcon } from './icons.tsx'
import { installStyles } from './styles.ts'

export const inject = ['slots']

export const PANEL_ID = 'lanbao-pm' as MainPanelId

export function apply(ctx: ClientContext): void {
  ctx.effect(() => installStyles())

  ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: PANEL_ID }, PmPage))

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 50,
      label: '项目经理',
    }, PmIcon))
}