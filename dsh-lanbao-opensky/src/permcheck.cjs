// 独立的 macOS 权限检测进程，避免把 koffi 原生库直接加载进蓝宝宿主。
'use strict'

const path = require('node:path')

const result = {
  platform: process.platform,
  accessibility: null,
  screenRecording: null,
  error: '',
}

if (process.platform === 'darwin') {
  const runtime = process.env.OPENSKY_RUNTIME || ''
  try {
    if (!runtime) throw new Error('未设置 OPENSKY_RUNTIME')
    const ffi = require(path.join(runtime, 'node_modules', 'koffi'))
    const app = ffi.load('/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices')
    const trusted = app.func('bool AXIsProcessTrusted()')
    result.accessibility = Boolean(trusted())
    try {
      const cg = ffi.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics')
      const preflight = cg.func('bool CGPreflightScreenCaptureAccess()')
      result.screenRecording = Boolean(preflight())
    } catch (error) {
      result.screenRecording = null
      result.error = '屏幕录制权限检测失败：' + (error && error.message ? error.message : String(error))
    }
  } catch (error) {
    result.error = '权限检测失败：' + (error && error.message ? error.message : String(error))
  }
}

process.stdout.write(JSON.stringify(result))
