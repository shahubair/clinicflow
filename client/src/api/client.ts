import { resolveApiBaseUrl } from './config'

const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL, import.meta.env.PROD)
const TOKEN_KEY = 'clinicflow.authToken'

export function getAuthToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function getSocketServerUrl(): string {
  return new URL(API_BASE_URL).origin
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function saveAuthToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function clearAuthToken(): void {
  sessionStorage.removeItem(TOKEN_KEY)
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body) {
    headers.set('Content-Type', 'application/json')
  }

  const token = getAuthToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  const payload: unknown = await response.json()

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearAuthToken()
      window.dispatchEvent(new Event('clinicflow:session-expired'))
    }

    const message = (
      typeof payload === 'object'
      && payload !== null
      && 'message' in payload
      && typeof payload.message === 'string'
    )
      ? payload.message
      : 'The request could not be completed.'
    throw new ApiError(message, response.status)
  }

  return payload as T
}
