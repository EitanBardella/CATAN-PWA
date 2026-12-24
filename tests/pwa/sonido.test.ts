import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** Un audio de mentira que cuenta las notas (`cobro` tiene dos) y las veces que se corta una salida. */
let notas = 0
let cortes = 0
const parametro = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }
const nodo = () => ({ gain: parametro, frequency: parametro, connect: (a: unknown) => a, disconnect: () => void cortes++, start() {}, stop() {} })
class AudioFalso {
  state = 'running'
  currentTime = 0
  sampleRate = 100
  destination = nodo()
  createGain = nodo
  createBiquadFilter = nodo
  createBufferSource = nodo
  createBuffer = (_: number, largo: number) => ({ getChannelData: () => new Float32Array(largo) })
  createOscillator = () => (notas++, nodo())
}

beforeEach(() => {
  notas = cortes = 0
  vi.useFakeTimers()
  vi.resetModules()
  vi.stubGlobal('AudioContext', AudioFalso)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function tirar() {
  const { despertarSonido, saltarDados, sonar } = await import('../../src/pwa/sonido.ts')
  despertarSonido()
  sonar(['dados', 'cobro'])
  return saltarDados
}

test('lo que trae la tirada suena recién cuando se levanta el cubilete', async () => {
  await tirar()
  vi.advanceTimersByTime(1000)
  expect(notas).toBe(0)
  vi.advanceTimersByTime(300)
  expect(notas).toBe(2)
})

test('al saltearlo se corta el cubilete y lo demás suena enseguida, una sola vez', async () => {
  const saltar = await tirar()
  saltar()
  expect([cortes, notas]).toEqual([1, 2])
  saltar()
  vi.advanceTimersByTime(5000)
  expect([cortes, notas]).toEqual([1, 2])
})
