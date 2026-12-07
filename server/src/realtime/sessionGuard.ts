export interface GuardedSocket {
  emit(event: 'session:expired'): boolean
  disconnect(close: boolean): void
  on(event: 'disconnect', listener: () => void): this
}

export function guardSocketSession(
  socket: GuardedSocket,
  expiresAt: number,
  isSessionValid: () => Promise<boolean>,
  revalidationIntervalMs = 60_000,
): () => void {
  let active = true
  let checking = false

  const cleanup = () => {
    if (!active) return
    active = false
    clearTimeout(expiryTimer)
    clearInterval(revalidationTimer)
  }

  const disconnect = (notifyClient: boolean) => {
    if (!active) return
    cleanup()
    if (notifyClient) socket.emit('session:expired')
    socket.disconnect(true)
  }

  const expiryTimer = setTimeout(() => disconnect(true), Math.max(0, expiresAt - Date.now()))
  const revalidationTimer = setInterval(() => {
    if (!active || checking) return
    checking = true
    void isSessionValid()
      .then((valid) => {
        if (!valid) disconnect(true)
      })
      .catch(() => disconnect(false))
      .finally(() => {
        checking = false
      })
  }, revalidationIntervalMs)

  socket.on('disconnect', cleanup)
  return cleanup
}
