const configuredBase = import.meta.env.VITE_API_BASE_URL
const PROD_API = 'https://edinburgh-imported-encyclopedia-criticism.trycloudflare.com'
export const API_BASE = (configuredBase
  || (import.meta.env.DEV ? 'http://localhost:8080' : PROD_API)
).replace(/\/+$/, '')
const BASE = API_BASE
const TOKEN_KEY = 'pawsit.token.v1'
const USER_KEY = 'pawsit.user.v1'

export class ApiError extends Error {
  constructor(message, code = 0, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function readSession() {
  const token = getToken()
  if (!token) return { token: '', user: null }
  try {
    const user = JSON.parse(localStorage.getItem(USER_KEY) || 'null')
    if (!user?.id) return { token: '', user: null }
    return { token, user }
  } catch {
    return { token: '', user: null }
  }
}

export function writeSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

let unauthorizedHandler = null
export function onUnauthorized(fn) {
  unauthorizedHandler = fn
}

async function request(path, { method = 'GET', body, query } = {}) {
  const params = new URLSearchParams()
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') params.set(key, value)
    }
  }
  const qs = params.toString()
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(`${BASE}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('无法连接后端服务，请检查网络或服务状态', 0, 0)
  }

  let payload = null
  try {
    payload = await res.json()
  } catch {
    /* 空响应或非 JSON 响应 */
  }

  if (res.status === 401 || payload?.code === 401) {
    if (token) {
      clearSession()
      unauthorizedHandler?.()
    }
    throw new ApiError(payload?.message || '登录已过期，请重新登录', 401, 401)
  }
  if (!res.ok) {
    throw new ApiError(payload?.message || `请求失败（${res.status}）`, payload?.code, res.status)
  }
  if (!payload || typeof payload.code !== 'number') {
    throw new ApiError('接口返回格式异常', 0, res.status)
  }
  if (payload.code !== 200) {
    throw new ApiError(payload.message || '操作失败', payload.code, res.status)
  }
  return payload.data
}

export const api = {
  get: (path, query) => request(path, { query }),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  del: (path) => request(path, { method: 'DELETE' }),
}