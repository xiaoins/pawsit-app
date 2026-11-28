import { api } from '@/api/http'

export const getStats = () => api.get('/api/provider/stats')
export const getBookings = (query) => api.get('/api/provider/bookings', query)
export const getBooking = (id) => api.get(`/api/provider/bookings/${id}`)
export const acceptBooking = (id) => api.post(`/api/provider/bookings/${id}/accept`)
export const rejectBooking = (id, reason = '') =>
  api.post(`/api/provider/bookings/${id}/reject`, { reason })
export const checkinBooking = (id) => api.post(`/api/provider/bookings/${id}/checkin`)
export const completeBooking = (id) => api.post(`/api/provider/bookings/${id}/complete`)
export const getRecords = (id) => api.get(`/api/provider/bookings/${id}/records`)
export const addRecord = (id, payload) => api.post(`/api/provider/bookings/${id}/records`, payload)
export const getProfile = () => api.get('/api/provider/profile')
export const saveProfile = (payload) => api.put('/api/provider/profile', payload)
export const getServices = (query) => api.get('/api/provider/services', query)
export const getVenues = (query) => api.get('/api/provider/venues', query)