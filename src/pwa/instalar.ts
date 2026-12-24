import { create } from 'zustand'

/** Chrome y Edge lo mandan cuando la app se puede instalar. No está en los tipos del DOM. */
interface PedidoDeInstalar extends Event {
  prompt(): Promise<unknown>
}

export const usePwa = create<{
  /** Una versión nueva, bajada y esperando. */
  nueva: ServiceWorker | null
  pedido: PedidoDeInstalar | null
  /** Se abrió desde su ícono, no en una pestaña. */
  instalada: boolean
}>()(() => ({ nueva: null, pedido: null, instalada: false }))

/** El navegador deja usar cada pedido una sola vez. */
export async function instalar(): Promise<void> {
  const { pedido } = usePwa.getState()
  usePwa.setState({ pedido: null })
  await pedido?.prompt()
}

/** Pone en uso la versión que espera y recarga. Solo se ofrece en el inicio, donde no hay partida que cortar. */
export function actualizar(): void {
  const { nueva } = usePwa.getState()
  if (!nueva) return
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- es de las ventanas; un service worker no lo tiene
  nueva.postMessage({ type: 'SKIP_WAITING' })
}

/** Guarda la app para abrirla sin conexión. La versión nueva espera a `actualizar`, o a que se cierren todas las pestañas. */
export async function prepararPwa(): Promise<void> {
  usePwa.setState({ instalada: matchMedia('(display-mode: standalone)').matches })
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    usePwa.setState({ pedido: e as PedidoDeInstalar })
  })
  addEventListener('appinstalled', () => usePwa.setState({ pedido: null }))
  if (!import.meta.env.PROD) return
  try {
    const registro = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
    const revisar = () => {
      // Sin `controller` es la primera vez: no hay una anterior que reemplazar.
      if (registro.waiting && navigator.serviceWorker.controller) usePwa.setState({ nueva: registro.waiting })
    }
    revisar()
    registro.addEventListener('updatefound', () => registro.installing?.addEventListener('statechange', revisar))
    // Instalada puede quedar abierta varios días.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registro.update().catch(() => {}) // sin internet
    })
  } catch {
    // El navegador no deja: la app anda igual, pero solo con internet.
  }
}
