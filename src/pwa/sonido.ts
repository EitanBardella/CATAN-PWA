// Sonidos propios, hechos en el momento con Web Audio: no hay archivos que bajar.

export type Sonido = 'dados' | 'cobro' | 'construir' | 'ladron' | 'carta' | 'comercio' | 'turno' | 'victoria' | 'chat'

let audio: AudioContext | null = null
/** El cubilete que está sonando y lo que va después. */
let tirada: { salida: GainNode; espera: ReturnType<typeof setTimeout>; siguen: readonly Sonido[] } | null = null
/** Cuándo se levanta el cubilete, en segundos: recién ahí suena y se muestra lo que trajo la tirada. */
export const SE_LEVANTA = 1.2

/** El navegador solo deja sonar después de un toque: se llama en el primero. */
export function despertarSonido(): void {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch {
    // Sin audio se juega igual.
  }
}

/** Una nota que se apaga sola, como una cuerda o una madera. */
function nota(a: AudioContext, frecuencia: number, en: number, dura: number, volumen: number, onda: OscillatorType = 'triangle', hasta = frecuencia): void {
  const t = a.currentTime + en
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = onda
  o.frequency.setValueAtTime(frecuencia, t)
  o.frequency.exponentialRampToValueAtTime(hasta, t + dura)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(volumen, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dura)
}

/** Ruido corto alrededor de un tono: un golpe seco o un roce. */
function ruido(a: AudioContext, tono: number, en: number, dura: number, volumen: number, salida: AudioNode = a.destination): void {
  const muestra = a.createBuffer(1, Math.ceil(a.sampleRate * dura), a.sampleRate)
  const datos = muestra.getChannelData(0)
  for (let i = 0; i < datos.length; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / datos.length) ** 3
  const fuente = a.createBufferSource()
  const filtro = a.createBiquadFilter()
  const g = a.createGain()
  fuente.buffer = muestra
  filtro.type = 'bandpass'
  filtro.frequency.value = tono
  g.gain.value = volumen
  fuente.connect(filtro).connect(g).connect(salida)
  fuente.start(a.currentTime + en)
}

const TOCAR: Record<Exclude<Sonido, 'dados'>, (a: AudioContext, en: number) => void> = {
  cobro(a, en) {
    nota(a, 660, en, 0.18, 0.16)
    nota(a, 880, en + 0.08, 0.25, 0.16)
  },
  construir(a, en) {
    for (const t of [0, 0.13]) {
      ruido(a, 700, en + t, 0.08, 1)
      nota(a, 190, en + t, 0.12, 0.3, 'sine', 110)
    }
  },
  ladron(a, en) {
    nota(a, 196, en, 0.3, 0.2, 'triangle', 155)
    nota(a, 147, en + 0.2, 0.45, 0.2, 'triangle', 110)
  },
  carta: (a, en) => ruido(a, 3200, en, 0.16, 0.5),
  comercio(a, en) {
    nota(a, 523, en, 0.16, 0.14)
    nota(a, 392, en + 0.1, 0.16, 0.14)
    nota(a, 523, en + 0.2, 0.22, 0.14)
  },
  /** Dos gotas, más bajas que el resto: no es algo del juego. */
  chat(a, en) {
    nota(a, 880, en, 0.09, 0.1, 'sine', 1100)
    nota(a, 1175, en + 0.09, 0.12, 0.1, 'sine')
  },
  turno(a, en) {
    nota(a, 587, en, 0.35, 0.2, 'sine')
    nota(a, 784, en + 0.16, 0.6, 0.2, 'sine')
  },
  victoria(a, en) {
    for (const [i, f] of [392, 494, 587, 784, 988].entries()) nota(a, f, en + i * 0.13, i === 4 ? 1.1 : 0.3, 0.2)
  },
}

/** Los dados contra el cuero mientras se sacude, el golpe al apoyarlo y los dados que quedan sueltos. */
function cubilete(a: AudioContext, salida: AudioNode): void {
  for (let i = 0; i < 12; i++) {
    ruido(a, 1300 + (i % 3) * 450, 0.05 + i * 0.055, 0.05, i % 2 ? 0.45 : 0.75, salida)
    if (i % 2 === 0) ruido(a, 380, 0.05 + i * 0.055, 0.09, 0.6, salida)
  }
  ruido(a, 210, 0.93, 0.2, 2.2, salida)
  ruido(a, 1700, 0.95, 0.05, 0.6, salida)
  ruido(a, 900, SE_LEVANTA, 0.14, 0.3, salida)
}

/** Corta el cubilete y pasa a lo que iba después. */
export function saltarDados(): void {
  if (!tirada) return
  const { salida, espera, siguen } = tirada
  tirada = null
  clearTimeout(espera)
  salida.disconnect()
  sonar(siguen)
}

/** Uno detrás del otro. Los dados van siempre primero, y lo demás espera a que se levante el cubilete. */
export function sonar(sonidos: readonly Sonido[]): void {
  if (audio?.state !== 'running') return
  if (sonidos[0] === 'dados') {
    saltarDados()
    const salida = audio.createGain()
    salida.connect(audio.destination)
    cubilete(audio, salida)
    const siguen = sonidos.slice(1)
    const espera = setTimeout(() => {
      tirada = null
      sonar(siguen)
    }, SE_LEVANTA * 1000)
    tirada = { salida, espera, siguen }
    return
  }
  for (const [i, s] of sonidos.entries()) if (s !== 'dados') TOCAR[s](audio, i * 0.55)
}
