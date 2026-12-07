export function subscribeToQueueRefresh(refresh: () => void): () => void {
  window.addEventListener('clinicflow:queue-changed', refresh)
  window.addEventListener('clinicflow:socket-reconnected', refresh)
  window.addEventListener('focus', refresh)

  return () => {
    window.removeEventListener('clinicflow:queue-changed', refresh)
    window.removeEventListener('clinicflow:socket-reconnected', refresh)
    window.removeEventListener('focus', refresh)
  }
}
