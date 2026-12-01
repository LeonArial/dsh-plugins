/**
 * 登录态变化通知。
 * 左下角账号入口和企业账号面板都会改动登录态，任一入口变化后通知另一处刷新。
 */

const EVENT = 'lanbao-enterprise:status-changed'

/** 广播登录态已变化。 */
export function notifyStatusChanged(): void {
  window.dispatchEvent(new Event(EVENT))
}

/**
 * 订阅登录态变化。
 * @param listener - 变化后要执行的回调。
 * @returns 取消订阅的函数。
 */
export function onStatusChanged(listener: () => void): () => void {
  window.addEventListener(EVENT, listener)
  return () => { window.removeEventListener(EVENT, listener) }
}