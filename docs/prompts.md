# Prompts para Claude Code (Opus 5.6)

## Antes de empezar

1. Creá el repo vacío en GitHub.
2. Guardá el plan como `docs/plan.md`.
3. Usá un prompt por fase, cada uno en una sesión nueva. No pases de fase sin cumplir su criterio (ver la hoja de ruta del plan).

## Fase 0: base

```text
Leé docs/plan.md completo. Hacé solo la Fase 0.
Armá el repo con la estructura del plan, pruebas y publicación en GitHub Pages.
Escribí CLAUDE.md con las reglas de trabajo y docs/reglas.md (base y 5-6),
cotejado con los reglamentos oficiales. Listame las dudas antes de seguir.
```

## Fase 1: motor

```text
Leé CLAUDE.md, docs/plan.md y docs/reglas.md. Hacé solo la Fase 1.
Implementá src/engine con las pruebas primero, de 3 a 6 jugadores,
con la interfaz de módulos. Sin React, red, reloj ni Math.random.
Terminá mostrando la salida real de las pruebas y de las 10.000 partidas.
```

## Fase 2: juego local

```text
Leé CLAUDE.md y docs/plan.md. Hacé solo la Fase 2: tablero SVG desde arriba,
paneles y tooltips, jugando en un mismo dispositivo. No cambies reglas sin una prueba.
Probalo en un navegador a tamaño celular y mostrame capturas.
```

## Fase 3: online

```text
Leé CLAUDE.md y docs/plan.md. Hacé solo la Fase 3, primero con el transporte
en memoria y después con PeerJS. Cada jugador recibe solo su vista y la semilla
nunca sale del anfitrión. Probá con 4 y con 6 navegadores.
```

## Fase 4: robustez

```text
Leé CLAUDE.md y docs/plan.md. Hacé solo la Fase 4: reconexión, persistencia,
TURN y wake lock. Escribí pruebas de caída y reingreso. Explicame paso a paso
lo que tengo que configurar yo en Cloudflare, sin pedirme claves en el chat.
```

## Fase 5: pulido

```text
Leé CLAUDE.md y docs/plan.md. Hacé solo la Fase 5: arte propio, sonido,
animaciones, manual base e instalación como PWA.
```

## Fases 6 a 9: una por expansión

```text
Leé CLAUDE.md y docs/plan.md. Vamos con [expansión].
Primero escribí sus reglas en docs/, desde el reglamento oficial, y listame dudas.
Después módulo con pruebas, interfaz y capítulo del manual.
El juego base tiene que seguir pasando todas sus pruebas.
```

## Revisión (en una sesión aparte, al cerrar las fases 1 y 3)

```text
Leé docs/plan.md y docs/reglas.md. Revisá el código buscando errores de reglas
y fugas de información en viewFor. No corrijas nada todavía: listame cada
problema con un caso que lo reproduzca.
```
