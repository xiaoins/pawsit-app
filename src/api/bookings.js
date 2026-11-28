import { api } from '@/api/http'

export const getBookings = (query) => api.get('/api/bookings', query)
export const getBooking = (id) => api.get(`/api/bookings/${id}`)
export const getRecords = (id) => api.get(`/api/bookings/${id}/records`)
export const quote = (payload) => api.post('/api/bookings/quote', payload)
export const createBooking = (payload) => api.post('/api/bookings', payload)
export const payBooking = (id, channel = 'MOCK') => api.post(`/api/bookings/${id}/pay`, { channel })
export const cancelBooking = (id, reason = '') => api.post(`/api/bookings/${id}/cancel`, { reason })
export const confirmBooking = (id) => api.post(`/api/bookings/${id}/confirm`)
export const reviewBooking = (id, payload) => api.post(`/api/bookings/${id}/review`, payload)