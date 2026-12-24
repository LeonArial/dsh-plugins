/**
 * 蓝宝企业插件的浏览器半边。
 * 接管侧栏左下角的账号位，以及设置里的「账号」区；
 * 登录/状态通过与宿主半边的本地 HTTP 路由交互。
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import { IconDatabaseOutlineRegular, IconSkillOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { AccountLauncher } from './AccountLauncher.tsx'
import { AccountSettingsSection } from './AccountSettingsSection.tsx'
import { CapabilitiesPage } from './capabilities/CapabilitiesPage.tsx'
import { KnowledgePage } from './knowledge/KnowledgePage.tsx'

export const inject = ['slots']

const CAPABILITIES_PANEL_ID = 'lanbao-capabilities' as MainPanelId
const KNOWLEDGE_PANEL_ID = 'lanbao-knowledge' as MainPanelId

function CapabilitiesIcon({ size }: { size: number }) {
  return <IconSkillOutlineRegular size={size} />
}

function KnowledgeIcon({ size }: { size: number }) {
  return <IconDatabaseOutlineRegular size={size} />
}

export function apply(ctx: ClientContext): void {
  // 单槽位取 priority 最低者渲染；官方账号插件已在 cordis.patch.yml 停用，这里占住账号位。
  ctx.slots.inject('settings.launcher', () =>
    ctx.slots.register({ name: 'settings.launcher' }, AccountLauncher))
  // 设置里的「账号」区，替代官方 DeepSeek 账号与余额页。
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register({
      name: 'settings.section',
      id: 'account',
      order: -10,
      label: '账号',
    }, AccountSettingsSection))
  // 技能·连接器主面板与侧边栏入口。
  ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: CAPABILITIES_PANEL_ID }, CapabilitiesPage))
  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register({
      name: 'sidebar.panellist',
      id: CAPABILITIES_PANEL_ID,
      order: 30,
      label: '技能·连接器',
    }, CapabilitiesIcon))
  // 知识库主面板与侧边栏入口。
  ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: KNOWLEDGE_PANEL_ID }, KnowledgePage))
  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register({
      name: 'sidebar.panellist',
      id: KNOWLEDGE_PANEL_ID,
      order: 31,
      label: '知识库',
    }, KnowledgeIcon))
}