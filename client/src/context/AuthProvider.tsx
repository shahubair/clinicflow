import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { io } from 'socket.io-client'
import { apiRequest, clearAuthToken, getAuthToken, getSocketServerUrl, saveAuthToken } from '../api/client'
import { AuthContext, type AuthUser, type RegistrationDetails } from './AuthContext'

interface TokenResponse {
  token: string
}

interface CurrentUserResponse {
  user: AuthUser
}

const TOKEN_KEY = 'clinicflow.authToken'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(sessionStorage.getItem(TOKEN_KEY)))

  useEffect(() => {
    const handleSessionExpired = () => {
      clearAuthToken()
      setUser(null)
      setIsLoading(false)
    }
    window.addEventListener('clinicflow:session-expired', handleSessionExpired)

    if (sessionStorage.getItem(TOKEN_KEY)) {
      apiRequest<CurrentUserResponse>('/auth/me')
        .then(({ user: currentUser }) => setUser(currentUser))
        .catch(() => {
          setUser(null)
        })
        .finally(() => setIsLoading(false))
    }

    return () => {
      window.removeEventListener('clinicflow:session-expired', handleSessionExpired)
    }
  }, [])

  useEffect(() => {
    if (!user) return
    const token = getAuthToken()
    if (!token) return

    const socket = io(getSocketServerUrl(), {
      auth: { token },
      autoConnect: false,
      reconnection: true,
    })
    socket.on('queue:changed', () => {
      window.dispatchEvent(new Event('clinicflow:queue-changed'))
    })
    socket.io.on('reconnect', () => {
      window.dispatchEvent(new Event('clinicflow:socket-reconnected'))
    })
    socket.on('session:expired', () => {
      window.dispatchEvent(new Event('clinicflow:session-expired'))
    })
    socket.on('connect_error', (error) => {
      const data = error.data
      if (typeof data === 'object' && data !== null && 'code' in data && data.code === 'SESSION_INVALID') {
        window.dispatchEvent(new Event('clinicflow:session-expired'))
      }
    })
    socket.connect()

    return () => {
      socket.removeAllListeners()
      socket.io.removeAllListeners()
      socket.disconnect()
    }
  }, [user])

  const completeAuthentication = useCallback(async (path: string, body: object) => {
    const { token } = await apiRequest<TokenResponse>(path, {
      method: 'POST',
      body: JSON.stringify(body),
    })
    saveAuthToken(token)
    const { user: authenticatedUser } = await apiRequest<CurrentUserResponse>('/auth/me')
    setUser(authenticatedUser)
  }, [])

  const login = useCallback(
    (email: string, password: string) => completeAuthentication('/auth/login', { email, password }),
    [completeAuthentication],
  )

  const register = useCallback(
    (details: RegistrationDetails) => completeAuthentication('/auth/register', details),
    [completeAuthentication],
  )

  const logout = useCallback(() => {
    clearAuthToken()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout }),
    [user, isLoading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
