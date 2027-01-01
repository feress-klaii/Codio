import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_CODIO_API || 'http://127.0.0.1:8000',
  timeout: 23000,
})

export function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem('codio.p0.' + key)) ?? fallback }
  catch { return fallback }
}

export function saveLocal(key, data) {
  try { localStorage.setItem('codio.p0.' + key, JSON.stringify(data)) }
  catch { /* Browser storage can be disabled. Keep the session usable. */ }
}
