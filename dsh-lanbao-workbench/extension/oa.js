/**
 * OA 接口客户端：由扩展在浏览器上下文里带 Cookie 调用。
 * 只实现工作台需要的两个只读能力，不做提交/审批。
 */
export const OA_BASE = 'https://dp.cscec8b.com.cn:28444'

function safeJson(value) {
  if (typeof value !== 'string') return value ?? null
  try {
    const parsed = JSON.parse(value)
    return parsed?.zh_CN || parsed || null
  } catch {
    return value
  }
}

async function request(path, options = {}) {
  const { method = 'GET', body } = options
  let response
  try {
    response = await fetch(OA_BASE + path, {
      method,
      credentials: 'include',
      cache: 'no-store',
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    throw new Error(`OA 请求失败（${OA_BASE + path}）：${error?.message || error}`)
  }

  const text = await response.text()
  let payload = null
  try {
    payload = JSON.parse(text)
  } catch {
    if (/登录|login|统一身份认证/i.test(text)) {
      throw new Error('OA 登录已失效，请打开 OA 登录')
    }
    throw new Error('OA 返回了非 JSON 响应，可能未登录')
  }

  if (!response.ok) throw new Error(`OA 请求失败 HTTP ${response.status}`)
  if (!payload || (payload.status !== 0 && payload.code !== 'BOOT_0000' && !(payload.data && payload.data.data0))) {
    throw new Error(`OA 接口错误 ${payload?.code ?? payload?.status ?? ''}: ${payload?.message ?? '未知错误'}`)
  }
  return payload
}

export async function listAffairs(state = 'PENDING', pageNumber, pageSize) {
  const body = { categoryData: JSON.stringify({ affairState: state }) }
  if (pageNumber || pageSize) {
    body.pageInfo = { pageNumber: pageNumber || 1, pageSize: Math.min(pageSize || 20, 100) }
  }

  const payload = await request('/service/ctp-affair/affair-center/affair-selection-info-by-condition-data', {
    method: 'POST',
    body,
  })
  const content = payload?.data?.content
  if (!content || !Array.isArray(content.affairList)) {
    throw new Error('OA 待办响应异常，可能未登录或会话已失效')
  }

  return content.affairList.map(item => ({
    affairId: item.id,
    title: item.title,
    caseId: item.objectId,
    templateId: item.templateId,
    appName: item.appName,
    state: item.state,
    subState: item.subState,
    nodeName: safeJson(item.nodeName),
    prevNodeName: safeJson(item.prevNodeName),
    currentPendingNodeName: safeJson(item.currentPendingNodeName),
    currentPendingMemberIds: item.currentPendingMemberIds,
    nodePermissionName: item.nodePermissionName,
    attachmentFlag: item.attachment,
    billCode: item.billCode,
    startTime: item.startTime,
    receiveTime: item.receiveTime,
    dealTime: item.dealTime,
    startDepartmentId: item.startDepartmentId,
  }))
}

export async function readAffair(affairId, content = '') {
  if (!affairId) throw new Error('缺少 affairId')
  const payload = await request('/service/bpm/operation/read', {
    method: 'POST',
    body: {
      affairId,
      operationType: 'READ',
      formData: {},
      bpmOpinionDto: { opinion: 'READ', content: content || '' },
      changeNodeRequestDtos: [],
      evaluationRecordDtoList: [],
      informAddSelectPeoples: '[]',
    },
  })
  return {
    affairId,
    result: payload?.data?.content ?? payload?.data ?? null,
  }
}

export async function getAffairUrl(affairId) {
  if (!affairId) throw new Error('缺少 affairId')
  const payload = await request(`/service/ctp-affair/affair-center/get-url-and-read/${encodeURIComponent(affairId)}`)
  const webUrl = payload?.data?.content?.webUrl
  if (!webUrl) throw new Error('未取得单据详情地址')
  return { webUrl: new URL(webUrl, OA_BASE + '/main/portal/').href }
}