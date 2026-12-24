# Plan de desarrollo: Catan PWA para jugar con amigos

Versión del 22/12/2026

## Visión y decisiones clave

Una PWA para jugar partidas privadas de 3 a 6 amigos, cada uno en su dispositivo, sin servidor de juego. Uno crea la sala, comparte un enlace y su dispositivo (PC o celular) hace de árbitro, como en el co-op de GridLab.

| Decisión | Elección | Motivo |
| --- | --- | --- |
| Red | P2P en estrella con PeerJS, anfitrión autoritativo | Ya lo conocés de GridLab y no hay servidor que mantener |
| Lenguaje | TypeScript estricto | El estado es mucho más complejo que un sudoku |
| Interfaz | React + SVG, pensada primero para celular | Muchos paneles que cambian a la vez; el tablero escala sin perder nitidez |
| Vista | Desde arriba, sobre una mesa; isométrica más adelante | Es la más simple de programar |
| Motor | Funciones puras, con las expansiones como módulos | Se prueba sin navegador y sumar una expansión no rompe el juego base |
| Jugadores | De 3 a 6, se elige al crear la sala | Con 5 o 6 cambia el tablero y el turno |
| Nombre y publicación | **CATAN**, en GitHub Pages | Decisión tuya; es marca registrada (ver riesgos) |

**Dentro de la primera versión:** juego base de 3 a 6, sala por enlace, reconexión, comercio, cartas de desarrollo, manual de ayuda e instalación como app.

**Después de la primera versión:** las cuatro expansiones, de a una, y la vista isométrica. **Sin planes:** matchmaking, cuentas y ranking.

**Supuestos:** juegan en simultáneo (no por turnos a lo largo de días) y hablan por Discord o en persona.

## Reglas y motor de juego

El motor es el corazón del proyecto y se escribe antes que cualquier pantalla. La 6.ª edición [no cambió las reglas base respecto de la 5.ª](https://icv2.com/articles/columns/view/58704/rolling-initiative-changes-disney-lorcana-organized-play-catan-6e-q-a).

### Componentes (juego base)

| Elemento | Cantidad o costo |
| --- | --- |
| Terrenos | 19: 4 bosque, 4 pastura, 4 campo, 3 colina, 3 montaña, 1 desierto |
| Fichas numéricas | 18: una de 2 y 12; dos de 3 a 6 y de 8 a 11 |
| Puertos | 9: cuatro 3:1 y uno 2:1 por recurso |
| Banco | 19 cartas de cada recurso |
| Piezas por jugador | 5 poblados, 4 ciudades, 15 caminos |
| Desarrollo | 25: 14 caballeros, 5 puntos, 2 caminos, 2 abundancia, 2 monopolio |
| Camino | 1 madera + 1 ladrillo |
| Poblado | 1 madera + 1 ladrillo + 1 lana + 1 trigo |
| Ciudad | 2 trigo + 3 mineral |
| Carta de desarrollo | 1 lana + 1 trigo + 1 mineral |

### Casos que suelen implementarse mal (cada uno lleva una prueba)

- Colocación inicial en serpiente (con 4 jugadores, 1-2-3-4-4-3-2-1); el segundo poblado entrega sus recursos.
- Regla de distancia: ningún poblado junto a otro.
- Si el banco no alcanza para todos los que cobran un recurso, nadie lo recibe. Si cobra uno solo, se lleva lo que quede. Se evalúa por recurso: los demás se entregan igual.
- Con un 7, quien tiene más de 7 cartas descarta la mitad (redondeo hacia abajo). Los descartes son simultáneos.
- El ladrón debe cambiar de hexágono y roba una carta al azar.
- Una carta de desarrollo por turno, nunca la comprada en ese turno. Cualquiera puede jugarse antes de tirar, no solo el caballero.
- Ruta más larga: mínimo 5, sin repetir tramos; un poblado rival la corta. En empate la conserva quien la tenía. Si la pierde y empatan otros, no la tiene nadie.
- Ejército más grande: mínimo 3 y hay que superar estrictamente al dueño.
- Se gana con 10 puntos y solo en el turno propio. Con 5 o 6, también en la parte del jugador 2.
- Un comercio exige que ambos entreguen algo; no se regalan cartas ni se cambian recursos iguales.

Las cantidades y los casos de esta sección se cotejaron con los reglamentos oficiales de 2025 en la Fase 0. El detalle y las decisiones propias están en `docs/reglas.md`, que manda sobre este plan.

### Modelo del tablero

Hexágonos en coordenadas axiales `(q, r)`. Los 54 vértices y 72 aristas tienen id canónico y tablas de adyacencia calculadas una sola vez. El tablero es un dato (lista de hexágonos y puertos), así 5-6 jugadores o un mapa nuevo no exigen reescribir reglas.

### API del motor

```ts
createGame(config, seed): GameState
apply(state, playerId, action): { ok: true, state, events } | { ok: false, error }
viewFor(state, playerId): PlayerView   // oculta manos ajenas, mazo y semilla
legalActions(state, playerId): ActionHints  // para resaltar lo jugable
```

`apply` no usa reloj, red ni `Math.random`: el azar sale de un generador con semilla guardado en el estado. Con la semilla y la lista de acciones se reproduce cualquier partida, lo que convierte un bug en una prueba.

## 5-6 jugadores y expansiones

La sala pide primero cuántos juegan (3 a 6) y después qué expansión usar. Cada expansión es un módulo que agrega o reemplaza reglas sobre el motor base.

### 5 y 6 jugadores

Según el [reglamento oficial de 5-6 (2025)](https://www.catan.com/sites/default/files/2025-03/CN3082%20CATAN%20%E2%80%93%205-6%20Rulebook%202025%20reduced.pdf):

- 11 hexágonos más (30 en total) y 2 puertos más, fijos en el marco (11 en total: se suman un 3:1 y uno de lana).
- 25 cartas de recurso más (24 por recurso) y 9 de desarrollo (34 en total).
- **Turno emparejado:** el jugador 1 tira, comercia y construye. Después el jugador 2 (tercero a su izquierda) comercia solo con el banco, construye y puede jugar 1 carta de desarrollo. También puede ganar en su parte.

### Expansiones

| Orden | Expansión | Qué agrega al motor y a la interfaz |
| --- | --- | --- |
| 1.º | Navegantes | Barcos, islas, pirata, hexágonos de oro, exploración oculta, escenarios con puntos propios |
| 2.º | Ciudades y Caballeros | Mercancías, caballeros activables, bárbaros, mejoras de ciudad, metrópolis, cartas de progreso, se gana con 13 |
| 3.º | Mercaderes y Bárbaros | Varias variantes y escenarios independientes (pesca, ríos, caravanas, entre otros) |
| 4.º | Exploradores y Piratas | Barcos que transportan, tripulaciones y misiones; es casi otro juego |

Primero cada expansión por separado, con 3 a 6 jugadores. Las [combinaciones](https://www.catan.com/expand_catan) quedan para el final. Las reglas detalladas de cada una se escriben al empezar su fase, contra su reglamento oficial.

### Qué declara un módulo

```ts
interface RuleModule {
  id: string
  boards(players): Scenario[]     // tableros y puntos para ganar
  actions: ActionHandlers         // acciones nuevas o reemplazadas
  phases: PhaseDefinitions        // pasos extra del turno
  score(state, playerId): number
  redact(state, playerId)         // qué se oculta a cada uno
}
```

Esta interfaz se diseña en la Fase 1, aunque al principio solo exista el módulo base y el de 5-6.

## Arquitectura y red

No hay backend propio: el “servidor” es el motor corriendo en el dispositivo del anfitrión. Los invitados mandan intenciones (“quiero construir acá”) y reciben el resultado.

```mermaid
flowchart LR
  subgraph H[Dispositivo del anfitrión]
    UI[Interfaz React] <--> E[Sala y motor de reglas]
    E --> DB[(localStorage)]
  end
  E <-->|intención / vista filtrada| G[Invitados 1 a 5]
  S[PeerServer: señalización] -.-> H
  S -.-> G
  T[TURN: respaldo] -.-> H
  T -.-> G
```

### Qué cambia respecto de GridLab

- **Información oculta.** En el co-op del sudoku el anfitrión manda tablero y solución. Acá cada jugador recibe solo su vista: nunca las cartas ajenas ni el mazo.
- **Hasta 5 conexiones.** `coop.js` rechaza a un tercero; la sala nueva maneja asientos, colores y reconexión por jugador.
- **TURN.** `coop.js` configura solo dos servidores STUN de Google, y eso reemplaza la lista por defecto de PeerJS, que incluye un TURN. Con datos móviles algunos amigos podrían no conectarse.

### Protocolo

| Mensaje | Sentido | Contenido |
| --- | --- | --- |
| `hello` | invitado → anfitrión | alias, token de jugador, versión del protocolo |
| `reject` | anfitrión → invitado | motivo (sala llena, partida empezada, otra versión, abierta en otra pestaña) |
| `lobby` | anfitrión → todos | asiento propio, jugadores, colores, opciones y su `revision`, quién está listo y quién conectado |
| `ready` | invitado → anfitrión | color elegido, si está listo y para qué `revision` de las opciones |
| `intent` | invitado → anfitrión | `actionId`, `baseVersion`, acción |
| `view` | anfitrión → cada uno | `version`, vista filtrada con sus eventos, acciones posibles, último `actionId` resuelto y, si la sala tiene temporizador, cuánto lleva el turno; al volver, también el registro |
| `error` | anfitrión → invitado | `actionId`, motivo |
| `ping`, `pong`, `bye` | ambos | latido, salida |
| `emote` | ambos | una reacción de una lista fija; del anfitrión, también de quién. Una cada 2 segundos por persona |
| `chat` | ambos | un texto de hasta 200 caracteres; del anfitrión, también de quién y su número. Hasta 5 cada 10 segundos por persona. Al volver, los últimos 50 llegan con la `view` |

Se envía la **vista completa** en cada cambio: pesa pocos KB y evita los errores de sincronizar diferencias. El anfitrión descarta `actionId` repetidos y rechaza intenciones con `baseVersion` vieja cuando la acción ya no es válida o cuando ya empezó otro turno. Todo mensaje entrante se valida con un esquema.

### Reconexión y persistencia

- Cada dispositivo guarda un token en `localStorage`; al volver recupera su asiento, también entrando de nuevo por el enlace.
- El anfitrión guarda el estado antes de contarle a nadie cada acción. Si recarga, reabre la misma sala y la partida sigue. Va en `localStorage` y no en IndexedDB porque escribe en el acto y son pocos KB.
- Tras un corte, el invitado reintenta solo: al segundo, a los 2, a los 5 y después cada 10. Si la sala se cerró a propósito, no.
- Al recargar el anfitrión, el PeerServer puede tardar en liberar el código: se insiste hasta 72 segundos.
- Una partida guardada con otra versión del protocolo se descarta, y se avisa.
- Si el anfitrión se va, la partida queda en pausa. Traspasar el rol queda para más adelante.
- Los celulares suspenden pestañas en segundo plano: puede hospedar una PC o un celular, que mantiene la pantalla activa (Wake Lock). Del núcleo de `coop.js` se reutiliza el latido y los reintentos.

### TURN y alternativa

El TURN es configurable y no depende de un proveedor: `VITE_TURN` es la dirección que entrega los servidores o la lista misma. Eitan no quiere cargar una tarjeta (23/12/2026), así que Cloudflare quedó descartado y no hace falta un Worker. Las opciones y los pasos están en [turn.md](turn.md). Sin TURN se juega igual cuando las redes se dejan conectar directo.

El transporte va detrás de una interfaz (`Transporte`) con dos versiones: memoria (pruebas) y PeerJS. La de `BroadcastChannel` no hizo falta: con PeerJS se prueban varias pestañas. Si el P2P molesta, se puede mover el mismo motor a un Durable Object sin tocar la interfaz.

## Tecnologías y estructura del repo

Todo es gratuito y el resultado es un sitio estático en GitHub Pages. GridLab evita el build, pero su `app.js` ya pasa las 4.000 líneas; este juego necesita módulos y tipos desde el inicio.

| Capa | Herramienta | Versión en npm (22/12/2026) |
| --- | --- | --- |
| Lenguaje | [TypeScript](https://www.npmjs.com/package/typescript) | 7.1.2 |
| Build | [Vite](https://www.npmjs.com/package/vite) | 8.4.5 |
| Interfaz | [React](https://www.npmjs.com/package/react) | 19.3.1 |
| Estado en la UI | [Zustand](https://www.npmjs.com/package/zustand) | 5.1.1 |
| Red | [PeerJS](https://www.npmjs.com/package/peerjs) | 1.5.5 |
| Validación de mensajes | [Zod](https://www.npmjs.com/package/zod) | 4.6.7 |
| PWA | [vite-plugin-pwa](https://www.npmjs.com/package/vite-plugin-pwa) | 2.0.0 |
| Pruebas unitarias | [Vitest](https://www.npmjs.com/package/vitest) | 5.1.2 |
| Pruebas de punta a punta | [Playwright](https://www.npmjs.com/package/@playwright/test) | 1.66.1 |
| Estilos | CSS Modules y variables CSS | sin librería |
| Tipografía | [IBM Plex Mono](https://www.npmjs.com/package/@fontsource/ibm-plex-mono) | 5.3.2 |
| Animaciones | CSS y Web Animations API | sin librería |
| Publicación | GitHub Actions → GitHub Pages | — |

TypeScript 7 es reciente y `typescript-eslint` 8.77 no lo admite (exige `<6.1`), así que el linter es [oxlint](https://www.npmjs.com/package/oxlint) 1.99.0. Cada dependencia se instala en la fase que la usa.

### Estructura

```text
catan/
  CLAUDE.md            reglas de trabajo para Claude
  docs/reglas.md       especificación propia de las reglas
  src/
    engine/            puro: base y expansiones como módulos, vistas
    net/               transport, protocolo, host-room, guest-client
    store/             puente entre red e interfaz
    ui/board/          SVG: hexágonos, vértices, aristas, ladrón
    ui/panels/         mano, construir, comercio, cartas, registro
    ui/screens/        inicio, sala, partida, final
    ui/manual/         textos, diagramas y buscador del manual
    pwa/               instalación y actualización, wake lock, compartir, sonido
  tests/engine/        reglas y propiedades
  tests/e2e/           partidas con 3 a 6 navegadores
  docs/turn.md         proveedores de TURN y cómo configurarlo
```

**Regla de dependencias:** `engine` no importa nada del resto; `ui` nunca modifica el estado, solo envía intenciones.

## Interfaz y experiencia

Cada jugador tiene que entender de un vistazo de quién es el turno y qué puede hacer. Se diseña en vertical para celular; en PC los paneles pasan a los costados.

Boceto de la partida en celular, de arriba hacia abajo:

```text
[ Rivales: puntos visibles, cartas, caballeros, ruta       ]
[ Tablero SVG: zoom con dos dedos, brillan lugares válidos ]
[ Dados y último evento                                    ]
[ Tu mano (siempre visible) y puntos                       ]
[ Construir ][ Comerciar ][ Botón contextual: Tirar / Mover ladrón / Terminar ]
```

### Pantallas

1. **Inicio:** alias, crear sala, unirse con código, continuar partida, cómo jugar.
2. **Sala:** enlace para compartir, asientos, color, opciones (tablero aleatorio o inicial, números en espiral o sorteados, puntos para ganar, temporizador), botón Empezar. Al empezar, cada uno tira sus dados para ver quién arranca (PREP-1); por quien se quedó sin conexión tira la app a los 12 segundos.
3. **Partida:** la del boceto, con hojas deslizables para construir, comerciar, cartas y registro.
4. **Final:** ganador, desglose de puntos, histograma de dados, recursos producidos por jugador, revancha.

### Flujos delicados

- **Comercio:** el activo arma “doy / pido”; cada rival acepta, rechaza o contraoferta; el activo elige con quién cerrar. En un solo celular se le pasa al rival, que responde con su mano a la vista. Banco y puertos en otra pestaña, con la mejor tasa ya aplicada.
- **Descarte con 7:** panel simultáneo con contador “te faltan N” y lista de quiénes aún eligen.
- **Aviso de turno:** vibración, sonido (se puede apagar) y título de la pestaña.
- **Temporizador:** opción de la sala, de 1 a 3 minutos. Solo avisa: el reglamento no trae límite de tiempo y nadie pierde el turno.
- **Errores:** nunca un botón muerto; al tocarlo explica por qué no se puede.

### Estilo y accesibilidad

- Arte propio en SVG, como un juego de mesa ilustrado: terrenos con relieve, mar celeste, barcos en los puertos y piezas con volumen. Letra monoespaciada. Cada terreno se distingue por ícono y textura, no solo color.
- Cada jugador tiene color y símbolo en sus piezas.
- Las fichas muestran puntos de probabilidad y 6 y 8 destacados.
- Áreas táctiles de 44 px como mínimo; respetar “reducir movimiento”.
- Con 4 o 5 rivales, la fila de jugadores se desliza y muestra primero al que tiene el turno.
- Vista desde arriba: mesa de madera, marco de mar y sombra suave bajo el tablero. La geometría del juego va separada del dibujo, para sumar la vista isométrica sin tocar reglas.
- Tooltips: al tocar un hexágono se ven terreno, número, probabilidad, ladrón y quién cobra; al tocar un poblado o ciudad, su dueño y los terrenos que lo rodean. En PC aparecen al pasar el mouse. Mientras se está construyendo, tocar elige el lugar.

## Manual de ayuda

El juego trae un manual completo que se abre desde cualquier pantalla, también sin conexión y en medio de la partida.

### Contenido

1. **Primera partida:** objetivo y cómo es un turno, en 5 minutos.
2. **Juego base:** preparación, producción, comercio, puertos, construcción, costos, ladrón, descarte, premios y victoria.
3. **Cartas:** una ficha por carta, con cuándo se puede jugar y un ejemplo.
4. **5 y 6 jugadores:** qué cambia y cómo funciona el turno emparejado.
5. **Un capítulo por expansión:** componentes, preparación, reglas que reemplaza, piezas y cartas nuevas, escenarios y cómo se gana.
6. **Casos raros:** banco sin cartas, ruta cortada, empates.
7. **La app:** crear sala, reconectarse, instalar, problemas de conexión.
8. **Glosario.**

### Cómo funciona

- Botón **?** contextual: en el panel de comercio abre Comercio; sobre una carta, su ficha.
- Buscador, índice y filtro que muestra solo los capítulos de la partida en curso.
- Diagramas hechos con las mismas piezas SVG del tablero.
- Costos y cantidades salen de las constantes del motor, así el manual no contradice al juego.
- Texto escrito con palabras propias, sin copiar el reglamento.
- Cada fase entrega su capítulo: una expansión no está terminada sin manual.

## PWA, seguridad y pruebas

La app se instala y abre sin conexión, pero jugar de a varios necesita internet.

### PWA

- Precarga de todo el juego; manifest con íconos propios.
- Actualizaciones como en el `sw.js` de GridLab: la versión nueva espera y se ofrece solo en el inicio. Si se cierra la app por completo, el navegador la activa al volver a abrir.
- La sala compara versión de protocolo y pide actualizar si no coincide.
- Compartir con la hoja nativa o copiar el enlace `#sala=XXXXXX`. Seis caracteres reducen choques en el PeerServer compartido.

### Seguridad y juego limpio

- El anfitrión valida cada intención: turno, fase, costo y lugar.
- Alias saneados y mensajes con tamaño y frecuencia limitados.
- Límite aceptado: un anfitrión con las herramientas de desarrollador puede ver todo. Entre amigos alcanza.
- Opcional, “dados verificables”: el anfitrión publica el hash de su secreto antes de recibir un número al azar de cada jugador. La semilla combina todo y al final se revela para comprobarla.

### Pruebas

| Nivel | Qué verifica |
| --- | --- |
| Reglas | Un caso por cada punto delicado de la sección de reglas |
| Propiedades | Miles de partidas al azar: los recursos se conservan, nunca hay negativos, ninguna partida queda sin acciones legales |
| Vistas | `viewFor` jamás filtra manos ajenas, mazo ni semilla |
| Red | Mensajes duplicados, fuera de orden, caídas y reingreso, con el transporte en memoria |
| Punta a punta | De 3 a 6 contextos de Playwright juegan hasta ganar |
| Manual | Dos celulares con datos móviles y una PC; bloquear pantalla en pleno turno |

## Hoja de ruta

La primera versión son las fases 0 a 5; cada expansión es una fase más. No se avanza hasta cumplir el criterio de cada una.

| Fase | Entregable | Criterio para pasar |
| --- | --- | --- |
| 0. Base | Repo, Vite, TypeScript, pruebas, publicación automática, `CLAUDE.md`, `docs/reglas.md` | Página vacía publicada y CI en verde |
| 1. Motor | Reglas base y 5-6, sistema de módulos, sin interfaz | 10.000 partidas al azar sin errores |
| 2. Juego local | Tablero, paneles y tooltips, pasando el mismo celular | Una partida real completa |
| 3. Online | Sala de 3 a 6, vistas filtradas, comercio entre jugadores | Partidas de 4 y de 6 en redes distintas |
| 4. Robustez | Reconexión, persistencia, TURN, wake lock | Recargar anfitrión o invitado no pierde nada |
| 5. Pulido | Arte, sonido, animaciones, manual base, instalación | Un amigo nuevo juega sin que le expliques nada |
| 6. Navegantes | Módulo, escenarios y capítulo del manual | Cada escenario se juega entero |
| 7. Ciudades y Caballeros | Módulo y capítulo del manual | Partida completa a 13 puntos |
| 8. Mercaderes y Bárbaros | Módulo, escenarios y capítulo | Cada escenario se juega entero |
| 9. Exploradores y Piratas | Módulo, escenarios y capítulo | Cada escenario se juega entero |

**Pendientes anotados al cerrar cada fase:**

- Fase 3: falta su criterio, una partida de 4 y otra de 6 entre redes distintas, con personas. En una misma PC ya se jugaron con el PeerServer público.
- Fase 4: falta elegir proveedor de TURN y configurarlo (`docs/turn.md`), y bloquear la pantalla de un celular de verdad en pleno turno. Los TURN que trae PeerJS no tenían dirección en el DNS el 23/12/2026: hasta configurar uno, dos redes que no se dejan conectar directo no tienen respaldo.
- Fase 5: falta su criterio, que un amigo nuevo juegue sin que le expliquen nada. También instalarla en un Android y un iPhone de verdad, y escuchar los sonidos ahí.

**Más adelante, a elección:** vista isométrica, combinaciones de expansiones, bots para reemplazar ausentes, traspaso de anfitrión y estadísticas históricas.

### Riesgos principales

| Riesgo | Mitigación |
| --- | --- |
| El celular del anfitrión suspende la app | Hospedar en PC; wake lock; guardado continuo |
| Un amigo no puede conectarse | TURN propio; mensaje de diagnóstico claro |
| PeerServer gratuito caído o sin garantías | Transporte intercambiable; servidor propio si se repite |
| Errores sutiles de reglas | Motor primero, pruebas y semilla reproducible |
| El alcance crece y no se termina | Expansiones de a una y recién después de la fase 5 |
| Reclamo por publicar con el nombre CATAN | Arte y textos propios, aviso de proyecto no oficial, nombre en una sola constante para cambiarlo rápido |

### Cómo se trabaja

Una sesión por fase como mínimo. Las pruebas se escriben antes que las reglas y al cerrar cada fase se actualiza `CLAUDE.md`. Los prompts están en `docs/prompts.md`.
