import { api, API_BASE, getToken, ApiError } from '@/api/http'

export const getStatistics = () => api.get('/api/admin/statistics')

export const getUsers = (query) => api.get('/api/admin/users', query)
export const setUserStatus = (id, status) => api.put(`/api/admin/users/${id}/status`, { status })
export const createUser = (payload) => api.post('/api/admin/users', payload)
export const updateUser = (id, payload) => api.put(`/api/admin/users/${id}`, payload)
export const deleteUser = (id) => api.del(`/api/admin/users/${id}`)

export const getProviders = (query) => api.get('/api/admin/providers', query)
export const auditProvider = (userId, payload) => api.post(`/api/admin/providers/${userId}/audit`, payload)

export const getVenues = (query) => api.get('/api/admin/venues', query)
export const setVenueStatus = (id, status) =>
  api.put(`/api/admin/venues/${id}/status?status=${encodeURIComponent(status)}`)
export const createVenue = (payload) => api.post('/api/admin/venues', payload)
export const updateVenue = (id, payload) => api.put(`/api/admin/venues/${id}`, payload)
export const deleteVenue = (id) => api.del(`/api/admin/venues/${id}`)

export const getServices = (query) => api.get('/api/admin/services', query)
export const createService = (payload) => api.post('/api/admin/services', payload)
export const updateService = (id, payload) => api.put(`/api/admin/services/${id}`, payload)
export const deleteService = (id) => api.del(`/api/admin/services/${id}`)

export const getOrders = (query) => api.get('/api/admin/bookings', query)
export const cancelOrder = (id, reason = '') => api.post(`/api/admin/bookings/${id}/cancel`, { reason })

export async function downloadOrders(query = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value)
  }
  const qs = params.toString()
  let res
  try {
    res = await fetch(`${API_BASE}/api/admin/bookings/export${qs ? `?${qs}` : ''}`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    })
  } catch {
    throw new ApiError('无法连接后端服务', 0, 0)
  }
  if (!res.ok) {
    let message = `导出失败（${res.status}）`
    try {
      const payload = await res.json()
      message = payload?.message || message
    } catch {
      /* ignore */
    }
    throw new ApiError(message, res.status, res.status)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '')
  link.href = url
  link.download = `pawsit-orders-${stamp}.xlsx`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return blob.size
}
