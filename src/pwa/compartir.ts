import { APP_NAME } from '../config.ts'

/** Con la hoja del celular si la hay; si no, copia el enlace. Devuelve qué hizo. */
export async function compartir(enlace: string): Promise<'compartido' | 'copiado' | 'nada'> {
  try {
    if (navigator.share) {
      await navigator.share({ title: APP_NAME, text: `Entrá a mi partida de ${APP_NAME}:`, url: enlace })
      return 'compartido'
    }
    await navigator.clipboard.writeText(enlace)
    return 'copiado'
  } catch {
    return 'nada' // canceló, o el navegador no deja: el enlace está a la vista
  }
}
