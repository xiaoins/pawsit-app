import { api } from '@/api/http'

export const getMe = () => api.get('/api/users/me')
export const updateProfile = (payload) => api.put('/api/users/me', payload)
export const changePassword = (payload) => api.put('/api/users/me/password', payload)