import 'dotenv/config'
import { config } from 'dotenv'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

config({ path: '.env.test', override: false })

const originalDevelopmentDatabaseUrl = process.env.DATABASE_URL?.trim()

const testDatabaseCaPath = fileURLToPath(
  new URL('../certs/prod-ca-2021.crt', import.meta.url),
)

function supabaseProjectReference(url: URL): string | null {
  const directHost = url.hostname.match(/^db\.([^.]+)\.supabase\.co$/i)
  if (directHost) return directHost[1].toLowerCase()

  if (!url.hostname.endsWith('.pooler.supabase.com')) return null
  const poolerUser = decodeURIComponent(url.username).match(/^postgres\.([^.]+)$/i)
  return poolerUser?.[1].toLowerCase() ?? null
}

function databasePath(url: URL): string {
  try {
    return decodeURIComponent(url.pathname)
  } catch {
    throw new Error('Database URL must contain a valid encoded database path.')
  }
}

export function getDedicatedTestDatabaseUrl(
  environment: NodeJS.ProcessEnv = process.env,
): string | null {
  const testDatabaseUrl = environment.TEST_DATABASE_URL?.trim()
  if (!testDatabaseUrl) return null

  let testUrl: URL
  try {
    testUrl = new URL(testDatabaseUrl)
  } catch {
    throw new Error('TEST_DATABASE_URL must be a valid PostgreSQL connection URL.')
  }
  if (!['postgres:', 'postgresql:'].includes(testUrl.protocol)) {
    throw new Error('TEST_DATABASE_URL must use PostgreSQL.')
  }

  const developmentDatabaseUrl = environment === process.env
    ? originalDevelopmentDatabaseUrl
    : environment.DATABASE_URL?.trim()
  if (developmentDatabaseUrl) {
    let developmentUrl: URL
    try {
      developmentUrl = new URL(developmentDatabaseUrl)
    } catch {
      throw new Error('DATABASE_URL is not a valid connection URL.')
    }

    const port = (url: URL) => url.port || '5432'
    const sameEndpoint = testUrl.hostname === developmentUrl.hostname
      && port(testUrl) === port(developmentUrl)
      && databasePath(testUrl) === databasePath(developmentUrl)
    const testProjectRef = supabaseProjectReference(testUrl)
    const developmentProjectRef = supabaseProjectReference(developmentUrl)
    const sameSupabaseProjectDatabase = testProjectRef !== null
      && testProjectRef === developmentProjectRef
      && databasePath(testUrl) === databasePath(developmentUrl)
    if (sameEndpoint || sameSupabaseProjectDatabase) {
      throw new Error('TEST_DATABASE_URL must point to a database separate from DATABASE_URL.')
    }
  }

  return testDatabaseUrl
}

export function getSecureDedicatedTestDatabaseUrl(
  environment: NodeJS.ProcessEnv = process.env,
): string | null {
  const testDatabaseUrl = getDedicatedTestDatabaseUrl(environment)
  if (!testDatabaseUrl) return null
  if (!existsSync(testDatabaseCaPath)) {
    throw new Error('The Supabase CA certificate required for test database TLS is missing.')
  }

  const secureUrl = new URL(testDatabaseUrl)
  secureUrl.searchParams.delete('ssl')
  secureUrl.searchParams.delete('uselibpqcompat')
  secureUrl.searchParams.set('sslmode', 'verify-full')
  secureUrl.searchParams.set('sslrootcert', testDatabaseCaPath)
  return secureUrl.toString()
}
