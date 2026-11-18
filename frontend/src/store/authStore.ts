import { create } from 'zustand'
import api from '../lib/api'

interface User {
  id: string
  name: string
  email: string
  role: string
  employeeId: string
  department: string
  avatarColor: string
}

interface AuthState {
  user: User | null
  token: string | null
  loading: boolean
  login: (identifier: string, password: string) => Promise<User>
  logout: () => Promise<void>
  loadMe: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('accessToken'),
  loading: false,

  login: async (identifier, password) => {
    set({ loading: true })
    try {
      const { data } = await api.post('/auth/login', { identifier, password })
      const { accessToken, user } = data.data
      localStorage.setItem('accessToken', accessToken)
      set({ token: accessToken, user, loading: false })
      return user
    } catch (err) {
      set({ loading: false })
      throw err
    }
  },

  logout: async () => {
    try { await api.post('/auth/logout') } catch {}
    localStorage.removeItem('accessToken')
    set({ user: null, token: null })
    window.location.href = '/login'
  },

  loadMe: async () => {
    const token = localStorage.getItem('accessToken')
    if (!token) return
    try {
      const { data } = await api.get('/auth/me')
      set({ user: data.data })
    } catch {
      localStorage.removeItem('accessToken')
      set({ user: null, token: null })
    }
  },
}))
