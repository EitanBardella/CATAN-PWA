# CATAN

Un juego de mesa para jugar con amigos desde el navegador: de 3 a 6 personas, cada una en su celular, tablet o PC, o todas pasándose un solo celular. Sin cuentas, sin anuncios y sin servidor de juego.

**[▶ Jugar ahora](https://eitanbardella.github.io/CATAN-PWA/)**

![Una partida de 4 en una PC: los rivales a la izquierda, la isla en el centro y la mano a la derecha](docs/capturas/pc.webp)

> Proyecto personal de fans, sin fines de lucro. No es oficial ni está afiliado a CATAN GmbH ni a CATAN Studio.

**Contenido:** [Empezar](#empezar-una-partida) · [De qué se trata](#de-qué-se-trata) · [La isla](#la-isla) · [Tu turno](#tu-turno) · [Construir](#construir) · [Comerciar](#comerciar) · [El 7 y el ladrón](#el-7-y-el-ladrón) · [Cartas](#cartas-de-desarrollo) · [Ganar](#ganar) · [5 y 6 jugadores](#con-5-y-6-jugadores) · [La app](#la-app) · [Desarrollo](#desarrollo)

## Empezar una partida

| 1. Elegir cómo se juega | 2. Armar la sala | 3. Sortear quién empieza |
| :---: | :---: | :---: |
| <img src="docs/capturas/inicio.webp" width="260" alt="Pantalla de inicio, con las opciones Online y Un solo celular"> | <img src="docs/capturas/sala.webp" width="260" alt="Sala de espera con cuatro jugadores listos y las opciones de la partida"> | <img src="docs/capturas/sorteo.webp" width="260" alt="Sorteo: cada jugador tira sus dados"> |

- **Online:** una persona toca **Crear una sala** y comparte el enlace o el código de 6 caracteres. Los demás entran, eligen color y avisan que están listos.
- **Un solo celular:** se escriben los nombres y el celular pasa de mano en mano. Las cartas quedan tapadas en cada pase. No necesita internet.

Antes de empezar se elige:

| Opción | Qué se puede elegir |
| --- | --- |
| Jugadores | 3, 4, 5 o 6 |
| Tablero | **Inicial**, siempre el mismo y con las primeras piezas puestas, o **Al azar** |
| Números del tablero al azar | En espiral, como en el reglamento, o sorteados sin que queden juntos un 6 y un 8 |
| Puntos para ganar | 6, 8 o 10 |
| Tiempo por turno (online) | Sin límite, o 1, 2 o 3 minutos. Solo avisa: nadie pierde el turno |

Cada jugador tira los dados y empieza quien saca más. Si empatan, desempatan entre ellos.

## De qué se trata

Son vecinos en una isla. Cada uno junta recursos, construye y suma puntos. **Gana quien llega a 10 puntos en su propio turno**, o a la meta que hayan elegido.

| Qué suma | Puntos |
| --- | :---: |
| Poblado | 1 |
| Ciudad | 2 |
| Ruta más larga (5 caminos seguidos o más) | 2 |
| Ejército más grande (3 caballeros jugados o más) | 2 |
| Carta de punto de victoria | 1 |

## La isla

| Colocar las primeras piezas | Tocar un terreno para ver qué da |
| :---: | :---: |
| <img src="docs/capturas/colocar.webp" width="260" alt="Los lugares disponibles brillan en el tablero, con uno elegido"> | <img src="docs/capturas/detalle.webp" width="260" alt="Detalle de un campo con el número 8: da trigo y sale en 5 de cada 36 tiradas"> |

Cada terreno da un recurso cuando sale su número en los dados:

| Terreno | Recurso |
| --- | --- |
| Bosque | Madera |
| Colina | Ladrillo |
| Pastura | Lana |
| Campo | Trigo |
| Montaña | Mineral |
| Desierto | Nada |

Los puntitos debajo de cada número muestran qué tan seguido sale: el 6 y el 8, en rojo, son los mejores. Los poblados y las ciudades van en las esquinas de los terrenos, y los caminos, en los bordes.

Con el tablero al azar, cada uno coloca dos poblados con su camino, en dos rondas: la segunda va en orden inverso. El segundo poblado entrega un recurso por cada terreno que toca.

## Tu turno

<img src="docs/capturas/cobro.webp" width="260" align="right" alt="Salió un 4: el terreno queda marcado y los recursos vuelan hasta quienes cobran">

1. **Tirar los dados.** Los terrenos con ese número producen para todos: 1 recurso por cada poblado vecino y 2 por cada ciudad. Si sale 7, se mueve el [ladrón](#el-7-y-el-ladrón).
2. **Comerciar, construir y jugar una carta**, en el orden que quieras y las veces que puedas pagar. De las cartas de desarrollo se juega una sola por turno, y también vale antes de tirar.
3. **Terminar**, y le toca a quien sigue.

La app marca los terrenos que salieron y muestra quién cobró. Si el banco no tiene suficiente de un recurso para todos, ese recurso no lo cobra nadie; si le corresponde a una sola persona, recibe lo que quede.

Solo se puede hacer lo que permiten las reglas. Si algo no se puede, la app explica por qué.

<br clear="right">

## Construir

<img src="docs/capturas/construir.webp" width="260" align="right" alt="Hoja de construir: lo que cuesta cada pieza y lo que falta para pagarla">

| Construcción | Costo | Dónde |
| --- | --- | --- |
| Camino | 1 madera + 1 ladrillo | Pegado a una pieza propia |
| Poblado | 1 madera + 1 ladrillo + 1 lana + 1 trigo | En una esquina que toque un camino propio |
| Ciudad | 2 trigos + 3 minerales | Reemplaza a un poblado propio |
| Carta de desarrollo | 1 lana + 1 trigo + 1 mineral | Va a la mano, en secreto |

- **Distancia:** entre dos poblados o ciudades, de quien sean, tiene que haber al menos dos bordes.
- **Piezas:** cada uno tiene 15 caminos, 5 poblados y 4 ciudades.
- **Cómo se coloca:** se toca un lugar que brilla y se confirma con el botón. Así, un toque impreciso no gasta nada.

<br clear="right">

## Comerciar

| Con otros jugadores | Con el banco y los puertos |
| :---: | :---: |
| <img src="docs/capturas/oferta.webp" width="260" alt="Beto ofrece 1 madera por 1 lana: se puede aceptar, rechazar o proponer otra cosa"> | <img src="docs/capturas/banco.webp" width="260" alt="Cambio con el banco: 4 maderas por 1 ladrillo"> |

- **Con jugadores:** solo se comercia con quien está en su turno. Se puede aceptar, rechazar o contraofertar. No se regala nada ni se cambia un recurso por el mismo.
- **Con el banco:** 4 iguales por 1 distinto, siempre.
- **Con un puerto propio:** 3 iguales por 1 en los puertos 3:1, o 2 por 1 del recurso que indica el puerto.

## El 7 y el ladrón

| Descartar | Mover el ladrón |
| :---: | :---: |
| <img src="docs/capturas/descarte.webp" width="260" alt="Salió 7: Caro tiene 8 cartas y elige 4 para descartar"> | <img src="docs/capturas/ladron.webp" width="260" alt="El ladrón va a un campo con el número 8, que deja de producir"> |

Cuando sale 7 no cobra nadie, y en este orden:

1. Quien tenga **más de 7 recursos** descarta la mitad, redondeada hacia abajo.
2. Quien tiró mueve el ladrón a otro terreno, que **deja de producir** mientras esté ahí.
3. Le roba un recurso al azar a un rival que tenga un poblado o una ciudad en ese terreno.

## Cartas de desarrollo

<img src="docs/capturas/cartas.webp" width="260" align="right" alt="Cartas en la mano, con una de construcción de caminos lista para jugar">

| Carta | Qué hace |
| --- | --- |
| Caballero | Mueve el ladrón y roba, sin que nadie descarte. Suma para el ejército |
| Construcción de caminos | Dos caminos gratis |
| Abundancia | Dos recursos a elección del banco |
| Monopolio | Se nombra un recurso y los rivales entregan todos los que tengan |
| Punto de victoria | Vale 1 punto, y se muestra recién al ganar |

Una carta no se puede jugar en el mismo turno en que se compró. Las de punto de victoria cuentan siempre.

<br clear="right">

## Ganar

| El final | Las estadísticas |
| :---: | :---: |
| <img src="docs/capturas/final.webp" width="260" alt="Ganó Ana con 10 puntos"> | <img src="docs/capturas/estadisticas.webp" width="260" alt="De dónde salieron los puntos, los recursos de cada uno y las tiradas de dados"> |

La partida termina en el momento en que alguien llega a la meta en su turno. Quien llega en el turno de otro tiene que conservar los puntos hasta el suyo.

La ruta más larga y el ejército más grande cambian de dueño si otro los **supera**: con igualar no alcanza. Un poblado rival en el medio corta una ruta.

Al final se ve de dónde salieron los puntos, qué produjo cada uno y cómo se repartieron los dados. Y se puede jugar la revancha.

## Con 5 y 6 jugadores

La isla crece de 19 a 30 terrenos y hay más cartas en el banco. Para que nadie espere tanto, **cada turno tiene una segunda parte**: cuando termina quien tiró, la tercera persona a su izquierda puede construir, usar el banco y los puertos, y jugar una carta. No tira dados ni comercia con los demás jugadores.

![Partida de 6 en una tablet horizontal](docs/capturas/tablet-apaisada.webp)

## La app

### En cualquier pantalla

| Tablet vertical | Celular horizontal |
| :---: | :---: |
| <img src="docs/capturas/tablet.webp" width="300" alt="Partida de 6 en una tablet vertical"> | <img src="docs/capturas/celular-apaisado.webp" width="480" alt="Partida de 6 en un celular horizontal"> |

### Chat, ajustes y manual

| Chat y reacciones | Ajustes |
| :---: | :---: |
| <img src="docs/capturas/chat.webp" width="260" alt="Chat de la partida, con reacciones de un toque"> | <img src="docs/capturas/ajustes.webp" width="260" alt="Ajustes: manual, sonido, vibración, salir al menú y versión"> |

- **Chat** en las partidas online, con reacciones de un toque. Se puede silenciar.
- **Sonido y vibración**, que se apagan por separado. La vibración aparece solo si el equipo puede vibrar.
- **Manual completo** dentro de la app, con diagramas y buscador. Se abre en la sección de lo que estás haciendo.

![El manual en una PC: un libro abierto en dos páginas](docs/capturas/manual.webp)

### Si se corta o hay que irse

- La partida **se guarda sola** en cada jugada. Al volver a abrir la app en el mismo dispositivo y navegador, sigue donde estaba.
- Desde Ajustes se puede **salir al menú** sin perderla.
- Si se corta la conexión de alguien, conserva su lugar y sus cartas, y la app intenta reconectarse sola.
- Si se va quien creó la sala, la partida **queda en pausa** para todos hasta que vuelva.

### Instalarla

Se puede jugar sin instalar nada. Instalada, ocupa toda la pantalla, se abre desde su ícono y funciona sin internet para jugar en un solo celular.

- **Android o PC, con Chrome o Edge:** tocar **Instalar la app** en el inicio.
- **iPhone o iPad, con Safari:** Compartir → Agregar a inicio.

## Cómo funciona por dentro

```mermaid
flowchart LR
  B[Dispositivo de Beto] <-->|jugada / su vista| A[Dispositivo de Ana<br>creó la sala y hace de árbitro]
  C[Dispositivo de Caro] <-->|jugada / su vista| A
  D[Dispositivo de Dani] <-->|jugada / su vista| A
```

- **Sin servidor de juego:** los dispositivos se conectan entre sí por WebRTC. Un servicio público, PeerServer, solo los presenta. Algunas redes no permiten la conexión directa y necesitan un [servidor TURN](docs/turn.md).
- **Un árbitro:** el dispositivo de quien creó la sala tiene la partida completa y valida cada jugada.
- **Manos secretas:** a los demás dispositivos les llega solo lo que su jugador puede ver. Nunca reciben cartas ajenas, el mazo ni la semilla del azar. El dispositivo del árbitro sí guarda todo, así que conviene que cree la sala alguien de confianza.

## Desarrollo

Hecho con TypeScript, React, Vite, Zustand, Zod y PeerJS. Hace falta Node 24 o más nuevo.

```sh
npm install
npm run dev
```

| Comando | Qué hace |
| --- | --- |
| `npm run typecheck` | Revisa los tipos |
| `npm run lint` | Revisa el estilo del código |
| `npm test` | Pruebas del motor, la red y la interfaz, con 10.000 partidas simuladas |
| `npm run build` | Genera la app en `dist/` |
| `npm run test:e2e` | Pruebas en el navegador, sobre lo que generó `build` |

| Carpeta | Qué tiene |
| --- | --- |
| `src/engine/` | Las reglas: funciones puras, sin red ni pantalla |
| `src/net/` | La conexión entre dispositivos y el árbitro |
| `src/store/` | El puente entre la red y la interfaz, y el guardado |
| `src/ui/` | Pantallas, tablero y manual |
| `src/pwa/` | Instalación, sonido y vibración |
| `tests/` | Pruebas |

Cada push a `main` corre todos los controles y, si pasan, publica la web.

Más detalle: [reglas implementadas](docs/reglas.md) · [plan](docs/plan.md) · [servidor TURN](docs/turn.md) · [cómo se trabaja](CLAUDE.md)
