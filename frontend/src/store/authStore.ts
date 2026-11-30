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
  salesRep?: {
    id: string
    repCode: string
    fullName: string
    status: string
  }
}

interface AuthState {
  user: User | null
  token: string | null
  loading: boolean
  login: (identifier: string, password: string) => Promise<User>
  logout: () => Promise<void>
  loadMe: () => Promise<void>
}

// Prevent concurrent duplicate calls to /auth/me (e.g. React StrictMode double-invoke)
let _loadMeInFlight: Promise<void> | null = null

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('accessToken'),
  loading: false,

  login: async (identifier, password) => {
    set({ loading: true, user: null })
    sessionStorage.clear()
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
    sessionStorage.clear()
    _loadMeInFlight = null
    set({ user: null, token: null })
    window.location.href = '/login'
  },

  loadMe: async () => {
    const token = localStorage.getItem('accessToken')
    if (!token) return
    // De-duplicate: if a request is already in flight, await it instead of firing another
    if (_loadMeInFlight) return _loadMeInFlight
    _loadMeInFlight = api.get('/auth/me')
      .then(({ data }) => { set({ user: data.data }) })
      .catch(() => {
        localStorage.removeItem('accessToken')
        set({ user: null, token: null })
      })
      .finally(() => { _loadMeInFlight = null })
    return _loadMeInFlight
  },
}))
