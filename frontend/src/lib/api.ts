import axios from 'axios'

const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  // 20-second timeout — prevents indefinite hanging requests
  timeout: 20000,
})

// ── In-flight request deduplication ──────────────────────────────────────────
// Prevents duplicate simultaneous GET calls to the same URL (common with
// React StrictMode double-invoke and multiple components loading shared data).
const _inFlight = new Map<string, Promise<any>>()

const _originalGet = api.get.bind(api)
api.get = (url: string, config?: any) => {
  const key = url + JSON.stringify(config?.params ?? '')
  if (_inFlight.has(key)) return _inFlight.get(key)!
  const req = _originalGet(url, config).finally(() => _inFlight.delete(key))
  _inFlight.set(key, req)
  return req
}

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401 && !err.config._retry) {
      err.config._retry = true
      try {
        const { data } = await axios.post('/api/v1/auth/refresh', {}, { withCredentials: true })
        localStorage.setItem('accessToken', data.data.accessToken)
        err.config.headers.Authorization = `Bearer ${data.data.accessToken}`
        return api(err.config)
      } catch {
        localStorage.removeItem('accessToken')
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default api
