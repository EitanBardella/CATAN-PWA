# CATAN PWA: reglas de trabajo

PWA para partidas privadas de 3 a 6 amigos, P2P y sin servidor de juego. El plan está en `docs/plan.md`, las reglas del juego en `docs/reglas.md` y los prompts de cada fase en `docs/prompts.md`.

**Estado:** Fase 5 (pulido) hecha en código: arte ilustrado propio, sonido, animaciones, avisos, chat, reacciones, temporizador, estadísticas, manual e instalación como PWA. Con eso está completa la primera versión, sin publicar. Falta probar con personas: que un amigo nuevo juegue sin que le expliquen nada (criterio de la Fase 5), partidas de 4 y de 6 entre redes distintas (Fase 3) y bloquear la pantalla de un celular en pleno turno. También elegir proveedor de TURN (`docs/turn.md`; sin tarjeta). Después sigue la Fase 6 (Navegantes). No quedan dudas de reglas abiertas.

## Cómo se trabaja

- Una fase por vez. No se adelanta trabajo de otra ni se avanza sin cumplir su criterio (tabla “Hoja de ruta” del plan).
- `docs/reglas.md` manda sobre el plan y sobre la memoria. Si falta un caso, se busca en el reglamento oficial; si no está, se anota como duda y se pregunta. No se inventan reglas.
- Las pruebas del motor se escriben antes que la regla y citan su código: `test('PROD-3: …')`.
- Un bug se reproduce primero con una prueba (semilla + lista de acciones).
- Al cerrar una fase se actualizan este archivo y el estado de arriba.
- Las dependencias se instalan en la fase que las usa, con versión exacta.

## Ponytail

El proyecto usa el plugin [ponytail](https://github.com/DietrichGebert/ponytail) (en `.claude/settings.json`): la solución más chica que resuelva todo el pedido.

- Al terminar cada prompt, además de lo que se hizo, la respuesta cierra con un apartado **“Con ponytail”**: qué se consiguió al aplicarlo (qué se reutilizó, qué código o dependencia se evitó, qué se simplificó o borró) y qué se omitió.
- Solo hechos comprobables. No se inventan porcentajes ni líneas o tokens “ahorrados”: no hay versión sin ponytail para comparar. Si no aportó nada, se dice.
- Si choca con este archivo o con `docs/reglas.md`, mandan estos. En particular, no recorta las pruebas del motor ni los casos de reglas.

## Arquitectura

- `src/engine/`: funciones puras. No importa nada del resto ni paquetes externos. Sin reloj, red, DOM ni `Math.random`: el azar sale del generador con semilla guardado en el estado. Lo controlan `.oxlintrc.json` y `tsconfig.engine.json`; no se desactivan esas reglas.
  - `index.ts` es la única entrada (`createGame`, `apply`, `viewFor`, `legalActions`). `base.ts` y `cinco-seis.ts` son módulos (`RuleModule` en `tipos.ts`); el posterior reemplaza acciones y fases del anterior.
  - Cada acción tiene `candidatas`, `validar` y `aplicar`. `legalActions` usa el mismo `validar` que `apply`: una regla se escribe una sola vez.
  - `apply` copia el estado en `borrador`. Un campo nuevo que se modifique en el lugar se agrega ahí.
  - Las ofertas pasan por `verOfertas`: cada jugador recibe solo la suya y las que puede responder (COM-10).
  - Lo secreto de un evento va en `secreto`. A un jugador se le mandan los eventos de su vista, nunca los que devuelve `apply`.
- `src/net/`: transporte (memoria y PeerJS), protocolo, anfitrión e invitado. Todo mensaje entrante se valida.
  - Un campo nuevo de `PlayerView`, `Action` o `Evento` se agrega también en `protocolo.ts`: si no, se pierde en el camino. Lo controla `tests/net/privacidad.ts`.
  - Si cambian los mensajes o las reglas, se sube `VERSION`.
  - Una acción pensada en un turno anterior se rechaza (`inicioDelTurno`), y un “listo” para otras opciones no cuenta (`revision`).
  - Al reconectarse no se espera la respuesta de lo que se mandó por la conexión anterior (`pendiente`).
  - Quien hospeda también juega a través de un `Invitado`, enlazado a su propio anfitrión: su pantalla solo recibe su vista.
  - `anfitrion.ts` llama a `guardar` antes de mandar nada: lo que alguien vio ya está guardado. Un dato nuevo que haga falta para seguir va en `Arbitro`.
  - Lo guardado con otra `VERSION` se descarta. Si cambia la forma de `GameState` o de `Arbitro`, también se sube.
  - El temporizador es de la sala y no del motor, que no tiene reloj. Lo lleva el anfitrión y solo avisa.
  - En el sorteo (PREP-1), por quien se quedó sin conexión tira el anfitrión a los 12 segundos. En ninguna otra fase juega por nadie.
  - El chat tampoco es del motor. Los límites están en `CHAT` (`protocolo.ts`): los cuida cada dispositivo, que explica el motivo, y los repite el anfitrión. Los mensajes van en `Arbitro`.
  - `turn.ts` no depende de un proveedor (`VITE_TURN`) y nunca falla: sin TURN se intenta la conexión directa.
- `src/store/`: puente entre red e interfaz. `mesa.ts` tiene lo que ve la interfaz y la partida en un solo celular; `sala.ts`, la online. `mesa.enLinea` falta si se juega en un solo celular.
  - Online, `enviar` devuelve si se mandó, no si se aceptó: el motivo de un rechazo llega después, como aviso.
  - `guardado.ts` es el único que usa `localStorage`: lo que se estaba jugando (uno solo por navegador), el token del dispositivo, y si suenan el juego y el chat y si vibra. Dos pestañas del mismo navegador comparten las dos cosas: para probar con varios jugadores, ventanas de incógnito o navegadores distintos.
  - `pausar` sale al menú con la partida guardada; `salir` la abandona y la borra. Si pausa quien hospeda, no manda `bye`: para los demás es un corte (`SE_CORTO`) y vuelven solos cuando vuelve.
  - `sala.ts` reintenta solo si el motivo es `SE_CORTO`. Con los demás (sala cerrada, otra pestaña) decide la persona.
- `src/ui/`: React. Nunca modifica el estado del juego, solo envía intenciones (`enviar`) y muestra el motivo que devuelve el motor si no se puede.
  - `board/geometria.ts` calcula posiciones y zoom, sin dibujar. `textos.ts` tiene cómo se nombra cada cosa.
  - Los dibujos están una sola vez en `arte.ts`, como texto SVG; `dibujos.tsx` los hace componentes y `board/paisaje.ts` arma el fondo. `Isla.tsx` muestra ese fondo como imagen: dibujado directo, el zoom se traba en un celular. `Piezas.tsx` va aparte porque también arma los diagramas del manual.
  - `usePc.ts` dice si la pantalla es de PC, con la misma medida que los estilos. En PC el manual es un libro (`manual/Libro.tsx`) y el chat se suma al panel; en un celular, el manual es una hoja y el chat reemplaza el panel sin cambiarle el alto.
  - Una tablet vertical (700 px o más) es el celular agrandado: `--escala` (`global.css`) agranda con `zoom` todo menos el tablero. Lo que se cambie en el celular sale solo ahí. Quien mida algo de adentro de esas zonas, que pase por `caja` (`Cobros.tsx`).
  - `useTabletApaisada` es para las táctiles casi cuadradas: el tablero y una sola columna. Una más larga usa las tres columnas de PC. El chat reemplaza el panel, como en un celular. Las medidas de prueba están en `TABLETS` (`tests/e2e/ayuda.ts`).
  - Ajustes (`panels/Ajustes.tsx`, el engranaje) es el único lugar para el sonido y la vibración, y desde ahí se abre el manual en la sección de lo que se está haciendo. La versión que muestra sale del último commit (`vite.config.ts`). `pwa/vibrar.ts` dice si el equipo puede vibrar y cómo se siente cada aviso.
  - `atras.ts` maneja el botón y el gesto “atrás”. No se pueden cancelar: gastan pasos propios del historial, que se agregan recién cuando la persona toca algo, porque los navegadores saltean los demás. Lo que se abra encima y tenga que cerrarse con “atrás” llama a `useAtras`; `Dialogo` ya lo hace. Antes del primer toque no se puede frenar, y en un iPhone tampoco el gesto de ir al inicio.
  - El libro mide cada sección y arma las páginas: junta las cortas y reparte parejo las largas. Al cambiar el texto o un dibujo no hay nada que acomodar a mano; `tests/e2e/manual-paginas.spec.ts` recorre todas las páginas, en PC y en celular.
  - `Hoja.tsx` pone el marco de madera a todas las hojas; `Dialogo` es lo mismo sin marco, para el libro.
  - `useTirada.ts` lleva los pasos del cubilete en cada tirada, también en las del sorteo. Mientras se sacude, `Partida` muestra la mesa de antes de tirar y bloquea con `inert` el panel y las hojas, porque el juego ya siguió. El resultado aparece al levantarse (`SE_LEVANTA`, en `sonido.ts`) o enseguida con un toque suelto en cualquier lado. La conexión, el chat y el reloj no esperan. Lo dibuja `board/Cubilete.tsx`: en PC, debajo de los rivales y con los dados a la vista hasta la tirada siguiente; en un celular, sobre el tablero y se va solo.
  - `salio.ts` dice qué terrenos salieron en la última tirada y quién cobró de cada uno, a partir del registro: cuánto se cobró lo dice siempre el evento del motor. `Tablero` los deja marcados hasta la tirada siguiente (dorado, o rojo cortado si estaba el ladrón) y `board/Cobros.tsx` hace volar los recursos hasta `data-mano` y `data-rival`, sin frenar nada. `tests/e2e/cobros.spec.ts` controla también que el cubilete no tape nada en PC.
  - `toques.ts` descarta un toque pegado a otro en otro botón cercano. En los e2e, `tocarSuelto` o `tocarSinEsperar`.
  - Los sonidos se sintetizan en `src/pwa/sonido.ts`, sin archivos; `avisos.ts` decide cuándo suenan. Toda animación respeta “reducir movimiento”.
  - `manual/contenido.ts` es el manual. Cada sección cita en `reglas` los códigos que cuenta. Una regla nueva sin contar hace fallar `tests/ui/manual.test.tsx`, que también le pregunta al motor si los diagramas dicen la verdad. Una expansión suma su capítulo con `modulo`, el id de su `RuleModule`.
  - Tocar el tablero elige el lugar más cercano al dedo y un botón lo confirma: los vértices están a menos de 44 px.
  - En vertical, el panel de abajo no cambia de alto al elegir un lugar ni al mostrar un aviso: si lo hiciera, el tablero se correría bajo el dedo. Lo controla `tests/e2e/pantalla.spec.ts`, junto con el celular apaisado y las partidas de 4 a 6.
  - Todo botón que muestre una mano o termine un turno pasa por `siEsSuelto` (`toques.ts`), que ignora el segundo de dos toques seguidos. En los e2e se tocan con `tocarSuelto`. Las partidas empiezan con `empezarPartida` o `sortear`, que hacen el sorteo.
- `src/pwa/`: instalación y actualización, wake lock, compartir, sonido. La versión nueva espera (`instalar.ts`) y se ofrece solo en el inicio. El service worker está solo en el build; en los e2e se bloquea, salvo en `pwa.spec.ts`.
- Ningún jugador recibe manos ajenas, mazo ni semilla: solo lo que devuelve `viewFor`.
- Las cantidades y los costos se definen una vez, en el motor. La interfaz y el manual los leen de ahí.
- El nombre público sale de `APP_NAME` en `src/config.ts`. No se escribe a mano en otro lado de la app.

## Estilo

- Código, comentarios, interfaz y documentos en español. Se conservan en inglés los nombres de la API que fija el plan (`createGame`, `apply`, `viewFor`, `legalActions`).
- Recursos: madera, ladrillo, lana, trigo, mineral. Piezas: camino, poblado, ciudad.
- TypeScript estricto, sin `any`.
- Arte y textos propios: no se copian imágenes ni párrafos de los reglamentos.
- Primero celular en vertical. Áreas táctiles de 44 px o más, y nunca color como única señal.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Desarrollo |
| `npm run typecheck` | Tipos (motor aparte, sin DOM) |
| `npm run lint` | oxlint; las advertencias también fallan |
| `npm test` | Vitest, con las 10.000 partidas (unos 2 minutos con 12 núcleos). Corta: variable de entorno `PARTIDAS=100` |
| `npm run build` | Genera `dist/` |
| `npm run test:e2e` | Playwright sobre el build (correr `build` antes), con cinco partidas enteras, dos de ellas online. `PEER_REAL=1` usa el PeerServer público y un navegador por jugador. `PEER_REAL=1 TURN_REAL=1` prueba además el TURN del build. `CAPTURAS=carpeta` guarda imágenes de cada pantalla |

Antes de dar algo por terminado tienen que pasar los cinco últimos.

## Publicación

Cada push a `main` corre `.github/workflows/ci.yml` y, si pasa, publica en https://eitanbardella.github.io/CATAN-PWA/. La ruta base `/CATAN-PWA/` está en `vite.config.ts` y `playwright.config.ts`; si cambia el nombre del repo, hay que cambiar ambas.

Se usa oxlint porque `typescript-eslint` 8.77 no admite TypeScript 7 (exige `<6.1`).
