import { rateLimit } from 'express-rate-limit'

export interface AuthRateLimitConfig {
  loginWindowMs: number
  loginLimit: number
  registrationWindowMs: number
  registrationLimit: number
}

function readPositiveInteger(
  environment: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
): number {
  const value = environment[name]
  if (value === undefined || value.trim() === '') return fallback

  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer.`)
  }
  return parsed
}

export function readAuthRateLimitConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AuthRateLimitConfig {
  return {
    loginWindowMs: readPositiveInteger(environment, 'AUTH_LOGIN_WINDOW_MS', 15 * 60 * 1000),
    loginLimit: readPositiveInteger(environment, 'AUTH_LOGIN_LIMIT', 30),
    registrationWindowMs: readPositiveInteger(environment, 'AUTH_REGISTER_WINDOW_MS', 60 * 60 * 1000),
    registrationLimit: readPositiveInteger(environment, 'AUTH_REGISTER_LIMIT', 5),
  }
}

export function createAuthRateLimiters(config: AuthRateLimitConfig = readAuthRateLimitConfig()) {
  return {
    login: rateLimit({
      windowMs: config.loginWindowMs,
      limit: config.loginLimit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skipSuccessfulRequests: true,
      message: { message: 'Too many authentication attempts. Please try again later.' },
    }),
    registration: rateLimit({
      windowMs: config.registrationWindowMs,
      limit: config.registrationLimit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { message: 'Too many registration attempts. Please try again later.' },
    }),
  }
}
