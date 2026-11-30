import axios from 'axios'

const portalApi = axios.create({
  baseURL: '/api/v1/portal',
})

portalApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('portal_access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

portalApi.interceptors.response.use(
  (res) => {
    // Auto-unwrap the global { success, data, message } envelope so callers get
    // res.data === the actual payload (not the wrapper).
    if (
      res.data &&
      typeof res.data === 'object' &&
      'success' in res.data &&
      'data' in res.data
    ) {
      res.data = res.data.data
    }
    return res
  },
  async (err) => {
    if (err.response?.status === 401 && !err.config._retry) {
      err.config._retry = true
      try {
        const refreshToken = localStorage.getItem('portal_refresh_token')
        const res = await axios.post('/api/v1/portal/auth/refresh', { refreshToken })
        // Backend wraps: { success, data: { accessToken, refreshToken } }
        const payload = res.data?.data ?? res.data
        localStorage.setItem('portal_access_token', payload.accessToken)
        err.config.headers.Authorization = `Bearer ${payload.accessToken}`
        return portalApi(err.config)
      } catch {
        localStorage.removeItem('portal_access_token')
        localStorage.removeItem('portal_refresh_token')
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default portalApi
