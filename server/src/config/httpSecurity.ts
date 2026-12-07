const LOCAL_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i

export interface OriginPolicy {
  allowedOrigins: string[]
  isAllowed(origin: string | undefined): boolean
}

export function createOriginPolicy(environment: NodeJS.ProcessEnv = process.env): OriginPolicy {
  const isProduction = environment.NODE_ENV === 'production'
  const configuredOrigins = (environment.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  const normalizedOrigins = configuredOrigins.map((origin) => {
    let parsed: URL
    try {
      parsed = new URL(origin)
    } catch {
      throw new Error('CORS_ALLOWED_ORIGINS must contain valid origins.')
    }

    if (
      !['http:', 'https:'].includes(parsed.protocol)
      || parsed.origin !== origin
      || parsed.username
      || parsed.password
      || parsed.pathname !== '/'
      || parsed.search
      || parsed.hash
    ) {
      throw new Error('CORS_ALLOWED_ORIGINS must contain valid origins.')
    }
    if (isProduction && LOCAL_ORIGIN.test(parsed.origin)) {
      throw new Error('CORS_ALLOWED_ORIGINS must not include localhost in production.')
    }
    return parsed.origin
  })

  if (isProduction && normalizedOrigins.length === 0) {
    throw new Error('CORS_ALLOWED_ORIGINS must be configured in production.')
  }

  const allowedOrigins = [...new Set(normalizedOrigins)]
  return {
    allowedOrigins,
    isAllowed(origin) {
      if (!origin) return true
      if (allowedOrigins.includes(origin)) return true
      return !isProduction && LOCAL_ORIGIN.test(origin)
    },
  }
}
