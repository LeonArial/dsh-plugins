/**
 * 蓝宝 OpenSky 桌面助手的浏览器半边。
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import { OpenSkyPage } from './OpenSkyPage.tsx'
import { OpenSkyIcon } from './icons.tsx'
import { installStyles } from './styles.ts'

export const inject = ['slots']

export const PANEL_ID = 'lanbao-opensky' as MainPanelId

export function apply(ctx: ClientContext): void {
  ctx.effect(() => installStyles())

  ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: PANEL_ID }, OpenSkyPage))

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 60,
      label: 'OpenSky',
    }, OpenSkyIcon))
}