import { api } from '@/api/http'

export const sendCode = (account, scene = 'REGISTER') => api.post('/api/auth/send-code', { account, scene })
export const login = (account, password) => api.post('/api/auth/login', { account, password })
export const loginCode = (account, code) => api.post('/api/auth/login/code', { account, code })
export const register = (payload) => api.post('/api/auth/register', payload)
export const resetPassword = (payload) => api.post('/api/auth/reset-password', payload)
export const oauthLogin = (channel, payload) => api.post(`/api/auth/login/${channel}`, payload)
