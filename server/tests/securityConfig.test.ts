import express from 'express'
import request from 'supertest'
import { EventEmitter } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAuthRateLimiters, readAuthRateLimitConfig } from '../src/auth/authRateLimit.js'
import { createOriginPolicy } from '../src/config/httpSecurity.js'
import { createDatabasePoolConfig } from '../src/db/databaseConfig.js'
import { guardSocketSession, type GuardedSocket } from '../src/realtime/sessionGuard.js'

describe('authentication rate limits', () => {
  it('limits failed logins without exposing account-specific details', async () => {
    const { login } = createAuthRateLimiters({
      loginWindowMs: 60_000,
      loginLimit: 2,
      registrationWindowMs: 60_000,
      registrationLimit: 2,
    })
    const app = express()
    app.post('/login', login, (_request, response) => {
      response.status(401).json({ message: 'Email or password is incorrect.' })
    })

    await request(app).post('/login').expect(401)
    await request(app).post('/login').expect(401)
    const limited = await request(app).post('/login').expect(429)
    expect(limited.body.message).toBe('Too many authentication attempts. Please try again later.')
    expect(limited.body.message).not.toContain('email')
  })

  it('limits clinic registration requests and validates configuration', async () => {
    const { registration } = createAuthRateLimiters({
      loginWindowMs: 60_000,
      loginLimit: 2,
      registrationWindowMs: 60_000,
      registrationLimit: 1,
    })
    const app = express()
    app.post('/register', registration, (_request, response) => response.sendStatus(201))

    await request(app).post('/register').expect(201)
    await request(app)
      .post('/register')
      .expect(429)
      .expect(({ body }) => {
        expect(body.message).toBe('Too many registration attempts. Please try again later.')
      })
    expect(readAuthRateLimitConfig({ AUTH_LOGIN_LIMIT: '45' }).loginLimit).toBe(45)
    expect(() => readAuthRateLimitConfig({ AUTH_LOGIN_LIMIT: '0' })).toThrow(
      'AUTH_LOGIN_LIMIT must be a positive integer.',
    )
  })
})

describe('browser origin policy', () => {
  it('allows only configured production origins and rejects localhost', () => {
    const policy = createOriginPolicy({
      NODE_ENV: 'production',
      CORS_ALLOWED_ORIGINS: 'https://clinicflow.pages.dev, https://clinic.example.com',
    })

    expect(policy.isAllowed('https://clinicflow.pages.dev')).toBe(true)
    expect(policy.isAllowed('https://clinic.example.com')).toBe(true)
    expect(policy.isAllowed('https://attacker.example')).toBe(false)
    expect(policy.isAllowed('http://localhost:5173')).toBe(false)
    expect(() => createOriginPolicy({ NODE_ENV: 'production' })).toThrow(
      'CORS_ALLOWED_ORIGINS must be configured in production.',
    )
  })

  it('allows localhost development origins without allowing arbitrary hosts', () => {
    const policy = createOriginPolicy({ NODE_ENV: 'development' })

    expect(policy.isAllowed('http://localhost:5173')).toBe(true)
    expect(policy.isAllowed('http://127.0.0.1:4173')).toBe(true)
    expect(policy.isAllowed('https://attacker.example')).toBe(false)
  })
})

describe('production PostgreSQL TLS configuration', () => {
  it('forces CA and hostname verification even when URL parameters request weaker SSL', () => {
    const config = createDatabasePoolConfig(
      {
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://db-user:db-password@db.example.test:5432/clinic?sslmode=disable&sslrootcert=untrusted.crt',
        DATABASE_CA_CERT: 'C:\\render\\supabase-ca.crt',
      },
      () => '-----BEGIN CERTIFICATE-----\ntrusted test CA\n-----END CERTIFICATE-----',
    )

    expect(config.ssl).toMatchObject({
      ca: '-----BEGIN CERTIFICATE-----\ntrusted test CA\n-----END CERTIFICATE-----',
      rejectUnauthorized: true,
    })
    expect(config.connectionString).toBe('postgresql://db-user:db-password@db.example.test:5432/clinic')
    expect(config.connectionTimeoutMillis).toBe(3000)
    expect(config.query_timeout).toBe(3000)
  })

  it('fails closed when the production CA path is absent or unreadable', () => {
    expect(() => createDatabasePoolConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://db-user:db-password@db.example.test:5432/clinic',
    })).toThrow('DATABASE_CA_CERT must identify the production PostgreSQL CA file.')
    expect(() => createDatabasePoolConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://db-user:db-password@db.example.test:5432/clinic',
      DATABASE_CA_CERT: 'C:\\render\\missing-ca.crt',
    }, () => {
      throw new Error('test certificate read failure')
    })).toThrow('The production PostgreSQL CA certificate could not be read.')
  })

  it('leaves local and test database SSL URL configuration intact', () => {
    const config = createDatabasePoolConfig({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://db-user:db-password@localhost:5432/clinic?sslmode=verify-full&sslrootcert=test-ca.crt',
    })

    expect(config.connectionString).toContain('sslmode=verify-full')
    expect(config.connectionString).toContain('sslrootcert=test-ca.crt')
    expect(config.ssl).toBeUndefined()
  })
})

describe('socket session guard', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('notifies the client and disconnects at token expiry', async () => {
    vi.useFakeTimers()
    const emitter = new EventEmitter()
    const emit = vi.spyOn(emitter, 'emit')
    const disconnect = vi.fn()
    const socket = Object.assign(emitter, { disconnect }) as GuardedSocket
    const revalidate = vi.fn(async () => true)

    guardSocketSession(socket, Date.now() + 1000, revalidate, 500)
    await vi.advanceTimersByTimeAsync(1000)

    expect(emit).toHaveBeenCalledWith('session:expired')
    expect(disconnect).toHaveBeenCalledWith(true)
    expect(revalidate).toHaveBeenCalledTimes(1)
  })

  it('disconnects invalidated users and fails closed on authorization lookup errors', async () => {
    vi.useFakeTimers()
    const emitter = new EventEmitter()
    const emit = vi.spyOn(emitter, 'emit')
    const disconnect = vi.fn()
    const socket = Object.assign(emitter, { disconnect }) as GuardedSocket
    guardSocketSession(socket, Date.now() + 60_000, async () => false, 100)

    await vi.advanceTimersByTimeAsync(100)
    expect(emit).toHaveBeenCalledWith('session:expired')
    expect(disconnect).toHaveBeenCalledWith(true)

    const errorEmitter = new EventEmitter()
    const errorEmit = vi.spyOn(errorEmitter, 'emit')
    const errorDisconnect = vi.fn()
    const errorSocket = Object.assign(errorEmitter, { disconnect: errorDisconnect }) as GuardedSocket
    guardSocketSession(errorSocket, Date.now() + 60_000, async () => {
      throw new Error('database unavailable')
    }, 100)

    await vi.advanceTimersByTimeAsync(100)
    expect(errorDisconnect).toHaveBeenCalledWith(true)
    expect(errorEmit).not.toHaveBeenCalledWith('session:expired')
  })
})
