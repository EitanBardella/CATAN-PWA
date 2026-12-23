import type { Browser, BrowserContext, Page, PlaywrightWorkerArgs, WebSocketRoute } from '@playwright/test'

export type Playwright = PlaywrightWorkerArgs['playwright']

/**
 * Con `PEER_REAL=1` se usa el PeerServer público y un proceso de navegador por jugador. Si no, las pruebas no dependen
 * de un servicio ajeno: `senalizar` hace de PeerServer y cada jugador es un contexto. El WebRTC es de verdad siempre.
 */
export const REAL = !!process.env['PEER_REAL']

type Clientes = Map<string, WebSocketRoute>

const sinInternet = new WeakSet<BrowserContext>()
/** Mientras tanto, ese dispositivo no puede volver a conectarse. No corta lo que ya está conectado: para eso, `cortar`. */
export async function dejarSinInternet(page: Page, si: boolean) {
  const contexto = page.context()
  if (si) sinInternet.add(contexto)
  else sinInternet.delete(contexto)
  await contexto.setOffline(si)
}

/** Lo mínimo del protocolo de PeerServer: anotarse y pasar mensajes de un id a otro. */
const senalizar = (contexto: BrowserContext, clientes: Clientes) =>
  contexto.routeWebSocket(/0\.peerjs\.com/, (ws) => {
    if (sinInternet.has(contexto)) return void ws.close()
    const id = new URL(ws.url()).searchParams.get('id')!
    if (clientes.has(id)) return ws.send(JSON.stringify({ type: 'ID-TAKEN' }))
    clientes.set(id, ws)
    ws.send(JSON.stringify({ type: 'OPEN' }))
    ws.onMessage((texto) => {
      const m = JSON.parse(String(texto)) as { type: string; dst?: string }
      if (!m.dst) return
      const destino = clientes.get(m.dst)
      if (destino) destino.send(JSON.stringify({ ...m, src: id }))
      else ws.send(JSON.stringify({ type: 'EXPIRE', src: m.dst }))
    })
    ws.onClose(() => void clientes.delete(id))
  })

/** Guarda todo lo que llega por WebRTC, tal como viaja. */
const espiar = (page: Page) =>
  page.addInitScript(() => {
    const llegado: string[] = []
    const canales: RTCDataChannel[] = []
    Object.assign(window, { llegado, canales })
    const original = RTCDataChannel.prototype.addEventListener
    RTCDataChannel.prototype.addEventListener = function (this: RTCDataChannel, tipo: string, ...resto: unknown[]) {
      if (tipo === 'message') {
        canales.push(this)
        original.call(this, 'message', (e) => llegado.push((e as MessageEvent<string>).data))
      }
      return Reflect.apply(original, this, [tipo, ...resto])
    } as typeof original
  })
export const leLlego = (page: Page) => page.evaluate(() => (window as unknown as { llegado: string[] }).llegado)

/** Corta la conexión de esa pantalla, como si se hubiera caído la red. */
export const cortar = (page: Page) =>
  page.evaluate(() => {
    for (const c of (window as unknown as { canales: RTCDataChannel[] }).canales) c.close()
  })

/** Lo que mande esa pantalla por la conexión de ahora se pierde, como cuando la red ya no anda pero todavía no se notó. */
export const perderLoQueManda = (page: Page) =>
  page.evaluate(() => {
    for (const c of (window as unknown as { canales: RTCDataChannel[] }).canales) c.send = () => {}
  })

/** Prohíbe la conexión directa, como dos redes que no se dejan ver entre sí: solo queda el TURN, si `conTurn`. */
export const aislar = (page: Page, conTurn = false) =>
  page.addInitScript((usarlo) => {
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(config?: RTCConfiguration) {
        super({ ...(usarlo && config), iceTransportPolicy: 'relay' })
      }
    }
  }, conTurn)

export async function abrirNavegadores(playwright: Playwright, browser: Browser, cuantos: number) {
  const clientes: Clientes = new Map()
  const { defaultBrowserType: _, ...celular } = playwright.devices['Pixel 7']!
  const propios: Browser[] = []
  const paginas: Page[] = []
  for (let i = 0; i < cuantos; i++) {
    if (REAL) propios.push(await playwright.chromium.launch())
    const contexto = await (propios[i] ?? browser).newContext({
      ...celular,
      baseURL: 'http://localhost:4173/CATAN-PWA/',
      reducedMotion: 'reduce',
    })
    if (!REAL) {
      await senalizar(contexto, clientes)
      // Ni el TURN configurado en el build: lo prueba `turn.spec.ts`.
      await contexto.route((url) => url.hostname !== 'localhost', (r) => r.abort())
    }
    const page = await contexto.newPage()
    await espiar(page)
    paginas.push(page)
  }
  return {
    paginas,
    cerrar: () => Promise.all(REAL ? propios.map((b) => b.close()) : paginas.map((p) => p.context().close())),
  }
}
