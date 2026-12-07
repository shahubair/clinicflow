import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { subscribeToQueueRefresh } from '../api/queueRealtime'
import { AuthProvider } from '../context/AuthProvider'

const realtime = vi.hoisted(() => ({
  socketHandlers: {} as Record<string, (...args: unknown[]) => void>,
  managerHandlers: {} as Record<string, (...args: unknown[]) => void>,
  authToken: '',
  connectCalls: 0,
  disconnectCalls: 0,
}))

vi.mock('socket.io-client', () => ({
  io: (_url: string, options: { auth: { token: string } }) => {
    realtime.authToken = options.auth.token
    const socket = {
      on: (event: string, handler: (...args: unknown[]) => void) => {
        realtime.socketHandlers[event] = handler
        return socket
      },
      removeAllListeners: () => undefined,
      connect: () => { realtime.connectCalls += 1 },
      disconnect: () => { realtime.disconnectCalls += 1 },
      io: {
        on: (event: string, handler: (...args: unknown[]) => void) => {
          realtime.managerHandlers[event] = handler
        },
        removeAllListeners: () => undefined,
      },
    }
    return socket
  },
}))

function response(body: unknown) {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: async () => body,
  } as Response)
}

const currentUser = {
  id: 'staff-id',
  name: 'Test Staff',
  email: 'staff@example.test',
  role: 'CLINIC_STAFF',
  clinic: { id: 'clinic-id', name: 'Test Clinic', address: null, phone: null, timezone: 'UTC' },
}

describe('queue realtime session lifecycle', () => {
  beforeEach(() => {
    realtime.socketHandlers = {}
    realtime.managerHandlers = {}
    realtime.authToken = ''
    realtime.connectCalls = 0
    realtime.disconnectCalls = 0
    sessionStorage.clear()
  })

  it('connects once with the authenticated token and refreshes after reconnection', async () => {
    sessionStorage.setItem('clinicflow.authToken', 'socket-test-token')
    vi.stubGlobal('fetch', vi.fn(() => response({ user: currentUser })))
    const reconnected = vi.fn()
    window.addEventListener('clinicflow:socket-reconnected', reconnected)

    const view = render(<AuthProvider><div>ClinicFlow</div></AuthProvider>)
    await waitFor(() => expect(realtime.connectCalls).toBe(1))
    expect(realtime.authToken).toBe('socket-test-token')

    realtime.managerHandlers.reconnect()
    expect(reconnected).toHaveBeenCalledOnce()

    view.unmount()
    expect(realtime.disconnectCalls).toBe(1)
    window.removeEventListener('clinicflow:socket-reconnected', reconnected)
  })

  it('clears the session and disconnects when the socket reports an expired session', async () => {
    sessionStorage.setItem('clinicflow.authToken', 'expired-token')
    vi.stubGlobal('fetch', vi.fn(() => response({ user: currentUser })))
    const expired = vi.fn()
    window.addEventListener('clinicflow:session-expired', expired)

    render(<AuthProvider><div>ClinicFlow</div></AuthProvider>)
    await waitFor(() => expect(realtime.connectCalls).toBe(1))
    realtime.socketHandlers['session:expired']()

    await waitFor(() => expect(sessionStorage.getItem('clinicflow.authToken')).toBeNull())
    expect(expired).toHaveBeenCalledOnce()
    await waitFor(() => expect(realtime.disconnectCalls).toBe(1))
    window.removeEventListener('clinicflow:session-expired', expired)
  })

  it('keeps the invalid-handshake session-expired flow', async () => {
    sessionStorage.setItem('clinicflow.authToken', 'invalid-token')
    vi.stubGlobal('fetch', vi.fn(() => response({ user: currentUser })))

    render(<AuthProvider><div>ClinicFlow</div></AuthProvider>)
    await waitFor(() => expect(realtime.connectCalls).toBe(1))
    realtime.socketHandlers.connect_error({ data: { code: 'SESSION_INVALID' } })

    await waitFor(() => expect(sessionStorage.getItem('clinicflow.authToken')).toBeNull())
    await waitFor(() => expect(realtime.disconnectCalls).toBe(1))
  })

  it('refreshes queue data on socket events and focus, and removes listeners on cleanup', () => {
    const refresh = vi.fn()
    const unsubscribe = subscribeToQueueRefresh(refresh)

    window.dispatchEvent(new Event('clinicflow:queue-changed'))
    window.dispatchEvent(new Event('clinicflow:socket-reconnected'))
    window.dispatchEvent(new Event('focus'))
    expect(refresh).toHaveBeenCalledTimes(3)

    unsubscribe()
    window.dispatchEvent(new Event('clinicflow:queue-changed'))
    expect(refresh).toHaveBeenCalledTimes(3)
  })
})
