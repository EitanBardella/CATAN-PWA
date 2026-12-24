// El manual, con palabras propias. Cada sección dice qué reglas de docs/reglas.md cuenta (`tests/ui/manual.test.tsx`
// controla que existan y que no falte ninguna) y las cantidades salen del motor.
import { APP_NAME } from '../../config.ts'
import {
  COSTOS,
  EJERCITO_MINIMO,
  LIMITE_MANO,
  MATERIAL_5_6,
  MATERIAL_BASE,
  PIEZAS,
  PUNTOS,
  PUNTOS_ELEGIBLES,
  PUNTOS_PARA_GANAR,
  RUTA_MINIMA,
  TASA_BANCO,
  TASA_PUERTO_GENERAL,
  TASA_PUERTO_RECURSO,
} from '../../engine/index.ts'
import type { Carta } from '../../engine/index.ts'
import { CHAT, TEMPORIZADORES } from '../../net/protocolo.ts'
import { enLista, listar, puntosTexto } from '../textos.ts'
import type { NombreDiagrama } from './diagramas.ts'

export type Bloque =
  | string
  | { lista: readonly string[] }
  | { pasos: readonly string[] }
  | { ejemplo: string }
  | { diagrama: NombreDiagrama; pie: string }
  | { ver: 'costos' | 'terrenos' }

export interface Seccion {
  id: string
  titulo: string
  /** Códigos de docs/reglas.md que cuenta. */
  reglas: readonly string[]
  /** Otras palabras con las que alguien la buscaría. */
  buscar?: string
  carta?: Carta
  cuerpo: readonly Bloque[]
}

export interface Capitulo {
  titulo: string
  /** Módulo del motor. Si falta, sirve para cualquier partida. */
  modulo?: '5-6'
  secciones: readonly Seccion[]
}

const { banco, mazo } = MATERIAL_BASE
const cartasDelMazo = (m: typeof mazo) => Object.values(m).reduce((a, b) => a + b, 0)
const mitad = LIMITE_MANO + 2

export const CAPITULOS: readonly Capitulo[] = [
  {
    titulo: 'Primera partida',
    secciones: [
      {
        id: 'objetivo',
        titulo: 'De qué se trata',
        reglas: ['VIC-1'],
        cuerpo: [
          `Son vecinos en una isla. Cada uno junta recursos, construye y suma puntos. Gana quien llega primero a ${PUNTOS_PARA_GANAR} en su turno, o a la meta que hayan elegido.`,
          {
            lista: [
              `Un poblado vale ${puntosTexto(PUNTOS.poblado)} y una ciudad, ${PUNTOS.ciudad}.`,
              `La ruta más larga y el ejército más grande valen ${PUNTOS.ruta} cada uno.`,
              `Algunas cartas de desarrollo valen ${puntosTexto(PUNTOS.carta)}.`,
            ],
          },
          'No hace falta saber todo para empezar: la app solo te deja hacer lo que se puede y, si no se puede, te dice por qué.',
        ],
      },
      {
        id: 'tablero',
        titulo: 'Cómo leer el tablero',
        reglas: ['PROD-1'],
        buscar: 'terreno hexagono numero ficha puntitos probabilidad',
        cuerpo: [
          'La isla está hecha de terrenos. Cada uno da un recurso distinto, y el desierto no da nada.',
          { ver: 'terrenos' },
          'El número de la ficha dice con qué tirada produce ese terreno. Cuantos más puntitos tiene abajo, más seguido sale. El 6 y el 8, con aro rojo, son los mejores.',
          'Los poblados y las ciudades van en las esquinas de los terrenos; los caminos, en los bordes. Tocá cualquier terreno para ver qué da y quién cobra.',
        ],
      },
      {
        id: 'turno',
        titulo: 'Tu turno, paso a paso',
        reglas: ['TURNO-1', 'TURNO-2', 'TURNO-3'],
        cuerpo: [
          {
            pasos: [
              'Tirá los dados. Es obligatorio. Los terrenos con ese número les dan recursos a todos los que tengan algo construido al lado, no solo a vos.',
              'Comerciá y construí todo lo que quieras, en el orden que quieras. También podés jugar una carta de desarrollo.',
              'Tocá Terminar y sigue la persona de tu izquierda.',
            ],
          },
          'La carta de desarrollo se puede jugar incluso antes de tirar los dados. Es una sola por turno.',
          'Si ocupás un puerto, ya lo podés usar en el mismo turno.',
        ],
      },
      {
        id: 'consejos',
        titulo: 'Cinco consejos para arrancar',
        reglas: [],
        buscar: 'estrategia',
        cuerpo: [
          {
            lista: [
              'Poné tus primeros poblados donde se junten números con muchos puntitos.',
              'Tratá de llegar a varios recursos distintos. Madera y ladrillo sirven sobre todo al principio; trigo y mineral, después.',
              'Mirá los puertos: si te sobra un recurso, un puerto lo convierte en otro.',
              `No juntes cartas de más. Con más de ${LIMITE_MANO} en la mano, un 7 te saca la mitad.`,
              'Ofrecé cambios seguido. Casi siempre a alguien le sirve lo que te sobra.',
            ],
          },
          `Para la primera vez conviene el tablero inicial, que ya trae las primeras piezas puestas, y jugar hasta ${PUNTOS_ELEGIBLES[0]} u ${PUNTOS_ELEGIBLES[1]} puntos.`,
        ],
      },
    ],
  },
  {
    titulo: 'Juego base',
    secciones: [
      {
        id: 'preparacion',
        titulo: 'Preparación',
        reglas: ['PREP-1', 'PREP-2', 'PREP-3', 'PREP-4', 'PREP-5', 'PREP-6'],
        buscar: 'empezar colocar primer poblado orden quien empieza sorteo empate dados',
        cuerpo: [
          'Primero, cada uno tira los dados y empieza quien saca más. Si empatan los más altos, vuelven a tirar solo ellos. Online, si alguien se quedó sin conexión, la app tira en su lugar.',
          'Con el tablero al azar, cada uno elige dónde empieza:',
          {
            pasos: [
              'En orden de turno, cada uno pone un poblado y un camino que lo toque.',
              'Después, en el orden inverso, cada uno pone otro poblado con su camino. El último de la primera vuelta coloca dos veces seguidas.',
              'El segundo poblado te da una carta por cada terreno que toca, salvo el desierto.',
            ],
          },
          'El segundo poblado puede ir lejos del primero, y su camino tiene que salir de él. Los dos respetan la distancia entre poblados y pueden ocupar un puerto.',
          'Con el tablero inicial las piezas ya están puestas y cada uno recibe las cartas de uno de sus poblados.',
          'Cuando termina la preparación, juega primero quien había empezado.',
        ],
      },
      {
        id: 'tableros',
        titulo: 'Tablero inicial, al azar y números sorteados',
        reglas: ['TAB-1', 'TAB-2', 'TAB-3', 'TAB-4', 'TAB-5', 'TAB-6'],
        cuerpo: [
          {
            lista: [
              'Inicial: siempre es el mismo.',
              'Al azar: se sortean los terrenos y qué cambia cada puerto. Los lugares de los puertos no se mueven.',
              'Números en espiral: se reparten en un orden fijo, desde una esquina hacia el centro, salteando los desiertos.',
              'Números sorteados: es una regla de la casa. Son las mismas fichas, repartidas al azar.',
            ],
          },
          'De cualquiera de las dos formas, en el tablero al azar un 6 o un 8 nunca queda al lado de otro 6 u 8.',
          'El ladrón empieza en el desierto. Si hay dos desiertos, en uno de ellos al azar.',
        ],
      },
      {
        id: 'producir',
        titulo: 'Producir recursos',
        reglas: ['PROD-1', 'PROD-2', 'PROD-3', 'PROD-4', 'PROD-5'],
        buscar: 'cobrar dados tirar banco sin cartas alcanza',
        cuerpo: [
          'Al tirar los dados se suman los dos. Cada terreno con ese número da su recurso a los poblados y ciudades que lo tocan: 1 carta por poblado y 2 por ciudad.',
          { diagrama: 'produccion', pie: 'Sale 8. El rojo cobra 1 trigo por su poblado y el azul, 2 por su ciudad.' },
          'El terreno donde está el ladrón no da nada, aunque salga su número.',
          `El banco tiene una cantidad limitada de cada recurso: ${banco} con 3 o 4 jugadores y ${MATERIAL_5_6.banco} con 5 o 6. Si un recurso no alcanza para pagarles a todos, ese recurso no lo cobra nadie. Pero si le corresponde a una sola persona, recibe lo que quede.`,
          'Las cartas se reparten solas y no se pueden rechazar.',
        ],
      },
      {
        id: 'ladron',
        titulo: 'El 7 y el ladrón',
        reglas: ['LAD-1', 'LAD-2', 'LAD-3', 'LAD-4', 'LAD-5', 'LAD-6', 'LAD-7', 'LAD-8'],
        buscar: 'robar descartar siete mitad',
        cuerpo: [
          'Con un 7 nadie cobra. En su lugar pasa esto, en orden:',
          {
            pasos: [
              `Quien tiene más de ${LIMITE_MANO} cartas de recurso elige la mitad y la devuelve al banco. Si es impar, se redondea hacia abajo.`,
              'Quien tiró mueve el ladrón a otro terreno. No puede dejarlo donde estaba. El desierto también vale.',
              'Roba una carta al azar a un rival que tenga un poblado o una ciudad en ese terreno. Si hay varios, elige a cuál.',
            ],
          },
          { ejemplo: `Con ${mitad} cartas descartás ${Math.floor(mitad / 2)}. Con ${LIMITE_MANO}, ninguna. Las cartas de desarrollo no se cuentan.` },
          { diagrama: 'ladron', pie: 'Mientras el ladrón esté acá, este campo no produce para nadie.' },
          'Se descarta una sola vez, aunque te sigan quedando muchas. Hasta que se termina de robar no se puede comerciar.',
          'Si en el terreno nuevo hay algún rival, robar es obligatorio. Podés elegir a uno sin cartas, pero no te llevás nada.',
          'El ladrón no impide construir al lado ni usar un puerto. El caballero también lo mueve, pero con él nadie descarta.',
        ],
      },
      {
        id: 'comercio',
        titulo: 'Comerciar con jugadores',
        reglas: ['COM-1', 'COM-2', 'COM-3', 'COM-4', 'COM-5', 'COM-9', 'COM-10'],
        buscar: 'cambiar oferta intercambio trueque propuesta',
        cuerpo: [
          'Después de tirar, quien tiene el turno puede cambiar cartas con cualquiera. Los demás no pueden comerciar entre sí.',
          {
            pasos: [
              'Tocá Comerciar y elegí qué das y qué pedís.',
              'Los demás aceptan, rechazan o te proponen otra cosa.',
              'Si acepta más de uno, elegís con quién cerrar el cambio.',
            ],
          },
          {
            lista: [
              'Los dos tienen que entregar al menos una carta: no hay regalos ni deudas.',
              'Un mismo recurso no puede estar en los dos lados.',
              'Las cartas de desarrollo no se cambian.',
              'Si rechazás una oferta, ya no la podés aceptar.',
              'Una oferta vale solo por ese turno. Si dejás de tener esas cartas, se retira sola.',
            ],
          },
          'La oferta de quien tiene el turno la ven todos. Lo que le proponés vos lo ve solo esa persona. Cuando un cambio se hace, todos ven qué se entregó.',
        ],
      },
      {
        id: 'banco',
        titulo: 'Banco y puertos',
        reglas: ['COM-6', 'COM-7', 'COM-8'],
        buscar: `cambiar barco ${TASA_BANCO}:1 ${TASA_PUERTO_GENERAL}:1 ${TASA_PUERTO_RECURSO}:1`,
        cuerpo: [
          `En tu turno, después de tirar, podés cambiar con el banco ${TASA_BANCO} cartas iguales por 1 de otro recurso. Con un poblado o una ciudad en un puerto sale más barato:`,
          {
            lista: [
              `Puerto ${TASA_PUERTO_GENERAL}:1: ${TASA_PUERTO_GENERAL} cartas iguales, de cualquier recurso, por 1.`,
              `Puerto ${TASA_PUERTO_RECURSO}:1: ${TASA_PUERTO_RECURSO} cartas del recurso dibujado en la vela por 1. Para los demás recursos no sirve.`,
            ],
          },
          { diagrama: 'puerto', pie: `Los dos muelles llegan a las esquinas que usan ese puerto. El rojo cambia ${TASA_PUERTO_RECURSO} lanas por 1 carta.` },
          'La app te muestra siempre la mejor tasa que tenés. El banco entrega solo lo que le queda.',
        ],
      },
      {
        id: 'costos',
        titulo: 'Cuánto cuesta construir',
        reglas: ['CONS-1', 'CONS-6'],
        buscar: 'precio piezas costo',
        cuerpo: [
          { ver: 'costos' },
          `Se construye en tu turno, después de tirar, pagando al banco. Cada uno tiene ${PIEZAS.camino} caminos, ${PIEZAS.poblado} poblados y ${PIEZAS.ciudad} ciudades: cuando se te acaba una pieza, no podés construir más de esas.`,
          'Lo construido queda: no se mueve ni se saca.',
        ],
      },
      {
        id: 'caminos',
        titulo: 'Construir caminos',
        reglas: ['CONS-2'],
        cuerpo: [
          `Cuesta ${listar(COSTOS.camino)}. Va en un borde libre que toque algo tuyo: un camino, un poblado o una ciudad. También puede ir por la costa.`,
          { diagrama: 'camino', pie: 'El rojo puede seguir por los bordes con ✓. Por el de la ✕ no: el poblado azul le corta el paso.' },
          'No se puede seguir de largo por una esquina donde construyó un rival.',
        ],
      },
      {
        id: 'poblados',
        titulo: 'Construir poblados',
        reglas: ['CONS-3', 'CONS-4'],
        buscar: 'distancia',
        cuerpo: [
          `Cuesta ${listar(COSTOS.poblado)} y vale ${puntosTexto(PUNTOS.poblado)}. Va en una esquina libre a la que llegue un camino tuyo.`,
          'Además, tiene que respetar la distancia: las esquinas de al lado deben estar vacías. Vale para tus poblados y para los ajenos.',
          { diagrama: 'distancia', pie: 'En las esquinas con ✕ no puede ir nada: están pegadas a un poblado. En la del ✓, sí.' },
        ],
      },
      {
        id: 'ciudades',
        titulo: 'Construir ciudades',
        reglas: ['CONS-5'],
        cuerpo: [
          `Cuesta ${listar(COSTOS.ciudad)} y vale ${PUNTOS.ciudad} puntos. Siempre reemplaza a un poblado tuyo, y desde ahí cobrás el doble.`,
          { diagrama: 'produccion', pie: 'Si sale 8, la ciudad azul cobra 2 trigos y el poblado rojo, 1.' },
          `El poblado que sacás vuelve a tu reserva y lo podés usar en otro lado. Si ya pusiste los ${PIEZAS.poblado}, tenés que convertir uno en ciudad antes de hacer otro.`,
        ],
      },
      {
        id: 'ruta',
        titulo: 'La ruta más larga',
        reglas: ['RUTA-1', 'RUTA-2', 'RUTA-3', 'RUTA-4'],
        buscar: 'premio caminos cortar',
        cuerpo: [
          `La primera persona con ${RUTA_MINIMA} caminos seguidos gana ${PUNTOS.ruta} puntos. Si otra la supera, se los lleva. Con igualarla no alcanza.`,
          { diagrama: 'ruta', pie: `La ruta roja mide ${RUTA_MINIMA}. La rama no se suma: se cuenta un solo recorrido, el más largo.` },
          'Un poblado o una ciudad de un rival en el medio corta la ruta en dos. Los tuyos no la cortan. Si los caminos forman una vuelta, se cuenta entera.',
          `Si te cortan la ruta, se mide todo de nuevo. Conservás el premio si seguís teniendo la más larga, aunque empates, con ${RUTA_MINIMA} o más. Si no, pasa a quien tenga la más larga. Si ahí empatan varios, o nadie llega a ${RUTA_MINIMA}, no lo tiene nadie hasta que alguien quede solo al frente.`,
        ],
      },
      {
        id: 'ejercito',
        titulo: 'El ejército más grande',
        reglas: ['EJER-1'],
        buscar: 'premio caballeros',
        cuerpo: [
          `La primera persona que juega ${EJERCITO_MINIMO} caballeros gana ${PUNTOS.ejercito} puntos. Si otra juega más, se los lleva. Con igualar no alcanza.`,
          'Los caballeros que tenés en la mano no cuentan: hay que jugarlos.',
        ],
      },
      {
        id: 'ganar',
        titulo: 'Cómo se gana',
        reglas: ['VIC-1', 'VIC-2', 'VIC-3', 'VIC-4'],
        buscar: 'victoria puntos final',
        cuerpo: [
          `Ganás en cuanto tenés ${PUNTOS_PARA_GANAR} puntos o más durante tu turno. La app se da cuenta sola y termina la partida.`,
          `Al crear la partida se puede elegir una meta más corta: ${PUNTOS_ELEGIBLES[0]} u ${PUNTOS_ELEGIBLES[1]} puntos.`,
          'Suman los poblados, las ciudades, los dos premios y las cartas de punto, aunque estén en secreto.',
          'Si llegás a la meta en el turno de otra persona, todavía no ganaste. Si seguís teniendo los puntos cuando empieza tu turno, ganás en ese momento, sin tirar.',
        ],
      },
    ],
  },
  {
    titulo: 'Cartas de desarrollo',
    secciones: [
      {
        id: 'cartas',
        titulo: 'Comprar y jugar cartas',
        reglas: ['DES-1', 'DES-2', 'DES-3'],
        buscar: 'desarrollo mazo',
        cuerpo: [
          `Una carta cuesta ${listar(COSTOS.desarrollo)}. Podés comprar todas las que quieras mientras queden en el mazo, que tiene ${cartasDelMazo(mazo)} con 3 o 4 jugadores y ${cartasDelMazo(MATERIAL_5_6.mazo)} con 5 o 6.`,
          {
            lista: [
              'Se juega una sola por turno.',
              'La que comprás no se puede jugar en ese mismo turno.',
              'Son secretas hasta que se juegan, y nadie te las puede robar.',
              'Una vez jugada, la carta no vuelve al mazo.',
            ],
          },
        ],
      },
      {
        id: 'carta-caballero',
        titulo: 'Caballero',
        reglas: ['DES-4', 'LAD-7'],
        carta: 'caballero',
        cuerpo: [
          'Mové el ladrón a otro terreno y robale una carta a un rival que tenga algo construido ahí. Nadie descarta.',
          'Queda a la vista delante tuyo y cuenta para el ejército más grande. La podés jugar aunque el ladrón no te moleste.',
          `Hay ${mazo.caballero} con 3 o 4 jugadores y ${MATERIAL_5_6.mazo.caballero} con 5 o 6.`,
          { ejemplo: 'El ladrón está en tu mejor terreno. Antes de tirar los dados jugás el caballero, lo mandás a otro lado y, si sale tu número, cobrás.' },
        ],
      },
      {
        id: 'carta-punto',
        titulo: 'Punto de victoria',
        reglas: ['DES-8'],
        carta: 'punto',
        cuerpo: [
          `Vale ${puntosTexto(PUNTOS.carta)}. No se juega y no gasta la carta del turno: se cuenta sola, incluso en el turno en que la comprás.`,
          'Los demás no saben que la tenés. Se muestran todas juntas al ganar.',
          `Hay ${mazo.punto}, sin importar cuántos jueguen.`,
          { ejemplo: `Tenés ${PUNTOS_PARA_GANAR - 1} puntos y comprás una carta. Si es de punto, ganás en ese momento.` },
        ],
      },
      {
        id: 'carta-caminos',
        titulo: 'Construcción de caminos',
        reglas: ['DES-5'],
        carta: 'caminos',
        cuerpo: [
          'Colocá 2 caminos sin pagarlos, con las reglas de siempre. El segundo puede seguir del primero.',
          'Si solo te entra o te queda uno, ponés ese y el otro se pierde. Si no podés poner ninguno, la carta no se puede jugar.',
          `Hay ${mazo.caminos} con 3 o 4 jugadores y ${MATERIAL_5_6.mazo.caminos} con 5 o 6.`,
          { ejemplo: `Tu ruta mide ${RUTA_MINIMA - 2}. Con esta carta llegás a ${RUTA_MINIMA} de golpe y, si nadie tiene una así, ganás los ${PUNTOS.ruta} puntos.` },
        ],
      },
      {
        id: 'carta-abundancia',
        titulo: 'Abundancia',
        reglas: ['DES-6'],
        carta: 'abundancia',
        cuerpo: [
          'Tomá 2 recursos del banco, iguales o distintos. Los podés usar en el mismo turno.',
          'Si al banco le queda una sola carta, tomás esa. Si está vacío, la carta no se puede jugar.',
          `Hay ${mazo.abundancia} con 3 o 4 jugadores y ${MATERIAL_5_6.mazo.abundancia} con 5 o 6.`,
          { ejemplo: 'Tenés 2 trigos y 1 mineral. Tomás 2 minerales y hacés una ciudad.' },
        ],
      },
      {
        id: 'carta-monopolio',
        titulo: 'Monopolio',
        reglas: ['DES-7'],
        carta: 'monopolio',
        cuerpo: [
          'Elegí un recurso: cada rival te da todas las cartas que tenga de ese recurso.',
          `Hay ${mazo.monopolio} con 3 o 4 jugadores y ${MATERIAL_5_6.mazo.monopolio} con 5 o 6.`,
          { ejemplo: 'Salió un número que les dio mucho trigo a los demás. Jugás monopolio, elegís trigo y te lo llevás todo.' },
        ],
      },
    ],
  },
  {
    titulo: '5 y 6 jugadores',
    modulo: '5-6',
    secciones: [
      {
        id: 'segunda-parte',
        titulo: 'La segunda parte del turno',
        reglas: ['PAR-1', 'PAR-2', 'PAR-3', 'PAR-4'],
        buscar: 'emparejado tercera izquierda',
        cuerpo: [
          'Con tantos jugadores se esperaría mucho entre turno y turno. Por eso cada turno tiene dos partes y juegan dos personas:',
          {
            pasos: [
              'Una persona juega su turno completo: tira, comercia y construye.',
              'Después juega la segunda parte la tercera persona a su izquierda.',
              'Cuando termina, los dados pasan a la persona siguiente a la que había tirado.',
            ],
          },
          { ejemplo: 'Juegan Ana, Beto, Caro, Dani, Euge y Fede, en ese orden. Tira Ana y la segunda parte es de Dani. Después tira Beto y la segunda parte es de Euge.' },
          'En la segunda parte podés construir, cambiar con el banco y tus puertos, comprar cartas y jugar una. No se tiran los dados ni se comercia con otros jugadores.',
        ],
      },
      {
        id: 'segunda-parte-casos',
        titulo: 'Cartas y victoria en la segunda parte',
        reglas: ['PAR-5', 'PAR-6', 'PAR-7'],
        cuerpo: [
          {
            lista: [
              'Cada parte cuenta por separado para las cartas: una carta que compraste en la segunda parte la podés jugar cuando te toque el turno completo, y al revés.',
              'En la segunda parte también se puede ganar.',
              'Si quien tiró llega a la meta, la partida termina ahí y la segunda parte no se juega.',
              'Si ya tenés los puntos cuando empieza tu segunda parte, ganás en ese momento.',
            ],
          },
        ],
      },
      {
        id: 'mas-material',
        titulo: 'Qué más cambia',
        reglas: ['TAB-5'],
        buscar: 'color ausente cinco',
        cuerpo: [
          `La isla tiene ${MATERIAL_5_6.terrenos.length} terrenos en vez de ${MATERIAL_BASE.terrenos.length}, con dos desiertos y ${MATERIAL_5_6.puertos.length} puertos. También hay más cartas en el banco y en el mazo. Cada uno tiene las mismas piezas.`,
          'Si son 5 en el tablero inicial, se sortea un color que no juega. Sus dos poblados quedan puestos: ocupan lugar, hacen respetar la distancia y cortan rutas, pero no cobran ni se les puede robar.',
        ],
      },
    ],
  },
  {
    titulo: 'Casos raros',
    secciones: [
      {
        id: 'casos-banco',
        titulo: 'El banco se queda sin cartas',
        reglas: ['PROD-3', 'PROD-4', 'COM-8', 'DES-6'],
        cuerpo: [
          { ejemplo: 'Quedan 2 lanas y hay que pagar 3 a dos personas: no cobra lana nadie. Si las 3 fueran para una sola, se llevaría las 2 que quedan.' },
          'Lo demás se paga normalmente. Un recurso agotado tampoco se puede pedir al banco, ni con un puerto ni con Abundancia.',
        ],
      },
      {
        id: 'casos-ruta',
        titulo: 'Me cortaron la ruta o empatamos',
        reglas: ['RUTA-2', 'RUTA-4'],
        cuerpo: [
          {
            lista: [
              'Empatás con quien tiene el premio: lo conserva quien ya lo tenía.',
              'Te cortan y seguís teniendo la más larga, sola o empatada: lo conservás.',
              'Te cortan y otra persona queda sola con la más larga: pasa a ella.',
              'Te cortan y quedan dos rivales empatados delante tuyo: no lo tiene nadie, por ahora.',
            ],
          },
          `Para tenerlo, siempre hacen falta ${RUTA_MINIMA} caminos seguidos o más.`,
        ],
      },
      {
        id: 'casos-puntos',
        titulo: 'Llegué a la meta y no gané',
        reglas: ['VIC-2'],
        cuerpo: [
          'Pasa cuando sumás puntos en el turno de otra persona. Por ejemplo, si a quien tenía la ruta más larga se la cortan y el premio pasa a vos. Ganás al empezar tu próximo turno, si para entonces no los perdiste.',
        ],
      },
      {
        id: 'casos-robo',
        titulo: 'Moví el ladrón y no robé',
        reglas: ['LAD-5', 'LAD-6'],
        cuerpo: ['En ese terreno no había ningún rival, o elegiste a uno sin cartas. Antes de confirmar, el botón dice cuántas cartas tiene cada uno.'],
      },
      {
        id: 'casos-carta',
        titulo: 'No me deja jugar una carta',
        reglas: ['DES-2', 'DES-5', 'DES-6'],
        cuerpo: [
          {
            lista: [
              'La compraste en este turno: esperá al próximo.',
              'Ya jugaste otra en este turno.',
              'Es Construcción de caminos y no tenés dónde ponerlos, o ya usaste todos.',
              'Es Abundancia y el banco está vacío.',
              'Es un Punto de victoria: no se juega, se cuenta solo.',
            ],
          },
        ],
      },
    ],
  },
  {
    titulo: 'La app',
    secciones: [
      {
        id: 'crear-sala',
        titulo: 'Crear una sala e invitar',
        reglas: [],
        buscar: 'online enlace codigo unirse',
        cuerpo: [
          {
            pasos: [
              'En el inicio elegí Online, poné tu nombre y tocá Crear una sala.',
              'Tocá Compartir el enlace y mandalo por el chat del grupo. También sirve dictar el código de 6 letras y números.',
              'Elegí cuántos juegan, el tablero y hasta cuántos puntos.',
              'Cada uno entra, elige su color y toca Estoy listo.',
              'Cuando están todos, tocá Empezar partida.',
            ],
          },
          'Si cambiás las opciones, los demás tienen que volver a marcar que están listos.',
          'El celular o la PC de quien crea la sala hace de árbitro. Mientras tenga la app cerrada o la pantalla bloqueada, la partida queda en pausa para todos. Si pueden elegir, conviene que la cree quien tenga mejor batería y conexión.',
        ],
      },
      {
        id: 'un-celular',
        titulo: 'Jugar en un solo celular',
        reglas: [],
        buscar: 'pasar local sin internet',
        cuerpo: [
          'Elegí Un solo celular en el inicio. No hace falta internet. En cada turno la app tapa las cartas y dice a quién pasarle el celular.',
          'Para comerciar, armás la oferta y elegís a quién preguntarle. Le pasás el celular, responde con sus cartas a la vista y te lo devuelve.',
        ],
      },
      {
        id: 'volver',
        titulo: 'Volver a una partida',
        reglas: [],
        buscar: 'salir menu pausa pausar atras reconectar recargar cerre guardada continuar seguir se corto',
        cuerpo: [
          'Para salir sin perderla, tocá Ajustes, el botón con el engranaje, y Salir al menú. Ahí mismo aparece Volver a la partida. Online, si sale quien creó la sala, la partida se pausa para todos; si sale otra persona, conserva su lugar.',
          'La partida se guarda sola en cada jugada. Si cerraste la app, se apagó el celular o recargaste la página, abrila de nuevo en el mismo celular y el mismo navegador: vuelve sola a donde estabas.',
          {
            lista: [
              'Si no vuelve sola, tocá Volver a la partida.',
              'También podés abrir otra vez el enlace de la sala: recuperás tu lugar y tus cartas.',
              'Si se corta internet, no toques nada. La app prueba cada pocos segundos hasta conectarse.',
              'Si quien se fue es quien creó la sala, todos esperan. Cuando vuelva a abrir la app, la partida sigue. Puede tardar cerca de un minuto.',
            ],
          },
          'No funciona desde otro celular, otro navegador ni una ventana de incógnito: el lugar queda guardado en el dispositivo con el que entraste.',
          'Se guarda una sola partida por navegador. Salir al menú no la borra, pero si tocás Dejarla o Abandonar, ya no se puede recuperar. Si la app se actualizó con cambios en las reglas, una partida vieja puede no servir más; en ese caso, avisa.',
        ],
      },
      {
        id: 'instalar',
        titulo: 'Instalar la app',
        reglas: [],
        buscar: 'pantalla de inicio icono descargar iphone android sin conexion',
        cuerpo: [
          `${APP_NAME} funciona en el navegador, pero instalada ocupa toda la pantalla y se abre desde su ícono, también sin internet.`,
          {
            lista: [
              'Android o PC, con Chrome o Edge: tocá Instalar la app en el inicio. Si en vez de instalarse se abre esta página, buscá Instalar en el menú del navegador.',
              'iPhone o iPad: en Safari, tocá Compartir y después Agregar a inicio.',
            ],
          },
          'En iPhone, instalala antes de empezar: lo que jugabas en Safari no pasa a la app instalada, y los enlaces de las salas se abren en Safari. Para entrar desde la app, escribí el código.',
          'Sin internet podés jugar en un solo celular y leer este manual. Para jugar online hace falta conexión.',
          'Cuando hay una versión nueva, la app te avisa en el inicio y vos decidís cuándo actualizar. Mientras tanto sigue la que tenías, así no se corta una partida.',
        ],
      },
      {
        id: 'conexion',
        titulo: 'Problemas de conexión',
        reglas: [],
        buscar: 'no entra error sala no existe wifi datos moviles',
        cuerpo: [
          {
            lista: [
              'No aparece la sala: revisá el código y que quien la creó tenga la app abierta y la pantalla encendida.',
              'La sala está llena o la partida ya empezó: no se puede sumar nadie más. Quien ya estaba jugando sí puede volver.',
              'Alguien no logra entrar: que pruebe con otra red. Pasar de datos móviles a wifi, o al revés, suele resolverlo. Algunas redes de trabajo o de escuelas bloquean este tipo de conexión.',
              'Dice que hay otra versión: vuelvan los dos al inicio y toquen Actualizar donde aparezca.',
              'Dice que la abriste en otra pestaña: seguí jugando en esa, o tocá Volver a conectarme para traerla a esta.',
            ],
          },
          'Durante una partida online la pantalla queda encendida. Si la bloqueás, tu celular corta la conexión y la app vuelve a entrar cuando lo desbloqueás.',
        ],
      },
      {
        id: 'avisos',
        titulo: 'Sonido, avisos y chat',
        reglas: [],
        buscar: 'ajustes engranaje versión silencio silenciar vibrar temporizador tiempo volumen mensajes escribir reacciones',
        cuerpo: [
          'El sonido y la vibración se apagan y se prenden en Ajustes, el botón con el engranaje. La app se acuerda de lo que elegiste. Si tu equipo no puede vibrar, esa opción no aparece.',
          'Online, cuando te toca o te ofrecen un cambio, el celular vibra, suena una campanita y cambia el título de la pestaña. También vibra cuando cobrás.',
          `Online, el botón con la carita abre el chat: se escribe o se manda una reacción de un toque, y lo ven todos. El número rojo cuenta lo que falta leer. Entran hasta ${CHAT.largo} letras por mensaje y ${CHAT.cuantos} mensajes cada ${CHAT.cada / 1000} segundos.`,
          'El parlante del chat lo silencia: deja de sonar y de contar lo que falta leer, pero se puede abrir igual. Vale solo en tu dispositivo.',
          `Quien crea la sala puede poner un tiempo por turno: ${enLista(TEMPORIZADORES.map((t) => String(t / 60))).replace(' y ', ' o ')} minutos. Es solo un aviso: cuando se acaba, nadie pierde el turno.`,
        ],
      },
    ],
  },
  {
    titulo: 'Glosario',
    secciones: [
      {
        id: 'glosario',
        titulo: 'Palabras del juego',
        reglas: ['CONS-4', 'EJER-1', 'RUTA-3'],
        cuerpo: [
          {
            lista: [
              'Banco: de donde salen y a donde vuelven las cartas de recurso.',
              'Carta de desarrollo: se compra sin saber cuál es y da una ventaja o un punto.',
              'Desierto: el terreno que no produce.',
              'Distancia: entre dos poblados o ciudades tiene que quedar al menos una esquina vacía.',
              `Ejército más grande: el premio de quien jugó más caballeros, desde ${EJERCITO_MINIMO}.`,
              'Ficha: el número que está sobre un terreno.',
              'Ladrón: la figura que frena un terreno. Se mueve con un 7 o con un caballero.',
              'Meta: los puntos que hacen falta para ganar.',
              'Producir: cuando un terreno entrega recursos porque salió su número.',
              `Puerto: un barco en la costa que mejora el cambio con el banco.`,
              'Recurso: madera, ladrillo, lana, trigo o mineral.',
              `Ruta más larga: el premio de quien tiene más caminos seguidos, desde ${RUTA_MINIMA}.`,
              'Segunda parte: con 5 y 6 jugadores, la parte del turno que juega otra persona sin tirar los dados.',
            ],
          },
        ],
      },
    ],
  },
]

export const SECCIONES: readonly Seccion[] = CAPITULOS.flatMap((c) => c.secciones)

const textoDe = (b: Bloque): string =>
  typeof b === 'string' ? b : 'lista' in b ? b.lista.join(' ') : 'pasos' in b ? b.pasos.join(' ') : 'ejemplo' in b ? b.ejemplo : 'pie' in b ? b.pie : ''
/** Sin mayúsculas ni acentos, para buscar. */
const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Las que tienen todas las palabras. Primero, las que las tienen en el título. */
export function buscar(texto: string, capitulos: readonly Capitulo[] = CAPITULOS): Seccion[] {
  const palabras = plano(texto).split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return []
  const estan = (donde: string) => palabras.every((p) => plano(donde).includes(p))
  const todas = capitulos.flatMap((c) => c.secciones)
  const enTitulo = todas.filter((s) => estan(s.titulo))
  return [...enTitulo, ...todas.filter((s) => !enTitulo.includes(s) && estan([s.titulo, s.buscar, ...s.cuerpo.map(textoDe)].join(' ')))]
}
