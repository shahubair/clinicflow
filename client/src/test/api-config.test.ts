import { describe, expect, it } from 'vitest'
import { resolveApiBaseUrl } from '../api/config'

describe('frontend API configuration', () => {
  it('uses localhost only for non-production builds', () => {
    expect(resolveApiBaseUrl(undefined, false)).toBe('http://localhost:3000/api')
    expect(() => resolveApiBaseUrl(undefined, true)).toThrow(
      'VITE_API_BASE_URL must be configured for production builds.',
    )
  })

  it('requires a valid HTTPS URL in production', () => {
    expect(resolveApiBaseUrl('https://api.example.test/api/', true))
      .toBe('https://api.example.test/api')
    expect(() => resolveApiBaseUrl('http://api.example.test/api', true)).toThrow(
      'VITE_API_BASE_URL must use HTTPS in production.',
    )
    expect(() => resolveApiBaseUrl('not-a-url', false)).toThrow(
      'VITE_API_BASE_URL must be an absolute HTTP(S) URL.',
    )
    expect(() => resolveApiBaseUrl('https://user:password@api.example.test/api', true)).toThrow(
      'VITE_API_BASE_URL must be an absolute HTTP(S) URL without credentials or query values.',
    )
  })
})
