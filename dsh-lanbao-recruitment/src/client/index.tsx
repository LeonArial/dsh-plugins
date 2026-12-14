/**
 * 蓝宝招聘工作台的浏览器半边。
 * 注册一个全局 main 页面与侧栏入口，页面内容见 RecruitmentPage。
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import { RecruitmentPage } from './RecruitmentPage.tsx'
import { RecruitmentIcon } from './icons.tsx'
import { installStyles } from './styles.ts'

export const inject = ['slots']

export const PANEL_ID = 'lanbao-recruitment' as MainPanelId

export function apply(ctx: ClientContext): void {
  ctx.effect(() => installStyles())

  ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: PANEL_ID }, RecruitmentPage))

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 20,
      label: '招聘工作台',
    }, RecruitmentIcon))
}