import axios from 'axios'

function csrfToken(): string {
  const meta = document.querySelector('meta[name="csrf-token"]')
  return meta?.getAttribute('content') ?? ''
}

export const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = csrfToken()
  if (token) {
    config.headers = config.headers ?? {}
    ;(config.headers as Record<string, string>)['X-CSRF-Token'] = token
  }
  return config
})
