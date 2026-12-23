import { vi } from 'vitest'

/** Un `localStorage` como el del navegador. `lleno`: no deja guardar. */
export function ponerDisco() {
  const datos = new Map<string, string>()
  const disco = {
    datos,
    lleno: false,
    getItem: (k: string) => datos.get(k) ?? null,
    setItem(k: string, v: string) {
      if (disco.lleno) throw new DOMException('Sin lugar', 'QuotaExceededError')
      datos.set(k, v)
    },
    removeItem: (k: string) => void datos.delete(k),
  }
  vi.stubGlobal('localStorage', disco)
  return disco
}
