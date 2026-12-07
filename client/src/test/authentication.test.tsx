import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { apiRequest, saveAuthToken } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { AuthProvider } from '../context/AuthProvider'
import { LoginPage } from '../pages/LoginPage'
import { RegistrationPage } from '../pages/RegistrationPage'

const currentUser = {
  id: 'user-id',
  name: 'Test Staff',
  email: 'staff@example.test',
  role: 'CLINIC_STAFF',
  clinic: {
    id: 'clinic-id',
    name: 'Test Clinic',
    address: null,
    phone: null,
    timezone: 'UTC',
  },
} as const

function response(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response)
}

function SignedInHome() {
  const { user } = useAuth()
  return <h1>Dashboard for {user?.name}</h1>
}

function AuthHarness({ initialPath = '/login' }: { initialPath?: string }) {
  return (
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegistrationPage />} />
          <Route path="/" element={<SignedInHome />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('authentication UI', () => {
  it('logs in, fetches the authenticated user, and navigates to the dashboard', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/auth/login')) return response({ token: 'test-token' })
      if (url.endsWith('/auth/me')) {
        expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-token')
        return response({ user: currentUser })
      }
      return response({ message: 'Unexpected request.' }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()

    render(<AuthHarness />)
    await user.type(screen.getByLabelText('Email address'), currentUser.email)
    await user.type(screen.getByLabelText(/Password/), 'not-a-real-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'Dashboard for Test Staff' })).toBeInTheDocument()
    expect(sessionStorage.getItem('clinicflow.authToken')).toBe('test-token')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shows login errors without navigating or persisting a token', async () => {
    const fetchMock = vi.fn(async () => response({ message: 'Email or password is incorrect.' }, 401))
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()

    render(<AuthHarness />)
    await user.type(screen.getByLabelText('Email address'), currentUser.email)
    await user.type(screen.getByLabelText('Password'), 'incorrect')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
    expect(screen.queryByRole('heading', { name: 'Dashboard for Test Staff' })).not.toBeInTheDocument()
    expect(sessionStorage.getItem('clinicflow.authToken')).toBeNull()
  })

  it('registers a clinic, fetches the authenticated user, and navigates to the dashboard', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/auth/register')) return response({ token: 'registration-token' }, 201)
      if (url.endsWith('/auth/me')) {
        expect(new Headers(init?.headers).get('Authorization')).toMatch(/^Bearer .+/)
        return response({ user: currentUser })
      }
      return response({ message: 'Unexpected request.' }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()

    render(<AuthHarness initialPath="/register" />)
    await user.type(screen.getByLabelText('Clinic name'), 'Example Clinic')
    await user.type(screen.getByLabelText('Clinic address'), '10 Test Street')
    await user.type(screen.getByLabelText('Clinic phone'), '5550100100')
    await user.type(screen.getByLabelText('Admin name'), 'Test Staff')
    await user.type(screen.getByLabelText('Admin email'), currentUser.email)
    await user.type(screen.getByLabelText(/Password/), 'not-a-real-password')
    await user.click(screen.getByRole('button', { name: 'Create clinic account' }))

    expect(await screen.findByRole('heading', { name: 'Dashboard for Test Staff' })).toBeInTheDocument()
    expect(sessionStorage.getItem('clinicflow.authToken')).toBe('registration-token')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      clinicName: 'Example Clinic',
      clinicAddress: '10 Test Street',
      clinicPhone: '5550100100',
      adminName: 'Test Staff',
      adminEmail: currentUser.email,
      password: 'not-a-real-password',
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('clears expired tokens and emits the session-expired event on an unauthorized API response', async () => {
    const listener = vi.fn()
    window.addEventListener('clinicflow:session-expired', listener)
    saveAuthToken('test-token')
    vi.stubGlobal('fetch', vi.fn(async () => response({ message: 'Session expired.' }, 401)))

    await expect(apiRequest('/dashboard')).rejects.toMatchObject({ status: 401 })
    await waitFor(() => expect(listener).toHaveBeenCalledOnce())
    expect(sessionStorage.getItem('clinicflow.authToken')).toBeNull()
    window.removeEventListener('clinicflow:session-expired', listener)
  })
})
