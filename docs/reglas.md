# Reglas que implementa el motor

Juego base (3 y 4 jugadores) y ampliación de 5 y 6. Es la especificación de la Fase 1: si el código y este documento no coinciden, uno de los dos está mal. Está escrito con palabras propias; los datos (cantidades, costos, posiciones) se cotejaron el 22/12/2026 con los reglamentos oficiales.

Cada regla tiene un código (`PROD-3`) para citarla en las pruebas.

## Fuentes

| Sigla | Documento | Uso |
| --- | --- | --- |
| B25 | [CATAN, reglamento 2025 (6.ª edición)](https://www.catan.com/sites/default/files/2025-03/CN3081%20CATAN%E2%80%93The%20Game%20Rulebook%20secure%20%281%29.pdf) | **Manda** en el juego base |
| X25 | [CATAN 5-6, reglamento 2025](https://www.catan.com/sites/default/files/2025-03/CN3082%20CATAN%20%E2%80%93%205-6%20Rulebook%202025%20reduced.pdf) | **Manda** en 5 y 6 jugadores |
| B20 | [Reglas y almanaque 2020 (5.ª edición)](https://www.catan.com/sites/default/files/2021-06/catan_base_rules_2020_200707.pdf) | Aclara lo que B25 no detalla |
| X22 | [CATAN 5-6, 2022](https://www.catan.com/sites/default/files/2024-03/Catan%20Game%205-6%20Rules%202022%20240313.pdf) | Aclara lo que X25 no detalla |
| X20 | [CATAN 5-6, 2020](https://www.catan.com/sites/default/files/2021-08/catan_5-6_basegame_rules.pdf) | Solo la secuencia de fichas. Su fase especial de construcción quedó reemplazada |
| FAQ | [Preguntas frecuentes oficiales](https://www.catan.com/faq/catan) | Casos raros. Las respuestas sobre la fase especial de construcción están viejas |

Lo marcado **[D1]**, **[D2]**… no lo resuelve ningún documento o admite más de una opción: ver [Decisiones propias](#decisiones-propias).

## Componentes

| Elemento | 3-4 jugadores | 5-6 jugadores |
| --- | --- | --- |
| Hexágonos | 19 | 30 |
| Bosque (madera) | 4 | 6 |
| Pastura (lana) | 4 | 6 |
| Campo (trigo) | 4 | 6 |
| Colina (ladrillo) | 3 | 5 |
| Montaña (mineral) | 3 | 5 |
| Desierto (nada) | 1 | 2 |
| Fichas numéricas | 18: una de 2 y 12; dos de 3, 4, 5, 6, 8, 9, 10 y 11 | 28: dos de 2 y 12; tres de las demás. Reemplazan a las del base |
| Puertos | 9: cuatro 3:1 y uno 2:1 por recurso | 11: cinco 3:1, dos 2:1 de lana y uno 2:1 de cada otro recurso |
| Cartas de recurso | 19 de cada uno (95) | 24 de cada uno (120) |
| Cartas de desarrollo | 25 | 34 |
| – Caballero | 14 | 20 |
| – Punto de victoria | 5 | 5 |
| – Construcción de caminos | 2 | 3 |
| – Abundancia | 2 | 3 |
| – Monopolio | 2 | 3 |
| Piezas por jugador | 5 poblados, 4 ciudades, 15 caminos | igual |

| Construcción | Costo | Puntos |
| --- | --- | --- |
| Camino | 1 madera + 1 ladrillo | 0 |
| Poblado | 1 madera + 1 ladrillo + 1 lana + 1 trigo | 1 |
| Ciudad | 2 trigo + 3 mineral | 2 (reemplaza al poblado) |
| Carta de desarrollo | 1 lana + 1 trigo + 1 mineral | 1 si es de punto |

## Tableros

Notación: filas de arriba hacia abajo y hexágonos de izquierda a derecha; `2.4` es la fila 2, hexágono 4. Los hexágonos tienen un vértice arriba y lados NO, NE, E, SE, SO y O. Un vértice se nombra por los hexágonos que toca y una arista por los dos que separa.

- Base: filas de 3, 4, 5, 4 y 3.
- 5-6: filas de 3, 4, 5, 6, 5, 4 y 3.

### Puertos (posición)

Cada puerto ocupa un lado de la costa y sirve a sus dos vértices.

| Base | Tipo | | 5-6 | Tipo |
| --- | --- | --- | --- | --- |
| 1.1 NO | 3:1 | | 1.1 NO | 3:1 |
| 1.2 NE | lana | | 1.2 NE | lana |
| 2.4 NE | 3:1 | | 2.4 NE | 3:1 |
| 3.5 E | 3:1 | | 4.6 E | 3:1 |
| 4.4 SE | ladrillo | | 5.5 SE | ladrillo |
| 5.2 SE | madera | | 7.3 E | lana |
| 5.1 SO | 3:1 | | 7.2 SE | madera |
| 4.1 O | trigo | | 7.1 SO | 3:1 |
| 2.1 O | mineral | | 6.1 O | trigo |
| | | | 4.1 SO | 3:1 |
| | | | 3.1 O | mineral |

### Tablero inicial (fijo), base

Fuente: B25, págs. 4 y 5.

| Fila | Hexágonos |
| --- | --- |
| 1 | desierto · campo 8 · pastura 11 |
| 2 | colina 6 · pastura 3 · bosque 4 · montaña 9 |
| 3 | bosque 10 · campo 5 · colina 12 · bosque 11 · pastura 5 |
| 4 | campo 2 · colina 9 · montaña 4 · bosque 8 |
| 5 | montaña 6 · campo 3 · pastura 10 |

| Color | Poblado que entrega recursos (camino) | Otro poblado (camino) | Recibe |
| --- | --- | --- | --- |
| Rojo | 1.2 / 1.3 / 2.3 (1.2-2.3) | 4.1 / 4.2 / 5.1 (4.1-5.1) | trigo, lana, madera |
| Naranja | 2.1 / 2.2 / 3.2 (2.1-3.2) | 2.3 / 2.4 / 3.4 (2.3-2.4) | ladrillo, lana, trigo |
| Blanco | 3.2 / 3.3 / 4.2 (3.2-4.2) | 4.3 / 4.4 / 5.3 (4.3-5.3) | trigo, 2 ladrillos |
| Azul | 4.2 / 4.3 / 5.2 (4.2-5.2) | 3.4 / 3.5 / 4.4 (3.4-4.4) | ladrillo, mineral, trigo |

Con 3 jugadores no se usa el blanco (B25; en B20 era el rojo, y rige B25).

### Tablero inicial (fijo), 5-6

Fuente: X25, pág. 2.

| Fila | Hexágonos |
| --- | --- |
| 1 | colina 10 · pastura 6 · desierto |
| 2 | colina 6 · campo 2 · montaña 9 · colina 11 |
| 3 | bosque 3 · montaña 11 · bosque 5 · campo 10 · pastura 4 |
| 4 | desierto · pastura 5 · campo 4 · montaña 6 · pastura 3 · campo 8 |
| 5 | bosque 12 · montaña 10 · pastura 2 · colina 4 · bosque 11 |
| 6 | bosque 8 · campo 3 · bosque 9 · campo 5 |
| 7 | colina 9 · pastura 12 · montaña 8 |

| Color | Poblado que entrega recursos (camino) | Otro poblado (camino) | Recibe |
| --- | --- | --- | --- |
| Verde | 3.2 / 3.3 / 4.3 (3.2-3.3) | 1.1 / 1.2 / costa (1.1-1.2) | mineral, madera, trigo |
| Blanco | 3.3 / 3.4 / 4.4 (3.3-3.4) | 2.4 / 3.5 / costa (2.4-3.5) | madera, trigo, mineral |
| Rojo | 4.2 / 4.3 / 5.2 (4.2-5.2) | 2.1 / 3.1 / costa (2.1-3.1) | lana, trigo, mineral |
| Naranja | 4.3 / 4.4 / 5.3 (4.3-5.3) | 6.1 / 7.1 / costa (6.1-7.1) | trigo, mineral, lana |
| Azul | 4.4 / 4.5 / 5.4 (4.4-4.5) | 4.6 / 5.5 / costa (4.6-5.5) | mineral, lana, ladrillo |
| Violeta | 5.3 / 5.4 / 6.3 (5.4-6.3) | 6.4 / 7.3 / costa (6.4-7.3) | lana, ladrillo, madera |

Con 5 jugadores se sortea un color que no juega. Sus dos poblados quedan en el tablero, sin caminos: ocupan lugar, aplican la regla de distancia y cortan rutas, pero no cobran ni se les roba. **[D5]**

### Tablero variable

- **TAB-1.** Los hexágonos se reparten al azar.
- **TAB-2.** Las fichas van en orden de letras, desde cualquier esquina, en espiral antihoraria de afuera hacia adentro, salteando desiertos. Secuencias:
  - Base (A a R): 5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11.
  - 5-6 (A a Y, Za, Zb, Zc): 2, 5, 4, 6, 3, 9, 8, 11, 11, 10, 6, 3, 8, 4, 8, 10, 11, 12, 10, 5, 4, 9, 5, 9, 12, 3, 2, 6.
- **TAB-3.** Con ese método un 6 y un 8 (o dos iguales de ellos) nunca quedan vecinos. Se comprobó por enumeración: las 114 combinaciones de esquina y desierto del base y las 2.610 de 5-6. La Fase 1 lo incluye como prueba.
- **TAB-4.** Los puertos conservan sus posiciones y se sortean los tipos. **[D1]**
- **TAB-5.** El ladrón empieza en el desierto. Con dos desiertos, en uno al azar. **[D2]**
- **TAB-6 (regla de la casa).** Al crear la partida se puede elegir que las fichas se sorteen en vez de ir en espiral. Son las mismas fichas, una por hexágono salvo los desiertos, y se mantiene lo que asegura TAB-3: ningún 6 ni 8 queda vecino de otro 6 u 8. Todas las distribuciones que lo cumplen son igual de probables. Solo vale para el tablero variable; si no se elige nada, rige TAB-2. **[D10]**

## Preparación

- **PREP-1.** Antes de empezar, cada jugador tira los dados una vez, en cualquier orden, y empieza quien saca la suma más alta. Si empatan los más altos, vuelven a tirar solo ellos, las veces que haga falta. Los demás empates no cambian nada. **[D3]**
- **PREP-2.** Con tablero variable hay dos rondas: la primera en orden de turno y la segunda al revés (con 6 jugadores: 1-2-3-4-5-6-6-5-4-3-2-1). En cada una se coloca un poblado y un camino que lo toque.
- **PREP-3.** Rige la regla de distancia. El segundo poblado no tiene que conectarse con el primero, y su camino debe tocar al segundo. Se puede ocupar un puerto.
- **PREP-4.** El segundo poblado entrega 1 recurso por cada hexágono vecino que produzca.
- **PREP-5.** Con tablero fijo las piezas ya están puestas y se cobra por el poblado indicado en la tabla.
- **PREP-6.** Después de la preparación juega primero el jugador inicial.

## Turno

- **TURNO-1.** Fase de producción: tirar los dados y cobrar, o resolver el 7. Antes de tirar se puede jugar una carta de desarrollo, de cualquier tipo.
- **TURNO-2.** Fase de acción: comerciar, construir y jugar una carta de desarrollo (si no se jugó antes), en cualquier orden y cantidad. Un puerto recién ocupado sirve en el mismo turno.
- **TURNO-3.** Tirar es obligatorio, salvo que la partida ya haya terminado (VIC-2).

## Producción

- **PROD-1.** Cada hexágono con el número tirado entrega 1 recurso por poblado y 2 por ciudad vecinos.
- **PROD-2.** El hexágono con el ladrón no produce.
- **PROD-3.** Si un recurso no alcanza para todo lo que se debe, no lo cobra nadie. Los demás recursos se entregan normalmente.
- **PROD-4.** Excepción: si ese recurso le corresponde a un solo jugador, recibe lo que quede.
- **PROD-5.** Cobrar es obligatorio.

## El 7 y el ladrón

- **LAD-1.** Con un 7 no produce nadie.
- **LAD-2.** Todo jugador con más de 7 cartas de recurso descarta la mitad, redondeada hacia abajo. Elige cuáles y lo hace una sola vez, aunque siga con más de 7. Las cartas de desarrollo no cuentan. Lo descartado vuelve al banco, que es público. **[D8]**
- **LAD-3.** Primero terminan los descartes; después quien tiró mueve el ladrón; al final roba. No se puede comerciar en el medio.
- **LAD-4.** El ladrón tiene que cambiar de hexágono. Puede ir al desierto.
- **LAD-5.** Se roba 1 carta de recurso al azar a un rival con poblado o ciudad en el hexágono nuevo. Si hay varios, elige quien movió. Si hay alguno, robar es obligatorio.
- **LAD-6.** Se puede elegir a un rival sin cartas; en ese caso no se obtiene nada. La cantidad de cartas de cada mano es pública.
- **LAD-7.** El caballero aplica LAD-4 a LAD-6, pero nadie descarta.
- **LAD-8.** El ladrón no impide construir ni usar un puerto de ese hexágono.

## Comercio

- **COM-1.** Solo se comercia con quien está en su turno. Los demás no comercian entre sí.
- **COM-2.** El activo propone, y los demás pueden aceptar, contraofertar o hacer propuestas propias. El activo también puede rechazar una propuesta ajena. Quien rechaza deja de ver esa oferta y ya no puede aceptarla ni cerrarla. Una propuesta vale solo para el turno en que se hizo.
- **COM-3.** Ambas partes entregan al menos una carta. No hay regalos, crédito ni favores. Nadie ofrece cartas que no tiene ni pide más de las que hay en el juego. Si quien ofreció deja de tener esas cartas, la oferta se retira sola; si las pierde quien aceptó, su aceptación se borra.
- **COM-4.** No se cambian recursos iguales (por ejemplo, 3 minerales por 1 mineral). Ningún recurso puede figurar en los dos lados, tampoco dentro de un paquete mixto. **[D4]**
- **COM-5.** Las cartas de desarrollo no se comercian.
- **COM-6.** Con el banco: 4 iguales por 1 distinta, siempre disponible.
- **COM-7.** Con un poblado o ciudad propios en un puerto 3:1: 3 iguales por 1 distinta. En uno 2:1: 2 del recurso indicado por 1 distinta. El 2:1 no mejora los demás recursos.
- **COM-8.** El banco solo entrega lo que tiene.
- **COM-9.** Los términos de cada comercio son públicos.
- **COM-10.** Una propuesta la ven solo quien la hace y quien puede responderla: la del activo, todos; la de otro jugador, solo el activo. Qué contestó cada uno lo sabe solo quien la hizo. **[D11]**

## Construcción

- **CONS-1.** Se construye en el turno propio, pagando al banco, mientras queden piezas.
- **CONS-2. Camino:** en una arista libre que toque un camino, poblado o ciudad propios. No se puede continuar a través de un vértice ocupado por un rival. Puede ir por la costa.
- **CONS-3. Poblado:** en un vértice libre que toque un camino propio y cumpla la distancia.
- **CONS-4. Distancia:** los vértices vecinos deben estar libres de poblados y ciudades, incluidos los propios.
- **CONS-5. Ciudad:** solo reemplaza a un poblado propio, cuya pieza vuelve a la reserva. Con los 5 poblados puestos hay que mejorar uno antes de construir otro.
- **CONS-6.** Nada se retira ni se mueve una vez construido.

## Cartas de desarrollo

- **DES-1.** Se puede comprar cualquier cantidad mientras queden en el mazo. Se toma la de arriba y no vuelven al mazo.
- **DES-2.** Se juega como máximo una por turno, y nunca una comprada en ese turno.
- **DES-3.** Son secretas hasta jugarse y no se pueden robar.
- **DES-4. Caballero:** mueve el ladrón (LAD-7), queda a la vista y cuenta para el ejército. No hace falta que el ladrón esté en un hexágono propio.
- **DES-5. Construcción de caminos:** 2 caminos gratis, con las reglas normales de ubicación. El segundo puede apoyarse en el primero. Si solo se puede colocar 1, el otro se pierde; si no se puede colocar ninguno, la carta no se puede jugar. **[D6]**
- **DES-6. Abundancia:** 2 recursos cualesquiera del banco, iguales o distintos; se pueden usar en el mismo turno. Si el banco no tiene suficientes, se toma lo que haya; si está vacío, la carta no se puede jugar. **[D7]**
- **DES-7. Monopolio:** se nombra un recurso y cada rival entrega todas las cartas que tenga de él.
- **DES-8. Punto de victoria:** no gasta la jugada del turno. Se revelan todas juntas al ganar, incluso las compradas en ese turno.

## Premios

- **RUTA-1.** La ruta de un jugador es el recorrido más largo por sus caminos sin repetir ninguno. Las bifurcaciones no se suman, un ciclo cuenta completo y los vértices se pueden repetir.
- **RUTA-2.** Un poblado o ciudad rival corta la ruta en ese vértice. Los propios no.
- **RUTA-3.** El primero con 5 caminos continuos recibe el premio (2 puntos). Pasa de inmediato a quien lo supere; igualar no alcanza.
- **RUTA-4.** Si se corta la ruta del dueño, se vuelve a medir:
  - si sigue siendo la más larga, sola o empatada, y mide 5 o más, la conserva;
  - si no, y otro solo jugador tiene la más larga, de 5 o más, la recibe;
  - si empatan varios o nadie llega a 5, no la tiene nadie hasta que haya un único líder.
- **EJER-1.** El primero con 3 caballeros jugados recibe el premio (2 puntos). Pasa a quien lo supere; igualar no alcanza. Los caballeros sin jugar no cuentan.

## Victoria

- **VIC-1.** Gana quien tiene 10 puntos o más durante su turno, y la partida termina en el acto. Cuentan poblados, ciudades, premios y cartas de punto.
- **VIC-2.** Quien llega a 10 fuera de su turno todavía no ganó. Si los conserva al empezar su turno, gana sin tirar.
- **VIC-3.** La victoria vale aunque el jugador no se haya dado cuenta, así que el motor la declara solo.
- **VIC-4.** Al crear la partida se puede elegir una meta más corta: 6 u 8 puntos. Donde este documento dice 10, se lee la meta elegida. **[D9]**

## 5 y 6 jugadores: turno emparejado

Valen todas las reglas anteriores, con estos cambios:

- **PAR-1.** El jugador 1 es quien tira. El jugador 2 es el tercero a su izquierda, tanto con 5 como con 6.
- **PAR-2.** El jugador 1 juega su turno completo. Después el jugador 2 hace solo una fase de acción.
- **PAR-3.** El jugador 2 no comercia con otros jugadores. Sí con el banco y con sus puertos, y puede construir, comprar y jugar una carta de desarrollo.
- **PAR-4.** Al terminar el jugador 2, los dados y ambos marcadores pasan a la izquierda.
- **PAR-5.** DES-2 se aplica a cada parte por separado: lo comprado como jugador 2 se puede jugar después como jugador 1, y al revés.
- **PAR-6.** El jugador 2 también puede ganar en su parte. Si el jugador 1 llega a 10 antes, la partida termina sin que juegue el 2.
- **PAR-7.** Interpretación: si el jugador 2 ya tiene 10 puntos cuando empieza su parte, gana en ese momento (VIC-2).

## Decisiones propias

Casos que los reglamentos no resuelven o dejan a elección. Decididos el 22/12/2026.

| N.º | Caso | Qué dicen los documentos | Decisión |
| --- | --- | --- | --- |
| D1 | Puertos en el tablero variable | B25 y X25 mezclan las piezas del marco; B20 y X22 también permiten sortear los tipos sobre posiciones fijas | Posiciones fijas y tipos al azar |
| D2 | Ladrón inicial con dos desiertos | X22: en cualquiera. No dice quién elige | En uno al azar |
| D3 | Jugador inicial | Tirada más alta; no trata empates | Cambiado el 23/12/2026: tira cada uno y desempatan los que sacaron lo más alto. Si alguien se quedó sin conexión, la app tira en su lugar para que la mesa no espere: es azar y no hay nada que elegir. Estas tiradas no producen ni cuentan en las estadísticas |
| D4 | Paquetes mixtos con un recurso repetido (1 mineral + 1 madera por 1 mineral) | Prohíben cambiar iguales; no tratan paquetes mixtos | Prohibido: ningún recurso en los dos lados |
| D5 | Tablero fijo con 5: poblados del color ausente | X25 manda dejarlos, sin caminos; X22 explica que mantiene parejo el armado. No detallan su efecto | Se dejan, como dice el reglamento. Ocupan lugar, aplican distancia y cortan rutas; no cobran ni se les roba |
| D6 | Construcción de caminos cuando solo se puede colocar 1 | No lo tratan | Se coloca 1 y el otro se pierde. Si no se puede colocar ninguno, la carta no se puede jugar |
| D7 | Abundancia con el banco casi vacío | No lo tratan | Se toma lo que haya. Si el banco está vacío, la carta no se puede jugar |
| D8 | Si se sabe qué cartas descarta cada uno con un 7 | B20: las pilas del banco van boca arriba y los descartes vuelven ahí. No dice si hay que mostrarlos | El banco es público, con la cantidad exacta de cada recurso, así que se puede deducir qué se descartó. El aviso solo dice cuántas cartas fueron |
| D9 | Puntos para ganar | B25 y X25: siempre 10 | Opción de la app: 6 u 8 para una partida corta. Sin elegir nada, son 10. Más no se ofrece: a 12 puntos con 5 o 6 jugadores, unas 10 de 500 partidas al azar quedaron trabadas, con el tablero lleno, el mazo vacío y nadie en condiciones de llegar |
| D10 | Números en el tablero variable | El reglamento los pone en espiral (TAB-2). En el base quedan solo 114 distribuciones, y el centro es siempre 11 si no es el desierto | Regla de la casa, del 23/12/2026: opción de sortearlos sin 6 ni 8 vecinos (TAB-6). La espiral queda por defecto |
| D11 | Quién ve una propuesta de comercio | COM-9 hace públicos los comercios. No dice si lo son las propuestas que no se cerraron | Solo quien la hace y quien puede responderla (COM-10), porque mostrarla revela cartas de la mano. Decidido el 23/12/2026. En un solo celular se le pasa al otro para que responda, y quien propone no se entera de si tenía las cartas |
