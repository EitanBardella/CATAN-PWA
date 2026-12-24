// Sonidos propios, hechos en el momento con Web Audio: no hay archivos que bajar.

export type Sonido = 'dados' | 'cobro' | 'construir' | 'ladron' | 'carta' | 'comercio' | 'turno' | 'victoria' | 'chat'

let audio: AudioContext | null = null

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
function ruido(a: AudioContext, tono: number, en: number, dura: number, volumen: number): void {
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
  fuente.connect(filtro).connect(g).connect(a.destination)
  fuente.start(a.currentTime + en)
}

const TOCAR: Record<Sonido, (a: AudioContext, en: number) => void> = {
  dados(a, en) {
    for (const [i, t] of [0, 0.12, 0.24, 0.38, 0.52, 0.7].entries()) ruido(a, 1500 + (i % 3) * 500, en + t, 0.06, 0.9 - i * 0.1)
  },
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

/** Uno detrás del otro. */
export function sonar(sonidos: readonly Sonido[]): void {
  if (audio?.state !== 'running') return
  for (const [i, s] of sonidos.entries()) TOCAR[s](audio, i * 0.55)
}
