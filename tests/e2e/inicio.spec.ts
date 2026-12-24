import { expect, test } from '@playwright/test'
import { abrirLocal } from './ayuda.ts'

test('no se puede empezar con nombres repetidos, tampoco con el que se pone solo', async ({ page }) => {
  await abrirLocal(page)
  const empezar = page.getByRole('button', { name: 'Empezar partida' })
  const nombre = (n: number) => page.getByLabel(`Nombre del jugador ${n}`)

  await nombre(1).fill('Ana')
  await nombre(3).fill(' ana ')
  await empezar.click()
  await expect(page.getByRole('alert')).toContainText('ana')
  await expect(empezar).toBeVisible()

  await nombre(3).fill('Jugador 2')
  await empezar.click()
  await expect(page.getByRole('alert')).toContainText('Jugador 2')

  await nombre(3).fill('Caro')
  await empezar.click()
  await expect(page.getByRole('heading', { name: '¿Quién empieza?' })).toBeVisible()
})
