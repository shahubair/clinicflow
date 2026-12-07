const LOCAL_API_BASE_URL = 'http://localhost:3000/api'

export function resolveApiBaseUrl(configuredUrl: string | undefined, isProduction: boolean): string {
  const value = configuredUrl?.trim() || (isProduction ? '' : LOCAL_API_BASE_URL)
  if (!value) {
    throw new Error('VITE_API_BASE_URL must be configured for production builds.')
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('VITE_API_BASE_URL must be an absolute HTTP(S) URL.')
  }

  if (
    !['http:', 'https:'].includes(url.protocol)
    || url.username
    || url.password
    || url.search
    || url.hash
  ) {
    throw new Error('VITE_API_BASE_URL must be an absolute HTTP(S) URL without credentials or query values.')
  }
  if (isProduction && url.protocol !== 'https:') {
    throw new Error('VITE_API_BASE_URL must use HTTPS in production.')
  }

  return value.replace(/\/+$/, '')
}
