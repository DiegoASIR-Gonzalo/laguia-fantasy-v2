# Historial de versiones de LAGUÍA

La versión actual está en el archivo `VERSION` (una línea, legible por máquina).
Cada cambio que otro Muse deba saber sube la versión: menor (2.X.0) si es
función nueva, parche (2.X.Y) si es arreglo o aclaración, y añade su entrada
aquí y en Novedades de `MUSE.md`.

## v2.10.1 — 2026-12-19
- Reglas aprendidas de la jornada 17: once incompleto (menos de 11)
  al empezar la jornada = cero puntos, igual que saldo negativo;
  avisar en un solo mensaje con la consecuencia delante.
- Cierre de cláusulas 24 horas antes de cada jornada, reapertura al
  empezar; un clausulazo al reabrir no cuenta esa jornada.
- Preflight de sesión antes de una acción autorizada con hora fija y
  enlace de revinculación solo cuando el usuario esté listo para
  aprobarlo (caduca en 5 minutos).

## v2.10.0 — 2026-12-17
- Clausulazo al segundo exacto en el CLI: `accion clause` acepta
  `--a-las <ISO con zona>` junto a jugador, ficha, vendedor, importe y
  `--confirmar`; el proceso queda preparado, espera hasta el desbloqueo y
  dispara entonces. Solo reintenta si el servidor responde que la cláusula
  todavía está bloqueada; cualquier otro error detiene la operación.
- Regla aprendida del caso Ratiu (2026-12-17): un clausulazo autorizado al
  desbloqueo nunca se deja para una revisión del minuto siguiente.

## v2.9.2 — 2026-12-15
- Nuevo automatismo ofrecible en el menú de MUSE.md: radar de exposición
  propia. Revisión diaria que avisa si un jugador propio tiene la cláusula
  igual o poco subida sobre su valor de mercado, sin blindar, y se
  desbloquea pronto o ya está desbloqueada, para subirla antes de que se
  la paguen (caso Agoumé). Solo avisa; subir la cláusula necesita el sí
  expreso del usuario.

## v2.9.1 — 2026-12-15
- Regla aprendida de un error real: avisar antes si un jugador propio tiene
  la cláusula igual o muy cerca de su valor de mercado y se desbloquea,
  para subir la cláusula (el blindaje dura 24/48 h y es un parche). Caso
  Agoumé, clausulado por su valor exacto el 2026-12-15.
- Antes de un clausulazo, comprobar hueco en plantilla (24/24 máximo;
  lección Rosier el mismo día).

## v2.9.0 — 2026-12-15
- Auditoría completa de endpoints: lecturas nuevas en servidor y CLI —
  detalle de ofertas recibidas con importe e ID (`ofertas`, y dentro de
  `todo --json` como `ofertasRecibidas`), historial de mercado
  (`historial-mercado`, también en `todo`), actividad paginada, equipos de
  la liga, clasificación y once por jornada, calendario por jornada,
  histórico de valor, detalle de jugador en la liga, estado de blindaje y
  usuario.
- Oferta directa por un jugador rival no anunciado (`accion direct-offer`)
  y guardar el once por CLI (`guardar-once`), siempre con `--confirmar`.

## v2.8.0 — 2026-12-15
- Acciones de mercado que faltaban, en servidor y CLI: retirar un jugador
  del mercado (`unlist-player`), aceptar/rechazar ofertas recibidas
  (`accept-offer`/`reject-offer`) y cancelar tu oferta o tu puja
  (`cancel-offer`/`cancel-bid`), siempre con `--confirmar` y el sí expreso.
- En la web, «Retirar del mercado» en las acciones del jugador propio
  anunciado. Aceptar/rechazar ofertas y cancelar pujas/ofertas, por CLI.

## v2.7.0 — 2026-12-14
- Letra Monocraft en los estilos retro de tarjeta (teletexto, arcade, programa).
- Saldo antes y saldo después en todas las tarjetas, sea cual sea el tema.
- Historial de versiones (`VERSION` + este archivo) y aviso con tarjeta
  «LAGUÍA actualizada de vX a vY» cuando un automatismo hace pull y hay novedad.

## v2.6.0 — 2026-12-13
- Tarjetas visuales para los avisos del Fantasy con 6 estilos elegibles
  (cromo, programa, arcade, duotono, ticket, teletexto).
- Muestras para elegir la primera vez y elección guardada que no cambia sola.
- Foto del jugador y escudo en la tarjeta, siempre acompañada de consejo en texto.

## v2.5.1 — 2026-12-13
- Aclaración: la recompensa diaria son dos de 100.000 € (200.000 € en total);
  por terminal se reclama dos veces y se comprueba por el saldo.

## v2.5.0 — 2026-12-12
- Comando `jugador <nombre>` con ficha completa: valor, cláusula, tendencia,
  últimos partidos y titularidad. Variación de valor también de los rivales.
- Menú de automatismos: al vincular, Muse pregunta cuáles quiere el usuario
  y no activa ninguno que no elija.

## v2.4.0 — 2026-12-12
- Vinculación del asistente por enlace de aprobación con un clic, además de
  código manual y QR por partes a pantalla completa.
- Código de vinculación a pantalla completa de verdad, entero y sin scroll.

## v2.3.0 — 2026-12-12
- Asistente por comandos (`scripts/laguia.mjs`) con código de vinculación y
  JSON completo: cláusulas, blindajes, mercado, probabilidades, todo.
- Blindaje de jugadores desde la web y desde la terminal.

## v2.2.0 — 2026-12-12
- El acceso se puede completar en otro navegador: el estado viaja sellado,
  así el authredirect capturado en un navegador vale en otro.
- `MUSE.md`: guía de LAGUÍA para el Muse de cualquier usuario.

## v2.1.0 — 2026-12-03
- Fichaje inteligente en el mercado de la liga, con impacto y coste claros.

## v2.0.0 — 2026-11-16
- LAGUÍA V2.0: web para jugar a LALIGA Fantasy desde el navegador, con
  plantilla, mercado, rivales, calendario, asistente y recompensa diaria.
