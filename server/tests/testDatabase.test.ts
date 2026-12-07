import { describe, expect, it } from 'vitest'
import {
  getDedicatedTestDatabaseUrl,
  getSecureDedicatedTestDatabaseUrl,
} from './testDatabase.js'

describe('dedicated test database guard', () => {
  it('does not fall back to DATABASE_URL when no test database is configured', () => {
    expect(getDedicatedTestDatabaseUrl({
      DATABASE_URL: 'postgresql://dev:secret@localhost:5432/clinicflow_dev',
    })).toBeNull()
  })

  it('rejects a test URL pointing at the development database', () => {
    expect(() => getDedicatedTestDatabaseUrl({
      DATABASE_URL: 'postgresql://dev:secret@localhost/clinicflow_dev',
      TEST_DATABASE_URL: 'postgresql://test:secret@localhost:5432/clinicflow_dev',
    })).toThrow('TEST_DATABASE_URL must point to a database separate from DATABASE_URL.')
  })

  it('rejects the same database when the PostgreSQL URL scheme alias differs', () => {
    expect(() => getDedicatedTestDatabaseUrl({
      DATABASE_URL: 'postgresql://localhost:5432/clinicflow_dev',
      TEST_DATABASE_URL: 'postgres://localhost/clinicflow_dev',
    })).toThrow('TEST_DATABASE_URL must point to a database separate from DATABASE_URL.')
  })

  it('rejects equivalent Supabase direct and session-pooler URLs for the same project database', () => {
    expect(() => getDedicatedTestDatabaseUrl({
      DATABASE_URL: 'postgresql://postgres:dev-password@db.project-ref.supabase.co:5432/postgres',
      TEST_DATABASE_URL: 'postgres://postgres.project-ref:dev-password@aws-0-region.pooler.supabase.com:5432/postgres',
    })).toThrow('TEST_DATABASE_URL must point to a database separate from DATABASE_URL.')
  })

  it('accepts different development and test Supabase projects', () => {
    expect(getDedicatedTestDatabaseUrl({
      DATABASE_URL: 'postgresql://postgres.dev-ref@aws-0-west.pooler.supabase.com:5432/postgres',
      TEST_DATABASE_URL: 'postgresql://postgres.test-ref@aws-0-east.pooler.supabase.com:5432/postgres',
    })).not.toBeNull()
  })

  it('continues accepting separate projects after setup changes DATABASE_URL to the test URL', () => {
    const originalDatabaseUrl = process.env.DATABASE_URL
    const originalTestDatabaseUrl = process.env.TEST_DATABASE_URL
    const testDatabaseUrl = 'postgresql://postgres.test-baseline-regression@aws-0-east.pooler.supabase.com:5432/postgres'

    try {
      process.env.TEST_DATABASE_URL = testDatabaseUrl
      process.env.DATABASE_URL = testDatabaseUrl

      expect(getDedicatedTestDatabaseUrl()).toBe(testDatabaseUrl)
    } finally {
      if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL
      else process.env.DATABASE_URL = originalDatabaseUrl
      if (originalTestDatabaseUrl === undefined) delete process.env.TEST_DATABASE_URL
      else process.env.TEST_DATABASE_URL = originalTestDatabaseUrl
    }
  })

  it('rejects identical database URLs', () => {
    const databaseUrl = 'postgresql://localhost:5432/clinicflow_test'
    expect(() => getDedicatedTestDatabaseUrl({
      DATABASE_URL: databaseUrl,
      TEST_DATABASE_URL: databaseUrl,
    })).toThrow('TEST_DATABASE_URL must point to a database separate from DATABASE_URL.')
  })

  it('rejects same-project Supabase pooler URLs with different pooler hosts', () => {
    expect(() => getDedicatedTestDatabaseUrl({
      DATABASE_URL: 'postgresql://postgres.shared-ref@aws-0-west.pooler.supabase.com:5432/postgres',
      TEST_DATABASE_URL: 'postgresql://postgres.shared-ref@aws-0-east.pooler.supabase.com:5432/postgres',
    })).toThrow('TEST_DATABASE_URL must point to a database separate from DATABASE_URL.')
  })

  it('forces strict TLS using the bundled Supabase CA for the dedicated test URL', () => {
    const secureUrl = new URL(getSecureDedicatedTestDatabaseUrl({
      DATABASE_URL: 'postgresql://localhost:5432/clinicflow_dev',
      TEST_DATABASE_URL: 'postgresql://localhost:5432/clinicflow_test?sslmode=require&ssl=no-verify',
    })!)

    expect(secureUrl.searchParams.get('sslmode')).toBe('verify-full')
    expect(secureUrl.searchParams.get('sslrootcert')).toMatch(/[\\/]server[\\/]certs[\\/]prod-ca-2021\.crt$/)
    expect(secureUrl.searchParams.has('ssl')).toBe(false)
    expect(secureUrl.searchParams.has('uselibpqcompat')).toBe(false)
  })

  it.skipIf(!process.env.DATABASE_URL)('rejects the configured development URL using an equivalent connection URL', () => {
    const developmentUrl = new URL(process.env.DATABASE_URL!)
    const equivalentUrl = new URL(developmentUrl)
    equivalentUrl.protocol = developmentUrl.protocol === 'postgres:' ? 'postgresql:' : 'postgres:'
    if (!equivalentUrl.port) equivalentUrl.port = '5432'

    expect(() => getDedicatedTestDatabaseUrl({
      DATABASE_URL: process.env.DATABASE_URL,
      TEST_DATABASE_URL: equivalentUrl.toString(),
    })).toThrow('TEST_DATABASE_URL must point to a database separate from DATABASE_URL.')
  })

  it('accepts a separate test database URL', () => {
    expect(getDedicatedTestDatabaseUrl({
      DATABASE_URL: 'postgresql://dev:secret@localhost:5432/clinicflow_dev',
      TEST_DATABASE_URL: 'postgresql://test:secret@localhost:5432/clinicflow_test',
    })).toBe('postgresql://test:secret@localhost:5432/clinicflow_test')
  })
})
