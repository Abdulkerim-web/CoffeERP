import { create } from 'zustand'
import portalApi from '../lib/api'

interface PortalUser {
  id: string
  name: string
  email: string
  role: string
  status: string
  customerId: string | null
  customerName: string | null
}

interface PortalAuthState {
  user: PortalUser | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  loadProfile: () => Promise<void>
}

export const usePortalAuth = create<PortalAuthState>((set) => ({
  user: null,
  token: localStorage.getItem('portal_access_token'),
  loading: false,

  login: async (email, password) => {
    set({ loading: true })
    try {
      const { data } = await portalApi.post('/auth/login', { email, password })
      // portalApi interceptor auto-unwraps { success, data: payload } → data is now the payload
      localStorage.setItem('portal_access_token', data.accessToken)
      localStorage.setItem('portal_refresh_token', data.refreshToken)
      set({ token: data.accessToken, user: data.user, loading: false })
    } catch (err) {
      set({ loading: false })
      throw err
    }
  },

  logout: async () => {
    try {
      const refreshToken = localStorage.getItem('portal_refresh_token')
      await portalApi.post('/auth/logout', { refreshToken })
    } catch {}
    localStorage.removeItem('portal_access_token')
    localStorage.removeItem('portal_refresh_token')
    set({ user: null, token: null })
    window.location.href = '/login'
  },

  loadProfile: async () => {
    const token = localStorage.getItem('portal_access_token')
    if (!token) return
    try {
      const { data } = await portalApi.get('/profile')
      // portalApi interceptor auto-unwraps → data is the actual profile object
      set({
        user: {
          id: data.id,
          name: data.name,
          email: data.email,
          role: data.role,
          status: data.status,
          customerId: data.portal_customer_id,
          customerName: data.portal_customer?.name ?? null,
        },
      })
    } catch {
      localStorage.removeItem('portal_access_token')
      set({ user: null, token: null })
    }
  },
}))
