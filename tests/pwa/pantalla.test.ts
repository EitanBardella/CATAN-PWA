import { afterEach, expect, test, vi } from 'vitest'
import { mantenerDespierta } from '../../src/pwa/pantalla.ts'

afterEach(() => vi.unstubAllGlobals())
const respiro = () => new Promise<void>((r) => setImmediate(r))

function navegador(request: () => Promise<{ release(): Promise<void> }>) {
  const documento = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  vi.stubGlobal('document', documento)
  vi.stubGlobal('navigator', { wakeLock: { request } })
  return (visibilityState: string) => {
    documento.visibilityState = visibilityState
    documento.dispatchEvent(new Event('visibilitychange'))
  }
}

test('la pantalla queda encendida, se vuelve a pedir al regresar a la app y se suelta al terminar', async () => {
  const release = vi.fn(async () => {})
  const request = vi.fn(async () => ({ release }))
  const mostrar = navegador(request)
  const soltar = mantenerDespierta()
  await respiro()
  expect(request).toHaveBeenCalledTimes(1)
  mostrar('hidden')
  expect(request).toHaveBeenCalledTimes(1)
  mostrar('visible')
  await respiro()
  expect(request).toHaveBeenCalledTimes(2)
  soltar()
  expect(release).toHaveBeenCalledTimes(1)
  mostrar('visible')
  expect(request).toHaveBeenCalledTimes(2)
})

test('si se sale antes de que contesten, se suelta igual; y si el navegador se niega, no falla', async () => {
  const release = vi.fn(async () => {})
  navegador(async () => ({ release }))
  mantenerDespierta()()
  await respiro()
  expect(release).toHaveBeenCalledTimes(1)
  navegador(() => Promise.reject(new DOMException('Batería baja', 'NotAllowedError')))
  mantenerDespierta()()
  await respiro()
})
