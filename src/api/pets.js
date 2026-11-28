import { api } from '@/api/http'

export const getPets = (query) => api.get('/api/pets', query)
export const getPet = (id) => api.get(`/api/pets/${id}`)
export const createPet = (payload) => api.post('/api/pets', payload)
export const updatePet = (id, payload) => api.put(`/api/pets/${id}`, payload)
export const deletePet = (id) => api.del(`/api/pets/${id}`)