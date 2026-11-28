import { api } from '@/api/http'

export const getServices = (query) => api.get('/api/public/services', query)
export const getService = (id) => api.get(`/api/public/services/${id}`)
export const getAvailability = (id, query) => api.get(`/api/public/services/${id}/availability`, query)
export const getProviders = (query) => api.get('/api/public/providers', query)
export const getProvider = (userId) => api.get(`/api/public/providers/${userId}`)
export const getVenues = (query) => api.get('/api/public/venues', query)
export const getVenue = (id) => api.get(`/api/public/venues/${id}`)
export const getReviews = (query) => api.get('/api/public/reviews', query)