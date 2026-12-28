/**
 * 项目经理工作台（演示版）的宿主半边。
 * 演示数据全部打包在浏览器半边，不需要本地存储或 HTTP 路由。
 */
import type { Context } from '@deepseek-ai/cordis'

export const inject: string[] = []

export function apply(_ctx: Context): void {
  // 演示版无宿主逻辑
}