import { defineStore } from 'pinia'
import {
  login as apiLogin,
  loginCode as apiCodeLogin,
  oauthLogin,
  register as apiRegister,
} from '@/api/auth'
import { getMe } from '@/api/users'
import { clearSession, readSession, writeSession } from '@/api/http'

const ROLE_MAP = { OWNER: 'owner', PROVIDER: 'sitter', ADMIN: 'admin' }

export const useAuthStore = defineStore('auth', {
  state: () => {
    const { token, user } = readSession()
    return { token, user }
  },
  getters: {
    isLoggedIn: (s) => Boolean(s.token && s.user),
    role: (s) => ROLE_MAP[s.user?.role] ?? 'owner',
    isSitter: (s) => s.user?.role === 'PROVIDER',
    name: (s) => s.user?.nickname ?? '',
    email: (s) => s.user?.email ?? '',
    phone: (s) => s.user?.phone ?? '',
    provider: (s) => s.user?.provider ?? null,
  },
  actions: {
    apply({ token, user }) {
      this.token = token
      this.user = user
      writeSession(token, user)
    },
    async login({ account, password }) {
      const res = await apiLogin(account, password)
      this.apply(res)
      return res.user
    },
    async loginCode({ account, code }) {
      const res = await apiCodeLogin(account, code)
      this.apply(res)
      return res.user
    },
    async register(payload) {
      const res = await apiRegister(payload)
      this.apply(res)
      return res.user
    },
    async social(channel, payload) {
      const res = await oauthLogin(channel, payload)
      this.apply(res)
      return res.user
    },
    async refresh() {
      if (!this.token) return null
      const user = await getMe()
      this.user = user
      writeSession(this.token, user)
      return user
    },
    logout() {
      this.token = ''
      this.user = null
      clearSession()
    },
  },
})