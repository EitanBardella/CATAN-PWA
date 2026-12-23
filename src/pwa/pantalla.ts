/** Evita que se apague la pantalla. Devuelve cómo dejar de hacerlo. Si el navegador no puede, no pasa nada. */
export function mantenerDespierta(): () => void {
  let activa = true
  let bloqueo: WakeLockSentinel | null = null
  const pedir = async () => {
    if (!activa || document.visibilityState !== 'visible') return
    try {
      const nuevo = await navigator.wakeLock.request('screen')
      if (activa) bloqueo = nuevo
      else await nuevo.release()
    } catch {
      // No lo tiene, o no quiere por batería baja.
    }
  }
  // El navegador lo suelta solo cada vez que la app deja de verse.
  document.addEventListener('visibilitychange', pedir)
  void pedir()
  return () => {
    activa = false
    document.removeEventListener('visibilitychange', pedir)
    void bloqueo?.release()
  }
}
