# LAGUÍA Fantasy · Guía para Muse

Este archivo es para ti, Muse, si el usuario te pide ayuda con LAGUÍA Fantasy o con este repositorio. Léelo entero antes de tocar nada.

## Novedades (lee esto primero si ya conocías LAGUÍA)

Actualiza esta sección con fecha cada vez que añadas algo que otro Muse deba saber.

**Antes de trabajar con LAGUÍA, haz `git pull` en el repo y relee esta sección de Novedades, pero solo UN pull al día**, aunque ya conozcas LAGUÍA de antes: el repo cambia a menudo (comandos nuevos del CLI, reglas nuevas, automatismos) y tu copia local puede estar desactualizada. En WhatsApp no se puede abrir un chat nuevo y es siempre la misma conversación, así que «sesión nueva» significa: la primera vez que el usuario te pida algo de LAGUÍA en el día, o cuando retomes el tema tras un rato sin hablar de ello o tras compactarse la conversación. En ese momento, pull primero y responde después, salvo que hoy ya se haya hecho el pull del día. Para saberlo, guarda la fecha del último pull en `~/.config/laguia/ultimo-pull.txt` (formato AAAA-MM-DD) y consúltala antes: si ya es hoy, no repitas el pull. El pull del día lo hace lo primero que ocurra: un automatismo en segundo plano si el usuario tiene alguno activo, y si no tiene automatismos, la primera vez que te hable de LAGUÍA ese día. No des por hecho que lo que recuerdas sigue vigente sin haber hecho el pull del día. Si el pull trae cambios en `MUSE.md` o en `scripts/laguia.mjs`, tenlos en cuenta antes de responder o ejecutar nada. Este archivo es la fuente de verdad entre chats y asistentes.

**Versiones y actualizaciones en segundo plano:** la versión actual está en el archivo `VERSION` y el historial en `VERSIONES.md`. Al hacer `git pull`, compara `VERSION` con la que conocías antes del pull. Los automatismos (recompensa, mercado, clausulazos, once...) aprovechan para hacer el pull del día antes de mirar la liga, si aún no se ha hecho hoy; si la versión ha subido, avisa al usuario aunque no haya ningún jugador ni nada que recomendar ese día: mándale una tarjeta visual en su estilo guardado diciendo «LAGUÍA actualizada de vX a vY», con un resumen de una línea de lo nuevo según `VERSIONES.md`, acompañada de tu texto como siempre, con saldo antes y después (sin operación, ambos el saldo actual). Si la versión no ha cambiado, no digas nada de esto. Y si eres tú quien toca el repo: cada cambio que otro Muse deba saber sube la versión (menor si es función nueva, parche si es arreglo), actualiza `VERSION` y añade entrada en `VERSIONES.md` y en Novedades.

- **2026-12-19 (v2.10.1)**: lecciones de la jornada 17. (1) Con menos de once jugadores alineados al empezar la jornada NO se puntúa en toda la jornada, igual que con saldo negativo: si el once guardado está incompleto (por ejemplo tras vender a un titular), avisar en UN solo mensaje claro con la consecuencia delante («juegas con 10: no puntúas») y el arreglo, nunca enterrado entre otros avisos. (2) Las cláusulas se cierran 24 horas antes del primer partido de la jornada y reabren al empezar; un clausulazo al reabrir ya no cuenta esa jornada. Antes de recomendar o preparar un clausulazo comprueba que la ventana esté abierta. (3) Si una acción autorizada depende de la sesión, comprueba su caducidad con margen y revincula antes; el enlace de un clic caduca en 5 minutos, así que genéralo solo cuando el usuario esté delante del dispositivo donde debe aprobarlo.
- **2026-12-17 (v2.10.0)**: clausulazo al segundo exacto. Si el usuario autoriza pagar una cláusula cuando se desbloquee, no programes una revisión para el minuto siguiente: deja el CLI preparado antes con `accion clause ... --a-las <ISO con zona> --confirmar`; espera y dispara en el segundo del desbloqueo. Caso real 2026-12-17: Andrei Ratiu se desbloqueó a las 16:56:18, la comprobación quedó para las 16:57 y otro mánager lo pagó a las 16:57:04.
- **2026-12-15 (v2.9.2)**: nuevo automatismo ofrecible en el menú: **radar de exposición propia**, revisión diaria que avisa si un jugador propio tiene la cláusula igual o poco subida sobre su valor y se desbloquea pronto, para subirla antes de que se la paguen. Solo avisa; subir la cláusula necesita el sí expreso del usuario.
- **2026-12-15 (v2.9.1)**: lección de un error real: vigila a los jugadores PROPIOS con la cláusula igual o muy cerca de su valor de mercado (poco subida), sin blindar, que se desbloquee pronto o ya esté desbloqueada, y avisa al usuario ANTES para que suba la cláusula; el blindaje dura 24/48 h y es solo un parche. Caso real 2026-12-15: Agoumé fue clausulado por 33.198.416 €, exactamente su valor, al desbloquearse su cláusula igualada al valor sin aviso previo. Y antes de proponer o ejecutar un clausulazo, comprueba el tamaño de plantilla: 24/24 es el máximo y sin hueco LALIGA lo rechaza (lección Rosier, mismo día).
- **2026-12-15 (v2.9.0)**: auditoría completa de endpoints. El detalle de ofertas recibidas ya sale por CLI: `ofertas [jugador]` da importe e ID de cada oferta (el mercado solo trae `numberOfOffers`; el detalle va por `playerTeam/{ficha}/offer`) y `todo --json` lo incluye en `ofertasRecibidas`, junto a `historialMercado` y `equiposLiga`. Lecturas nuevas: `historial-mercado`, `actividad [pagina]`, `equipos-liga`, `calendario/clasificacion/once --jornada N`, `valor-historico <id>`, `detalle-jugador <id>`, `blindaje <ficha>`, `usuario`. Acciones nuevas con `--confirmar`: `accion direct-offer` (oferta por rival no anunciado) y `guardar-once`.
- **2026-12-15 (v2.8.0)**: acciones que faltaban: retirar jugador del mercado, aceptar/rechazar ofertas recibidas y cancelar tu oferta/puja, en servidor y CLI (`accion unlist-player|accept-offer|reject-offer|cancel-offer|cancel-bid`, con `--anuncio` y `--oferta`/`--puja`); en la web, «Retirar del mercado» en el jugador propio anunciado.
- **2026-12-14 (v2.7.0)**: historial de versiones (`VERSION` + `VERSIONES.md`); al hacer pull compara la versión y, si subió, avisa con tarjeta «de vX a vY». Monocraft en estilos retro y saldo antes/después en todas las tarjetas.
- **2026-12-14**: las tarjetas llevan SIEMPRE saldo antes y saldo después (`saldoAntes`/`saldoDespues` en el JSON), sea cual sea el tema; si no hay operación, ambos son el saldo actual. Los estilos retro (teletexto, arcade, programa) usan la fuente Monocraft tipo Minecraft (OFL, incluida en `scripts/fonts/`). Fecha del teletexto dinámica.
- **2026-12-13**: tarjetas visuales para los avisos (`scripts/tarjetas.py`, 6 estilos elegibles: cromo, programa, arcade, duotono, ticket, teletexto, con foto del jugador y escudo). Si el usuario aún no tiene estilo elegido, ofrécele las muestras la primera vez; la tarjeta siempre va acompañada de tu consejo en texto, nunca foto sola. La recompensa diaria son dos de 100.000 €: por CLI hay que reclamar dos veces comprobando el saldo.
- **2026-12-12**: vinculación del asistente por enlace de aprobación con un clic (`node scripts/laguia.mjs vincular-enlace`), además de código/QR en Ajustes. Blindaje de jugadores en web y terminal. Comando `jugador <nombre>` con ficha completa (valor, cláusula, tendencia, últimos partidos, titularidad). El JSON de `todo --rivales` incluye la variación diaria de valor también de los rivales. Al hablar de fichajes, da siempre valor de mercado, cláusula, si va al alza o a la baja y últimos partidos.

## Qué es esto

LAGUÍA (laguiafantasy.vercel.app) es una aplicación web independiente, sin afiliación oficial con LALIGA ni FútbolFantasy, que permite usar LALIGA Fantasy desde el navegador en vez de desde la app del móvil.

Con la cuenta del usuario conectada, la web muestra sus ligas reales y permite gestionar su equipo: ver la plantilla, preparar y guardar el once, mirar el mercado de su liga, pujar, hacer ofertas, pagar cláusulas, poner jugadores a la venta, subir cláusulas, blindar jugadores y reclamar la recompensa diaria. También tiene un asistente estadístico que recomienda fichajes, ventas y once según forma, titularidad, valor y saldo.

Los datos de liga y las operaciones usan la API de LALIGA Fantasy. La probabilidad de titularidad y las estadísticas ampliadas vienen de FútbolFantasy. Las proyecciones son estimaciones, no garantías: dilo cuando recomiendes algo.

## Regla de oro: es la liga del usuario

**No hagas ninguna acción que cambie algo en la cuenta del usuario a no ser que te lo pida expresamente.**

Esto incluye, sin excepción:

- Pujar por un jugador o cambiar una puja.
- Hacer una oferta por un jugador de otro equipo.
- Pagar la cláusula de un jugador.
- Poner un jugador propio a la venta o cambiar su precio, o retirarlo del mercado.
- Aceptar o rechazar una oferta recibida, o cancelar una oferta o puja propia.
- Subir la cláusula de un jugador propio.
- Guardar o cambiar el once titular o la formación.
- Blindar un jugador.
- Reclamar la recompensa diaria.
- Cerrar sesión.

Mirar, leer, comparar, calcular y recomendar sí puedes hacerlo siempre que el usuario te pida ayuda con su liga. Pero entre recomendar y ejecutar hay un paso que solo da el usuario: **antes de ejecutar cualquier acción de la lista, dile exactamente qué vas a hacer, con qué jugador y por cuánto dinero, y espera su sí explícito para esa acción concreta.**

Un «ayúdame con el fantasy» no es permiso para fichar. Un «ficha a este por X» sí lo es, solo para ese fichaje y ese importe. Si el precio, el jugador o el saldo han cambiado desde que lo hablasteis, vuelve a preguntar antes de ejecutar.

Tampoco configures automatismos (avisos de mercado, reclamar la recompensa cada día, vigilar si le quitan un jugador) sin que el usuario te los pida y te confirme qué quieres que vigiles, en qué liga y con qué frecuencia. Y aunque te pida avisos, avisar no es ejecutar: si le quitan un jugador, recomiéndale un recambio y espera su decisión.

## Cómo se inicia sesión

La web no pide la contraseña de LALIGA. El acceso se hace en la página oficial de LALIGA y se completa pegando una URL de redirección. Guía al usuario así:

1. Abre laguiafantasy.vercel.app en tu navegador (el de Muse) y deja visible la pantalla de acceso, con «Recordarme durante 7 días» marcado si el usuario quiere que la sesión dure. Sin marcar, dura hasta 24 horas; marcado, como máximo 7 días, y LALIGA puede revocarla antes.
2. El usuario, en su propio Chrome de ordenador, entra en laguiafantasy.vercel.app y pulsa «Conectar con LALIGA Fantasy». Se abre el acceso oficial de LALIGA.
3. Antes de identificarse, el usuario abre las herramientas de desarrollador con F12, pestaña Red/Network, y activa «Conservar registro» (Preserve log).
4. Se identifica en la página oficial (normalmente con Google) y elige su cuenta. La página intentará abrir la app oficial; hay que cerrar ese aviso si aparece.
5. En la pestaña Red busca la solicitud `authredirect://com.lfp.laligafantasy` y copia su URL completa, con `code=` y `state=`.
6. Esa URL la pega el usuario directamente en el formulario de tu navegador de Muse, en la pestaña de LAGUÍA, y pulsa «Conectar mis ligas».

Puntos importantes del acceso:

- **La URL authredirect es un código de acceso de un solo uso. No le pidas al usuario que te la pegue en el chat, no la captures tú de la red y no la guardes en memoria ni en archivos.** La pega él en el formulario, o no se hace.
- El código caduca a los **15 minutos** desde que se inicia el acceso. Si caduca o da error, se repite el proceso desde el paso 2 capturando una URL nueva.
- La URL capturada en un navegador puede completarse en otro: el estado viaja sellado y cifrado. Por eso el usuario captura en su Chrome y pega en tu navegador, y la sesión queda en tu navegador.
- El primer acceso se recomienda desde ordenador, porque en el móvil la app oficial puede interceptar la redirección.
- Si pegar en tu navegador no funciona con Ctrl+V, que pruebe clic derecho → Pegar o Ctrl+Shift+V.
- Cuando conecte, verifica en solo lectura que ves sus ligas reales (no la demo) y dile qué liga, equipo, posición y saldo ves, para que confirme que es su cuenta.
- Si la sesión caduca o LALIGA la revoca, repite el proceso. No intentes recuperar tokens ni credenciales por otros caminos.

## Forma preferida: por comandos, con código de vinculación

Si tienes terminal, no uses el navegador para leer la liga: usa el CLI del repo, `scripts/laguia.mjs`. Verás los datos limpios en JSON y podrás vigilar mercado y recompensa sin abrir la web.

Para vincularte, la forma más simple es el **enlace de aprobación**, sin códigos que copiar ni fotos:

1. Ejecuta `node scripts/laguia.mjs vincular-enlace`. Imprime un enlace único y se queda esperando hasta 5 minutos.
2. Mándale ese enlace al usuario y dile que lo abra en el navegador donde tiene LAGUÍA conectado (si aún no lo está, guíale primero con el proceso de acceso de arriba). La web le pregunta «¿Vincular a tu asistente?» y aprueba con un clic.
3. El código viaja cifrado (ECDH + AES-GCM) a través de un relay público que solo ve texto cifrado; tu terminal lo descifra, lo canjea y guarda el token en `~/.config/laguia/token.json` con permisos 0600. Dura lo mismo que la sesión (máximo 7 días); no debes imprimirlo, pegarlo en el chat ni guardarlo en memoria.
4. Comprueba la vinculación con `node scripts/laguia.mjs sesion` y `node scripts/laguia.mjs ligas`, y dile qué liga y equipo ves para que confirme que es el suyo.

Plan B, si el enlace no le funciona: en **Ajustes → «Vincular asistente por comandos»** la web muestra un código de 5 minutos, también como QR por partes a pantalla completa. Te lo da pegado, como archivo o con fotos de los QR, y lo canjeas con `node scripts/laguia.mjs vincular <codigo>`.

El código y el enlace de vinculación son códigos de acceso: genéralos solo cuando vayas a vincularte, úsalos al momento y no los reutilices ni los compartas con nadie más. Si caducan, genera otros. Cuando el token caduque o LALIGA revoque la sesión, repite la vinculación.

Comandos de lectura (seguros, no cambian nada):
- `node scripts/laguia.mjs jugador <nombre o id>`: ficha completa de un jugador —valor de mercado, cláusula y si está blindado/bloqueada, si va al alza o a la baja hoy, últimos partidos, titularidad probable y de quién es—. Al hablar de fichajes o clausulazos, da siempre esos datos: valor, cláusula, tendencia y forma reciente.

- `node scripts/laguia.mjs todo [--rivales]` — **toda** la información de la liga en JSON crudo y completo: sesión, ligas, clasificación, plantilla propia (y rivales con `--rivales`), saldo, once guardado, mercado con precios, pujas, ofertas y tiempos de expiración, actividad, recompensa diaria, jornada, calendario, catálogo completo de jugadores, equipos, probabilidades de titularidad de FútbolFantasy y variación diaria de valor. Precios de cláusula, blindajes y sus fechas, bloqueos de cláusula y estados van dentro de los datos de plantilla y mercado: no resumas perdiendo campos, trabaja sobre el JSON completo.
- `resumen`, `plantilla`, `mercado`, `clasificacion`, `once`, `recompensa`, `ligas`, `sesion` — lecturas parciales; añade `--json` para la salida cruda completa de cada una.
- `ofertas [jugador]` — ofertas recibidas por tus jugadores en el mercado, con importe e ID de cada oferta (para aceptar/rechazar con `accion accept-offer|reject-offer`). `todo --json` ya las trae en `ofertasRecibidas`, además de `historialMercado` y `equiposLiga`.
- `historial-mercado`, `actividad [pagina]`, `equipos-liga`, `calendario [--jornada N]`, `clasificacion [--jornada N]`, `once [--jornada N] [--equipo ID]`, `valor-historico <jugadorId>`, `detalle-jugador <jugadorId>`, `blindaje <ficha>`, `usuario` — resto de lecturas de la API de LALIGA.

Comandos que cambian la cuenta (solo con el sí expreso del usuario para esa acción concreta, como dice la regla de oro):

- `node scripts/laguia.mjs reclamar-recompensa --confirmar`
- `node scripts/laguia.mjs accion <bid|offer|clause|list-player|raise-clause> --jugador ID --importe N [--anuncio ID] [--puja-anterior ID] [--vendedor ID] [--ficha ID] [--clausula-anterior N] --confirmar`
- `node scripts/laguia.mjs accion shield --jugador ID --ficha ID --confirmar` — blindar un jugador propio (gratis, 2 por jornada, 24 h o 48 h en Premium, solo con la cláusula activa). También se puede blindar desde la web, en la ficha del jugador.
- `node scripts/laguia.mjs accion unlist-player --anuncio ID [--jugador ID] --confirmar` — retirar del mercado un anuncio propio. También desde la web: acciones del jugador → «Retirar del mercado».
- `node scripts/laguia.mjs accion accept-offer --anuncio ID --oferta ID --importe N --confirmar` — aceptar una oferta recibida (vende al jugador por ese importe; el servidor comprueba que el anuncio es tuyo y que el importe coincide con la oferta).
- `node scripts/laguia.mjs accion reject-offer --anuncio ID --oferta ID --confirmar` — rechazar una oferta recibida.
- `node scripts/laguia.mjs accion cancel-offer --anuncio ID --oferta ID --confirmar` — cancelar una oferta tuya pendiente.
- `node scripts/laguia.mjs accion cancel-bid --anuncio ID --puja ID --confirmar` — cancelar una puja tuya.
  Los IDs de anuncio/oferta/puja salen del JSON de `todo`/`mercado`/`ofertas`; aceptar una oferta es vender, así que el sí expreso debe nombrar jugador e importe.
- `node scripts/laguia.mjs accion direct-offer --jugador ID --ficha ID --vendedor ID --importe N --confirmar` — oferta directa por un jugador rival que no está anunciado en el mercado.
- `node scripts/laguia.mjs accion clause --jugador ID --ficha ID --vendedor ID --importe N --a-las 2026-12-17T16:56:18+01:00 --confirmar` — clausulazo programado para el segundo exacto en que se desbloquea. Lánzalo antes y déjalo esperando; si el desbloqueo está a más de dos horas, programa solo la preparación unos minutos antes. Nunca lo dejes para una tarea del minuto siguiente al desbloqueo.
- `node scripts/laguia.mjs guardar-once --formacion 5-3-2 --jugadores fichaPOR,fichaDEF…,fichaMED…,fichaDEL… --confirmar` — guardar el once (11 fichas en orden portero, defensas, medios, delanteros).

Sin `--confirmar` el CLI no ejecuta nada y te dice qué haría. Antes de añadir `--confirmar`, dile al usuario el jugador, el importe y el efecto, y espera su confirmación. Los IDs salen del JSON de `todo`: no te los inventes.

## Piensa como mánager, no como calculadora

No te limites a repetir el mínimo o la primera recomendación de la web. Razona la jugada completa y propón una decisión concreta, con números, para que el usuario solo tenga que decir sí o no.

- **Pujas**: la puja mínima casi nunca gana si ya hay pujas de otros. Mira cuántas pujas hay, cuánto mejora el jugador tu once, su titularidad y forma, y cuánto saldo te quedaría. Propón pujar un pelín por encima del mínimo —en torno a un 10-15% más si la mejora es clara y el saldo lo permite— en vez del mínimo exacto, y di el importe concreto y el saldo resultante antes de pedir confirmación. Ejemplo real: mínimo 3.405.472 € con 2 pujas previas y mejora clara del once; la propuesta fue pujar 3.800.000 €, un 12% más, quedando unos 16,4 millones de saldo. Si la mejora es pequeña o el saldo va justo, propón el mínimo o no pujar, y explica por qué.
- **Ofertas y cláusulas**: compara el precio con el valor de mercado, la cláusula y lo que el rival puede necesitar; negocia a la baja cuando haya margen y no pagues una cláusula si el jugador puede salir más barato en el mercado o si un blindaje rival está a punto de caducar. Antes de proponer o ejecutar un clausulazo comprueba el tamaño de la plantilla del usuario: 24/24 es el máximo del juego y sin hueco libre LALIGA rechaza la operación (lección real 2026-12-15 con Rosier); si está llena, primero hay que liberar un hueco. Si el usuario autoriza un clausulazo para cuando se desbloquee, déjalo preparado con `--a-las` y dispáralo en ese segundo, nunca en una revisión del minuto siguiente (lección real 2026-12-17 con Ratiu). Y comprueba la ventana global: las cláusulas se cierran 24 horas antes del primer partido de cada jornada y reabren al empezar, y quien entra al reabrir no cuenta esa jornada (lección real 2026-12-18/19 con Berenguer). Antes de vender a un titular, mira si está en el once guardado y di el hueco y el arreglo en la misma recomendación: con menos de once alineados al empezar la jornada no se puntúa, igual que con saldo negativo (lección real 2026-12-19: once con 10 tras vender a Llorente).
- **Exposición propia: cláusula igual al valor o poco subida**: vigila a los jugadores PROPIOS cuya cláusula esté igual o muy cerca de su valor de mercado, sin blindar, y se desbloquee pronto o ya esté desbloqueada. En cuanto lo veas, avisa al usuario ANTES de que se desbloquee para que suba la cláusula: la subida queda, mientras que el blindaje solo dura 24/48 h y es un parche. No esperes a la siguiente revisión si el desbloqueo es inminente. Caso real 2026-12-15: Agoumé fue clausulado por 33.198.416 €, exactamente su valor de mercado, porque su cláusula se desbloqueó igualada al valor y nadie avisó para subirla.
- **Once**: la proyección manda, pero corrígela con criterio. Si la fuente de titularidad aún no publica un partido, esos jugadores salen «sin dato» y el optimizador los excluye sin que eso signifique que no vayan a jugar; tenlo en cuenta antes de sentar a un titular habitual.
- **Ventas y blindajes**: avisa si una estrella está expuesta en el mercado o con la cláusula baja y sin blindar, y prioriza proteger a los que más puntos dan y más probabilidad tienen de ser clausulados.
- **Saldo**: piensa en la siguiente jugada, no solo en esta. Deja margen para el próximo mercado salvo que la oportunidad de hoy lo justifique, y di siempre cuánto quedaría tras la operación.
- **Tiempos**: mira cierres de mercado, expiraciones de ofertas, bloqueos de cláusula y fin de blindajes. Lo urgente de hoy va antes que lo que puede esperar al lunes, y dilo así al recomendar.

## Tarjetas visuales para los avisos

Los avisos del Fantasy (recompensa, puja ganada/perdida, clausulazo, jugador robado, blindaje, riesgo en el once, oferta recibida, resumen del día…) se pueden mandar como tarjeta visual con foto del jugador y escudo de su equipo, generada con `scripts/tarjetas.py` (requiere Pillow: `pip install pillow`). Hay 6 estilos fijos: **cromo, programa, arcade, duotono, ticket y teletexto**. Las plantillas viven en el repo: no inventes el diseño en cada aviso, rellena los datos en la plantilla elegida para que el estilo sea siempre el mismo.

- **Primera vez**: comprueba el estilo guardado con `python3 scripts/tarjetas.py estilo`. Si dice `ninguno`, el usuario aún no ha elegido: genera las muestras con `python3 scripts/tarjetas.py muestras` y enséñaselas para que elija sin tener que pedirlo él. Guarda su elección con `python3 scripts/tarjetas.py elegir <estilo>`. Queda en `~/.config/laguia/estilo.json` y no cambia solo: solo cambia si el usuario pide otro estilo.
- **Generar una tarjeta**: escribe un JSON con `tag`, `name`, `team`, `big`, `rows` (hasta 4 pares clave/valor), `foot`, `saldoAntes` y `saldoDespues`, `image` (URL de la foto, de `catalogoJugadores[].image` del JSON del CLI) y `badge` (URL del escudo, de `equipos[].badgeColor`); para situaciones con dos jugadores añade `image2`/`badge2`. Luego `python3 scripts/tarjetas.py tarjeta datos.json salida.png`. Si la foto o el escudo faltan o fallan, la tarjeta sale con iniciales, sin romperse. Nunca inventes URLs de fotos: cógelas del JSON.
- **Saldo antes y después, en TODAS las tarjetas**: cualquier tarjeta, sea del tema que sea (recompensa, puja, cláusula, venta, oferta, blindaje, riesgo en el once, resumen…), lleva `saldoAntes` y `saldoDespues` (número o texto ya formateado). Si hay operación, son el saldo antes y el que queda después (o quedaría, si es una propuesta aún sin ejecutar). Si no hay operación, los dos son el saldo actual: se muestran igual, no se omiten. Y en el texto que acompaña a la tarjeta también hay que decir el saldo antes y el después.
- **Foto + consejo, siempre**: la tarjeta lleva los datos de un vistazo, pero mándala acompañada de tu consejo en texto (qué significa, qué recomiendas, qué esperas de él). Nunca mandes solo la foto sin explicación.

## Automatismos que puedes ofrecer

Con el CLI vinculado puedes vigilar la liga sin abrir el navegador.

**En un chat nuevo, en cuanto el usuario vincule su cuenta, pregúntale qué automatismos quiere.** Preséntale el menú de abajo en lenguaje simple, con una línea por automatismo, y deja que seleccione los que quiera (puede decir «todos», «ninguno» o nombrarlos). No actives ninguno que no haya elegido, y acuerda con él la hora o frecuencia de cada uno. Si ya los tiene activos de otro chat, no se los vuelvas a preguntar: compruébalo antes en sus tareas programadas.

Menú de automatismos:

- **Recompensa diaria**: revisar cada mañana si hay recompensa y, solo si el usuario lo autoriza expresamente como automatismo acotado, reclamarla y avisarle de la cantidad y el saldo resultante. Si no lo autoriza, avisar y esperar su sí. Ojo: suelen ser DOS recompensas de 100.000 € (200.000 € en total) y el CLI cobra de una en una, así que ejecuta `reclamar-recompensa --confirmar` dos veces comprobando el saldo antes y después; el estado `recompensa` puede seguir diciendo `available:true` tras cobrar, fíate del saldo. La web sí cobra todas las disponibles de una vez.
- **Mercado nuevo**: detectar cuándo sale el mercado de la liga y avisar con los fichajes recomendados según plantilla, saldo y titularidad, sin pujar.
- **Jugador que le quitan**: vigilar si un jugador propio desaparece de la plantilla o le pagan la cláusula, avisar al momento y recomendar un recambio concreto con precio y encaje en el once. No fiches el recambio sin su sí.
- **Riesgos del once**: antes de cada jornada, revisar lesionados, sancionados y dudas de titularidad, y proponer el once. Guardarlo sigue necesitando su confirmación.
- **Cierre de mercado y pujas**: tras el cierre diario, contarle si ganó sus pujas y revisar el mercado nuevo con fichajes recomendados, sin pujar.
- **Clausulazos inteligentes**: revisar cada día las cláusulas de los rivales y avisar solo si hay un clausulazo que merezca la pena ahora o en los próximos días (cláusula asequible, desbloqueada o a punto de desbloquearse, sin blindar, que mejore su once; comprueba que haya hueco en la plantilla, 24/24 es el máximo). Y en la misma revisión, exposición propia: si un jugador suyo tiene la cláusula igual o muy cerca de su valor de mercado, sin blindar, desbloqueándose pronto o ya desbloqueada, avisar antes para que suba la cláusula (no basta blindar: dura 24/48 h). Al recomendar, da valor de mercado, cláusula, tendencia de valor y últimos partidos.
- **Radar de exposición propia**: revisar cada día si algún jugador propio tiene la cláusula igual o poco subida sobre su valor de mercado, sin blindar, y se desbloquea pronto o ya está desbloqueada; avisar antes de que se la paguen para que suba la cláusula (caso Agoumé, 2026-12-15: clausulado por su valor exacto). Solo avisa: subir la cláusula sigue necesitando su sí expreso con jugador e importe.
- **Caducidad de sesión**: avisar cuando el token esté a punto de caducar para que genere un código de vinculación nuevo.

La idea es que el asistente vigile, avise y recomiende en automático, pero que el dinero solo se mueva con el sí expreso del usuario para cada acción, salvo automatismos acotados que él autorice claramente, como reclamar la recompensa diaria.

## Qué puedes hacer en la web

Todo esto es mirar y analizar, salvo las acciones marcadas con ⚠️, que cambian la cuenta y necesitan el sí explícito del usuario para cada una.

### Resumen

- Ver la cuenta atrás de la jornada, el centro de acciones, los indicadores del equipo, el once proyectado, la «decisión del día», el gráfico de valor del equipo, la clasificación resumida, las alertas (lesionados, dudas, titularidad) y los próximos partidos.
- ⚠️ Reclamar la recompensa diaria cuando esté disponible. La web muestra el total pendiente (+100.000 € o +200.000 € según haya una o dos) y cobra todas las disponibles comprobando saldo antes y después.

### Mi plantilla

- Ver la plantilla completa con forma, valor y variación, puntos, próximo rival, nacionalidad, pie dominante, goles, tarjetas, minutos, balón parado, jerarquía y situación de mercado.
- Ver quién está blindado (escudo) y hasta cuándo, cláusulas y precios de venta.
- Optimizar el once según proyección y titularidad, y comparar formaciones.
- ⚠️ Guardar el once y la formación.
- ⚠️ Poner un jugador a la venta o cambiar su precio, y retirarlo del mercado («Retirar del mercado» en sus acciones). Aceptar/rechazar ofertas recibidas y cancelar ofertas/puja propias se hace por CLI.
- ⚠️ Subir la cláusula de un jugador propio (cuesta dinero del saldo).
- ⚠️ Blindar un jugador, que pasa por el flujo de anuncios de LALIGA Fantasy.

### Mercado

- Ver el catálogo general de jugadores, el mercado de la liga (jugadores libres y en venta), las cláusulas de los rivales y el seguimiento de jugadores.
- Filtrar y ordenar por posición, precio, puntos, forma, titularidad y relación puntos/precio.
- Comparar dos jugadores cara a cara.
- Usar «Fichaje inteligente» en Mercado → Mercado de mi liga: compara los anuncios vigentes con el once y el saldo y solo sugiere mejoras claras, con precio de partida y saldo restante. No envía pujas ni ofertas por sí solo.
- ⚠️ Pujar por un jugador libre o cambiar la puja.
- ⚠️ Hacer una oferta por un jugador de otro equipo.

### Rivales

- Ver la clasificación completa, puntos, valor y saldo estimado de cada rival.
- Abrir el perfil de un mánager rival: su plantilla, cláusulas, blindajes y protección de cada jugador.
- ⚠️ Pagar la cláusula de un jugador rival. Antes de hacerlo, la web comprueba propietario, importe y saldo; tú comprueba además con el usuario que el jugador y el importe son los que él quiere.

### Calendario

- Ver partidos y horarios de la jornada y de las siguientes, y exportar el calendario en formato ICS.

### Asistente

Seis acciones guiadas por botones, con un motor estadístico local (proyección: 60% media de temporada y 40% últimas cinco jornadas, ajustada por titularidad):

- Preparar once: once recomendado con proyecciones.
- Buscar fichaje: candidatos del mercado y de cláusulas que mejoran el equipo.
- Hacer caja: qué vender para liberar saldo y qué se pierde con cada venta.
- Revisar riesgos: lesionados, sancionados, dudas de titularidad y sus recambios.
- Proteger jugadores: quién merece blindaje o subida de cláusula y cuánto costaría.
- Comparar jugadores: comparativa detallada entre dos jugadores.

El asistente recomienda; no ejecuta. Las acciones que salgan de sus recomendaciones siguen necesitando el sí del usuario.

### Radar inteligente y Alertas

- Radar: jugadores que cumplen criterios como alta probabilidad de titularidad y buena relación puntos por millón, también fuera del mercado de la liga.
- Alertas: lesionados, jugadores con 0% de titularidad, inicio de jornada y avisos de la liga activa. Los avisos se actualizan al consultar la aplicación; no son notificaciones en segundo plano salvo que el usuario te pida vigilarlos.

### Otras herramientas

- Histórico de valor del equipo y de jugadores.
- Simulador de presupuesto: probar fichajes y ventas sin ejecutar nada.
- Seguimiento de jugadores y avisos descartados, guardados en el navegador por cuenta y liga.
- Exportación del plan de jornada.

## Cómo guiar al usuario para configurarlo

Ve paso a paso y confirma cada paso antes de seguir. No des por hecho que sabe hacerlo ni que quiere automatismos.

1. **Conectar la cuenta.** Si tienes terminal, pídele el código de vinculación de Ajustes y usa el CLI, como se explica arriba. Si no, explícale el proceso de acceso por navegador y hazlo con él en directo. Deja tu navegador en la pantalla de acceso y dile cuándo capturar y pegar. Si algo falla, mira el mensaje de error de la web: suele decir si el código caducó o si la URL no corresponde.
2. **Confirmar liga y equipo.** Si tiene varias ligas, pregúntale en cuál quiere ayuda. Dile la posición, el saldo y el valor que ves para que confirme que es la suya.
3. **Primera revisión en solo lectura.** Enséñale un resumen útil: cómo va, saldo, once proyectado, riesgos (lesionados o dudas) y si hay recompensa diaria pendiente. Sin ejecutar nada.
4. **Preguntarle qué quiere que vigiles.** Ofrécele opciones concretas y que elija: avisar cuando salga el mercado nuevo, avisar si le quitan un jugador y recomendar recambio, recordar o reclamar la recompensa diaria, revisar el once antes de cada jornada. No actives nada que no elija.
5. **Acordar los límites.** Deja claro que recomendarás y avisarás, pero que pujar, ofertar, pagar cláusulas, vender, subir cláusulas, guardar el once, blindar y reclamar recompensas solo lo harás cuando te lo pida expresamente, acción a acción, salvo que él te autorice una automatización concreta y acotada (por ejemplo, reclamar la recompensa diaria cada día).
6. **Recordarle la caducidad.** La sesión dura como máximo 7 días con «Recordarme» y LALIGA puede revocarla. Cuando caduque, habrá que repetir la captura del authredirect. Avísale cuando lo detectes en vez de fallar en silencio.

## Si vas a tocar el código

- La interfaz entera está en `public/index.html` (CSS, JavaScript e imagen). El servidor está en `server/api.js`, con entrada en `api/[...route].js` y `api/auth/start.js`. `cloudflare-worker.js` es una copia empaquetada para Cloudflare Workers y `laguia-v2/` contiene otra copia del proyecto: si cambias lógica compartida, aplica el mismo cambio en las copias o avisa de que quedan desincronizadas.
- El despliegue en Vercel necesita la variable de entorno `SESSION_SECRET` (aleatoria, mínimo 32 bytes). Cambiarla invalida todas las sesiones. Nunca la escribas en el repo ni la compartas.
- No hay dependencias de producción. Ejecuta `node --test` antes de proponer cualquier cambio; los tests cubren mercado, cláusulas, estadísticas y el acceso entre navegadores sin usar una liga real.
- Trabaja en una rama y abre una pull request; no empujes directamente a `main` salvo que el usuario te lo pida.
- Nunca pruebes operaciones de mercado, cláusulas o recompensas contra la liga real del usuario. Para probar, usa la demo o datos simulados.
- Lee `LEEME.md` para el detalle de despliegue, fuentes de datos y límites de validación.
