import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const TURN = { urls: 'turn:relevo.ejemplo:443?transport=tcp', username: 'u', credential: 'c' }
const URL_TURN = 'https://proveedor.ejemplo/credenciales?apiKey=x'

/** Cada prueba con el módulo recién cargado, sin lo que se guardó en otra. */
let servidoresIce: typeof import('../../src/net/turn.ts').servidoresIce
beforeEach(async () => {
  vi.resetModules()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  ;({ servidoresIce } = await import('../../src/net/turn.ts'))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})
const contesta = (datos: unknown) => {
  const pedir = vi.fn(async () => Response.json(datos))
  vi.stubGlobal('fetch', pedir)
  return pedir
}
const soloStun = (s: RTCIceServer[]) => s.every((x) => [x.urls].flat().every((u) => u.startsWith('stun:')))

test('sin configurar alcanza con la conexión directa, y no se pide nada afuera', async () => {
  const pedir = contesta([])
  expect(soloStun(await servidoresIce(''))).toBe(true)
  expect(pedir).not.toHaveBeenCalled()
})

test('acepta las dos formas de contestar de los proveedores, y la lista fija', async () => {
  contesta([TURN])
  expect(await servidoresIce(URL_TURN)).toContainEqual(TURN)
  for (const [config, datos] of [[URL_TURN, { iceServers: [TURN] }], [JSON.stringify([TURN]), null]] as const) {
    vi.resetModules()
    contesta(datos)
    expect(await (await import('../../src/net/turn.ts')).servidoresIce(config)).toContainEqual(TURN)
  }
})

test('no pide credenciales en cada reintento, pero las renueva', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const pedir = contesta([TURN])
  await servidoresIce(URL_TURN)
  await servidoresIce(URL_TURN)
  expect(pedir).toHaveBeenCalledTimes(1)
  vi.setSystemTime(Date.now() + 2 * 60 * 60_000)
  await servidoresIce(URL_TURN)
  expect(pedir).toHaveBeenCalledTimes(2)
})

test('si el proveedor falla o contesta otra cosa se sigue sin TURN, y la próxima vez se prueba de nuevo', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('sin red')))
  expect(soloStun(await servidoresIce(URL_TURN))).toBe(true)
  contesta({ error: 'Invalid API Key' })
  expect(soloStun(await servidoresIce(URL_TURN))).toBe(true)
  expect(soloStun(await servidoresIce('no es json'))).toBe(true)
  contesta([TURN])
  expect(await servidoresIce(URL_TURN)).toContainEqual(TURN)
})
