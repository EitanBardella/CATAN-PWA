import { expect, test } from '@playwright/test'
import { APP_NAME } from '../../src/config'

test('la app publicada abre bajo la ruta del repo y sin errores', async ({ page }) => {
  const errores: string[] = []
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errores.push(`${r.status()} ${r.url()}`)
  })

  await page.goto('./')
  await expect(page).toHaveTitle(APP_NAME)
  await expect(page.getByRole('heading', { name: APP_NAME })).toBeVisible()
  expect(errores).toEqual([])
})
