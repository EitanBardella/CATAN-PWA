import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { APP_NAME, AVISO_NO_OFICIAL } from '../src/config'
import { Inicio } from '../src/ui/screens/Inicio'

test('la portada muestra el nombre y el aviso de proyecto no oficial', () => {
  const html = renderToStaticMarkup(<Inicio />)
  expect(html).toContain(`<h1>${APP_NAME}</h1>`)
  expect(html).toContain(AVISO_NO_OFICIAL)
})
