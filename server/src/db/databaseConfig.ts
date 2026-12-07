import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { PoolConfig } from 'pg'

const SSL_URL_PARAMETERS = [
  'ssl',
  'sslmode',
  'sslrootcert',
  'sslcert',
  'sslkey',
  'sslpassword',
  'uselibpqcompat',
]

export function createDatabasePoolConfig(
  environment: NodeJS.ProcessEnv = process.env,
  readCertificate: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): PoolConfig {
  const databaseUrl = environment.DATABASE_URL?.trim()
  if (!databaseUrl) {
    throw new Error('DATABASE_URL must be set to initialize Prisma.')
  }

  let url: URL
  try {
    url = new URL(databaseUrl)
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.')
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('DATABASE_URL must use PostgreSQL.')
  }

  const config: PoolConfig = {
    connectionString: url.toString(),
    connectionTimeoutMillis: 3000,
    query_timeout: 3000,
  }

  if (environment.NODE_ENV === 'production') {
    const certificatePath = environment.DATABASE_CA_CERT?.trim()
    if (!certificatePath) {
      throw new Error('DATABASE_CA_CERT must identify the production PostgreSQL CA file.')
    }

    let certificate: string
    try {
      certificate = readCertificate(resolve(certificatePath)).trim()
    } catch {
      throw new Error('The production PostgreSQL CA certificate could not be read.')
    }
    if (!certificate) {
      throw new Error('The production PostgreSQL CA certificate is empty.')
    }

    for (const parameter of SSL_URL_PARAMETERS) {
      url.searchParams.delete(parameter)
    }
    config.connectionString = url.toString()
    config.ssl = { ca: certificate, rejectUnauthorized: true }
  }

  return config
}
